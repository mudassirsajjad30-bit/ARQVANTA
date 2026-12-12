"use strict";

document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "../../backend/api/reports.php";

    const formatPKR = (value) => {
        const amount = Number(value) || 0;

        return "PKR " + new Intl.NumberFormat("en-PK", {
            maximumFractionDigits: 0
        }).format(amount);
    };

    const formatNumber = (value) => {
        return new Intl.NumberFormat("en-PK", {
            maximumFractionDigits: 0
        }).format(Number(value) || 0);
    };

    const escapeHTML = (value) => {
        return String(value ?? "").replace(/[&<>"']/g, (char) => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    };

    const showMessage = (message) => {
        const element = document.getElementById("reportMessage");
        element.textContent = message;
        element.style.display = "block";
    };

    const hideMessage = () => {
        document.getElementById("reportMessage").style.display = "none";
    };

    function updateSummary(summary) {
        document.getElementById("totalProjects").textContent =
            formatNumber(summary.total_projects);

        document.getElementById("totalBudget").textContent =
            formatPKR(summary.total_budget);

        document.getElementById("totalExpenses").textContent =
            formatPKR(summary.total_expenses);

        document.getElementById("remainingBalance").textContent =
            formatPKR(summary.remaining_balance);

        document.getElementById("estimatedCost").textContent =
            formatPKR(summary.total_estimated_cost);

        document.getElementById("usedPercentage").textContent =
            `${Number(summary.used_percentage || 0).toFixed(2)}%`;
    }

    function renderMonthlyChart(monthlyExpenses) {
        const container = document.getElementById("monthlyChart");

        if (!monthlyExpenses || monthlyExpenses.length === 0) {
            container.innerHTML =
                '<div class="chart-empty">No monthly expense records available yet.</div>';
            return;
        }

        const maxValue = Math.max(
            ...monthlyExpenses.map(item => Number(item.total) || 0),
            1
        );

        const monthNames = [
            "Jan", "Feb", "Mar", "Apr", "May", "Jun",
            "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
        ];

        container.innerHTML = monthlyExpenses.map(item => {
            const amount = Number(item.total) || 0;
            const height = Math.max((amount / maxValue) * 150, 3);
            const parts = String(item.month || "").split("-");
            const monthLabel = parts.length === 2
                ? monthNames[Number(parts[1]) - 1] || item.month
                : item.month;

            return `
                <div class="bar-item" title="${escapeHTML(formatPKR(amount))}">
                    <div class="bar" style="height:${height}px"></div>
                    <span class="bar-month">${escapeHTML(monthLabel)}</span>
                </div>
            `;
        }).join("");
    }

    function renderMaterials(materials) {
        const container = document.getElementById("materialBreakdown");

        if (!materials || materials.length === 0) {
            container.innerHTML =
                '<div class="empty">No material usage records available yet.</div>';
            return;
        }

        const maxCost = Math.max(
            ...materials.map(item => Number(item.total_cost) || 0),
            1
        );

        container.innerHTML = materials.map(item => {
            const cost = Number(item.total_cost) || 0;
            const quantity = Number(item.total_quantity) || 0;
            const percentage = (cost / maxCost) * 100;

            return `
                <div class="material-row">
                    <div class="material-info">
                        <strong>${escapeHTML(item.material_name)}</strong>
                        <span>${escapeHTML(formatPKR(cost))}</span>
                    </div>
                    <div class="track">
                        <div class="fill" style="width:${percentage}%"></div>
                    </div>
                    <div class="material-info">
                        <span>${escapeHTML(item.category || "General")}</span>
                        <span>${formatNumber(quantity)} ${escapeHTML(item.unit || "")}</span>
                    </div>
                </div>
            `;
        }).join("");
    }

    function renderProjects(projects) {
        const tbody = document.getElementById("projectTable");
        const count = document.getElementById("projectCount");

        count.textContent = `${projects.length} projects`;

        if (!projects || projects.length === 0) {
            tbody.innerHTML =
                '<tr><td colspan="7" class="empty">No construction projects found. Create your first project to see its report here.</td></tr>';
            return;
        }

        tbody.innerHTML = projects.map(project => {
            const status = String(project.status || "Pending");
            const normalizedStatus = status.toLowerCase();
            let statusClass = "";

            if (normalizedStatus.includes("complete")) {
                statusClass = "completed";
            } else if (
                normalizedStatus.includes("active") ||
                normalizedStatus.includes("progress")
            ) {
                statusClass = "active";
            }

            return `
                <tr>
                    <td><strong>${escapeHTML(project.project_name || "Untitled Project")}</strong></td>
                    <td>${escapeHTML(project.project_type || "N/A")}</td>
                    <td>${escapeHTML(project.location || "N/A")}</td>
                    <td>${escapeHTML(formatPKR(project.budget))}</td>
                    <td>${escapeHTML(formatPKR(project.expenses))}</td>
                    <td>${escapeHTML(formatPKR(project.estimated_cost))}</td>
                    <td><span class="status ${statusClass}">${escapeHTML(status)}</span></td>
                </tr>
            `;
        }).join("");
    }

    async function loadReports() {
        hideMessage();

        try {
            const response = await fetch(API_URL, {
                method: "GET",
                credentials: "same-origin",
                headers: {
                    "Accept": "application/json"
                }
            });

            const result = await response.json();

            if (response.status === 401) {
                showMessage("Your session has expired. Please log in again.");
                return;
            }

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Unable to load reports.");
            }

            updateSummary(result.summary || {});
            renderMonthlyChart(result.monthly_expenses || []);
            renderMaterials(result.materials || []);
            renderProjects(result.projects || []);

        } catch (error) {
            console.error("Reports loading error:", error);
            showMessage(
                error.message || "Unable to connect to the Reports API. Please check the server."
            );

            document.getElementById("monthlyChart").innerHTML =
                '<div class="chart-empty">Monthly data could not be loaded.</div>';

            document.getElementById("materialBreakdown").innerHTML =
                '<div class="empty">Material data could not be loaded.</div>';

            document.getElementById("projectTable").innerHTML =
                '<tr><td colspan="7" class="empty">Project reports could not be loaded.</td></tr>';
        }
    }

    document.getElementById("reportDate").textContent =
        "Report generated: " + new Date().toLocaleDateString("en-PK", {
            day: "2-digit",
            month: "long",
            year: "numeric"
        });

    loadReports();
});