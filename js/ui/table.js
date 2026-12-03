const STATUS_LABELS = {
    Correct: "Correct",
    Modifie: "Modifié",
    Anomalie: "Anomalie"
};

export const PREVIEW_PAGE_SIZE = 200;

export function clearTableView() {
    document.getElementById("stats-bar").innerHTML = "";
    document.getElementById("table-head").innerHTML = "";
    document.getElementById("table-body").innerHTML = "";
    const pagination = document.getElementById("table-pagination");
    pagination.innerHTML = "";
    pagination.hidden = true;
}

export function renderStats(stats, activeFilter, onFilterChange) {
    const container = document.getElementById("stats-bar");
    container.innerHTML = "";

    const items = [
        { key: "ALL", label: "Total", count: stats.total, className: "stat-total" },
        { key: "Correct", label: "Correctes", count: stats.valid, className: "stat-valid" },
        { key: "Modifie", label: "Modifiées", count: stats.modified, className: "stat-modified" },
        { key: "Anomalie", label: "Anomalies", count: stats.anomalies, className: "stat-anomaly" }
    ];

    const fragment = document.createDocumentFragment();
    items.forEach(item => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `stat-pill ${item.className}`;
        if (activeFilter === item.key) {
            btn.classList.add("active");
        }

        btn.textContent = `${item.label} : ${item.count}`;
        btn.addEventListener("click", () => onFilterChange(item.key));

        fragment.appendChild(btn);
    });

    container.appendChild(fragment);
}

export function renderTable(headers, processedRows, selectedIndices, options = {}) {
    const tableHead = document.getElementById("table-head");
    const tableBody = document.getElementById("table-body");
    const pagination = document.getElementById("table-pagination");
    tableHead.innerHTML = "";
    tableBody.innerHTML = "";
    pagination.innerHTML = "";
    pagination.hidden = true;

    const indices = Array.isArray(selectedIndices)
        ? selectedIndices
        : headers.map((_, i) => i);

    if (indices.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.className = "table-empty-cell";
        td.textContent = "Aucune colonne sélectionnée ou compatible avec ce format d'export.";
        tr.appendChild(td);
        tableBody.appendChild(tr);
        return;
    }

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

    if (processedRows.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = indices.length + 1;
        td.className = "table-empty-cell";
        td.textContent = "Aucune ligne à afficher pour ce filtre.";
        tr.appendChild(td);
        tableBody.appendChild(tr);
        return;
    }

    const visibleLimit = options.visibleLimit ?? PREVIEW_PAGE_SIZE;
    const slice = processedRows.slice(0, visibleLimit);

    const bodyFragment = document.createDocumentFragment();
    slice.forEach(row => {
        const tr = document.createElement("tr");
        tr.classList.add(row.status);

        const tdStatus = document.createElement("td");
        tdStatus.textContent = STATUS_LABELS[row.status] ?? row.status;
        tr.appendChild(tdStatus);

        indices.forEach(idx => {
            const td = document.createElement("td");
            td.textContent = row.cells[idx] ?? "";
            tr.appendChild(td);
        });
        bodyFragment.appendChild(tr);
    });
    tableBody.appendChild(bodyFragment);

    if (processedRows.length > slice.length) {
        const info = document.createElement("span");
        info.textContent = `Aperçu : ${slice.length} / ${processedRows.length} lignes affichées (l'export inclut 100 % des lignes).`;

        const actions = document.createElement("div");
        actions.className = "table-pagination-actions";

        if (typeof options.onShowMore === "function") {
            const moreBtn = document.createElement("button");
            moreBtn.type = "button";
            moreBtn.textContent = `+ ${PREVIEW_PAGE_SIZE} lignes`;
            moreBtn.addEventListener("click", options.onShowMore);
            actions.appendChild(moreBtn);
        }

        if (typeof options.onShowAll === "function") {
            const allBtn = document.createElement("button");
            allBtn.type = "button";
            allBtn.textContent = "Tout afficher";
            allBtn.addEventListener("click", options.onShowAll);
            actions.appendChild(allBtn);
        }

        pagination.append(info, actions);
        pagination.hidden = false;
    }
}
