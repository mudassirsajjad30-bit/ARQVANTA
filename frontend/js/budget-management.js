(() => {
    "use strict";

    const PROJECTS_API = "../../backend/api/projects.php";
    const BUDGET_API = "../../backend/api/budget.php";
    const EXPENSES_API = "../../backend/api/expenses.php";

    const $ = id => document.getElementById(id);

    let projects = [];
    let selectedProjectId = null;
    let expenses = [];
    let editingExpenseId = null;

    const money = amount =>
        "PKR " + Number(amount || 0).toLocaleString("en-PK", {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });

    function showMessage(message, type = "success") {
        const box = $("pageMessage");
        box.textContent = message;
        box.className = "message show " + type;

        window.scrollTo({ top: 0, behavior: "smooth" });

        setTimeout(() => {
            box.classList.remove("show");
        }, 4500);
    }

    async function apiRequest(url, method = "GET", data = null) {
        const options = {
            method,
            credentials: "same-origin",
            headers: {
                "Accept": "application/json"
            }
        };

        if (data !== null) {
            options.headers["Content-Type"] = "application/json";
            options.body = JSON.stringify(data);
        }

        const response = await fetch(url, options);

        let result;

        try {
            result = await response.json();
        } catch {
            throw new Error("Server returned an invalid response.");
        }

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Request failed.");
        }

        return result;
    }

    function resetSummary() {
        $("totalBudget").textContent = money(0);
        $("totalExpenses").textContent = money(0);
        $("remainingBalance").textContent = money(0);
        $("budgetUsage").textContent = "0%";
        $("budgetProgress").style.width = "0%";
        $("budgetAmount").value = "";
        $("budgetNotes").value = "";
        $("expenseTableBody").innerHTML =
            '<tr><td colspan="5" class="empty-state">Select a project to view expenses.</td></tr>';
    }

    async function loadProjects() {
        try {
            const result = await apiRequest(PROJECTS_API);
            projects = Array.isArray(result.projects) ? result.projects : [];

            const select = $("projectSelect");
            select.innerHTML = '<option value="">Select a construction project</option>';

            projects.forEach(project => {
                const option = document.createElement("option");
                option.value = project.id;
                option.textContent = project.projectName || project.name || ("Project #" + project.id);
                select.appendChild(option);
            });

            if (projects.length === 0) {
                showMessage("No projects found. Please create a project first.", "error");
                resetSummary();
                return;
            }

            select.value = String(projects[0].id);
            await selectProject(projects[0].id);

        } catch (error) {
            showMessage("Unable to load projects: " + error.message, "error");
            $("projectSelect").innerHTML =
                '<option value="">Unable to load projects</option>';
        }
    }

    async function selectProject(projectId) {
        if (!projectId) {
            selectedProjectId = null;
            expenses = [];
            resetSummary();
            return;
        }

        selectedProjectId = Number(projectId);
        editingExpenseId = null;

        resetSummary();
        $("expenseTableBody").innerHTML =
            '<tr><td colspan="5" class="empty-state">Loading expenses...</td></tr>';

        try {
            const [budgetResult, expenseResult] = await Promise.all([
                apiRequest(BUDGET_API + "?project_id=" + encodeURIComponent(projectId)),
                apiRequest(EXPENSES_API + "?project_id=" + encodeURIComponent(projectId))
            ]);

            if (selectedProjectId !== Number(projectId)) return;

            const budget = budgetResult.budget || {};

            $("budgetAmount").value = budget.total_budget ?? "";
            $("budgetNotes").value = budget.notes ?? "";

            expenses = Array.isArray(expenseResult.expenses)
                ? expenseResult.expenses
                : [];

            renderExpenses();
            updateSummary(budgetResult);

        } catch (error) {
            showMessage("Unable to load project finances: " + error.message, "error");
            $("expenseTableBody").innerHTML =
                '<tr><td colspan="5" class="empty-state">Unable to load expense history.</td></tr>';
        }
    }

    function updateSummary(data) {
        const summary = data.summary || {};
        const budget = Number(summary.total_budget ?? data.total_budget ?? data.budget?.total_budget ?? 0);
        const total = Number(summary.total_expenses ?? data.total_expenses ?? 0);
        const remaining = Number(summary.remaining_balance ?? data.remaining_balance ?? (budget - total));
        const usage = budget > 0
            ? (total / budget) * 100
            : 0;

        $("totalBudget").textContent = money(budget);
        $("totalExpenses").textContent = money(total);
        $("remainingBalance").textContent = money(remaining);
        $("budgetUsage").textContent = usage.toFixed(1) + "%";
        $("budgetProgress").style.width = Math.min(usage, 100) + "%";

        $("remainingBalance").style.color =
            remaining < 0 ? "#c03945" : "#176b45";
    }

    function renderExpenses() {
        const body = $("expenseTableBody");
        body.innerHTML = "";

        if (!expenses.length) {
            body.innerHTML =
                '<tr><td colspan="5" class="empty-state">No expenses recorded for this project yet.</td></tr>';
            return;
        }

        expenses.forEach(expense => {
            const tr = document.createElement("tr");

            const values = [
                expense.expense_date || "",
                expense.category || "",
                expense.description || "—",
                money(expense.amount)
            ];

            values.forEach(value => {
                const td = document.createElement("td");
                td.textContent = value;
                tr.appendChild(td);
            });

            const action = document.createElement("td");

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "primary-btn";
            edit.style.padding = "7px 10px";
            edit.style.marginRight = "5px";
            edit.textContent = "Edit";
            edit.addEventListener("click", () => editExpense(expense));

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "danger-btn";
            remove.textContent = "Delete";
            remove.addEventListener("click", () => deleteExpense(expense.id));

            action.append(edit, remove);
            tr.appendChild(action);
            body.appendChild(tr);
        });
    }

    async function refreshFinancialData() {
        if (!selectedProjectId) return;

        const projectId = selectedProjectId;

        const [budgetResult, expenseResult] = await Promise.all([
            apiRequest(BUDGET_API + "?project_id=" + projectId),
            apiRequest(EXPENSES_API + "?project_id=" + projectId)
        ]);

        if (selectedProjectId !== projectId) return;

        expenses = Array.isArray(expenseResult.expenses)
            ? expenseResult.expenses
            : [];

        renderExpenses();
        updateSummary(budgetResult);
    }

    async function saveBudget(event) {
        event.preventDefault();

        if (!selectedProjectId) {
            showMessage("Please select a project first.", "error");
            return;
        }

        const amount = Number($("budgetAmount").value);

        if (!Number.isFinite(amount) || amount < 0) {
            showMessage("Enter a valid budget amount.", "error");
            return;
        }

        const button = $("budgetForm").querySelector('button[type="submit"]');
        button.disabled = true;

        try {
            await apiRequest(BUDGET_API, "POST", {
                project_id: selectedProjectId,
                total_budget: amount,
                notes: $("budgetNotes").value.trim()
            });

            await refreshFinancialData();
            showMessage("Project budget saved successfully.");

        } catch (error) {
            showMessage("Budget could not be saved: " + error.message, "error");
        } finally {
            button.disabled = false;
        }
    }

    async function saveExpense(event) {
        event.preventDefault();

        if (!selectedProjectId) {
            showMessage("Please select a project first.", "error");
            return;
        }

        const amount = Number($("expenseAmount").value);

        if (!Number.isFinite(amount) || amount <= 0) {
            showMessage("Enter a valid expense amount.", "error");
            return;
        }

        const data = {
            project_id: selectedProjectId,
            category: $("expenseCategory").value,
            description: $("expenseDescription").value.trim(),
            amount,
            expense_date: $("expenseDate").value
        };

        if (!data.category || !data.expense_date) {
            showMessage("Please complete all required expense fields.", "error");
            return;
        }

        const button = $("expenseForm").querySelector('button[type="submit"]');
        button.disabled = true;

        try {
            if (editingExpenseId !== null) {
                data.id = editingExpenseId;
                await apiRequest(EXPENSES_API, "PUT", data);
            } else {
                await apiRequest(EXPENSES_API, "POST", data);
            }

            $("expenseForm").reset();
            $("expenseDate").value = new Date().toISOString().slice(0, 10);
            editingExpenseId = null;
            button.textContent = "ADD EXPENSE";

            await refreshFinancialData();
            showMessage("Expense saved successfully.");

        } catch (error) {
            showMessage("Expense could not be saved: " + error.message, "error");
        } finally {
            button.disabled = false;
        }
    }

    function editExpense(expense) {
        editingExpenseId = Number(expense.id);

        $("expenseCategory").value = expense.category || "";
        $("expenseDescription").value = expense.description || "";
        $("expenseAmount").value = expense.amount || "";
        $("expenseDate").value = expense.expense_date || "";

        $("expenseForm").querySelector('button[type="submit"]').textContent =
            "UPDATE EXPENSE";

        $("expenseForm").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
    }

    async function deleteExpense(id) {
        if (!confirm("Are you sure you want to delete this expense?")) return;

        try {
            await apiRequest(EXPENSES_API, "DELETE", {
                id: Number(id),
                project_id: selectedProjectId
            });

            if (editingExpenseId === Number(id)) {
                editingExpenseId = null;
                $("expenseForm").reset();
                $("expenseForm").querySelector('button[type="submit"]').textContent =
                    "ADD EXPENSE";
            }

            await refreshFinancialData();
            showMessage("Expense deleted successfully.");

        } catch (error) {
            showMessage("Unable to delete expense: " + error.message, "error");
        }
    }

    function init() {
        $("projectSelect").addEventListener("change", event => {
            selectProject(event.target.value);
        });

        $("budgetForm").addEventListener("submit", saveBudget);
        $("expenseForm").addEventListener("submit", saveExpense);

        $("expenseDate").value = new Date().toISOString().slice(0, 10);

        loadProjects();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();