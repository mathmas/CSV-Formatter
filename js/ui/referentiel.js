import { EXPORT_PRESETS } from "../csv.js";

const uiState = {
    showCategories: false,
    showRules: false,
    catSearch: "",
    ruleSearch: "",
    catScrollTop: 0,
    ruleScrollTop: 0
};

export function resetReferentielUiState() {
    uiState.catSearch = "";
    uiState.ruleSearch = "";
    uiState.catScrollTop = 0;
    uiState.ruleScrollTop = 0;
}

function buildColumnsSection(config, availableHeaders, onUpdate) {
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

    if (activeCols.length === 0) {
        const empty = document.createElement("div");
        empty.className = "empty-hint";
        empty.textContent = "Aucune colonne sélectionnée.";
        colList.appendChild(empty);
    } else {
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
    }

    const elements = [formatTitle, formatSelect, colList];

    if (!isPreset) {
        const missingHeaders = availableHeaders.filter(h => !config.exportColumns.includes(h));

        if (availableHeaders.length > 0) {
            const addColRow = document.createElement("div");
            addColRow.className = "inline-form";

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
            elements.push(addColRow);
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
            elements.push(colForm);
        }
    }

    return elements;
}

function buildCollapsibleSection({
    title,
    isOpen,
    onToggle,
    addForm,
    searchPlaceholder,
    searchValue,
    onSearchChange,
    scrollKey,
    getFilteredItems,
    emptyText
}) {
    const header = document.createElement("div");
    header.className = "section-header";

    const titleEl = document.createElement("strong");
    titleEl.textContent = title;

    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "toggle-btn";
    toggleBtn.textContent = isOpen ? "Masquer" : "Afficher";
    toggleBtn.addEventListener("click", onToggle);

    header.append(titleEl, toggleBtn);
    const elements = [header, addForm];

    if (isOpen) {
        const searchInput = document.createElement("input");
        searchInput.type = "text";
        searchInput.className = "search-input";
        searchInput.placeholder = searchPlaceholder;
        searchInput.value = searchValue;

        const listEl = document.createElement("div");
        listEl.className = "scroll-list";
        listEl.addEventListener("scroll", () => {
            uiState[scrollKey] = listEl.scrollTop;
        });

        const renderItems = () => {
            listEl.innerHTML = "";
            const items = getFilteredItems();

            if (items.length === 0) {
                const empty = document.createElement("div");
                empty.className = "empty-hint";
                empty.textContent = emptyText;
                listEl.appendChild(empty);
                return;
            }

const fragment = document.createDocumentFragment();
            items.forEach(({ codeText, labelText, delTitle, onDelete, onEditLabel }) => {
                const row = document.createElement("div");
                row.className = "ref-item";

                const main = document.createElement("div");
                main.className = "ref-item-main";

                const codeSpan = document.createElement("span");
                codeSpan.className = "item-code";
                codeSpan.textContent = codeText;
                main.appendChild(codeSpan);

                if (labelText) {
                    const labelSpan = document.createElement("span");
                    labelSpan.className = "item-label";
                    labelSpan.textContent = labelText;
                    labelSpan.title = labelText;
                    main.appendChild(labelSpan);
                }

                const actions = document.createElement("div");
                actions.className = "ref-item-actions";

                if (onEditLabel) {
                    const editBtn = document.createElement("button");
                    editBtn.type = "button";
                    editBtn.className = "icon-edit-btn";
                    editBtn.textContent = "✎";
                    editBtn.title = labelText ? "Modifier l'intitulé" : "Ajouter un intitulé";

                    editBtn.addEventListener("click", () => {
                        const existingLabel = main.querySelector(".item-label");
                        if (existingLabel) existingLabel.remove();
                        editBtn.hidden = true;

                        const editInput = document.createElement("input");
                        editInput.type = "text";
                        editInput.className = "inline-label-input";
                        editInput.value = labelText || "";
                        editInput.placeholder = "Intitulé...";

                        let done = false;
                        const commit = () => {
                            if (done) return;
                            done = true;
                            const nextLabel = editInput.value.trim();
                            if (nextLabel === (labelText || "")) {
                                renderItems();
                                return;
                            }
                            onEditLabel(nextLabel);
                        };
                        const cancel = () => {
                            if (done) return;
                            done = true;
                            renderItems();
                        };

                        editInput.addEventListener("keydown", (e) => {
                            if (e.key === "Enter") {
                                e.preventDefault();
                                commit();
                            } else if (e.key === "Escape") {
                                e.preventDefault();
                                cancel();
                            }
                        });
                        editInput.addEventListener("blur", commit);

                        main.appendChild(editInput);
                        editInput.focus();
                        editInput.select();
                    });

                    actions.appendChild(editBtn);
                }

                const delBtn = document.createElement("button");
                delBtn.type = "button";
                delBtn.className = "icon-del-btn";
                delBtn.textContent = "×";
                delBtn.title = delTitle;
                delBtn.addEventListener("click", onDelete);
                actions.appendChild(delBtn);

                row.append(main, actions);
                fragment.appendChild(row);
            });

            listEl.appendChild(fragment);
        };

        searchInput.addEventListener("input", () => {
            onSearchChange(searchInput.value);
            uiState[scrollKey] = 0;
            renderItems();
        });

        renderItems();
        requestAnimationFrame(() => {
            listEl.scrollTop = uiState[scrollKey] || 0;
        });
        elements.push(searchInput, listEl);
    }

    return elements;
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

    // Formulaire d'ajout de catégorie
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

    const catSection = buildCollapsibleSection({
        title: `Catégories (${config.acceptedCategories.length})`,
        isOpen: uiState.showCategories,
        onToggle: () => {
            uiState.showCategories = !uiState.showCategories;
            renderReferentiel(config, availableHeaders, onUpdate);
        },
        addForm: addCatForm,
        searchPlaceholder: "Filtrer par code ou intitulé...",
        searchValue: uiState.catSearch,
        onSearchChange: (val) => { uiState.catSearch = val; },
        scrollKey: "catScrollTop",
        emptyText: "Aucune catégorie correspondante.",
        getFilteredItems: () => {
            const query = uiState.catSearch.toLowerCase();
            return [...config.acceptedCategories]
                .sort((a, b) => a.localeCompare(b))
                .filter(code => {
                    if (!query) return true;
                    const display = code === "" ? "(vide)" : code.toLowerCase();
                    const label = (config.categoryLabels[code] || "").toLowerCase();
                    return display.includes(query) || label.includes(query);
                })
                .map(code => ({
                    codeText: code === "" ? "(Vide)" : code,
                    labelText: config.categoryLabels[code] || "",
                    delTitle: "Supprimer cette catégorie",
                    onEditLabel: (newLabel) => {
                        if (newLabel) {
                            config.categoryLabels[code] = newLabel;
                        } else {
                            delete config.categoryLabels[code];
                        }
                        onUpdate();
                    },
                    onDelete: () => {
                        config.acceptedCategories = config.acceptedCategories.filter(c => c !== code);
                        delete config.categoryLabels[code];
                        onUpdate();
                    }
                }));
        }
    });

    // Formulaire d'ajout de règle
    const addRuleForm = document.createElement("form");
    addRuleForm.className = "inline-form";

    const srcInput = document.createElement("input");
    srcInput.type = "text";
    srcInput.placeholder = "Brut (401UBER)";

    const tgtInput = document.createElement("input");
    tgtInput.type = "text";
    tgtInput.placeholder = "Cible (401TRANS)";
    tgtInput.setAttribute("list", "accepted-categories-datalist");

    const ruleAddBtn = document.createElement("button");
    ruleAddBtn.type = "submit";
    ruleAddBtn.textContent = "+";
    ruleAddBtn.title = "Ajouter cette règle";

    addRuleForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const src = srcInput.value.trim().toUpperCase();
        const tgt = tgtInput.value.trim().toUpperCase();
        if (!src || !tgt) return;

        if (src !== tgt) {
            config.rules[src] = tgt;
        }
        if (!config.acceptedCategories.includes(tgt)) {
            config.acceptedCategories.push(tgt);
        }
        onUpdate();
    });
    addRuleForm.append(srcInput, tgtInput, ruleAddBtn);

    const entries = Object.entries(config.rules);
    const ruleSection = buildCollapsibleSection({
        title: `Règles (${entries.length})`,
        isOpen: uiState.showRules,
        onToggle: () => {
            uiState.showRules = !uiState.showRules;
            renderReferentiel(config, availableHeaders, onUpdate);
        },
        addForm: addRuleForm,
        searchPlaceholder: "Filtrer une règle...",
        searchValue: uiState.ruleSearch,
        onSearchChange: (val) => { uiState.ruleSearch = val; },
        scrollKey: "ruleScrollTop",
        emptyText: "Aucune règle correspondante.",
        getFilteredItems: () => {
            const query = uiState.ruleSearch.toLowerCase();
            return entries
                .sort(([a], [b]) => a.localeCompare(b))
                .filter(([src, tgt]) => {
                    if (!query) return true;
                    const displaySrc = src === "" ? "(vide)" : src.toLowerCase();
                    const label = (config.categoryLabels[tgt] || "").toLowerCase();
                    return displaySrc.includes(query)
                        || tgt.toLowerCase().includes(query)
                        || label.includes(query);
                })
                .map(([source, target]) => ({
                    codeText: `${source === "" ? "(Vide)" : source} → ${target}`,
                    labelText: config.categoryLabels[target] || "",
                    delTitle: "Supprimer cette règle",
                    onDelete: () => {
                        delete config.rules[source];
                        onUpdate();
                    }
                }));
        }
    });

    container.append(
        ...buildColumnsSection(config, availableHeaders, onUpdate),
        ...catSection,
        ...ruleSection
    );
}
