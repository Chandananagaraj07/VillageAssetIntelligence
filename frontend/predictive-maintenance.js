
/* ==========================================
   VAIS - AI PREDICTIVE MAINTENANCE
   Explainable rule-based risk assessment
========================================== */

(function () {
    "use strict";

    const HIGH_RISK_LIMIT = 60;
    const MEDIUM_RISK_LIMIT = 30;

    function getAssets() {
        return typeof allAssets !== "undefined" && Array.isArray(allAssets)
            ? allAssets
            : [];
    }

    function getMaintenanceRecords() {
        return typeof maintenanceRecords !== "undefined" &&
            Array.isArray(maintenanceRecords)
            ? maintenanceRecords
            : [];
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

    function analyseAsset(asset, records) {
        let score = 5;
        const reasons = [];

        const status = String(asset.status || "").toLowerCase();

        const relatedRecords = records.filter(record =>
            String(record.asset_id) === String(asset.id)
        );

        const pendingRecords = relatedRecords.filter(record =>
            String(record.status || "").toLowerCase() === "pending"
        );

        const progressRecords = relatedRecords.filter(record =>
            String(record.status || "").toLowerCase() === "in progress"
        );

        if (status === "inactive") {
            score += 70;
            reasons.push("Asset is inactive");
        } else if (status === "under maintenance") {
            score += 40;
            reasons.push("Asset is under maintenance");
        }

        if (pendingRecords.length > 0) {
            score += Math.min(pendingRecords.length * 15, 30);
            reasons.push(`${pendingRecords.length} pending maintenance request(s)`);
        }

        if (progressRecords.length > 0) {
            score += Math.min(progressRecords.length * 8, 16);
            reasons.push(`${progressRecords.length} maintenance task(s) in progress`);
        }

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const overdueRecords = pendingRecords.filter(record => {
            if (!record.target_date) return false;

            const targetDate = new Date(record.target_date);
            if (Number.isNaN(targetDate.getTime())) return false;

            targetDate.setHours(0, 0, 0, 0);
            return targetDate < today;
        });

        if (overdueRecords.length > 0) {
            score += 20;
            reasons.push("Maintenance target date overdue");
        }

        score = Math.min(score, 100);

        let level;
        let recommendation;

        if (score >= HIGH_RISK_LIMIT) {
            level = "High";
            recommendation = "Inspect asset immediately and prioritise repairs.";
        } else if (score >= MEDIUM_RISK_LIMIT) {
            level = "Medium";
            recommendation = "Schedule an inspection and monitor condition.";
        } else {
            level = "Low";
            recommendation = "Continue routine inspection and maintenance.";
        }

        if (reasons.length === 0) {
            reasons.push("No recorded maintenance concerns");
        }

        return {
            id: asset.id,
            name: asset.asset_name,
            village: asset.village_name,
            status: asset.status || "Unknown",
            score,
            level,
            recommendation,
            reasons
        };
    }

    function renderPredictions() {
        const assets = getAssets();
        const records = getMaintenanceRecords();

        const tableBody = document.getElementById("predictionTableBody");
        const highRiskContainer = document.getElementById("highRiskAssets");
        const message = document.getElementById("predictionMessage");

        if (!tableBody || !highRiskContainer) return;

        if (assets.length === 0) {
            tableBody.innerHTML = `
                <tr>
                    <td colspan="6">No assets available for analysis.</td>
                </tr>
            `;

            highRiskContainer.innerHTML =
                "<p>No assets are currently available.</p>";

            updateNumber("predictionTotal", 0);
            updateNumber("predictionHigh", 0);
            updateNumber("predictionMedium", 0);
            updateNumber("predictionLow", 0);

            if (message) message.textContent = "Add assets to begin analysis.";
            return;
        }

        const results = assets.map(asset =>
            analyseAsset(asset, records)
        );

        results.sort((a, b) => b.score - a.score);

        const high = results.filter(item => item.level === "High");
        const medium = results.filter(item => item.level === "Medium");
        const low = results.filter(item => item.level === "Low");

        updateNumber("predictionTotal", results.length);
        updateNumber("predictionHigh", high.length);
        updateNumber("predictionMedium", medium.length);
        updateNumber("predictionLow", low.length);

        tableBody.innerHTML = results.map(item => `
            <tr>
                <td>
                    <strong>${escapeHTML(item.name)}</strong>
                    <br>
                    <small>ID: ${escapeHTML(item.id)}</small>
                </td>
                <td>${escapeHTML(item.village)}</td>
                <td>${escapeHTML(item.status)}</td>
                <td><strong>${item.score}/100</strong></td>
                <td>
                    <span class="risk-badge risk-${item.level.toLowerCase()}">
                        ${item.level} Risk
                    </span>
                </td>
                <td>
                    ${escapeHTML(item.recommendation)}
                    <br>
                    <small>${escapeHTML(item.reasons.join(" • "))}</small>
                </td>
            </tr>
        `).join("");

        if (high.length === 0) {
            highRiskContainer.innerHTML = `
                <p>No high-risk assets identified in the current records.</p>
            `;
        } else {
            highRiskContainer.innerHTML = high.map(item => `
                <div style="
                    padding: 14px;
                    margin: 10px 0;
                    border: 1px solid #fecaca;
                    border-left: 4px solid #dc2626;
                    border-radius: 8px;
                    background: #fffafa;
                ">
                    <strong>${escapeHTML(item.name)}</strong>
                    <span class="risk-badge risk-high">High Risk</span>
                    <p style="margin-top: 7px;">
                        Village: ${escapeHTML(item.village)}
                    </p>
                    <p style="margin-top: 5px;">
                        Risk Score: ${item.score}/100
                    </p>
                    <p style="margin-top: 5px;">
                        ${escapeHTML(item.recommendation)}
                    </p>
                </div>
            `).join("");
        }

        if (message) {
            message.textContent =
                `Analysis completed: ${results.length} assets evaluated.`;
        }
    }

    function updateNumber(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    }

    function initialisePredictions() {
        const button = document.getElementById("runPredictionButton");

        if (button) {
            button.addEventListener("click", renderPredictions);
        }

        document.querySelectorAll('.sidebar nav a[data-section="predictions"]')
            .forEach(link => {
                link.addEventListener("click", () => {
                    renderPredictions();
                });
            });

        window.addEventListener("vais:assets-updated", renderPredictions);
        window.addEventListener("vais:maintenance-updated", renderPredictions);

        renderPredictions();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initialisePredictions);
    } else {
        initialisePredictions();
    }

})();
