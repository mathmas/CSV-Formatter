export const EXPORT_PRESETS = {
    FULLL: ["Date", "Journal", "Général", "Débit", "Crédit",
        "Debit", "Libellé", "Numéro de facture", "Code de lettrage",
        "Date d'échéance", "ID du fichier"],
    EBP: ["Date", "Journal", "Général", "Débit", "Crédit",
        "Debit", "Libellé", "Numéro de facture", "Code de lettrage",
        "Date d'échéance", "ID du fichier"],
};

function detectSeparator(text) {
    let inQuotes = false;
    let commas = 0;
    let semicolons = 0;

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"') {
            inQuotes = !inQuotes;
        } else if (!inQuotes) {
            if (char === '\n') break;
            if (char === ',') commas++;
            if (char === ';') semicolons++;
        }
    }
    return semicolons > commas ? ';' : ',';
}

export function parseCSV(rawText) {
    const text = rawText.replace(/^\uFEFF/, "");
    const separator = detectSeparator(text);

    let inQuotes = false;
    let currentField = "";
    const rows = [];
    let currentRow = [];

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '\r') continue;

        if (char === '"') {
            if (inQuotes && text[i + 1] === '"') {
                currentField += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === '\n' && !inQuotes) {
            currentRow.push(currentField);
            rows.push(currentRow);
            currentField = "";
            currentRow = [];
        } else if (char === separator && !inQuotes) {
            currentRow.push(currentField);
            currentField = "";
        } else {
            currentField += char;
        }
    }

    if (currentField !== "" || currentRow.length > 0) {
        currentRow.push(currentField);
        rows.push(currentRow);
    }

    return rows.filter(row => row.some(cell => cell.trim() !== ""));
}

export function serializeCSV(headers, processedRows, selectedIndices) {
    const indices = selectedIndices && selectedIndices.length > 0
        ? selectedIndices
        : headers.map((_, i) => i);

    const projectedHeaders = indices.map(i => headers[i]);
    const projectedRows = processedRows.map(row => indices.map(i => row.cells[i]));
    const allRows = [projectedHeaders, ...projectedRows];

    const lines = allRows.map(row =>
        row.map(cell => {
            const str = String(cell ?? "");
            if (str.includes(";") || str.includes('"') || str.includes("\n")) {
                return `"${str.replaceAll('"', '""')}"`;
            }
            return str;
        }).join(";")
    );

    return "\uFEFF" + lines.join("\n");
}