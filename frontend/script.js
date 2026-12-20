
const API_URL = "http://127.0.0.1:8000";

let allAssets = [];
let maintenanceRecords = [];

let categoryChart = null;
let statusChart = null;
let villageChart = null;

let assetMap = null;
let mapMarkers = [];

// ---------------- AUTHENTICATED API REQUESTS ----------------

async function apiFetch(url, options = {}) {
    const token = await window.VAISAuth.getAccessToken();

    if (!token) {
        window.dispatchEvent(new Event("vais:session-expired"));
        throw new Error("Your session has expired. Please log in again.");
    }

    const headers = {
        ...(options.headers || {}),
        "Authorization": `Bearer ${token}`
    };

    const response = await fetch(url, {
        ...options,
        headers
    });

    if (response.status === 401 || response.status === 403) {
        window.dispatchEvent(new Event("vais:session-expired"));
        throw new Error("Your session is not authorized. Please log in again.");
    }

    return response;
}

// ---------------- NAVIGATION ----------------

const navLinks = document.querySelectorAll(".sidebar nav a");
const sections = document.querySelectorAll(".page-section");

navLinks.forEach(link => {
    link.addEventListener("click", event => {
        event.preventDefault();

        navLinks.forEach(item => item.classList.remove("active"));
        link.classList.add("active");

        sections.forEach(section => section.classList.add("hidden"));

        const sectionName = link.dataset.section;
        document.getElementById(sectionName).classList.remove("hidden");

        if (["dashboard", "assets", "analytics", "map", "maintenance"].includes(sectionName)) {
            loadAssets();
        }

        if (sectionName === "map") {
            setTimeout(() => {
                initializeMap();
                if (assetMap) assetMap.invalidateSize();
            }, 150);
        }

        if (sectionName === "maintenance") {
            loadMaintenance();
        }

        if (sectionName === "reports") {
            updateReportSummary();
        }
    });
});

// ---------------- ASSETS ----------------

async function loadAssets() {
    try {
        const response = await apiFetch(`${API_URL}/assets`);

        if (!response.ok) {
            throw new Error("Failed to fetch assets");
        }

        allAssets = await response.json();

        updateDashboard();
        displayAssets(allAssets);
        populateMaintenanceAssets();

        if (assetMap) {
            updateMapMarkers();
        }

    } catch (error) {
        console.error(error);

        document.getElementById("recentAssets").textContent =
            "Unable to load assets. Check your backend connection.";
    }
}

function updateDashboard() {
    const total = allAssets.length;

    const active = allAssets.filter(
        asset => asset.status === "Active"
    ).length;

    const maintenance = allAssets.filter(
        asset => asset.status === "Under Maintenance"
    ).length;

    const villages = new Set(
        allAssets.map(asset =>
            (asset.village_name || "").trim().toLowerCase()
        ).filter(Boolean)
    );

    document.getElementById("totalAssets").textContent = total;
    document.getElementById("activeAssets").textContent = active;
    document.getElementById("maintenanceAssets").textContent = maintenance;
    document.getElementById("villageCount").textContent = villages.size;

    const recent = allAssets.slice(-5).reverse();

    document.getElementById("recentAssets").innerHTML =
        recent.length
            ? recent.map(asset => `
                <p>
                    <strong>${escapeHTML(asset.asset_name)}</strong>
                    - ${escapeHTML(asset.village_name)}
                    (${escapeHTML(asset.status)})
                </p>
            `).join("<hr>")
            : "No assets registered yet.";

    renderAnalytics();
}

