import { parseCSV, serializeCSV, EXPORT_PRESETS, EXPORT_HEADER_MAPS } from "./csv.js";
import { normalizeConfig, processRows, groupAnomalies, computeStats } from "./processor.js";
import { downloadFile, slugify, decodeText, extractCsvFromZip } from "./utils.js";
import { renderTable, renderStats, clearTableView, PREVIEW_PAGE_SIZE } from "./ui/table.js";
import { renderAnomalies } from "./ui/anomalies.js";
import { renderReferentiel, resetReferentielUiState } from "./ui/referentiel.js";

const jsonInput = document.getElementById("json-input");
const newClientBtn = document.getElementById("new-client-btn");
const csvInput = document.getElementById("csv-input");
const activeClientBadge = document.getElementById("active-client-badge");
const clientNameInput = document.getElementById("client-name-input");
const targetColumnSelect = document.getElementById("target-column");
const resetBtn = document.getElementById("reset-page");
const exportJsonBtn = document.getElementById("export-json");
const exportCsvBtn = document.getElementById("export-csv");
const includeHeadersCheckbox = document.getElementById("include-headers");
const fileNotice = document.getElementById("file-notice");
const columnWarning = document.getElementById("column-warning");
const categoriesDatalist = document.getElementById("accepted-categories-datalist");

let clientConfig = null;
let csvFile = null;
let processedRows = [];
let currentFilter = "ALL";
let visibleRowLimit = PREVIEW_PAGE_SIZE;

function setInputFile(input, file) {
    try {
        const dt = new DataTransfer();
        dt.items.add(file);
        input.files = dt.files;
    } catch {
        input.value = "";
    }
}

function getCsvHeaders() {
    if (!csvFile || csvFile.length === 0) return [];
    return csvFile[0].map(h => h.trim());
}

function createDefaultConfig(headers = []) {
    return {
        clientName: "Nouveau client",
        targetColumn: headers[0] || "",
        exportFormat: "CUSTOM",
        exportColumns: [...headers],
        includeHeaders: true,
        acceptedCategories: [],
        categoryLabels: {},
        rules: {}
    };
}

function getActiveColumnNames(config) {
    if (!config) return [];
    const format = config.exportFormat || "CUSTOM";
    if (EXPORT_PRESETS[format]) {
        return EXPORT_PRESETS[format];
    }
    return Array.isArray(config.exportColumns) ? config.exportColumns : [];
}

function getSelectedIndices(headers, config) {
    const activeCols = getActiveColumnNames(config);
    return activeCols
        .map(col => headers.indexOf(col.trim()))
        .filter(idx => idx !== -1);
}

function getExportHeaders(headers, config) {
    const map = EXPORT_HEADER_MAPS[config?.exportFormat];
    if (!map) return headers;
    return headers.map(h => map[h] ?? h);
}

function getMissingColumns(headers, config) {
    const activeCols = getActiveColumnNames(config);
    return activeCols.filter(col => !headers.includes(col.trim()));
}

function setFileNotice(message) {
    if (message) {
        fileNotice.textContent = message;
        fileNotice.hidden = false;
    } else {
        fileNotice.textContent = "";
        fileNotice.hidden = true;
    }
}

function updateCategoriesDatalist(config) {
    categoriesDatalist.innerHTML = "";
    if (!config || !Array.isArray(config.acceptedCategories)) return;

    const fragment = document.createDocumentFragment();
    [...config.acceptedCategories]
        .filter(code => code !== "")
        .sort((a, b) => a.localeCompare(b))
        .forEach(code => {
            const option = document.createElement("option");
            option.value = code;
            const label = config.categoryLabels?.[code];
            if (label) {
                option.label = `${code} — ${label}`;
            }
            fragment.appendChild(option);
        });

    categoriesDatalist.appendChild(fragment);
}

function syncParametersUI() {
    const headers = getCsvHeaders();

    if (clientConfig) {
        const name = clientConfig.clientName || "Client sans nom";
        activeClientBadge.textContent = name;
        clientNameInput.value = clientConfig.clientName || "";

        if (!clientConfig.exportFormat) {
            clientConfig.exportFormat = "CUSTOM";
        }
        if (headers.length > 0 && !Array.isArray(clientConfig.exportColumns)) {
            clientConfig.exportColumns = [...headers];
        }
        if (typeof clientConfig.includeHeaders !== "boolean") {
            clientConfig.includeHeaders = true;
        }
        includeHeadersCheckbox.checked = clientConfig.includeHeaders;
    }

    targetColumnSelect.innerHTML = "";
    if (headers.length > 0) {
        headers.forEach(header => {
            const option = document.createElement("option");
            option.value = header;
            option.textContent = header;
            targetColumnSelect.appendChild(option);
        });

        if (clientConfig) {
            if (!headers.includes(clientConfig.targetColumn)) {
                clientConfig.targetColumn = headers[0];
            }
            targetColumnSelect.value = clientConfig.targetColumn;
        }
    }
}

