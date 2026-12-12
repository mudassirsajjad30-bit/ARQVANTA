const historyBody = document.getElementById("historyBody");
const statusBox = document.getElementById("status");
const detailPanel = document.getElementById("detailPanel");

let savedEstimates = [];

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

function money(value, currency = "PKR") {
    const amount = Number(value || 0);
    return `${escapeHTML(currency)} ${amount.toLocaleString("en-PK", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    })}`;
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-PK", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function showStatus(message, type = "") {
    statusBox.textContent = message;
    statusBox.className = `status ${type}`.trim();
}

function renderSummary(estimates) {
    const total = estimates.reduce(
        (sum, estimate) => sum + Number(estimate.totalCost || 0),
        0
    );

    document.getElementById("totalEstimates").textContent =
        estimates.length.toLocaleString("en-PK");

    document.getElementById("totalValue").textContent =
        money(total, "PKR");

    document.getElementById("latestEstimate").textContent =
        estimates.length ? formatDate(estimates[0].createdAt) : "—";
}

function renderHistory(estimates) {
    if (!estimates.length) {
        historyBody.innerHTML =
            '<tr><td colspan="7" class="empty">No saved estimates found. Create your first estimate to see it here.</td></tr>';
        return;
    }

    historyBody.innerHTML = estimates.map(estimate => `
        <tr>
            <td>#${escapeHTML(estimate.id)}</td>
            <td>${escapeHTML(estimate.projectName || "Unnamed Project")}</td>
            <td>${money(estimate.materialCost, estimate.currency)}</td>
            <td>${money(estimate.laborCost, estimate.currency)}</td>
            <td><strong>${money(estimate.totalCost, estimate.currency)}</strong></td>
            <td>${formatDate(estimate.createdAt)}</td>
            <td>
                <button class="view-button" type="button"
                    data-estimate-id="${escapeHTML(estimate.id)}">
                    View Details
                </button>
            </td>
        </tr>
    `).join("");
}

function renderDetails(estimate) {
    const notes = estimate.notes || {};
    const items = Array.isArray(notes.items) ? notes.items : [];

    document.getElementById("detailTitle").textContent =
        `Estimate #${estimate.id} — ${estimate.projectName || "Project"}`;

    document.getElementById("detailMeta").textContent =
        `${notes.city || "City not recorded"} · ${notes.coveredArea ? Number(notes.coveredArea).toLocaleString("en-PK") + " sq ft" : "Area not recorded"} · ${notes.floors || "—"} floor(s)`;

    document.getElementById("detailSummary").innerHTML = `
        <div class="detail-box">
            <span>Material Cost</span>
            <strong>${money(estimate.materialCost, estimate.currency)}</strong>
        </div>
        <div class="detail-box">
            <span>Labour Cost</span>
            <strong>${money(estimate.laborCost, estimate.currency)}</strong>
        </div>
        <div class="detail-box">
            <span>Total Estimated Cost</span>
            <strong>${money(estimate.totalCost, estimate.currency)}</strong>
        </div>
    `;

    const detailBody = document.getElementById("detailBody");

    if (!items.length) {
        detailBody.innerHTML =
            '<tr><td colspan="7" class="empty">No material breakdown was saved for this estimate.</td></tr>';
    } else {
        detailBody.innerHTML = items.map(item => `
            <tr>
                <td>${escapeHTML(item.name || "—")}</td>
                <td>${Number(item.quantity || 0).toLocaleString("en-PK")} ${escapeHTML(item.unit || "")}</td>
                <td>${money(item.unitPrice, estimate.currency)}</td>
                <td>${money(item.total, estimate.currency)}</td>
                <td>${escapeHTML(item.sourceName || "Not recorded")}</td>
                <td>${formatDate(item.rateDate)}</td>
                <td>${escapeHTML(item.verificationStatus || "Unspecified")}</td>
            </tr>
        `).join("");
    }

    detailPanel.hidden = false;
    detailPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadHistory() {
    showStatus("Loading your saved estimates...");
    historyBody.innerHTML =
        '<tr><td colspan="7" class="empty">Loading...</td></tr>';

    try {
        const response = await fetch("../../backend/api/estimate-history.php", {
            method: "GET",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json"
            }
        });

        const data = await response.json();

        if (response.status === 401) {
            showStatus("Please log in to view your saved estimates.", "error");
            historyBody.innerHTML = `
                <tr><td colspan="7" class="empty">
                    Your session has expired.
                    <a href="login.html">Log in here</a>.
                </td></tr>
            `;
            renderSummary([]);
            return;
        }

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load estimate history.");
        }

        savedEstimates = Array.isArray(data.estimates) ? data.estimates : [];

        renderSummary(savedEstimates);
        renderHistory(savedEstimates);

        showStatus(
            `${savedEstimates.length} saved estimate(s) loaded successfully.`,
            "success"
        );

    } catch (error) {
        console.error("Estimate history error:", error);
        showStatus(error.message || "Could not connect to the server.", "error");
        historyBody.innerHTML =
            '<tr><td colspan="7" class="empty">Unable to load estimates. Please refresh the page.</td></tr>';
        renderSummary([]);
    }
}

historyBody.addEventListener("click", function(event) {
    const button = event.target.closest("[data-estimate-id]");
    if (!button) return;

    const estimate = savedEstimates.find(
        item => Number(item.id) === Number(button.dataset.estimateId)
    );

    if (estimate) renderDetails(estimate);
});

document.getElementById("refreshBtn").addEventListener("click", loadHistory);

document.getElementById("closeDetails").addEventListener("click", function() {
    detailPanel.hidden = true;
});

document.getElementById("downloadPdf").addEventListener("click", function() {
    if (detailPanel.hidden) {
        alert("Please select View Details for an estimate first.");
        return;
    }

    document.title = "MS-Constructions-Estimate-Report";
    window.print();
});

loadHistory();