
/* ==========================================
   VAIS - COMPLETE GIS MAP
   Marker Clustering + Satellite + Boundaries
   ========================================== */

let gisClusterGroup = null;
let gisPluginReady = false;
let streetLayer = null;
let satelliteLayer = null;
let gisBoundaryLayer = null;

// Load MarkerCluster plugin
function loadMarkerClusterPlugin() {
    return new Promise((resolve, reject) => {
        if (window.L && L.markerClusterGroup) {
            gisPluginReady = true;
            resolve();
            return;
        }

        [
            "https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.css",
            "https://unpkg.com/leaflet.markercluster@1.5.3/dist/MarkerCluster.Default.css"
        ].forEach(url => {
            const link = document.createElement("link");
            link.rel = "stylesheet";
            link.href = url;
            document.head.appendChild(link);
        });

        const script = document.createElement("script");
        script.src = "https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js";

        script.onload = () => {
            gisPluginReady = true;
            resolve();
        };

        script.onerror = () => reject(
            new Error("Marker clustering plugin could not load.")
        );

        document.head.appendChild(script);
    });
}

// Safely display text in popups
function escapeMapHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function getMapStatusColor(status) {
    if (status === "Active") return "#16a36a";
    if (status === "Under Maintenance") return "#e5a12b";
    if (status === "Inactive") return "#dc4b4b";
    return "#64748b";
}

// Base map layers
function createBaseMapLayers() {
    streetLayer = L.tileLayer(
        "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
        {
            attribution: "&copy; OpenStreetMap contributors",
            maxZoom: 19
        }
    );

    satelliteLayer = L.tileLayer(
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
        {
            attribution: "Tiles &copy; Esri and its imagery contributors",
            maxZoom: 19
        }
    );
}