function displayAssets(assets) {
    const tableBody = document.getElementById("assetTableBody");

    if (!assets.length) {
        tableBody.innerHTML =
            `<tr><td colspan="6">No assets found.</td></tr>`;
        return;
    }

    tableBody.innerHTML = assets.map(asset => `
        <tr>
            <td>${asset.id}</td>
            <td>${escapeHTML(asset.asset_name)}</td>
            <td>${escapeHTML(asset.category)}</td>
            <td>${escapeHTML(asset.village_name)}</td>
            <td>${escapeHTML(asset.status)}</td>
            <td>
                <button data-action="edit" data-id="${asset.id}">Edit</button>
                <button data-action="delete" data-id="${asset.id}">Delete</button>
            </td>
        </tr>
    `).join("");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// ---------------- ADD ASSET ----------------

document.getElementById("assetForm").addEventListener("submit", async event => {
    event.preventDefault();

    const latitude = document.getElementById("latitude").value;
    const longitude = document.getElementById("longitude").value;

    const asset = {
        asset_name: document.getElementById("assetName").value.trim(),
        category: document.getElementById("category").value,
        village_name: document.getElementById("villageName").value.trim(),
        location: document.getElementById("location").value.trim() || null,
        latitude: latitude === "" ? null : Number(latitude),
        longitude: longitude === "" ? null : Number(longitude),
        status: document.getElementById("status").value,
        description: document.getElementById("description").value.trim() || null
    };

    const message = document.getElementById("formMessage");

    try {
        const response = await apiFetch(`${API_URL}/assets`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(asset)
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.detail || "Save failed");
        }

        message.textContent = "Asset registered successfully!";
        message.style.color = "green";

        event.target.reset();
        await loadAssets();

    } catch (error) {
        message.textContent = error.message || "Unable to save asset.";
        message.style.color = "red";
        console.error(error);
    }
});

// ---------------- SEARCH ----------------

document.getElementById("searchAsset").addEventListener("input", event => {
    const query = event.target.value.toLowerCase();

    const filtered = allAssets.filter(asset =>
        (asset.asset_name || "").toLowerCase().includes(query) ||
        (asset.category || "").toLowerCase().includes(query) ||
        (asset.village_name || "").toLowerCase().includes(query)
    );

    displayAssets(filtered);
});

// ---------------- EDIT AND DELETE ASSETS ----------------