function updateTableView() {
    const headers = getCsvHeaders();
    if (!csvFile || headers.length === 0) {
        clearTableView();
        columnWarning.hidden = true;
        columnWarning.textContent = "";
        return;
    }

    const selectedIndices = getSelectedIndices(headers, clientConfig);
    const missingCols = getMissingColumns(headers, clientConfig);
    const formatLabel = clientConfig.exportFormat || "CUSTOM";

    if (selectedIndices.length === 0) {
        columnWarning.textContent = missingCols.length > 0
            ? `Aucune colonne du format ${formatLabel} n'a été trouvée dans le CSV : ${missingCols.join(", ")}`
            : "Aucune colonne n'est sélectionnée pour l'export. Ajoutez des colonnes ou changez de format.";
        columnWarning.hidden = false;
    } else if (missingCols.length > 0) {
        columnWarning.textContent = `Colonnes du format ${formatLabel} introuvables dans le CSV (ignorées) : ${missingCols.join(", ")}`;
        columnWarning.hidden = false;
    } else {
        columnWarning.hidden = true;
        columnWarning.textContent = "";
    }

    const stats = computeStats(processedRows);

    renderStats(stats, currentFilter, (selectedFilter) => {
        currentFilter = selectedFilter;
        visibleRowLimit = PREVIEW_PAGE_SIZE;
        updateTableView();
    });

    const filteredRows = currentFilter === "ALL"
        ? processedRows
        : processedRows.filter(row => row.status === currentFilter);

    const displayHeaders = getExportHeaders(headers, clientConfig);

    renderTable(displayHeaders, filteredRows, selectedIndices, {
        visibleLimit: visibleRowLimit,
        onShowMore: () => {
            visibleRowLimit += PREVIEW_PAGE_SIZE;
            updateTableView();
        },
        onShowAll: () => {
            visibleRowLimit = filteredRows.length;
            updateTableView();
        }
    });
}

function runPipeline() {
    const headers = getCsvHeaders();

    if (clientConfig) {
        updateCategoriesDatalist(clientConfig);
        renderReferentiel(clientConfig, headers, runPipeline);
    }

    if (!clientConfig || headers.length === 0) {
        processedRows = [];
        updateTableView();
        renderAnomalies([], clientConfig, runPipeline);
        return;
    }

    const targetColIndex = headers.indexOf(clientConfig.targetColumn);
    if (targetColIndex === -1) {
        processedRows = [];
        updateTableView();
        renderAnomalies([], clientConfig, runPipeline);
        return;
    }

    processedRows = processRows(csvFile, clientConfig, targetColIndex);
    updateTableView();

    const anomalies = groupAnomalies(processedRows);
    renderAnomalies(anomalies, clientConfig, runPipeline);
}

async function loadJsonFile(file, fromDrop = false) {
    try {
        const parsed = JSON.parse(await file.text());
        clientConfig = normalizeConfig(parsed, getCsvHeaders());
        resetReferentielUiState();
        if (fromDrop) {
            setInputFile(jsonInput, file);
        }
        syncParametersUI();
        runPipeline();
    } catch (err) {
        console.error("Fichier JSON invalide :", err.message);
        alert(`Fichier JSON invalide : ${err.message}`);
    }
}

async function loadCsvFile(file, fromDrop = false) {
    try {
        let rawText;
        if (file.name.toLowerCase().endsWith(".zip")) {
            const extracted = await extractCsvFromZip(file);
            rawText = extracted.text;
            if (extracted.totalCsvCount > 1) {
                setFileNotice(
                    `Archive ZIP multi-fichiers (${extracted.totalCsvCount} CSV trouvés) : seul "${extracted.fileName}" a été chargé.`
                );
            } else {
                setFileNotice(`Fichier extrait de l'archive : ${extracted.fileName}`);
            }
        } else {
            rawText = decodeText(await file.arrayBuffer());
            setFileNotice("");
        }

        const parsedRows = parseCSV(rawText);
        if (parsedRows.length === 0) {
            throw new Error("Le fichier CSV est vide.");
        }

        csvFile = parsedRows;
        currentFilter = "ALL";
        visibleRowLimit = PREVIEW_PAGE_SIZE;

        if (fromDrop) {
            setInputFile(csvInput, file);
        }

        const headers = getCsvHeaders();
        if (!clientConfig) {
            clientConfig = createDefaultConfig(headers);
        } else if (clientConfig.exportFormat === "CUSTOM" && clientConfig.exportColumns.length === 0) {
            clientConfig.exportColumns = [...headers];
        }

        syncParametersUI();
        runPipeline();
    } catch (err) {
        console.error("Fichier CSV/ZIP invalide :", err.message);
        alert(`Erreur de lecture : ${err.message}`);
    }
}

