import { EXPORT_PRESETS } from "./csv.js";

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

export function renderAnomalies(anomalyGroups, config, onUpdate) {
    const container = document.getElementById("anomalies-container");
    container.innerHTML = "";

    if (anomalyGroups.length === 0) {
        container.textContent = "Aucune anomalie détectée.";
        return;
    }

    anomalyGroups.forEach(group => {
        const item = document.createElement("div");
        const label = document.createElement("span");
        label.textContent = `${group.code} (${group.count} ligne(s)) `;

        const btnAllow = document.createElement("button");
        btnAllow.type = "button";
        btnAllow.textContent = "Autoriser";
        btnAllow.addEventListener("click", () => {
            config.acceptedCategories.push(group.code);
            onUpdate();
        });

        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Ex: 401REST";

        const btnReplace = document.createElement("button");
        btnReplace.type = "button";
        btnReplace.textContent = "Remplacer";
        btnReplace.addEventListener("click", () => {
            const newVal = input.value.trim().toUpperCase();
            if (!newVal) return;

            config.rules[group.code] = newVal;
            if (!config.acceptedCategories.includes(newVal)) {
                config.acceptedCategories.push(newVal);
            }
            onUpdate();
        });

        item.append(label, btnAllow, input, btnReplace);
        container.appendChild(item);
    });
}