// Validate coordinates
function getValidMapAssets() {
    return allAssets.filter(asset => {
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
}

// Category dropdown
function populateMapCategories() {
    const select = document.getElementById("mapCategory");
    if (!select) return;

    const selected = select.value;

    const categories = [
        ...new Set(
            allAssets.map(asset => asset.category).filter(Boolean)
        )
    ].sort();

    select.innerHTML = '<option value="">All Categories</option>';

    categories.forEach(category => {
        const option = document.createElement("option");
        option.value = category;
        option.textContent = category;
        select.appendChild(option);
    });

    select.value = selected;
}

// Search and filter
function getFilteredMapAssets() {
    const search = document.getElementById("mapSearch")
        .value.trim().toLowerCase();

    const category = document.getElementById("mapCategory").value;
    const status = document.getElementById("mapStatus").value;

    return getValidMapAssets().filter(asset => {
        const matchesSearch =
            (asset.asset_name || "").toLowerCase().includes(search) ||
            (asset.village_name || "").toLowerCase().includes(search) ||
            (asset.location || "").toLowerCase().includes(search);

        return matchesSearch &&
            (!category || asset.category === category) &&
            (!status || asset.status === status);
    });
}

// Asset marker icon
function createAssetMarkerIcon(status) {
    const color = getMapStatusColor(status);

    return L.divIcon({
        className: "vais-asset-marker",
        html: `
            <div style="
                width:18px;height:18px;border-radius:50%;
                background:${color};border:3px solid white;
                box-shadow:0 2px 7px rgba(0,0,0,.35);
            "></div>
        `,
        iconSize: [18, 18],
        iconAnchor: [9, 9]
    });
}

// Cluster icon
function createClusterIcon(cluster) {
    const count = cluster.getChildCount();
    const size = count >= 50 ? 56 : count >= 10 ? 48 : 42;

    return L.divIcon({
        html: `
            <div style="
                width:${size}px;height:${size}px;border-radius:50%;
                background:#173f68;color:white;
                border:4px solid #a9c9e8;
                display:flex;align-items:center;justify-content:center;
                font-size:14px;font-weight:700;
                box-shadow:0 3px 10px rgba(0,0,0,.25);
            ">${count}</div>
        `,
        className: "vais-cluster-icon",
        iconSize: [size, size]
    });
}

/* ==========================================
   VILLAGE BOUNDARY UPLOAD
   ========================================== */

function createBoundaryControls() {
    if (document.getElementById("boundaryUploadPanel")) return;

    const mapElement = document.getElementById("assetMap");
    const panel = mapElement?.parentElement;

    if (!panel) return;

    const controls = document.createElement("div");
    controls.id = "boundaryUploadPanel";

    controls.style.cssText = `
        margin:16px 0;
        padding:16px;
        border:1px solid #d8dee8;
        border-radius:10px;
        background:#f8fafc;
    `;

    controls.innerHTML = `
        <h3 style="margin:0 0 8px;color:#173f68">
            Village Boundary Management
        </h3>

        <p style="font-size:13px;color:#64748b;margin-bottom:12px">
            Upload an official village boundary file in GeoJSON format.
        </p>

        <input
            type="file"
            id="boundaryFile"
            accept=".geojson,.json,application/geo+json,application/json"
            style="display:block;margin-bottom:12px;max-width:100%"
        >

        <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" id="showBoundaryButton"
                style="padding:9px 14px;background:#173f68;color:white;border:0;border-radius:6px;cursor:pointer">
                Display Boundary
            </button>

            <button type="button" id="removeBoundaryButton"
                style="padding:9px 14px;background:#e8edf4;color:#263445;border:0;border-radius:6px;cursor:pointer">
                Remove Boundary
            </button>
        </div>

        <p id="boundaryMessage"
            role="status"
            style="font-size:13px;margin-top:12px;color:#526174">
            No boundary file uploaded.
        </p>
    `;

    mapElement.insertAdjacentElement("beforebegin", controls);

    document.getElementById("showBoundaryButton")
        .addEventListener("click", uploadVillageBoundary);

    document.getElementById("removeBoundaryButton")
        .addEventListener("click", removeVillageBoundary);
}

function getBoundaryName(properties) {
    const possibleNames = [
        "village_name",
        "Village_Name",
        "village",
        "VILLAGE",
        "name",
        "NAME",
        "Name",
        "gram_panchayat",
        "GP_NAME"
    ];

    for (const key of possibleNames) {
        if (properties && properties[key]) {
            return String(properties[key]);
        }
    }

    return "Village boundary";
}

async function uploadVillageBoundary() {
    const input = document.getElementById("boundaryFile");
    const message = document.getElementById("boundaryMessage");

    const file = input.files[0];

    if (!file) {
        message.textContent = "Please select a GeoJSON file first.";
        return;
    }

    try {
        const text = await file.text();
        const geojson = JSON.parse(text);

        if (
            !geojson ||
            !["FeatureCollection", "Feature"].includes(geojson.type)
        ) {
            throw new Error("File must contain a GeoJSON Feature or FeatureCollection.");
        }

        removeVillageBoundary(false);

        gisBoundaryLayer = L.geoJSON(geojson, {
            style: {
                color: "#087f8c",
                weight: 3,
                opacity: 0.9,
                fillColor: "#16a6a0",
                fillOpacity: 0.16
            },

            onEachFeature: (feature, layer) => {
                const name = getBoundaryName(feature.properties);

                layer.bindPopup(`
                    <div style="font-family:Arial">
                        <h3 style="color:#087f8c">
                            ${escapeMapHTML(name)}
                        </h3>
                        <p>Village boundary</p>
                    </div>
                `);

                layer.bindTooltip(name);
            }
        }).addTo(assetMap);

        const bounds = gisBoundaryLayer.getBounds();

        if (!bounds.isValid()) {
            removeVillageBoundary(false);
            throw new Error("The GeoJSON file has no valid geographical boundary.");
        }

        assetMap.fitBounds(bounds, { padding: [35, 35] });

        const featureCount = geojson.type === "FeatureCollection"
            ? geojson.features.length
            : 1;

        message.textContent =
            `Successfully displayed ${featureCount} boundary feature(s) from ${file.name}.`;

    } catch (error) {
        console.error("Boundary upload error:", error);
        message.textContent = "Could not display boundary: " + error.message;
    }
}

function removeVillageBoundary(showMessage = true) {
    if (gisBoundaryLayer && assetMap) {
        assetMap.removeLayer(gisBoundaryLayer);
    }

    gisBoundaryLayer = null;

    if (showMessage) {
        const message = document.getElementById("boundaryMessage");
        if (message) message.textContent = "Village boundary removed.";
    }
}

/* ==========================================
   MAP INITIALIZATION
   ========================================== */

window.initializeMap = async function () {
    const message = document.getElementById("mapMessage");

    try {
        await loadMarkerClusterPlugin();

        if (!assetMap) {
            assetMap = L.map("assetMap").setView([13.944, 76.617], 11);

            createBaseMapLayers();
            streetLayer.addTo(assetMap);

            L.control.layers({
                "Street View": streetLayer,
                "Satellite View": satelliteLayer
            }).addTo(assetMap);

            L.control.scale().addTo(assetMap);
        }

        if (!gisClusterGroup) {
            gisClusterGroup = L.markerClusterGroup({
                showCoverageOnHover: false,
                spiderfyOnMaxZoom: true,
                zoomToBoundsOnClick: true,
                maxClusterRadius: 55,
                iconCreateFunction: createClusterIcon
            });

            assetMap.addLayer(gisClusterGroup);
        }

        createBoundaryControls();
        populateMapCategories();

        setTimeout(() => {
            assetMap.invalidateSize();
            updateMapMarkers();
        }, 200);

    } catch (error) {
        console.error("GIS map error:", error);

        if (message) {
            message.textContent =
                "Map could not load. Check your internet connection and refresh.";
        }
    }
};

// Update markers
window.updateMapMarkers = function () {
    if (!assetMap || !gisPluginReady || !gisClusterGroup) return;

    gisClusterGroup.clearLayers();
    populateMapCategories();

    const validAssets = getValidMapAssets();
    const filteredAssets = getFilteredMapAssets();

    filteredAssets.forEach(asset => {
        const marker = L.marker(
            [Number(asset.latitude), Number(asset.longitude)],
            { icon: createAssetMarkerIcon(asset.status) }
        );

        marker.bindPopup(`
            <div style="min-width:190px;font-family:Arial">
                <h3 style="color:#173f68">
                    ${escapeMapHTML(asset.asset_name)}
                </h3>
                <hr>
                <p><strong>Category:</strong>
                    ${escapeMapHTML(asset.category)}</p>
                <p><strong>Village:</strong>
                    ${escapeMapHTML(asset.village_name)}</p>
                <p><strong>Location:</strong>
                    ${escapeMapHTML(asset.location || "Not specified")}</p>
                <p><strong>Status:</strong>
                    ${escapeMapHTML(asset.status)}</p>
                <p><strong>Asset ID:</strong>
                    ${escapeMapHTML(asset.id)}</p>
            </div>
        `);

        gisClusterGroup.addLayer(marker);
    });

    const message = document.getElementById("mapMessage");

    if (message) {
        message.textContent =
            `${filteredAssets.length} assets displayed | ` +
            `${validAssets.length} mapped assets | ` +
            `${allAssets.length - validAssets.length} without valid coordinates`;
    }
};

// Zoom to filtered assets
function fitMapToAllAssets() {
    if (!assetMap || !gisClusterGroup) return;

    const bounds = gisClusterGroup.getBounds();

    if (bounds.isValid()) {
        assetMap.fitBounds(bounds, {
            padding: [40, 40],
            maxZoom: 16
        });
    } else {
        document.getElementById("mapMessage").textContent =
            "No matching assets with valid coordinates.";
    }
}

// Existing map filters
document.getElementById("mapSearch").addEventListener(
    "input", updateMapMarkers
);

document.getElementById("mapCategory").addEventListener(
    "change", updateMapMarkers
);

document.getElementById("mapStatus").addEventListener(
    "change", updateMapMarkers
);

document.getElementById("mapFitAll").addEventListener(
    "click", fitMapToAllAssets
);

document.getElementById("mapResetFilters").addEventListener(
    "click", () => {
        document.getElementById("mapSearch").value = "";
        document.getElementById("mapCategory").value = "";
        document.getElementById("mapStatus").value = "";

        updateMapMarkers();
        fitMapToAllAssets();
    }
);
