export function renderStats(stats, activeFilter, onFilterChange) {
    const container = document.getElementById("stats-bar");
    container.innerHTML = "";

    const items = [
        { key: "ALL", label: "Total", count: stats.total, className: "stat-total" },
        { key: "Correct", label: "Correctes", count: stats.valid, className: "stat-valid" },
        { key: "Modifie", label: "Modifiées", count: stats.modified, className: "stat-modified" },
        { key: "Anomalie", label: "Anomalies", count: stats.anomalies, className: "stat-anomaly" }
    ];

    items.forEach(item => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `stat-pill ${item.className}`;
        if (activeFilter === item.key) {
            btn.classList.add("active");
        }

        btn.textContent = `${item.label} : ${item.count}`;
        btn.addEventListener("click", () => onFilterChange(item.key));

        container.appendChild(btn);
    });
}

export function renderTable(headers, processedRows, selectedIndices) {
    const tableHead = document.getElementById("table-head");
    const tableBody = document.getElementById("table-body");
    tableHead.innerHTML = "";
    tableBody.innerHTML = "";

    const indices = selectedIndices && selectedIndices.length > 0
        ? selectedIndices
        : headers.map((_, i) => i);

    const headerRow = document.createElement("tr");
    const thStatus = document.createElement("th");
    thStatus.textContent = "Statut";
    headerRow.appendChild(thStatus);

    indices.forEach(idx => {
        const th = document.createElement("th");
        th.textContent = headers[idx];
        headerRow.appendChild(th);
    });
    tableHead.appendChild(headerRow);

    processedRows.forEach(row => {
        const tr = document.createElement("tr");
        tr.classList.add(row.status);

        const tdStatus = document.createElement("td");
        tdStatus.textContent = row.status;
        tr.appendChild(tdStatus);

        indices.forEach(idx => {
            const td = document.createElement("td");
            td.textContent = row.cells[idx];
            tr.appendChild(td);
        });
        tableBody.appendChild(tr);
    });
}