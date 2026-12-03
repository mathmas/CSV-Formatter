import { parseCSV, serializeCSV, EXPORT_PRESETS } from "./csv.js";
import { processRows, groupAnomalies, computeStats } from "./processor.js";
import { downloadFile, slugify, extractCsvFromZip } from "./utils.js";
import { renderTable, renderStats } from "./ui/table.js";
import { renderAnomalies } from "./ui/anomalies.js";
import { renderReferentiel } from "./ui/referentiel.js";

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

let clientConfig = null;
let csvFile = null;
let processedRows = [];
let currentFilter = "ALL";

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
    if (activeCols.length === 0) {
        return headers.map((_, i) => i);
    }

    const indices = activeCols
        .map(col => headers.indexOf(col.trim()))
        .filter(idx => idx !== -1);

    return indices.length > 0 ? indices : headers.map((_, i) => i);
}

function syncParametersUI() {
    const headers = getCsvHeaders();

    if (clientConfig) {
        const name = clientConfig.clientName || "Client sans nom";
        activeClientBadge.textContent = name;
        clientNameInput.value = name;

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

    if (headers.length > 0) {
        targetColumnSelect.innerHTML = "";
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
    if (!csvFile || processedRows.length === 0) return;

    const headers = getCsvHeaders();
    const selectedIndices = getSelectedIndices(headers, clientConfig);
    const stats = computeStats(processedRows);

    renderStats(stats, currentFilter, (selectedFilter) => {
        currentFilter = selectedFilter;
        updateTableView();
    });

    const filteredRows = currentFilter === "ALL"
        ? processedRows
        : processedRows.filter(row => row.status === currentFilter);

    renderTable(headers, filteredRows, selectedIndices);
}

function runPipeline() {
    const headers = getCsvHeaders();

    if (clientConfig) {
        renderReferentiel(clientConfig, headers, runPipeline);
    }
    if (!clientConfig || headers.length === 0) return;

    const targetColIndex = headers.indexOf(clientConfig.targetColumn);
    if (targetColIndex === -1) return;

    processedRows = processRows(csvFile, clientConfig, targetColIndex);
    updateTableView();

    const anomalies = groupAnomalies(processedRows);
    renderAnomalies(anomalies, clientConfig, runPipeline);
}

newClientBtn.addEventListener("click", () => {
    clientConfig = createDefaultConfig(getCsvHeaders());
    jsonInput.value = "";
    syncParametersUI();
    runPipeline();
    clientNameInput.focus();
    clientNameInput.select();
});

jsonInput.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
        clientConfig = JSON.parse(await file.text());
        syncParametersUI();
        runPipeline();
    } catch (err) {
        console.error("Fichier JSON invalide :", err.message);
    }
});

csvInput.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const rawText = file.name.toLowerCase().endsWith(".zip")
            ? await extractCsvFromZip(file)
            : await file.text();

        csvFile = parseCSV(rawText);
        currentFilter = "ALL";

        if (!clientConfig) {
            clientConfig = createDefaultConfig(getCsvHeaders());
        }

        syncParametersUI();
        runPipeline();
    } catch (err) {
        console.error("Fichier CSV/ZIP invalide :", err.message);
        alert(`Erreur de lecture : ${err.message}`);
    }
});

clientNameInput.addEventListener("input", () => {
    if (!clientConfig) {
        clientConfig = createDefaultConfig(getCsvHeaders());
    }
    const newName = clientNameInput.value.trim();
    clientConfig.clientName = newName;
    activeClientBadge.textContent = newName || "Client sans nom";
});

targetColumnSelect.addEventListener("change", () => {
    if (!clientConfig) return;
    clientConfig.targetColumn = targetColumnSelect.value;
    runPipeline();
});

resetBtn.addEventListener("click", () => location.reload());

exportJsonBtn.addEventListener("click", () => {
    if (!clientConfig) return;
    const prefix = slugify(clientConfig.clientName);
    downloadFile(JSON.stringify(clientConfig, null, 2), `${prefix}_config.json`, "application/json");
});

includeHeadersCheckbox.addEventListener("change", () => {
    if (!clientConfig) {
        clientConfig = createDefaultConfig(getCsvHeaders());
    }
    clientConfig.includeHeaders = includeHeadersCheckbox.checked;
});

exportCsvBtn.addEventListener("click", () => {
    if (processedRows.length === 0) return;
    const headers = getCsvHeaders();
    const selectedIndices = getSelectedIndices(headers, clientConfig);
    const includeHeaders = clientConfig?.includeHeaders ?? true;
    const prefix = slugify(clientConfig.clientName);

    downloadFile(
        serializeCSV(headers, processedRows, selectedIndices, includeHeaders),
        `${prefix}_retraite.csv`,
        "text/csv;charset=utf-8;"
    );
});