export function renderReferentiel(config, availableHeaders, onUpdate) {
    const container = document.getElementById("referentiel-container");
    container.innerHTML = "";
    if (!config) return;

    if (!Array.isArray(config.acceptedCategories)) config.acceptedCategories = [];
    if (!config.rules || typeof config.rules !== "object") config.rules = {};
    if (!Array.isArray(config.exportColumns)) config.exportColumns = [...availableHeaders];
    if (!config.exportFormat) config.exportFormat = "CUSTOM";

    // --- Section 1 : Format & Colonnes d'export ---
    const formatTitle = document.createElement("strong");
    formatTitle.textContent = "Format d'export des colonnes";

    const formatSelect = document.createElement("select");
    const formatOptions = [
        { value: "FULLL", label: "Prédéfini : FULLL" },
        { value: "EBP", label: "Prédéfini : EBP" },
        { value: "CUSTOM", label: "Personnalisé" }
    ];

    formatOptions.forEach(opt => {
        const option = document.createElement("option");
        option.value = opt.value;
        option.textContent = opt.label;
        if (config.exportFormat === opt.value) option.selected = true;
        formatSelect.appendChild(option);
    });

    formatSelect.addEventListener("change", () => {
        config.exportFormat = formatSelect.value;
        if (config.exportFormat === "CUSTOM" && config.exportColumns.length === 0) {
            config.exportColumns = [...availableHeaders];
        }
        onUpdate();
    });

    const isPreset = Boolean(EXPORT_PRESETS[config.exportFormat]);
    const activeCols = isPreset ? EXPORT_PRESETS[config.exportFormat] : config.exportColumns;

    const colList = document.createElement("div");
    colList.className = "tag-list";

    activeCols.forEach((colName, index) => {
        const tag = document.createElement("span");
        tag.className = isPreset ? "tag tag-preset" : "tag";

        if (isPreset) {
            tag.textContent = colName;
        } else {
            const leftBtn = document.createElement("button");
            leftBtn.type = "button";
            leftBtn.textContent = "←";
            leftBtn.disabled = index === 0;
            leftBtn.addEventListener("click", () => {
                [config.exportColumns[index - 1], config.exportColumns[index]] =
                    [config.exportColumns[index], config.exportColumns[index - 1]];
                onUpdate();
            });

            const label = document.createElement("span");
            label.textContent = colName;

            const rightBtn = document.createElement("button");
            rightBtn.type = "button";
            rightBtn.textContent = "→";
            rightBtn.disabled = index === config.exportColumns.length - 1;
            rightBtn.addEventListener("click", () => {
                [config.exportColumns[index + 1], config.exportColumns[index]] =
                    [config.exportColumns[index], config.exportColumns[index + 1]];
                onUpdate();
            });

            const delBtn = document.createElement("button");
            delBtn.type = "button";
            delBtn.textContent = "×";
            delBtn.addEventListener("click", () => {
                config.exportColumns.splice(index, 1);
                onUpdate();
            });

            tag.append(leftBtn, label, rightBtn, delBtn);
        }

        colList.appendChild(tag);
    });

    const section1Elements = [formatTitle, formatSelect, colList];

    // Formulaire d'ajout uniquement en mode Personnalisé
    if (!isPreset) {
        const addColRow = document.createElement("div");
        addColRow.className = "inline-form";

        const missingHeaders = availableHeaders.filter(h => !config.exportColumns.includes(h));

        if (availableHeaders.length > 0) {
            const colSelect = document.createElement("select");
            colSelect.style.flex = "1";
            missingHeaders.forEach(h => {
                const opt = document.createElement("option");
                opt.value = h;
                opt.textContent = h;
                colSelect.appendChild(opt);
            });
            colSelect.disabled = missingHeaders.length === 0;

            const colAddBtn = document.createElement("button");
            colAddBtn.type = "button";
            colAddBtn.textContent = "+ Colonne";
            colAddBtn.disabled = missingHeaders.length === 0;
            colAddBtn.addEventListener("click", () => {
                if (!colSelect.value) return;
                config.exportColumns.push(colSelect.value);
                onUpdate();
            });

            const resetColsBtn = document.createElement("button");
            resetColsBtn.type = "button";
            resetColsBtn.textContent = "Tout";
            resetColsBtn.title = "Réinitialiser toutes les colonnes du CSV";
            resetColsBtn.addEventListener("click", () => {
                config.exportColumns = [...availableHeaders];
                onUpdate();
            });

            addColRow.append(colSelect, colAddBtn, resetColsBtn);
        } else {
            const colInput = document.createElement("input");
            colInput.type = "text";
            colInput.placeholder = "Ajouter colonne (ex: Date)";
            const colAddBtn = document.createElement("button");
            colAddBtn.type = "button";
            colAddBtn.textContent = "+ Colonne";
            colAddBtn.addEventListener("click", () => {
                const val = colInput.value.trim();
                if (!val || config.exportColumns.includes(val)) return;
                config.exportColumns.push(val);
                onUpdate();
            });
            addColRow.append(colInput, colAddBtn);
        }

        section1Elements.push(addColRow);
    }

    // --- Section 2 : Catégories autorisées ---
    const catTitle = document.createElement("strong");
    catTitle.textContent = `Catégories autorisées (${config.acceptedCategories.length})`;

    const catList = document.createElement("div");
    catList.className = "tag-list";

    config.acceptedCategories.forEach((cat, index) => {
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = `${cat} `;

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "×";
        delBtn.addEventListener("click", () => {
            config.acceptedCategories.splice(index, 1);
            onUpdate();
        });

        tag.appendChild(delBtn);
        catList.appendChild(tag);
    });

    const addCatRow = document.createElement("div");
    addCatRow.className = "inline-form";
    const catInput = document.createElement("input");
    catInput.type = "text";
    catInput.placeholder = "Nouveau compte (ex: 401SNCF)";
    const catAddBtn = document.createElement("button");
    catAddBtn.type = "button";
    catAddBtn.textContent = "+ Ajouter";
    catAddBtn.addEventListener("click", () => {
        const val = catInput.value.trim().toUpperCase();
        if (!val || config.acceptedCategories.includes(val)) return;
        config.acceptedCategories.push(val);
        onUpdate();
    });
    addCatRow.append(catInput, catAddBtn);

    // --- Section 3 : Règles de mapping ---
    const ruleTitle = document.createElement("strong");
    const entries = Object.entries(config.rules);
    ruleTitle.textContent = `Règles de remplacement (${entries.length})`;

    const ruleList = document.createElement("div");
    ruleList.className = "rule-list";

    entries.forEach(([source, target]) => {
        const row = document.createElement("div");
        row.className = "rule-item";

        const text = document.createElement("span");
        text.textContent = `${source} → ${target}`;

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.textContent = "Suppr.";
        delBtn.addEventListener("click", () => {
            delete config.rules[source];
            onUpdate();
        });

        row.append(text, delBtn);
        ruleList.appendChild(row);
    });

    const addRuleRow = document.createElement("div");
    addRuleRow.className = "inline-form";
    const srcInput = document.createElement("input");
    srcInput.type = "text";
    srcInput.placeholder = "Brut (401UBER)";
    const tgtInput = document.createElement("input");
    tgtInput.type = "text";
    tgtInput.placeholder = "Cible (401TRANS)";
    const ruleAddBtn = document.createElement("button");
    ruleAddBtn.type = "button";
    ruleAddBtn.textContent = "+ Règle";
    ruleAddBtn.addEventListener("click", () => {
        const src = srcInput.value.trim().toUpperCase();
        const tgt = tgtInput.value.trim().toUpperCase();
        if (!src || !tgt) return;

        config.rules[src] = tgt;
        if (!config.acceptedCategories.includes(tgt)) {
            config.acceptedCategories.push(tgt);
        }
        onUpdate();
    });
    addRuleRow.append(srcInput, tgtInput, ruleAddBtn);

    container.append(
        ...section1Elements,
        catTitle, catList, addCatRow,
        ruleTitle, ruleList, addRuleRow
    );
}