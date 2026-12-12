"use strict";

const API_URL = "../../backend/api/estimator.php";

const calculateBtn = document.getElementById("calculateBtn");
const resetBtn = document.getElementById("resetBtn");
const statusBox = document.getElementById("status");
const results = document.getElementById("results");
const breakdownBody = document.getElementById("breakdownBody");
const citySelect = document.getElementById("city");
const saveEstimateBtn = document.getElementById("saveEstimateBtn");
let lastCalculatedEstimate = null;
const projectSelect = document.getElementById("projectId");
const PROJECTS_API = "../../backend/api/projects.php";

async function loadProjects() {
    projectSelect.innerHTML = '<option value="">Loading projects...</option>';

    try {
        const response = await fetch(PROJECTS_API, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load projects.");
        }

        projectSelect.replaceChildren();

        if (!data.projects || data.projects.length === 0) {
            projectSelect.add(new Option("No saved projects found", ""));
            return;
        }

        projectSelect.add(new Option("Select a project", ""));

        data.projects.forEach(project => {
            const label = `${project.projectName} — ${project.city || "No city"} (ID: ${project.id})`;
            projectSelect.add(new Option(label, String(project.id)));
        });

    } catch (error) {
        projectSelect.replaceChildren(
            new Option("Could not load projects", "")
        );
        setStatus(error.message, "warning");
    }
}

const currency = new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 2
});

function setStatus(message, className = "") {
    statusBox.textContent = message;
    statusBox.className = "status " + className;
}

function formatMoney(value) {
    return currency.format(Number(value));
}

async function loadMaterials() {
    const city = citySelect.value;

    try {
        const response = await fetch(
            `${API_URL}?city=${encodeURIComponent(city)}`,
            {
                method: "GET",
                credentials: "same-origin",
                headers: { "Accept": "application/json" }
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not load city rates.");
        }

        setStatus(
            `${data.totalMaterials} materials loaded for ${data.city}. ${data.availableRates} have rates available.`,
            data.availableRates > 0 ? "success" : "warning"
        );

    } catch (error) {
        setStatus(error.message, "warning");
    }
}

function renderEstimate(estimate) {
    results.hidden = false;

    const pricedMaterials = estimate.items.filter(
        item => item.unitPrice !== null
    ).length;

    const totalMaterials = estimate.items.length;

    const costLabel = document.querySelector("#results .stat small");

    costLabel.textContent = estimate.isComplete
        ? "TOTAL ESTIMATED COST"
        : `PARTIAL ESTIMATED COST (${pricedMaterials}/${totalMaterials} RATES)`;

    document.getElementById("materialCost").textContent =
        formatMoney(estimate.materialCost);

    document.getElementById("areaValue").textContent =
        Number(estimate.coveredArea).toLocaleString("en-PK") + " sq. ft.";

    document.getElementById("typeValue").textContent =
        estimate.constructionType === "complete"
            ? "Complete House"
            : "Grey Structure";

    document.getElementById("cityValue").textContent =
        estimate.city || citySelect.value;

    breakdownBody.replaceChildren();

    estimate.items.forEach(item => {
        const row = document.createElement("tr");

        const rateText = item.unitPrice === null
            ? "Rate not set"
            : formatMoney(item.unitPrice);

        const totalText = item.total === null
            ? "Unavailable"
            : formatMoney(item.total);

        const verification = item.verificationStatus
            ? item.verificationStatus.replaceAll("_", " ")
            : "No rate";

        const values = [
            item.name,
            `${Number(item.quantity).toLocaleString("en-PK")} ${item.unit}`,
            rateText,
            totalText,
            item.sourceName || "—",
            item.rateDate || "—",
            verification,
            item.total === null ? "Missing rate" : "Available"
        ];

        values.forEach((value, index) => {
            const cell = document.createElement("td");
            cell.textContent = value;

            if (index === 7) {
                const badge = document.createElement("span");
                badge.className = "badge " +
                    (item.total === null ? "warning" : "success");
                badge.textContent = value;
                cell.replaceChildren(badge);
            }

            row.appendChild(cell);
        });

        breakdownBody.appendChild(row);
    });

    const missingBox = document.getElementById("missingRates");

    if (estimate.missingRates.length > 0) {
        missingBox.textContent =
            "Missing rates for " + estimate.city + ": " +
            estimate.missingRates.join(", ") +
            ". Add these rates through Rate Management.";

        missingBox.className = "status warning";
    } else {
        missingBox.textContent =
            "All required material rates are available for " +
            estimate.city + ". This remains an approximate planning estimate.";

        missingBox.className = "status success";
    }

    if (!estimate.isComplete) {
        setStatus(
            "Estimate calculated, but some city-specific rates are missing. The total excludes those items.",
            "warning"
        );
    } else {
        setStatus(
            "Estimate calculated successfully using " + estimate.city + " rates.",
            "success"
        );
    }
}

async function calculateEstimate() {
    const coveredArea = Number(
        document.getElementById("coveredArea").value
    );

    const floors = Number(
        document.getElementById("floors").value
    );

    const constructionType =
        document.getElementById("constructionType").value;

    const city = citySelect.value;

    if (!Number.isFinite(coveredArea) ||
        coveredArea <= 0 ||
        coveredArea > 1000000) {
        setStatus(
            "Please enter a valid covered area greater than zero.",
            "warning"
        );
        return;
    }

    calculateBtn.disabled = true;
    calculateBtn.textContent = "CALCULATING...";

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                city,
                coveredArea,
                floors,
                constructionType
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Estimate calculation failed.");
        }

        lastCalculatedEstimate = data.estimate;
        renderEstimate(data.estimate);

    } catch (error) {
        setStatus(error.message, "warning");
    } finally {
        calculateBtn.disabled = false;
        calculateBtn.textContent = "CALCULATE ESTIMATE →";
    }
}

async function saveEstimate() {
    const projectId = projectSelect.value;

    if (!projectId) {
        setStatus("Please select a saved project first.", "warning");
        return;
    }

    if (!lastCalculatedEstimate) {
        setStatus("Please calculate an estimate before saving.", "warning");
        return;
    }

    saveEstimateBtn.disabled = true;
    saveEstimateBtn.textContent = "SAVING ESTIMATE...";

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json"
            },
            body: JSON.stringify({
                action: "save",
                projectId: Number(projectId),
                estimate: lastCalculatedEstimate
            })
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Could not save estimate.");
        }

        setStatus(
            `Estimate #${data.estimateId} saved successfully! Total: ${formatMoney(data.totalCost)}.`,
            "success"
        );

        saveEstimateBtn.textContent = "ESTIMATE SAVED ✓";

    } catch (error) {
        setStatus(error.message, "warning");
        saveEstimateBtn.textContent = "SAVE ESTIMATE TO PROJECT";
    } finally {
        saveEstimateBtn.disabled = false;
    }
}
function resetEstimator() {
    document.getElementById("coveredArea").value = "";
    document.getElementById("plotSize").value = "5 Marla";
    document.getElementById("floors").value = "1";
    document.getElementById("constructionType").value = "grey";

    citySelect.value = "Islamabad";

    results.hidden = true;
    breakdownBody.replaceChildren();

    loadProjects();
loadMaterials();
}

calculateBtn.addEventListener("click", calculateEstimate);
resetBtn.addEventListener("click", resetEstimator);
saveEstimateBtn.addEventListener("click", saveEstimate);
citySelect.addEventListener("change", loadMaterials);

loadProjects();
loadMaterials();