document.getElementById("assetTableBody").addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;

    const id = Number(button.dataset.id);
    const asset = allAssets.find(item => item.id === id);

    if (!asset) return;

    if (button.dataset.action === "delete") {
        if (!confirm(`Delete ${asset.asset_name}?`)) return;

        try {
            const response = await apiFetch(`${API_URL}/assets/${id}`, {
                method: "DELETE"
            });

            if (!response.ok) throw new Error("Delete failed");

            alert("Asset deleted successfully!");
            await loadAssets();

        } catch (error) {
            alert(error.message || "Unable to delete asset.");
            console.error(error);
        }
    }

    if (button.dataset.action === "edit") {
        const name = prompt("Asset Name:", asset.asset_name);
        if (name === null) return;

        const category = prompt("Category:", asset.category);
        if (category === null) return;

        const village = prompt("Village Name:", asset.village_name);
        if (village === null) return;

        const status = prompt("Status:", asset.status);
        if (status === null) return;

        if (!name.trim() || !category.trim() || !village.trim()) {
            alert("Required fields cannot be empty.");
            return;
        }

        const updatedAsset = {
            asset_name: name.trim(),
            category: category.trim(),
            village_name: village.trim(),
            location: asset.location,
            latitude: asset.latitude,
            longitude: asset.longitude,
            status: status.trim(),
            description: asset.description
        };

        try {
            const response = await apiFetch(`${API_URL}/assets/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(updatedAsset)
            });

            if (!response.ok) throw new Error("Update failed");

            alert("Asset updated successfully!");
            await loadAssets();

        } catch (error) {
            alert(error.message || "Unable to update asset.");
            console.error(error);
        }
    }
});

// ---------------- VILLAGE MAP ----------------

function initializeMap() {
    if (typeof L === "undefined") {
        document.getElementById("mapMessage").textContent =
            "Map library unavailable. Check your internet connection.";
        return;
    }

    if (!assetMap) {
        assetMap = L.map("assetMap").setView([16.3067, 80.4365], 9);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19
        }).addTo(assetMap);
    }

    updateMapMarkers();
}

function updateMapMarkers() {
    if (!assetMap) return;

    mapMarkers.forEach(marker => assetMap.removeLayer(marker));
    mapMarkers = [];

    const validAssets = allAssets.filter(asset => {
        const lat = Number(asset.latitude);
        const lng = Number(asset.longitude);

        return asset.latitude !== null &&
            asset.longitude !== null &&
            asset.latitude !== "" &&
            asset.longitude !== "" &&
            Number.isFinite(lat) &&
            Number.isFinite(lng) &&
            lat >= -90 && lat <= 90 &&
            lng >= -180 && lng <= 180;
    });

    const message = document.getElementById("mapMessage");

    if (!validAssets.length) {
        message.textContent =
            "No assets with valid geographical coordinates. Add latitude and longitude when registering assets.";
        return;
    }

    validAssets.forEach(asset => {
        const marker = L.marker([
            Number(asset.latitude),
            Number(asset.longitude)
        ]).addTo(assetMap);

        marker.bindPopup(`
            <strong>${escapeHTML(asset.asset_name)}</strong><br>
            Category: ${escapeHTML(asset.category)}<br>
            Village: ${escapeHTML(asset.village_name)}<br>
            Status: ${escapeHTML(asset.status)}
        `);

        mapMarkers.push(marker);
    });

    const group = L.featureGroup(mapMarkers);

    assetMap.fitBounds(group.getBounds(), {
        padding: [40, 40],
        maxZoom: 15
    });

    message.textContent =
        `${validAssets.length} assets displayed out of ${allAssets.length}.`;
}

// ---------------- MAINTENANCE ----------------

function populateMaintenanceAssets() {
    const select = document.getElementById("maintenanceAsset");
    const currentValue = select.value;

    select.innerHTML = `<option value="">Select an asset</option>`;

    allAssets.forEach(asset => {
        const option = document.createElement("option");
        option.value = asset.id;
        option.textContent =
            `${asset.asset_name} - ${asset.village_name}`;
        select.appendChild(option);
    });

    if (currentValue && allAssets.some(a => String(a.id) === currentValue)) {
        select.value = currentValue;
    }
}

async function loadMaintenance() {
    try {
        const response = await apiFetch(`${API_URL}/maintenance`);

        if (!response.ok) throw new Error("Failed to load maintenance");

        maintenanceRecords = await response.json();

        displayMaintenance();
        updateMaintenanceStats();

    } catch (error) {
        console.error(error);

        document.getElementById("maintenanceTableBody").innerHTML =
            `<tr><td colspan="8">Unable to load maintenance records.</td></tr>`;
    }
}

function displayMaintenance() {
    const tableBody = document.getElementById("maintenanceTableBody");

    if (!maintenanceRecords.length) {
        tableBody.innerHTML =
            `<tr><td colspan="8">No maintenance records found.</td></tr>`;
        return;
    }

    tableBody.innerHTML = maintenanceRecords.map(record => {
        const asset = record.assets || {};

        return `
            <tr>
                <td>${record.id}</td>
                <td>${escapeHTML(asset.asset_name || "Unknown")}</td>
                <td>${escapeHTML(record.issue)}</td>
                <td>${escapeHTML(asset.village_name || "Unknown")}</td>
                <td>${escapeHTML(record.reported_date || "-")}</td>
                <td>${escapeHTML(record.target_date || "-")}</td>
                <td>
                    <select data-action="status" data-id="${record.id}">
                        <option value="Pending" ${record.status === "Pending" ? "selected" : ""}>Pending</option>
                        <option value="In Progress" ${record.status === "In Progress" ? "selected" : ""}>In Progress</option>
                        <option value="Completed" ${record.status === "Completed" ? "selected" : ""}>Completed</option>
                    </select>
                </td>
                <td>
                    <button data-action="delete" data-id="${record.id}">Delete</button>
                </td>
            </tr>
        `;
    }).join("");
}

function updateMaintenanceStats() {
    document.getElementById("totalMaintenance").textContent =
        maintenanceRecords.length;

    document.getElementById("pendingMaintenance").textContent =
        maintenanceRecords.filter(r => r.status === "Pending").length;

    document.getElementById("progressMaintenance").textContent =
        maintenanceRecords.filter(r => r.status === "In Progress").length;

    document.getElementById("completedMaintenance").textContent =
        maintenanceRecords.filter(r => r.status === "Completed").length;
}

// ADD MAINTENANCE REQUEST

document.getElementById("maintenanceForm").addEventListener(
    "submit",
    async event => {
        event.preventDefault();

        const message = document.getElementById("maintenanceMessage");

        const record = {
            asset_id: Number(document.getElementById("maintenanceAsset").value),
            issue: document.getElementById("maintenanceIssue").value.trim(),
            description: document.getElementById("maintenanceDescription").value.trim() || null,
            target_date: document.getElementById("targetDate").value || null
        };

        try {
            const response = await apiFetch(`${API_URL}/maintenance`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(record)
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.detail || "Request failed");
            }

            message.textContent = "Maintenance request submitted successfully!";
            message.style.color = "green";

            event.target.reset();

            await loadMaintenance();

        } catch (error) {
            message.textContent = error.message || "Unable to submit request.";
            message.style.color = "red";
            console.error(error);
        }
    }
);

// UPDATE STATUS AND DELETE MAINTENANCE

document.getElementById("maintenanceTableBody").addEventListener(
    "change",
    async event => {
        const select = event.target.closest('select[data-action="status"]');
        if (!select) return;

        const id = Number(select.dataset.id);

        try {
            const response = await apiFetch(`${API_URL}/maintenance/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: select.value })
            });

            if (!response.ok) throw new Error("Status update failed");

            await loadMaintenance();

        } catch (error) {
            alert(error.message || "Unable to update maintenance status.");
            console.error(error);
            await loadMaintenance();
        }
    }
);

