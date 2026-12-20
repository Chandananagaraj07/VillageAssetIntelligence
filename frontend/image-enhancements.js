
/* ==========================================
   VAIS - ASSET IMAGE UPLOAD
========================================== */

(function () {
    "use strict";

    const API_URL = "http://127.0.0.1:8000";

    function getAssets() {
        try {
            return typeof allAssets !== "undefined"
                ? allAssets
                : [];
        } catch {
            return [];
        }
    }

    function addStyles() {
        if (document.getElementById("vais-image-styles")) return;

        const style = document.createElement("style");
        style.id = "vais-image-styles";

        style.textContent = `
            .vais-asset-photo {
                width: 62px;
                height: 52px;
                object-fit: cover;
                border-radius: 7px;
                border: 1px solid #dce3eb;
                vertical-align: middle;
                margin-right: 8px;
                cursor: pointer;
            }

            .vais-no-photo {
                display: inline-flex;
                width: 62px;
                height: 52px;
                align-items: center;
                justify-content: center;
                background: #edf1f5;
                color: #718096;
                border-radius: 7px;
                font-size: 10px;
                margin-right: 8px;
                vertical-align: middle;
            }

            .vais-image-controls {
                display: flex;
                flex-wrap: wrap;
                gap: 6px;
                margin-top: 7px;
            }

            .vais-image-controls button {
                padding: 6px 9px;
                border: 0;
                border-radius: 5px;
                cursor: pointer;
                font-size: 11px;
                font-weight: 600;
            }

            .vais-upload-button {
                background: #e4efff;
                color: #2457a7;
            }

            .vais-remove-image {
                background: #fde8e8;
                color: #b42318;
            }

            .vais-image-file {
                display: none;
            }

            .vais-image-preview {
                position: fixed;
                inset: 0;
                z-index: 100001;
                background: rgba(0,0,0,.75);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
            }

            .vais-image-preview img {
                max-width: 90%;
                max-height: 85vh;
                object-fit: contain;
                background: white;
                border-radius: 10px;
                padding: 8px;
            }

            .vais-image-preview button {
                position: absolute;
                top: 20px;
                right: 25px;
                background: white;
                color: #263445;
                border: 0;
                border-radius: 50%;
                width: 38px;
                height: 38px;
                font-size: 24px;
                cursor: pointer;
            }
        `;

        document.head.appendChild(style);
    }

    function showPreview(url) {
        const overlay = document.createElement("div");
        overlay.className = "vais-image-preview";

        const image = document.createElement("img");
        image.src = url;
        image.alt = "Asset photograph";

        const close = document.createElement("button");
        close.textContent = "×";
        close.onclick = () => overlay.remove();

        overlay.addEventListener("click", event => {
            if (event.target === overlay) overlay.remove();
        });

        overlay.append(image, close);
        document.body.appendChild(overlay);
    }

    async function uploadImage(assetId, file) {
        if (!file) return;

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            alert("Please select a JPG, PNG or WEBP image.");
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            alert("Image size must be less than 5 MB.");
            return;
        }

        const formData = new FormData();
        formData.append("image", file);

        try {
            const token = await window.VAISAuth.getAccessToken();

            if (!token) {
                throw new Error("Please log in again.");
            }

            const response = await fetch(
                `${API_URL}/assets/${assetId}/image`,
                {
                    method: "POST",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    },
                    body: formData
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.detail || "Image upload failed.");
            }

            alert("Asset photograph uploaded successfully!");

            await loadAssets();

            document.dispatchEvent(
                new Event("vais:assets-updated")
            );

        } catch (error) {
            console.error("Image upload error:", error);
            alert(error.message || "Unable to upload image.");
        }
    }

    async function removeImage(assetId) {
        if (!confirm("Remove this asset photograph?")) return;

        try {
            const token = await window.VAISAuth.getAccessToken();

            if (!token) {
                throw new Error("Please log in again.");
            }

            const response = await fetch(
                `${API_URL}/assets/${assetId}/image`,
                {
                    method: "DELETE",
                    headers: {
                        "Authorization": `Bearer ${token}`
                    }
                }
            );

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.detail || "Image removal failed.");
            }

            alert("Asset photograph removed successfully!");

            await loadAssets();

            document.dispatchEvent(
                new Event("vais:assets-updated")
            );

        } catch (error) {
            console.error("Image removal error:", error);
            alert(error.message || "Unable to remove image.");
        }
    }

    function addImageControls() {
        const tbody = document.getElementById("assetTableBody");

        if (!tbody) return;

        const assets = getAssets();

        Array.from(tbody.querySelectorAll("tr")).forEach(row => {
            const idCell = row.cells[0];
            const nameCell = row.cells[1];
            const actionsCell = row.cells[5];

            if (!idCell || !nameCell || !actionsCell) return;

            const assetId = Number(idCell.textContent.trim());
            const asset = assets.find(item => Number(item.id) === assetId);

            if (!asset) return;

            // Add photograph preview once.
            if (!nameCell.querySelector(".vais-asset-photo, .vais-no-photo")) {
                if (asset.image_url) {
                    const image = document.createElement("img");
                    image.className = "vais-asset-photo";
                    image.src = asset.image_url;
                    image.alt = asset.asset_name || "Asset photograph";
                    image.title = "Click to view photograph";

                    image.addEventListener("click", () => {
                        showPreview(asset.image_url);
                    });

                    nameCell.prepend(image);
                } else {
                    const placeholder = document.createElement("span");
                    placeholder.className = "vais-no-photo";
                    placeholder.textContent = "No Photo";
                    nameCell.prepend(placeholder);
                }
            }

            // Avoid creating duplicate controls.
            if (actionsCell.querySelector(".vais-image-controls")) return;

            const controls = document.createElement("div");
            controls.className = "vais-image-controls";

            const fileInput = document.createElement("input");
            fileInput.type = "file";
            fileInput.accept = "image/jpeg,image/png,image/webp";
            fileInput.className = "vais-image-file";

            const uploadButton = document.createElement("button");
            uploadButton.type = "button";
            uploadButton.className = "vais-upload-button";
            uploadButton.textContent = asset.image_url
                ? "Replace Photo"
                : "Upload Photo";

            uploadButton.addEventListener("click", () => {
                fileInput.click();
            });

            fileInput.addEventListener("change", async () => {
                const file = fileInput.files[0];

                if (file) {
                    uploadButton.disabled = true;
                    uploadButton.textContent = "Uploading...";

                    await uploadImage(assetId, file);
                }

                fileInput.value = "";
                uploadButton.disabled = false;
                uploadButton.textContent = asset.image_url
                    ? "Replace Photo"
                    : "Upload Photo";
            });

            controls.append(fileInput, uploadButton);

            if (asset.image_url) {
                const removeButton = document.createElement("button");
                removeButton.type = "button";
                removeButton.className = "vais-remove-image";
                removeButton.textContent = "Remove Photo";

                removeButton.addEventListener("click", () => {
                    removeImage(assetId);
                });

                controls.appendChild(removeButton);
            }

            actionsCell.appendChild(controls);
        });
    }

    function initialize() {
        addStyles();

        const tbody = document.getElementById("assetTableBody");

        if (!tbody) {
            console.error("VAIS: Asset table not found.");
            return;
        }

        const observer = new MutationObserver(addImageControls);

        observer.observe(tbody, {
            childList: true,
            subtree: true
        });

        addImageControls();

        document.addEventListener(
            "vais:assets-updated",
            addImageControls
        );

        console.log("VAIS Asset Image Upload initialized.");
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialize);
    } else {
        initialize();
    }

})();
