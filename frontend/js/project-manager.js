
(() => {
    "use strict";

    const API_URL = "../../backend/api/projects.php";

    let projects = [];

    const container = document.getElementById("projectList");

    const getValue = (project, ...keys) => {
        for (const key of keys) {
            if (
                project[key] !== undefined &&
                project[key] !== null &&
                project[key] !== ""
            ) {
                return project[key];
            }
        }
        return "Not provided";
    };

    const money = value => {
        const number = Number(String(value).replace(/[^0-9.]/g, ""));

        return Number.isFinite(number)
            ? "PKR " + number.toLocaleString("en-PK")
            : "PKR 0";
    };

    const escapeHTML = value =>
        String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);

    function addStyles() {
        if (document.getElementById("projectManagerStyles")) return;

        const style = document.createElement("style");

        style.id = "projectManagerStyles";

        style.textContent = `
            #projectList .pm-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                gap: 20px;
                width: 100%;
            }

            .pm-card {
                background: #14243a;
                border: 1px solid rgba(212,175,101,.25);
                border-radius: 18px;
                padding: 22px;
                color: #f5f2eb;
                box-shadow: 0 12px 35px rgba(0,0,0,.16);
                min-width: 0;
            }

            .pm-card-top {
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 10px;
                margin-bottom: 18px;
            }

            .pm-type {
                color: #e3c27e;
                background: rgba(212,175,101,.12);
                padding: 7px 11px;
                border-radius: 30px;
                font-size: 11px;
                text-transform: uppercase;
                letter-spacing: 1px;
            }

            .pm-card h3 {
                color: white;
                font-size: 19px;
                margin: 0 0 8px;
                overflow-wrap: anywhere;
            }

            .pm-location {
                color: #aebaca;
                font-size: 13px;
                margin-bottom: 20px;
            }

            .pm-budget {
                color: #e3c27e;
                font-size: 19px;
                font-weight: 700;
                margin: 12px 0 20px;
            }

            .pm-actions {
                display: flex;
                flex-wrap: wrap;
                gap: 8px;
                border-top: 1px solid rgba(255,255,255,.1);
                padding-top: 16px;
            }

            .pm-btn {
                border: 1px solid rgba(212,175,101,.35);
                background: transparent;
                color: #f5e5c2;
                padding: 9px 13px;
                border-radius: 8px;
                cursor: pointer;
                font-size: 12px;
            }

            .pm-btn:hover {
                background: rgba(212,175,101,.15);
            }

            .pm-btn.delete {
                color: #ff9b9b;
                border-color: rgba(255,100,100,.35);
            }

            .pm-empty {
                padding: 28px;
                border: 1px dashed rgba(212,175,101,.35);
                border-radius: 15px;
                color: #b9c3d0;
                text-align: center;
            }

            .pm-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 99999;
                background: rgba(3,9,18,.82);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 18px;
                overflow-y: auto;
            }

            .pm-modal {
                background: #14243a;
                color: #f5f2eb;
                border: 1px solid rgba(212,175,101,.4);
                border-radius: 18px;
                width: min(560px,100%);
                max-height: 90vh;
                overflow-y: auto;
                padding: 25px;
                box-shadow: 0 25px 80px rgba(0,0,0,.4);
            }

            .pm-modal h2 {
                color: #e3c27e;
                margin: 0 0 20px;
            }

            .pm-detail {
                padding: 12px 0;
                border-bottom: 1px solid rgba(255,255,255,.1);
                display: flex;
                justify-content: space-between;
                gap: 15px;
                flex-wrap: wrap;
            }

            .pm-detail span:first-child {
                color: #aebaca;
            }

            .pm-detail span:last-child {
                text-align: right;
                overflow-wrap: anywhere;
            }

            .pm-field {
                margin: 14px 0;
            }

            .pm-field label {
                display: block;
                color: #d9c69f;
                font-size: 13px;
                margin-bottom: 7px;
            }

            .pm-field input,
            .pm-field select {
                width: 100%;
                box-sizing: border-box;
                padding: 12px;
                border-radius: 8px;
                border: 1px solid rgba(212,175,101,.3);
                background: #0d1929;
                color: white;
                outline: none;
            }

            .pm-modal-actions {
                display: flex;
                justify-content: flex-end;
                flex-wrap: wrap;
                gap: 10px;
                margin-top: 22px;
            }

            .pm-designer-options {
                display: grid;
                grid-template-columns: repeat(2, minmax(0, 1fr));
                gap: 12px;
                margin-top: 20px;
            }

            .pm-designer-card {
                display: flex;
                flex-direction: column;
                gap: 7px;
                min-width: 0;
                padding: 16px;
                border: 1px solid rgba(212,175,101,.4);
                border-radius: 12px;
                background: linear-gradient(145deg, rgba(212,175,101,.14), rgba(13,25,41,.85));
                color: #f5e5c2;
                text-decoration: none;
                transition: border-color .2s, transform .2s, background .2s;
            }

            .pm-designer-card:hover {
                border-color: #e3c27e;
                background: linear-gradient(145deg, rgba(212,175,101,.22), rgba(13,25,41,.95));
                transform: translateY(-2px);
            }

            .pm-designer-card:focus-visible {
                outline: 2px solid #e3c27e;
                outline-offset: 3px;
            }

            .pm-designer-card strong {
                color: #e3c27e;
                font-size: 12px;
                letter-spacing: .5px;
            }

            .pm-designer-card small {
                color: #aebaca;
                font-size: 11px;
                line-height: 1.5;
            }

            .pm-primary {
                background: #d4af65;
                color: #14243a;
                border: 0;
                border-radius: 8px;
                padding: 11px 18px;
                font-weight: 700;
                cursor: pointer;
            }

            .pm-secondary {
                background: transparent;
                color: #eee;
                border: 1px solid #64748b;
                border-radius: 8px;
                padding: 11px 18px;
                cursor: pointer;
            }

            .pm-message {
                color: #e3c27e;
                font-size: 13px;
                margin-top: 12px;
            }

            @media(max-width:600px) {
                .pm-modal {
                    padding: 18px;
                }

                .pm-detail {
                    flex-direction: column;
                    gap: 5px;
                }

                .pm-detail span:last-child {
                    text-align: left;
                }

                .pm-designer-options {
                    grid-template-columns: 1fr;
                }
            }
        `;

        document.head.appendChild(style);
    }

    async function apiRequest(method, data = null) {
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

        const response = await fetch(API_URL, options);

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Request failed.");
        }

        return result;
    }

    function updateStats() {
        const count = document.getElementById("projectCount");
        const total = document.getElementById("totalBudget");

        if (count) {
            count.textContent = projects.length;
        }

        if (total) {
            const sum = projects.reduce((result, project) => {
                const amount = Number(
                    String(getValue(project, "budget"))
                        .replace(/[^0-9.]/g, "")
                );

                return result + (Number.isFinite(amount) ? amount : 0);
            }, 0);

            total.textContent = money(sum);
        }
    }

    function showMessage(message) {
        if (container) {
            container.innerHTML = `
                <div class="pm-empty">
                    ${escapeHTML(message)}
                </div>
            `;
        }
    }

    function renderProjects() {
        if (!container) return;

        updateStats();

        if (!projects.length) {
            container.innerHTML = `
                <div class="pm-empty">
                    <h3>No projects yet</h3>
                    <p>Create your first construction project to see it here.</p>
                    <a href="create-project.html" style="color:#e3c27e">
                        Create a project →
                    </a>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="pm-grid">
                ${projects.map(project => {
                    const id = Number(project.id);
                    const name = getValue(project, "projectName", "name");
                    const type = getValue(project, "projectType", "type");
                    const city = getValue(project, "city");
                    const society = getValue(project, "society");
                    const budget = getValue(project, "budget");

                    return `
                        <article class="pm-card">
                            <div class="pm-card-top">
                                <span class="pm-type">
                                    ${escapeHTML(type)}
                                </span>
                                <span style="color:#aebaca;font-size:12px">
                                    ID: ${id}
                                </span>
                            </div>

                            <h3>${escapeHTML(name)}</h3>

                            <div class="pm-location">
                                ${escapeHTML(city)} · ${escapeHTML(society)}
                            </div>

                            <div style="color:#aebaca;font-size:12px">
                                PROJECT BUDGET
                            </div>

                            <div class="pm-budget">
                                ${money(budget)}
                            </div>

                            <div class="pm-actions">
                                <button class="pm-btn"
                                    data-action="view" data-id="${id}">
                                    View
                                </button>

                                <button class="pm-btn"
                                    data-action="designer" data-id="${id}">
                                    3D Designer
                                </button>

                                <button class="pm-btn"
                                    data-action="edit" data-id="${id}">
                                    Edit
                                </button>

                                <button class="pm-btn delete"
                                    data-action="delete" data-id="${id}">
                                    Delete
                                </button>
                            </div>
                        </article>
                    `;
                }).join("")}
            </div>
        `;
    }

    async function loadProjects() {
        showMessage("Loading projects from database...");

        try {
            const result = await apiRequest("GET");

            projects = Array.isArray(result.projects)
                ? result.projects
                : [];

            renderProjects();

        } catch (error) {
            showMessage("Unable to load projects: " + error.message);
            updateStats();
        }
    }

    function closeModal() {
        document.getElementById("pmModal")?.remove();
    }

    function showModal(content) {
        closeModal();

        const backdrop = document.createElement("div");

        backdrop.className = "pm-modal-backdrop";
        backdrop.id = "pmModal";

        backdrop.innerHTML = `
            <section class="pm-modal">
                ${content}
            </section>
        `;

        backdrop.addEventListener("click", event => {
            if (event.target === backdrop) closeModal();
        });

        document.body.appendChild(backdrop);
    }

    function findProject(id) {
        return projects.find(project => Number(project.id) === Number(id));
    }

    function projectDesignerUrl(project, view) {
        const path = view === "interior"
            ? "../interior/interior.html"
            : "../construction-planner.html";
        const url = new URL(path, window.location.href);
        const values = {
            project_id: project.id,
            project_name: project.projectName || project.name,
            project_type: project.projectType || project.type,
            country: project.country,
            city: project.city,
            society: project.society,
            phase: project.phase,
            plot_number: project.plotNumber,
            plot_size: project.plotSize,
            plot_width: project.width,
            plot_depth: project.length,
            floors: project.floors
        };

        Object.entries(values).forEach(([key, value]) => {
            if (value !== undefined && value !== null && String(value).trim() !== "") {
                url.searchParams.set(key, String(value));
            }
        });

        return url.href;
    }

    function openDesigner(id) {
        const project = findProject(id);
        if (!project) return;

        window.location.assign(projectDesignerUrl(project, "exterior"));
    }

    function viewProject(id) {
        const project = findProject(id);
        if (!project) return;

        const labels = {
            id: "Project ID",
            projectName: "Project Name",
            projectType: "Project Type",
            country: "Country",
            city: "City",
            society: "Society",
            phase: "Phase / Block",
            plotNumber: "Plot Number",
            plotSize: "Plot Size",
            unit: "Area Unit",
            width: "Width (ft)",
            length: "Length (ft)",
            floors: "Floors",
            budget: "Budget (PKR)",
            startDate: "Expected Start Date",
            status: "Project Status",
            createdAt: "Created At"
        };

        const rows = Object.entries(project)
            .filter(([key, value]) =>
                value !== "" &&
                value !== null &&
                value !== undefined &&
                key !== "name" &&
                key !== "type"
            )
            .map(([key, value]) => `
                <div class="pm-detail">
                    <span>${escapeHTML(labels[key] || key)}</span>
                    <span>${escapeHTML(value)}</span>
                </div>
            `)
            .join("");

        showModal(`
            <h2>Project Details</h2>

            ${rows || "<p>No project details available.</p>"}

            <div class="pm-designer-options" aria-label="Project 3D design options">
                <a class="pm-designer-card"
                    href="${escapeHTML(projectDesignerUrl(project, "exterior"))}">
                    <strong>VIEW EXTERIOR 3D</strong>
                    <small>Open this project's saved exterior design.</small>
                </a>

                <a class="pm-designer-card"
                    href="${escapeHTML(projectDesignerUrl(project, "interior"))}">
                    <strong>VIEW INTERIOR 3D</strong>
                    <small>Open this project's interior design studio.</small>
                </a>
            </div>

            <div class="pm-modal-actions">
                <button class="pm-secondary" data-close>
                    Close
                </button>

                <button class="pm-primary" data-edit-id="${Number(id)}">
                    Edit Project
                </button>
            </div>
        `);
    }

    function numericPlotSize(value, unit) {
        let size = String(value ?? "").trim();

        if (unit && size.toLowerCase().endsWith(" " + unit.toLowerCase())) {
            size = size.slice(0, -(unit.length + 1)).trim();
        }

        return size;
    }

    function editProject(id) {
        const project = findProject(id);
        if (!project) return;

        const unit = project.unit || "Marla";

        const plotSize = numericPlotSize(project.plotSize, unit);

        showModal(`
            <h2>Edit Project</h2>

            <form id="pmEditForm">
                <div class="pm-field">
                    <label>Project Name</label>
                    <input name="projectName" required
                        value="${escapeHTML(project.projectName)}">
                </div>

                <div class="pm-field">
                    <label>Project Type</label>
                    <select name="projectType">
                        ${["Residential", "Commercial", "Industrial", "Infrastructure"].map(type => `
                            <option value="${type}"
                                ${project.projectType === type ? "selected" : ""}>
                                ${type}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="pm-field">
                    <label>Country</label>
                    <input name="country"
                        value="${escapeHTML(project.country || "Pakistan")}">
                </div>

                <div class="pm-field">
                    <label>City</label>
                    <input name="city"
                        value="${escapeHTML(project.city || "")}">
                </div>

                <div class="pm-field">
                    <label>Society / Area</label>
                    <input name="society"
                        value="${escapeHTML(project.society || "")}">
                </div>

                <div class="pm-field">
                    <label>Phase / Block</label>
                    <input name="phase"
                        value="${escapeHTML(project.phase || "")}">
                </div>

                <div class="pm-field">
                    <label>Plot Number</label>
                    <input name="plotNumber"
                        value="${escapeHTML(project.plotNumber || "")}">
                </div>

                <div class="pm-field">
                    <label>Plot Size</label>
                    <input name="plotSize" type="number" step="any"
                        value="${escapeHTML(plotSize)}">
                </div>

                <div class="pm-field">
                    <label>Measurement Unit</label>
                    <select name="unit">
                        ${["Marla", "Kanal", "Square Feet", "Square Yards"].map(item => `
                            <option value="${item}"
                                ${unit === item ? "selected" : ""}>
                                ${item}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="pm-field">
                    <label>Width (ft)</label>
                    <input name="width" type="number" step="any"
                        value="${escapeHTML(project.width || "")}">
                </div>

                <div class="pm-field">
                    <label>Length (ft)</label>
                    <input name="length" type="number" step="any"
                        value="${escapeHTML(project.length || "")}">
                </div>

                <div class="pm-field">
                    <label>Number of Floors</label>
                    <input name="floors" type="number" min="1" max="10"
                        required value="${escapeHTML(project.floors || 1)}">
                </div>

                <div class="pm-field">
                    <label>Budget (PKR)</label>
                    <input name="budget" type="number" min="0" step="any"
                        value="${escapeHTML(project.budget || "")}">
                </div>

                <div class="pm-field">
                    <label>Expected Start Date</label>
                    <input name="startDate" type="date"
                        value="${escapeHTML(project.startDate || "")}">
                </div>

                <p class="pm-message" id="pmEditMessage"></p>

                <div class="pm-modal-actions">
                    <button type="button" class="pm-secondary" data-close>
                        Cancel
                    </button>

                    <button type="submit" class="pm-primary">
                        Save Changes
                    </button>
                </div>
            </form>
        `);

        document.getElementById("pmEditForm")
            .addEventListener("submit", async event => {

                event.preventDefault();

                const form = event.currentTarget;
                const message = document.getElementById("pmEditMessage");
                const submitButton = form.querySelector('[type="submit"]');

                const formData = new FormData(form);
                const data = Object.fromEntries(formData.entries());

                data.id = Number(id);
                data.floors = Number(data.floors);

                if (
                    !data.projectName.trim() ||
                    !Number.isInteger(data.floors) ||
                    data.floors < 1 ||
                    data.floors > 10
                ) {
                    message.textContent = "Please enter a valid name and floors (1–10).";
                    return;
                }

                submitButton.disabled = true;
                submitButton.textContent = "Saving...";

                try {
                    const result = await apiRequest("PUT", data);

                    const index = projects.findIndex(
                        item => Number(item.id) === Number(id)
                    );

                    if (index !== -1) {
                        projects[index] = result.project;
                    }

                    closeModal();
                    renderProjects();

                } catch (error) {
                    message.textContent = error.message;
                    submitButton.disabled = false;
                    submitButton.textContent = "Save Changes";
                }
            });
    }

    function deleteProject(id) {
        const project = findProject(id);
        if (!project) return;

        showModal(`
            <h2>Delete Project?</h2>

            <p>
                Are you sure you want to delete
                <strong>${escapeHTML(project.projectName)}</strong>?
            </p>

            <p style="color:#ffaaaa;font-size:13px">
                This action cannot be undone.
            </p>

            <p class="pm-message" id="pmDeleteMessage"></p>

            <div class="pm-modal-actions">
                <button class="pm-secondary" data-close>
                    Cancel
                </button>

                <button class="pm-primary" id="pmConfirmDelete"
                    style="background:#b94a48;color:white">
                    Delete Project
                </button>
            </div>
        `);

        document.getElementById("pmConfirmDelete")
            .addEventListener("click", async () => {

                const button = document.getElementById("pmConfirmDelete");
                const message = document.getElementById("pmDeleteMessage");

                button.disabled = true;
                button.textContent = "Deleting...";

                try {
                    await apiRequest("DELETE", {
                        id: Number(id)
                    });

                    projects = projects.filter(
                        item => Number(item.id) !== Number(id)
                    );

                    closeModal();
                    renderProjects();

                } catch (error) {
                    message.textContent = error.message;
                    button.disabled = false;
                    button.textContent = "Delete Project";
                }
            });
    }

    document.addEventListener("click", event => {
        const button = event.target.closest("[data-action]");

        if (button) {
            const id = Number(button.dataset.id);
            const action = button.dataset.action;

            if (action === "view") viewProject(id);
            if (action === "designer") openDesigner(id);
            if (action === "edit") editProject(id);
            if (action === "delete") deleteProject(id);
        }

        if (event.target.closest("[data-close]")) {
            closeModal();
        }

        const editButton = event.target.closest("[data-edit-id]");

        if (editButton) {
            editProject(Number(editButton.dataset.editId));
        }
    });

    function init() {
        addStyles();
        loadProjects();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

})();
