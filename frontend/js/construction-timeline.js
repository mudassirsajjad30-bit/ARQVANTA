document.addEventListener("DOMContentLoaded", () => {
    const API = "../../backend/api/";
    const projectSelect = document.getElementById("projectSelect");
    const taskForm = document.getElementById("taskForm");
    const timelineList = document.getElementById("timelineList");
    const pageMessage = document.getElementById("pageMessage");
    const statusFilter = document.getElementById("statusFilter");

    let tasks = [];
    let projects = [];

    const el = id => document.getElementById(id);

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    function showMessage(message, error = false) {
        pageMessage.textContent = message;
        pageMessage.style.color = error ? "#c0392b" : "#27834b";
    }

    async function apiRequest(endpoint, options = {}) {
        const response = await fetch(API + endpoint, {
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                ...(options.headers || {})
            },
            ...options
        });

        const result = await response.json();

        if (!response.ok || result.success === false) {
            throw new Error(result.message || "Request failed.");
        }

        return result;
    }

    function resetForm() {
        taskForm.reset();
        el("taskId").value = "";
        el("taskProgress").value = 0;
        el("formHeading").textContent = "Create Construction Task";
        el("saveTaskBtn").textContent = "+ ADD TASK";
        el("cancelEditBtn").hidden = true;
    }

    function updateStatistics() {
        const total = tasks.length;
        const completed = tasks.filter(t => t.status === "completed").length;
        const active = tasks.filter(t => t.status === "in_progress").length;
        const pending = tasks.filter(t => t.status === "pending").length;
        const progress = total
            ? Math.round(tasks.reduce((sum, t) => sum + Number(t.progress_percent || 0), 0) / total)
            : 0;

        el("totalTasks").textContent = total;
        el("completedTasks").textContent = completed;
        el("activeTasks").textContent = active;
        el("overallProgress").textContent = progress + "%";
        el("taskCountLabel").textContent = total + " Tasks";

        return pending;
    }

    function renderTasks() {
        updateStatistics();

        const filter = statusFilter.value;
        const visibleTasks = tasks.filter(task =>
            filter === "all" || task.status === filter
        );

        if (!visibleTasks.length) {
            timelineList.innerHTML =
                '<div class="empty-state">No tasks found for this filter. Add a construction task above.</div>';
            return;
        }

        timelineList.innerHTML = visibleTasks.map(task => {
            const status = task.status || "pending";
            const priority = task.priority || "medium";
            const progress = Math.min(100, Math.max(0, Number(task.progress_percent || 0)));

            return `
                <article class="timeline-item">
                    <div class="task-details" style="flex:1;min-width:220px">
                        <h3>${escapeHTML(task.task_name)}</h3>
                        <p>${escapeHTML(task.description || "No description provided.")}</p>
                        <div class="task-meta">
                            <span class="task-badge">${escapeHTML(status.replace("_", " ").toUpperCase())}</span>
                            <span class="task-badge">Priority: ${escapeHTML(priority.toUpperCase())}</span>
                            <span class="task-badge">Start: ${escapeHTML(task.start_date || "Not set")}</span>
                            <span class="task-badge">Due: ${escapeHTML(task.due_date || "Not set")}</span>
                            <span class="task-badge">${progress}% Complete</span>
                        </div>
                        <div class="progress-track">
                            <div class="progress-fill" style="width:${progress}%"></div>
                        </div>
                    </div>
                    <div class="task-actions">
                        <button type="button" data-action="edit" data-id="${Number(task.id)}">Edit</button>
                        <button type="button" data-action="delete" data-id="${Number(task.id)}">Delete</button>
                    </div>
                </article>
            `;
        }).join("");
    }

    async function loadProjects() {
        try {
            const result = await apiRequest("projects.php");
            projects = result.projects || [];

            projectSelect.innerHTML = '<option value="">Select a construction project</option>';

            projects.forEach(project => {
                const option = document.createElement("option");
                option.value = project.id;
                option.textContent = project.projectName || project.name || ("Project #" + project.id);
                projectSelect.appendChild(option);
            });

            if (projects.length) {
                projectSelect.value = projects[0].id;
                await loadTasks();
            } else {
                timelineList.innerHTML = '<div class="empty-state">No projects found. Create a project from your dashboard first.</div>';
                showMessage("No construction projects found.");
            }
        } catch (error) {
            showMessage(error.message, true);
            timelineList.innerHTML = '<div class="empty-state">Could not load projects. Please check your login and server.</div>';
        }
    }

    async function loadTasks() {
        const projectId = projectSelect.value;

        if (!projectId) {
            tasks = [];
            renderTasks();
            timelineList.innerHTML = '<div class="empty-state">Select a project to view its timeline.</div>';
            return;
        }

        try {
            showMessage("Loading construction tasks...");
            const result = await apiRequest(
                "timeline.php?project_id=" + encodeURIComponent(projectId)
            );

            tasks = result.tasks || [];
            renderTasks();
            showMessage("Construction timeline loaded successfully.");
        } catch (error) {
            tasks = [];
            renderTasks();
            showMessage(error.message, true);
        }
    }

    taskForm.addEventListener("submit", async event => {
        event.preventDefault();

        const projectId = projectSelect.value;

        if (!projectId) {
            showMessage("Please select a construction project first.", true);
            return;
        }

        const startDate = el("startDate").value;
        const dueDate = el("dueDate").value;
        const progress = Number(el("taskProgress").value);

        if (startDate && dueDate && dueDate < startDate) {
            showMessage("Due date cannot be earlier than start date.", true);
            return;
        }

        if (!Number.isInteger(progress) || progress < 0 || progress > 100) {
            showMessage("Progress must be a whole number between 0 and 100.", true);
            return;
        }

        const payload = {
            project_id: Number(projectId),
            task_name: el("taskName").value.trim(),
            description: el("taskDescription").value.trim(),
            start_date: startDate || null,
            due_date: dueDate || null,
            status: el("taskStatus").value,
            priority: el("taskPriority").value,
            progress_percent: progress
        };

        if (!payload.task_name) {
            showMessage("Please enter a task name.", true);
            return;
        }

        const taskId = el("taskId").value;
        const method = taskId ? "PUT" : "POST";

        if (taskId) {
            payload.id = Number(taskId);
        }

        try {
            el("saveTaskBtn").disabled = true;
            el("saveTaskBtn").textContent = "SAVING...";

            await apiRequest("timeline.php", {
                method,
                body: JSON.stringify(payload)
            });

            resetForm();
            await loadTasks();
            showMessage(taskId ? "Task updated successfully." : "Task created successfully.");
        } catch (error) {
            showMessage(error.message, true);
        } finally {
            el("saveTaskBtn").disabled = false;
            el("saveTaskBtn").textContent = el("taskId").value ? "UPDATE TASK" : "+ ADD TASK";
        }
    });

    timelineList.addEventListener("click", async event => {
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = Number(button.dataset.id);
        const task = tasks.find(item => Number(item.id) === id);

        if (!task) return;

        if (button.dataset.action === "edit") {
            el("taskId").value = task.id;
            el("taskName").value = task.task_name || "";
            el("taskDescription").value = task.description || "";
            el("startDate").value = task.start_date || "";
            el("dueDate").value = task.due_date || "";
            el("taskStatus").value = task.status || "pending";
            el("taskPriority").value = task.priority || "medium";
            el("taskProgress").value = task.progress_percent ?? 0;
            el("formHeading").textContent = "Edit Construction Task";
            el("saveTaskBtn").textContent = "UPDATE TASK";
            el("cancelEditBtn").hidden = false;
            taskForm.scrollIntoView({ behavior: "smooth", block: "start" });
        }

        if (button.dataset.action === "delete") {
            if (!confirm("Are you sure you want to delete this construction task?")) return;

            try {
                button.disabled = true;

                await apiRequest("timeline.php", {
                    method: "DELETE",
                    body: JSON.stringify({ id })
                });

                await loadTasks();
                showMessage("Task deleted successfully.");
            } catch (error) {
                button.disabled = false;
                showMessage(error.message, true);
            }
        }
    });

    projectSelect.addEventListener("change", () => {
        resetForm();
        loadTasks();
    });

    statusFilter.addEventListener("change", renderTasks);
    el("cancelEditBtn").addEventListener("click", resetForm);

    loadProjects();
});