document.getElementById("maintenanceTableBody").addEventListener(
    "click",
    async event => {
        const button = event.target.closest('button[data-action="delete"]');
        if (!button) return;

        const id = Number(button.dataset.id);

        if (!confirm("Delete this maintenance record?")) return;

        try {
            const response = await apiFetch(`${API_URL}/maintenance/${id}`, {
                method: "DELETE"
            });

            if (!response.ok) throw new Error("Delete failed");

            await loadMaintenance();

        } catch (error) {
            alert(error.message || "Unable to delete maintenance record.");
            console.error(error);
        }
    }
);

// ---------------- ANALYTICS ----------------

function renderAnalytics() {
    const section = document.getElementById("analytics");

    if (section.classList.contains("hidden") || typeof Chart === "undefined") {
        return;
    }

    const categories = {};
    const statuses = {};
    const villages = {};

    allAssets.forEach(asset => {
        const category = asset.category || "Other";
        const status = asset.status || "Unknown";
        const village = asset.village_name || "Unknown";

        categories[category] = (categories[category] || 0) + 1;
        statuses[status] = (statuses[status] || 0) + 1;
        villages[village] = (villages[village] || 0) + 1;
    });

    if (categoryChart) categoryChart.destroy();
    if (statusChart) statusChart.destroy();
    if (villageChart) villageChart.destroy();

    categoryChart = new Chart(document.getElementById("categoryChart"), {
        type: "bar",
        data: {
            labels: Object.keys(categories),
            datasets: [{
                label: "Number of Assets",
                data: Object.values(categories),
                backgroundColor: "#315f85"
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    statusChart = new Chart(document.getElementById("statusChart"), {
        type: "doughnut",
        data: {
            labels: Object.keys(statuses),
            datasets: [{
                data: Object.values(statuses),
                backgroundColor: ["#2e8b57", "#e6a23c", "#d9534f"]
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });

    villageChart = new Chart(document.getElementById("villageChart"), {
        type: "bar",
        data: {
            labels: Object.keys(villages),
            datasets: [{
                label: "Number of Assets",
                data: Object.values(villages),
                backgroundColor: "#568caa"
            }]
        },
        options: { responsive: true, maintainAspectRatio: false }
    });
}

// ---------------- REPORTS ----------------

function updateReportSummary() {
    const total = allAssets.length;
    const active = allAssets.filter(a => a.status === "Active").length;
    const underMaintenance = allAssets.filter(
        a => a.status === "Under Maintenance"
    ).length;
    const inactive = allAssets.filter(a => a.status === "Inactive").length;

    const villageCount = new Set(
        allAssets.map(a => (a.village_name || "").trim().toLowerCase())
            .filter(Boolean)
    ).size;

    document.getElementById("reportSummary").innerHTML = `
        <p><strong>Total Assets:</strong> ${total}</p>
        <p><strong>Active:</strong> ${active}</p>
        <p><strong>Under Maintenance:</strong> ${underMaintenance}</p>
        <p><strong>Inactive:</strong> ${inactive}</p>
        <p><strong>Villages Covered:</strong> ${villageCount}</p>
        <p><strong>Maintenance Requests:</strong> ${maintenanceRecords.length}</p>
    `;
}

document.getElementById("refreshReports").addEventListener(
    "click",
    async () => {
        await loadAssets();
        await loadMaintenance();
        updateReportSummary();
    }
);

// ---------------- INITIAL AUTHENTICATED LOAD ----------------

// Do not request protected data until login.js confirms authentication.
window.addEventListener("vais:authenticated", async () => {
    await loadAssets();
});
