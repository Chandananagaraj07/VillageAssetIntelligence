
(() => {
    "use strict";

    const getAssets = () =>
        typeof allAssets !== "undefined" && Array.isArray(allAssets)
            ? allAssets
            : [];

    const getMaintenance = () =>
        typeof maintenanceRecords !== "undefined" &&
        Array.isArray(maintenanceRecords)
            ? maintenanceRecords
            : [];

    const getValue = (obj, keys, fallback = "") => {
        for (const key of keys) {
            if (obj && obj[key] !== undefined && obj[key] !== null) {
                return obj[key];
            }
        }
        return fallback;
    };

    const formatDate = (value) => {
        if (!value) return "";
        const date = new Date(value);
        return Number.isNaN(date.getTime())
            ? String(value)
            : date.toLocaleDateString("en-IN");
    };

    const getMaintenanceStatus = (record) =>
        String(getValue(record, ["status", "maintenance_status"], "Pending"))
            .toLowerCase();

    const getSummary = () => {
        const assets = getAssets();
        const maintenance = getMaintenance();

        const active = assets.filter(a =>
            String(a.status || "").toLowerCase() === "active"
        ).length;

        const underMaintenance = assets.filter(a =>
            String(a.status || "").toLowerCase().includes("maintenance")
        ).length;

        const inactive = assets.filter(a =>
            String(a.status || "").toLowerCase() === "inactive"
        ).length;

        const villages = new Set(
            assets.map(a => a.village_name).filter(Boolean)
        ).size;

        const pending = maintenance.filter(r =>
            getMaintenanceStatus(r).includes("pending")
        ).length;

        const inProgress = maintenance.filter(r =>
            getMaintenanceStatus(r).includes("progress")
        ).length;

        const completed = maintenance.filter(r =>
            getMaintenanceStatus(r).includes("completed")
        ).length;

        return {
            total: assets.length,
            active,
            underMaintenance,
            inactive,
            villages,
            maintenanceTotal: maintenance.length,
            pending,
            inProgress,
            completed
        };
    };

    const escapeHTML = (value) =>
        String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);

    function showMessage(message, isError = false) {
        const element = document.getElementById("reportMessage");
        if (!element) return;

        element.textContent = message;
        element.style.color = isError ? "#dc2626" : "#16834a";
    }

    // --------------------------------
    // REPORT SUMMARY
    // --------------------------------

    function refreshReportSummary() {
        const container = document.getElementById("reportSummary");
        if (!container) return;

        const s = getSummary();

        container.innerHTML = `
            <div class="report-summary-grid">
                <div class="report-stat">
                    <span>Total Assets</span>
                    <strong>${s.total}</strong>
                </div>
                <div class="report-stat">
                    <span>Active Assets</span>
                    <strong>${s.active}</strong>
                </div>
                <div class="report-stat">
                    <span>Under Maintenance</span>
                    <strong>${s.underMaintenance}</strong>
                </div>
                <div class="report-stat">
                    <span>Inactive Assets</span>
                    <strong>${s.inactive}</strong>
                </div>
                <div class="report-stat">
                    <span>Villages Covered</span>
                    <strong>${s.villages}</strong>
                </div>
                <div class="report-stat">
                    <span>Maintenance Requests</span>
                    <strong>${s.maintenanceTotal}</strong>
                </div>
                <div class="report-stat">
                    <span>Pending Requests</span>
                    <strong>${s.pending}</strong>
                </div>
                <div class="report-stat">
                    <span>Completed Requests</span>
                    <strong>${s.completed}</strong>
                </div>
            </div>
        `;
    }

    // --------------------------------
    // EXCEL EXPORT
    // --------------------------------

    function exportExcel() {
        if (!window.XLSX) {
            showMessage("Excel library could not load. Check your internet connection.", true);
            return;
        }

        const assets = getAssets();
        const maintenance = getMaintenance();

        if (assets.length === 0 && maintenance.length === 0) {
            showMessage("No asset or maintenance data available to export.", true);
            return;
        }

        const assetRows = assets.map(a => ({
            "Asset ID": a.id,
            "Asset Name": a.asset_name,
            "Category": a.category,
            "Village": a.village_name,
            "Location": a.location,
            "Latitude": a.latitude,
            "Longitude": a.longitude,
            "Status": a.status,
            "Description": a.description,
            "Created Date": formatDate(a.created_at)
        }));

        const maintenanceRows = maintenance.map(m => ({
            "Maintenance ID": m.id,
            "Asset ID": getValue(m, ["asset_id"]),
            "Issue": getValue(m, [
                "issue",
                "issue_description",
                "maintenance_issue",
                "description"
            ]),
            "Village": getValue(m, ["village_name"]),
            "Reported Date": formatDate(getValue(m, [
                "reported_date",
                "reported_at",
                "created_at"
            ])),
            "Target Date": formatDate(getValue(m, [
                "target_date",
                "expected_completion_date"
            ])),
            "Status": getValue(m, ["status", "maintenance_status"], "Pending")
        }));

        const summary = getSummary();

        const summaryRows = [
            { "Report Metric": "Total Assets", "Value": summary.total },
            { "Report Metric": "Active Assets", "Value": summary.active },
            { "Report Metric": "Under Maintenance", "Value": summary.underMaintenance },
            { "Report Metric": "Inactive Assets", "Value": summary.inactive },
            { "Report Metric": "Villages Covered", "Value": summary.villages },
            { "Report Metric": "Total Maintenance Requests", "Value": summary.maintenanceTotal },
            { "Report Metric": "Pending Requests", "Value": summary.pending },
            { "Report Metric": "In Progress Requests", "Value": summary.inProgress },
            { "Report Metric": "Completed Requests", "Value": summary.completed },
            { "Report Metric": "Report Generated", "Value": new Date().toLocaleString("en-IN") }
        ];

        const workbook = XLSX.utils.book_new();

        const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
        const assetSheet = XLSX.utils.json_to_sheet(assetRows);
        const maintenanceSheet = XLSX.utils.json_to_sheet(maintenanceRows);

        XLSX.utils.book_append_sheet(workbook, summarySheet, "Summary");
        XLSX.utils.book_append_sheet(workbook, assetSheet, "Asset Inventory");
        XLSX.utils.book_append_sheet(workbook, maintenanceSheet, "Maintenance");

        XLSX.writeFile(
            workbook,
            "VAIS_Complete_Report.xlsx"
        );

        showMessage("Excel report downloaded successfully.");
    }

    // --------------------------------
    // PDF EXPORT
    // --------------------------------

    function exportPDF() {
        if (!window.jspdf || !window.jspdf.jsPDF) {
            showMessage("PDF library could not load. Check your internet connection.", true);
            return;
        }

        const assets = getAssets();
        const maintenance = getMaintenance();

        if (assets.length === 0 && maintenance.length === 0) {
            showMessage("No data available to generate the PDF report.", true);
            return;
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF();

        const summary = getSummary();

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        let y = 20;

        function addPageIfNeeded(requiredHeight = 10) {
            if (y + requiredHeight > pageHeight - 18) {
                pdf.addPage();
                y = 20;
            }
        }

        function addText(label, value) {
            addPageIfNeeded(10);
            pdf.setFont("helvetica", "bold");
            pdf.text(label, 15, y);

            pdf.setFont("helvetica", "normal");
            pdf.text(String(value), 75, y);

            y += 9;
        }

        function addSection(title) {
            addPageIfNeeded(18);
            y += 5;
            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(13);
            pdf.text(title, 15, y);
            y += 10;
            pdf.setFontSize(9);
        }

        function addRow(text) {
            const lines = pdf.splitTextToSize(
                String(text || "-"),
                pageWidth - 30
            );

            const height = lines.length * 5 + 3;
            addPageIfNeeded(height);

            pdf.setFont("helvetica", "normal");
            pdf.text(lines, 15, y);
            y += height;
        }

        // TITLE
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(19);
        pdf.text("VILLAGE ASSET INTELLIGENCE SYSTEM", 15, y);

        y += 10;

        pdf.setFontSize(12);
        pdf.text("Asset and Maintenance Report", 15, y);

        y += 8;

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(9);
        pdf.text(
            "Generated: " + new Date().toLocaleString("en-IN"),
            15,
            y
        );

        y += 12;

        // SUMMARY
        addSection("1. ASSET SUMMARY");

        addText("Total Assets:", summary.total);
        addText("Active Assets:", summary.active);
        addText("Under Maintenance:", summary.underMaintenance);
        addText("Inactive Assets:", summary.inactive);
        addText("Villages Covered:", summary.villages);

        // MAINTENANCE SUMMARY
        addSection("2. MAINTENANCE SUMMARY");

        addText("Total Requests:", summary.maintenanceTotal);
        addText("Pending:", summary.pending);
        addText("In Progress:", summary.inProgress);
        addText("Completed:", summary.completed);

        // ASSET INVENTORY
        addSection("3. ASSET INVENTORY");

        if (assets.length === 0) {
            addRow("No assets registered.");
        }

        assets.forEach((a, index) => {
            addPageIfNeeded(30);

            pdf.setFont("helvetica", "bold");
            addRow(`${index + 1}. ${a.asset_name || "Unnamed Asset"}`);

            addRow(
                `Category: ${a.category || "-"} | Village: ${a.village_name || "-"}`
            );

            addRow(
                `Status: ${a.status || "-"} | Location: ${a.location || "-"}`
            );

            addRow(
                `Coordinates: ${a.latitude ?? "-"}, ${a.longitude ?? "-"}`
            );

            y += 3;
        });

        // MAINTENANCE DETAILS
        addSection("4. MAINTENANCE RECORDS");

        if (maintenance.length === 0) {
            addRow("No maintenance records available.");
        }

        maintenance.forEach((m, index) => {
            addPageIfNeeded(25);

            const issue = getValue(m, [
                "issue",
                "issue_description",
                "maintenance_issue",
                "description"
            ], "Not specified");

            addRow(`${index + 1}. Maintenance ID: ${m.id ?? "-"}`);
            addRow(`Asset ID: ${m.asset_id ?? "-"}`);
            addRow(`Issue: ${issue}`);
            addRow(
                `Status: ${getValue(m, ["status", "maintenance_status"], "Pending")}`
            );
            addRow(
                `Reported: ${formatDate(getValue(m, [
                    "reported_date",
                    "reported_at",
                    "created_at"
                ])) || "-"} | Target: ${formatDate(getValue(m, [
                    "target_date",
                    "expected_completion_date"
                ])) || "-"}`
            );

            y += 3;
        });

        // FOOTER
        const totalPages = pdf.internal.getNumberOfPages();

        for (let page = 1; page <= totalPages; page++) {
            pdf.setPage(page);
            pdf.setFontSize(8);
            pdf.setFont("helvetica", "normal");

            pdf.text(
                "Village Asset Intelligence System | Page " +
                page + " of " + totalPages,
                15,
                pageHeight - 10
            );
        }

        pdf.save("VAIS_Complete_Report.pdf");

        showMessage("PDF report downloaded successfully.");
    }

    // --------------------------------
    // INITIALIZATION
    // --------------------------------

    function initializeReports() {
        const refreshButton = document.getElementById("refreshReports");
        const pdfButton = document.getElementById("downloadPDF");
        const excelButton = document.getElementById("downloadExcel");

        if (refreshButton) {
            refreshButton.addEventListener("click", refreshReportSummary);
        }

        if (pdfButton) {
            pdfButton.addEventListener("click", exportPDF);
        }

        if (excelButton) {
            excelButton.addEventListener("click", exportExcel);
        }

        const style = document.createElement("style");

        style.textContent = `
            .report-summary-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
                gap: 12px;
                margin-top: 20px;
            }

            .report-stat {
                background: #f5f7fb;
                border: 1px solid #e2e8f0;
                border-radius: 9px;
                padding: 17px;
            }

            .report-stat span {
                display: block;
                font-size: 13px;
                color: #64748b;
                margin-bottom: 9px;
            }

            .report-stat strong {
                font-size: 24px;
                color: #12345a;
            }
        `;

        document.head.appendChild(style);

        refreshReportSummary();

        document.addEventListener("vais:assets-updated", refreshReportSummary);
        document.addEventListener("vais:maintenance-updated", refreshReportSummary);

        document.addEventListener("vais:authenticated", () => {
            setTimeout(refreshReportSummary, 500);
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", initializeReports);
    } else {
        initializeReports();
    }

})();
