
document.addEventListener("DOMContentLoaded", () => {
    const tableBody = document.getElementById("auditTableBody");
    const refreshButton = document.getElementById("refreshAudit");
    const searchInput = document.getElementById("auditSearch");
    const filterSelect = document.getElementById("auditFilter");

    if (!tableBody) return;

    let auditLogs = [];

    async function loadAuditHistory() {
        tableBody.innerHTML = `
            <tr><td colspan="5">Loading audit history...</td></tr>
        `;

        try {
            // Correct backend URL: port 8000
            const response = await apiFetch(
                "http://127.0.0.1:8000/audit-logs?limit=200"
            );

            if (!response.ok) {
                throw new Error(`Request failed: ${response.status}`);
            }

            const data = await response.json();

            auditLogs = Array.isArray(data)
                ? data
                : (data.logs || data.audit_logs || []);

            displayAuditHistory();

        } catch (error) {
            console.error("Audit history error:", error);

            tableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Unable to load audit history: ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    function displayAuditHistory() {
        const search = searchInput?.value.toLowerCase() || "";
        const selectedAction = filterSelect?.value || "all";

        const filteredLogs = auditLogs.filter(log => {
            const matchesSearch =
                String(log.asset_name || "").toLowerCase().includes(search) ||
                String(log.performed_by || "").toLowerCase().includes(search) ||
                String(log.action || "").toLowerCase().includes(search);

            const matchesAction =
                selectedAction === "all" ||
                log.action === selectedAction;

            return matchesSearch && matchesAction;
        });

        if (filteredLogs.length === 0) {
            tableBody.innerHTML = `
                <tr><td colspan="5">No audit records found.</td></tr>
            `;
            return;
        }

        tableBody.innerHTML = filteredLogs.map(log => {
            const date = log.performed_at
                ? new Date(log.performed_at).toLocaleString()
                : "Unknown";

            return `
                <tr>
                    <td>${escapeHTML(String(log.asset_name || "Unknown"))}</td>
                    <td>${escapeHTML(String(log.action || "Unknown"))}</td>
                    <td>${escapeHTML(String(log.performed_by || "Unknown"))}</td>
                    <td>${escapeHTML(date)}</td>
                    <td>
                        <button class="audit-details-btn"
                            data-audit-id="${escapeHTML(String(log.id))}">
                            View
                        </button>
                    </td>
                </tr>
            `;
        }).join("");

        tableBody.querySelectorAll(".audit-details-btn").forEach(button => {
            button.addEventListener("click", () => {
                const log = auditLogs.find(
                    item => String(item.id) === button.dataset.auditId
                );

                if (log) {
                    alert(
                        "Action: " + log.action +
                        "\nAsset: " + (log.asset_name || "Unknown") +
                        "\nPerformed by: " + (log.performed_by || "Unknown") +
                        "\n\nPrevious Data:\n" +
                        JSON.stringify(log.old_data, null, 2) +
                        "\n\nNew Data:\n" +
                        JSON.stringify(log.new_data, null, 2)
                    );
                }
            });
        });
    }

    refreshButton?.addEventListener("click", loadAuditHistory);
    searchInput?.addEventListener("input", displayAuditHistory);
    filterSelect?.addEventListener("change", displayAuditHistory);

    document.addEventListener("vais:authenticated", loadAuditHistory);
    loadAuditHistory();
});
