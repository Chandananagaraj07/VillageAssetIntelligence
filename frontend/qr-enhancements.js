
/* ==========================================
   VAIS - QR CODE GENERATION
   Unique QR code for every saved asset
========================================== */

(function () {
    "use strict";

    const QR_LIBRARY =
        "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js";

    let qrLibraryPromise = null;

    // Access the existing asset list from script.js
    function getAssets() {
        try {
            if (typeof allAssets !== "undefined") {
                return allAssets || [];
            }
        } catch (error) {
            console.warn("Could not access asset list:", error);
        }

        return window.allAssets || [];
    }

    // Load QR code library
    function loadQRCodeLibrary() {
        if (window.QRCode) return Promise.resolve();

        if (qrLibraryPromise) return qrLibraryPromise;

        qrLibraryPromise = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = QR_LIBRARY;

            script.onload = resolve;
            script.onerror = () => {
                qrLibraryPromise = null;
                reject(new Error("Could not load QR code library."));
            };

            document.head.appendChild(script);
        });

        return qrLibraryPromise;
    }

    // Add styles
    function addStyles() {
        if (document.getElementById("vais-qr-styles")) return;

        const style = document.createElement("style");
        style.id = "vais-qr-styles";

        style.textContent = `
            .vais-qr-button {
                background: #e8f0fe;
                color: #2457a7;
                border: 1px solid #c8d9f5;
                padding: 7px 12px;
                border-radius: 6px;
                cursor: pointer;
                font-size: 12px;
                font-weight: 600;
                white-space: nowrap;
            }

            .vais-qr-button:hover {
                background: #d8e6fc;
            }

            .vais-qr-modal {
                position: fixed;
                inset: 0;
                z-index: 100000;
                background: rgba(15, 23, 42, 0.65);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
            }

            .vais-qr-card {
                background: #fff;
                width: 100%;
                max-width: 430px;
                padding: 28px;
                border-radius: 14px;
                text-align: center;
                box-shadow: 0 15px 45px rgba(0,0,0,.2);
                position: relative;
            }

            .vais-qr-close {
                position: absolute;
                top: 12px;
                right: 16px;
                border: none;
                background: none;
                font-size: 25px;
                cursor: pointer;
                color: #64748b;
            }

            .vais-qr-card h2 {
                color: #183153;
                font-size: 21px;
                margin-bottom: 8px;
            }

            .vais-qr-subtitle {
                color: #64748b;
                font-size: 13px;
                margin-bottom: 18px;
            }

            .vais-qr-details {
                background: #f5f7fa;
                border-radius: 8px;
                padding: 12px;
                margin-bottom: 18px;
                text-align: left;
                font-size: 13px;
                line-height: 1.8;
                color: #334155;
            }

            #vaisQRCode {
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 270px;
                margin: 12px auto;
            }

            #vaisQRCode img,
            #vaisQRCode canvas {
                max-width: 100%;
                height: auto;
            }

            .vais-qr-actions {
                display: flex;
                gap: 10px;
                justify-content: center;
                margin-top: 18px;
                flex-wrap: wrap;
            }

            .vais-qr-actions button {
                border: none;
                border-radius: 7px;
                padding: 10px 15px;
                cursor: pointer;
                font-weight: 600;
            }

            .vais-qr-download {
                background: #176b45;
                color: white;
            }

            .vais-qr-print {
                background: #e8edf3;
                color: #263445;
            }

            .vais-qr-note {
                font-size: 11px;
                color: #94a3b8;
                margin-top: 15px;
            }

            @media print {
                body.vais-printing > * {
                    visibility: hidden !important;
                }

                body.vais-printing #vaisQRModal,
                body.vais-printing #vaisQRModal * {
                    visibility: visible !important;
                }

                body.vais-printing #vaisQRModal {
                    position: absolute;
                    inset: 0;
                    background: white;
                    padding: 0;
                }

                body.vais-printing .vais-qr-card {
                    box-shadow: none;
                    margin: 30px auto;
                }

                body.vais-printing .vais-qr-actions,
                body.vais-printing .vais-qr-close,
                body.vais-printing .vais-qr-note {
                    display: none !important;
                }
            }
        `;

        document.head.appendChild(style);
    }

    // Create QR modal
    function createModal() {
        if (document.getElementById("vaisQRModal")) return;

        const modal = document.createElement("div");
        modal.id = "vaisQRModal";
        modal.className = "vais-qr-modal";
        modal.style.display = "none";

        modal.innerHTML = `
            <div class="vais-qr-card">
                <button class="vais-qr-close" id="vaisQRClose"
                    aria-label="Close">&times;</button>

                <h2>Asset QR Code</h2>
                <p class="vais-qr-subtitle">
                    Village Asset Intelligence System
                </p>

                <div class="vais-qr-details" id="vaisQRDetails"></div>

                <div id="vaisQRCode"></div>

                <div class="vais-qr-actions">
                    <button class="vais-qr-download" id="vaisQRDownload">
                        Download PNG
                    </button>

                    <button class="vais-qr-print" id="vaisQRPrint">
                        Print QR Code
                    </button>
                </div>

                <p class="vais-qr-note">
                    Scan this code with a QR scanner to read the asset details.
                </p>
            </div>
        `;

        document.body.appendChild(modal);

        document.getElementById("vaisQRClose").onclick = closeModal;

        modal.addEventListener("click", function (event) {
            if (event.target === modal) closeModal();
        });

        document.getElementById("vaisQRPrint").onclick = function () {
            document.body.classList.add("vais-printing");
            window.print();
            document.body.classList.remove("vais-printing");
        };

        document.getElementById("vaisQRDownload").onclick =
            downloadQRCode;
    }

    function closeModal() {
        const modal = document.getElementById("vaisQRModal");

        if (modal) modal.style.display = "none";
    }

    // Show QR code for selected asset
    async function showQRCode(asset) {
        if (!asset || asset.id === undefined || asset.id === null) {
            alert("This asset does not have a valid database ID.");
            return;
        }

        try {
            await loadQRCodeLibrary();
        } catch (error) {
            alert("QR code library could not load. Check your internet connection.");
            return;
        }

        createModal();

        const assetName = asset.asset_name || asset.name || "Unnamed Asset";
        const category = asset.category || "Not specified";
        const village = asset.village_name || "Not specified";
        const location = asset.location || "Not specified";
        const status = asset.status || asset.condition || "Not specified";

        // The database ID makes the QR code unique to this asset.
        const qrData = {
            system: "Village Asset Intelligence System",
            asset_id: asset.id,
            asset_name: assetName,
            category: category,
            village_name: village,
            location: location,
            status: status
        };

        document.getElementById("vaisQRDetails").innerHTML = `
            <strong>Asset ID:</strong> ${escapeHTML(asset.id)}<br>
            <strong>Name:</strong> ${escapeHTML(assetName)}<br>
            <strong>Category:</strong> ${escapeHTML(category)}<br>
            <strong>Village:</strong> ${escapeHTML(village)}<br>
            <strong>Status:</strong> ${escapeHTML(status)}
        `;

        const qrContainer = document.getElementById("vaisQRCode");
        qrContainer.innerHTML = "";

        new QRCode(qrContainer, {
            text: JSON.stringify(qrData),
            width: 250,
            height: 250,
            colorDark: "#142d4e",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        const modal = document.getElementById("vaisQRModal");
        modal.dataset.assetId = asset.id;
        modal.dataset.assetName = assetName;
        modal.style.display = "flex";
    }

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#039;"
            }[char];
        });
    }

    // Download QR code as PNG
    function downloadQRCode() {
        const qrContainer = document.getElementById("vaisQRCode");
        const modal = document.getElementById("vaisQRModal");

        if (!qrContainer || !modal) return;

        const canvas = qrContainer.querySelector("canvas");
        const image = qrContainer.querySelector("img");

        let imageURL = "";

        if (canvas) {
            imageURL = canvas.toDataURL("image/png");
        } else if (image && image.src) {
            imageURL = image.src;
        }

        if (!imageURL) {
            alert("QR code is not ready yet. Please try again.");
            return;
        }

        const assetId = modal.dataset.assetId || "asset";
        const link = document.createElement("a");

        link.href = imageURL;
        link.download = `VAIS_Asset_${assetId}_QR.png`;

        document.body.appendChild(link);
        link.click();
        link.remove();
    }

    // Find the asset represented by a table row
    function findAssetForRow(row, assets) {
        const cells = Array.from(row.querySelectorAll("td"));
        const cellTexts = cells.map(cell => cell.textContent.trim());

        // Prefer an exact match with the database ID.
        const firstCell = cellTexts[0] || "";

        let asset = assets.find(item =>
            String(item.id) === firstCell
        );

        if (asset) return asset;

        // Otherwise match by the asset name.
        return assets.find(item => {
            const name = String(
                item.asset_name || item.name || ""
            ).trim();

            return name && cellTexts.includes(name);
        });
    }

    // Add QR column to the Manage Assets table
    function addQRButtons() {
        const tbody = document.getElementById("assetTableBody");

        if (!tbody) return;

        const table = tbody.closest("table");
        if (!table) return;

        const headerRow = table.querySelector("thead tr");

        if (headerRow && !headerRow.querySelector(".vais-qr-heading")) {
            const heading = document.createElement("th");
            heading.className = "vais-qr-heading";
            heading.textContent = "QR Code";
            headerRow.appendChild(heading);
        }

        const assets = getAssets();

        Array.from(tbody.querySelectorAll("tr")).forEach(row => {
            if (row.querySelector(".vais-qr-cell")) return;

            const asset = findAssetForRow(row, assets);

            if (!asset) return;

            const cell = document.createElement("td");
            cell.className = "vais-qr-cell";

            const button = document.createElement("button");
            button.className = "vais-qr-button";
            button.textContent = "Generate QR";

            button.addEventListener("click", function () {
                showQRCode(asset);
            });

            cell.appendChild(button);
            row.appendChild(cell);
        });
    }

    function initialize() {
        addStyles();
        createModal();

        const tbody = document.getElementById("assetTableBody");

        if (tbody) {
            const observer = new MutationObserver(addQRButtons);

            observer.observe(tbody, {
                childList: true,
                subtree: true
            });

            addQRButtons();
        } else {
            // Wait for the asset table to become available.
            const pageObserver = new MutationObserver(() => {
                const tableBody =
                    document.getElementById("assetTableBody");

                if (tableBody) {
                    pageObserver.disconnect();

                    const observer = new MutationObserver(addQRButtons);
                    observer.observe(tableBody, {
                        childList: true,
                        subtree: true
                    });

                    addQRButtons();
                }
            });

            pageObserver.observe(document.body, {
                childList: true,
                subtree: true
            });
        }

        // Refresh QR buttons after asset loading.
        document.addEventListener("vais:assets-updated", addQRButtons);

        console.log("VAIS QR Code feature initialized.");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize);
    } else {
        initialize();
    }

})();
