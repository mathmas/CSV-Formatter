import { EXPORT_PRESETS } from "./csv.js";

// État local de l'interface (conservé entre les re-rendus)
const uiState = {
    showCategories: false,
    showRules: false,
    catSearch: "",
    ruleSearch: ""
};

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
        const item = document.createElement("form");
        item.addEventListener("submit", (e) => {
            e.preventDefault();
            const newVal = input.value.trim().toUpperCase();
            if (!newVal) return;

            config.rules[group.code] = newVal;
            if (!config.acceptedCategories.includes(newVal)) {
                config.acceptedCategories.push(newVal);
            }
            onUpdate();
        });

        const label = document.createElement("span");
        label.textContent = `${group.code} (${group.count} ligne(s))`;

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
        btnReplace.type = "submit";
        btnReplace.textContent = "Remplacer";

        item.append(label, btnAllow, input, btnReplace);
        container.appendChild(item);
    });
}

export function renderReferentiel(config, availableHeaders, onUpdate) {
    const container = document.getElementById("referentiel-container");
    container.innerHTML = "";
    if (!config) return;

    if (!Array.isArray(config.acceptedCategories)) config.acceptedCategories = [];
    if (!config.categoryLabels || typeof config.categoryLabels !== "object") config.categoryLabels = {};
    if (!config.rules || typeof config.rules !== "object") config.rules = {};
    if (!Array.isArray(config.exportColumns)) config.exportColumns = [...availableHeaders];
    if (!config.exportFormat) config.exportFormat = "CUSTOM";

    // =========================================================================
    // SECTION 1 : FORMAT & COLONNES D'EXPORT
    // =========================================================================
    const formatTitle = document.createElement("strong");
    formatTitle.textContent = "Format d'export des colonnes";

    const formatSelect = document.createElement("select");
    [
        { value: "FULLL", label: "Prédéfini : FULLL" },
        { value: "EBP", label: "Prédéfini : EBP" },
        { value: "CUSTOM", label: "Personnalisé" }
    ].forEach(opt => {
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
            const colForm = document.createElement("form");
            colForm.className = "inline-form";
            const colInput = document.createElement("input");
            colInput.type = "text";
            colInput.placeholder = "Ajouter colonne (ex: Date)";
            const colAddBtn = document.createElement("button");
            colAddBtn.type = "submit";
            colAddBtn.textContent = "+";
            colForm.addEventListener("submit", (e) => {
                e.preventDefault();
                const val = colInput.value.trim();
                if (!val || config.exportColumns.includes(val)) return;
                config.exportColumns.push(val);
                onUpdate();
            });
            colForm.append(colInput, colAddBtn);
            addColRow.replaceWith(colForm);
            section1Elements.push(colForm);
        }

        if (availableHeaders.length > 0) {
            section1Elements.push(addColRow);
        }
    }

    // =========================================================================
    // SECTION 2 : CATÉGORIES AUTORISÉES (avec intitulé facultatif & toggle)
    // =========================================================================
    const catHeader = document.createElement("div");
    catHeader.className = "section-header";

    const catTitle = document.createElement("strong");
    catTitle.textContent = `Catégories (${config.acceptedCategories.length})`;

    const catToggleBtn = document.createElement("button");
    catToggleBtn.type = "button";
    catToggleBtn.className = "toggle-btn";
    catToggleBtn.textContent = uiState.showCategories ? "Masquer" : "Afficher";
    catToggleBtn.addEventListener("click", () => {
        uiState.showCategories = !uiState.showCategories;
        renderReferentiel(config, availableHeaders, onUpdate);
    });
    catHeader.append(catTitle, catToggleBtn);

    // Formulaire d'ajout (valide avec Entrée)
    const addCatForm = document.createElement("form");
    addCatForm.className = "inline-form";

    const catCodeInput = document.createElement("input");
    catCodeInput.type = "text";
    catCodeInput.className = "input-code";
    catCodeInput.placeholder = "Code (401SNCF)";

    const catLabelInput = document.createElement("input");
    catLabelInput.type = "text";
    catLabelInput.placeholder = "Intitulé (facultatif)";

    const catAddBtn = document.createElement("button");
    catAddBtn.type = "submit";
    catAddBtn.textContent = "+";
    catAddBtn.title = "Ajouter ou mettre à jour l'intitulé";

    addCatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const code = catCodeInput.value.trim().toUpperCase();
        const label = catLabelInput.value.trim();
        if (!code) return;

        if (!config.acceptedCategories.includes(code)) {
            config.acceptedCategories.push(code);
        }
        if (label) {
            config.categoryLabels[code] = label;
        }
        onUpdate();
    });
    addCatForm.append(catCodeInput, catLabelInput, catAddBtn);

    const section2Elements = [catHeader, addCatForm];

    if (uiState.showCategories) {
        const catSearch = document.createElement("input");
        catSearch.type = "text";
        catSearch.className = "search-input";
        catSearch.placeholder = "Filtrer par code ou intitulé...";
        catSearch.value = uiState.catSearch;

        const catList = document.createElement("div");
        catList.className = "scroll-list";

        const renderCatItems = () => {
            catList.innerHTML = "";
            const query = uiState.catSearch.toLowerCase();
            const sorted = [...config.acceptedCategories]
                .sort((a, b) => a.localeCompare(b))
                .filter(code => {
                    if (!query) return true;
                    const label = (config.categoryLabels[code] || "").toLowerCase();
                    return code.toLowerCase().includes(query) || label.includes(query);
                });

            if (sorted.length === 0) {
                const empty = document.createElement("div");
                empty.className = "empty-hint";
                empty.textContent = "Aucune catégorie correspondante.";
                catList.appendChild(empty);
                return;
            }

            sorted.forEach(code => {
                const row = document.createElement("div");
                row.className = "ref-item";

                const main = document.createElement("div");
                main.className = "ref-item-main";

                const codeSpan = document.createElement("span");
                codeSpan.className = "item-code";
                codeSpan.textContent = code;
                main.appendChild(codeSpan);

                if (config.categoryLabels[code]) {
                    const labelSpan = document.createElement("span");
                    labelSpan.className = "item-label";
                    labelSpan.textContent = config.categoryLabels[code];
                    labelSpan.title = config.categoryLabels[code];
                    main.appendChild(labelSpan);
                }

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "icon-del-btn";
                delBtn.textContent = "×";
                delBtn.title = "Supprimer cette catégorie";
                delBtn.addEventListener("click", () => {
                    config.acceptedCategories = config.acceptedCategories.filter(c => c !== code);
                    delete config.categoryLabels[code];
                    onUpdate();
                });

                row.append(main, delBtn);
                catList.appendChild(row);
            });
        };

        catSearch.addEventListener("input", () => {
            uiState.catSearch = catSearch.value;
            renderCatItems();
        });

        renderCatItems();
        section2Elements.push(catSearch, catList);
    }

    // =========================================================================
    // SECTION 3 : RÈGLES DE REMPLACEMENT (avec recherche & toggle)
    // =========================================================================
    const entries = Object.entries(config.rules);

    const ruleHeader = document.createElement("div");
    ruleHeader.className = "section-header";

    const ruleTitle = document.createElement("strong");
    ruleTitle.textContent = `Règles (${entries.length})`;

    const ruleToggleBtn = document.createElement("button");
    ruleToggleBtn.type = "button";
    ruleToggleBtn.className = "toggle-btn";
    ruleToggleBtn.textContent = uiState.showRules ? "Masquer" : "Afficher";
    ruleToggleBtn.addEventListener("click", () => {
        uiState.showRules = !uiState.showRules;
        renderReferentiel(config, availableHeaders, onUpdate);
    });
    ruleHeader.append(ruleTitle, ruleToggleBtn);

    // Formulaire d'ajout (valide avec Entrée)
    const addRuleForm = document.createElement("form");
    addRuleForm.className = "inline-form";

    const srcInput = document.createElement("input");
    srcInput.type = "text";
    srcInput.placeholder = "Brut (401UBER)";

    const tgtInput = document.createElement("input");
    tgtInput.type = "text";
    tgtInput.placeholder = "Cible (401TRANS)";

    const ruleAddBtn = document.createElement("button");
    ruleAddBtn.type = "submit";
    ruleAddBtn.textContent = "+";
    ruleAddBtn.title = "Ajouter cette règle";

    addRuleForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const src = srcInput.value.trim().toUpperCase();
        const tgt = tgtInput.value.trim().toUpperCase();
        if (!src || !tgt) return;

        config.rules[src] = tgt;
        if (!config.acceptedCategories.includes(tgt)) {
            config.acceptedCategories.push(tgt);
        }
        onUpdate();
    });
    addRuleForm.append(srcInput, tgtInput, ruleAddBtn);

    const section3Elements = [ruleHeader, addRuleForm];

    if (uiState.showRules) {
        const ruleSearch = document.createElement("input");
        ruleSearch.type = "text";
        ruleSearch.className = "search-input";
        ruleSearch.placeholder = "Filtrer une règle...";
        ruleSearch.value = uiState.ruleSearch;

        const ruleList = document.createElement("div");
        ruleList.className = "scroll-list";

        const renderRuleItems = () => {
            ruleList.innerHTML = "";
            const query = uiState.ruleSearch.toLowerCase();
            const filtered = entries
                .sort(([a], [b]) => a.localeCompare(b))
                .filter(([src, tgt]) => {
                    if (!query) return true;
                    const label = (config.categoryLabels[tgt] || "").toLowerCase();
                    return src.toLowerCase().includes(query)
                        || tgt.toLowerCase().includes(query)
                        || label.includes(query);
                });

            if (filtered.length === 0) {
                const empty = document.createElement("div");
                empty.className = "empty-hint";
                empty.textContent = "Aucune règle correspondante.";
                ruleList.appendChild(empty);
                return;
            }

            filtered.forEach(([source, target]) => {
                const row = document.createElement("div");
                row.className = "ref-item";

                const main = document.createElement("div");
                main.className = "ref-item-main";

                const ruleSpan = document.createElement("span");
                ruleSpan.className = "item-code";
                ruleSpan.textContent = `${source} → ${target}`;
                main.appendChild(ruleSpan);

                if (config.categoryLabels[target]) {
                    const labelSpan = document.createElement("span");
                    labelSpan.className = "item-label";
                    labelSpan.textContent = config.categoryLabels[target];
                    labelSpan.title = config.categoryLabels[target];
                    main.appendChild(labelSpan);
                }

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "icon-del-btn";
                delBtn.textContent = "×";
                delBtn.title = "Supprimer cette règle";
                delBtn.addEventListener("click", () => {
                    delete config.rules[source];
                    onUpdate();
                });

                row.append(main, delBtn);
                ruleList.appendChild(row);
            });
        };

        ruleSearch.addEventListener("input", () => {
            uiState.ruleSearch = ruleSearch.value;
            renderRuleItems();
        });

        renderRuleItems();
        section3Elements.push(ruleSearch, ruleList);
    }

    container.append(
        ...section1Elements,
        ...section2Elements,
        ...section3Elements
    );
}