newClientBtn.addEventListener("click", () => {
    clientConfig = createDefaultConfig(getCsvHeaders());
    jsonInput.value = "";
    resetReferentielUiState();
    syncParametersUI();
    runPipeline();
    clientNameInput.focus();
    clientNameInput.select();
});

jsonInput.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) loadJsonFile(file, false);
});

csvInput.addEventListener("change", (event) => {
    const file = event.target.files[0];
    if (file) loadCsvFile(file, false);
});

// --- Glisser-déposer global (.json, .csv, .zip) ---
const dropOverlay = document.getElementById("drop-overlay");
let dragCounter = 0;

function isFileDrag(event) {
    return Array.from(event.dataTransfer?.types || []).includes("Files");
}

window.addEventListener("dragenter", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragCounter++;
    dropOverlay.classList.add("active");
});

window.addEventListener("dragover", (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
});

window.addEventListener("dragleave", (event) => {
    if (!isFileDrag(event)) return;
    dragCounter--;
    if (dragCounter <= 0) {
        dragCounter = 0;
        dropOverlay.classList.remove("active");
    }
});

window.addEventListener("drop", async (event) => {
    if (!isFileDrag(event)) return;
    event.preventDefault();
    dragCounter = 0;
    dropOverlay.classList.remove("active");

    const files = Array.from(event.dataTransfer.files);
    const jsonFiles = files.filter(f => f.name.toLowerCase().endsWith(".json"));
    const dataFiles = files.filter(f => {
        const name = f.name.toLowerCase();
        return name.endsWith(".csv") || name.endsWith(".zip");
    });

    if (jsonFiles.length === 0 && dataFiles.length === 0) {
        alert("Format non supporté. Déposez un fichier .json, .csv ou .zip.");
        return;
    }

    // Charge le JSON en premier si un JSON et un CSV sont déposés ensemble
    for (const file of jsonFiles) {
        await loadJsonFile(file, true);
    }
    for (const file of dataFiles) {
        await loadCsvFile(file, true);
    }
});

clientNameInput.addEventListener("input", () => {
    const created = !clientConfig;
    if (created) {
        clientConfig = createDefaultConfig(getCsvHeaders());
    }
    const newName = clientNameInput.value.trim();
    clientConfig.clientName = newName;
    activeClientBadge.textContent = newName || "Client sans nom";

    if (created) {
        syncParametersUI();
        runPipeline();
    }
});

targetColumnSelect.addEventListener("change", () => {
    if (!clientConfig) return;
    clientConfig.targetColumn = targetColumnSelect.value;
    visibleRowLimit = PREVIEW_PAGE_SIZE;
    runPipeline();
});

resetBtn.addEventListener("click", () => {
    if (clientConfig || csvFile) {
        const ok = confirm("Réinitialiser la page ? Les modifications non exportées seront perdues.");
        if (!ok) return;
    }
    location.reload();
});

exportJsonBtn.addEventListener("click", () => {
    if (!clientConfig) return;
    const prefix = slugify(clientConfig.clientName);
    downloadFile(JSON.stringify(clientConfig, null, 2), `${prefix}_config.json`, "application/json");
});

includeHeadersCheckbox.addEventListener("change", () => {
    const created = !clientConfig;
    if (created) {
        clientConfig = createDefaultConfig(getCsvHeaders());
    }
    clientConfig.includeHeaders = includeHeadersCheckbox.checked;

    if (created) {
        syncParametersUI();
        runPipeline();
    }
});

exportCsvBtn.addEventListener("click", () => {
    if (processedRows.length === 0) return;

    const headers = getCsvHeaders();
    const selectedIndices = getSelectedIndices(headers, clientConfig);
    if (selectedIndices.length === 0) {
        alert("Impossible d'exporter : aucune colonne du format sélectionné ne correspond à ce CSV.");
        return;
    }

    const stats = computeStats(processedRows);
    if (stats.anomalies > 0) {
        const proceed = confirm(
            `Il reste ${stats.anomalies} ligne(s) en anomalie. Exporter le CSV quand même ?`
        );
        if (!proceed) return;
    }

    const includeHeaders = clientConfig?.includeHeaders ?? true;
    const prefix = slugify(clientConfig.clientName);

    const exportHeaders = getExportHeaders(headers, clientConfig);

    downloadFile(
        serializeCSV(exportHeaders, processedRows, selectedIndices, includeHeaders),
        `${prefix}_retraite.csv`,
        "text/csv;charset=utf-8;"
    );
});
