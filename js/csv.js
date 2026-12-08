export const EXPORT_PRESETS = {
    FULLL: [
        "Date", "Journal", "Général", "Débit", "Crédit",
        "Libellé", "Numéro de facture", "Code de lettrage",
        "Date d'échéance", "ID du fichier"
    ],
    EBP: [
        "Journal", "Date", "Général",
        "Libellé", "Débit", "Crédit"
    ]
};

export const EXPORT_HEADER_MAPS = {
    EBP: {
        "Journal": "Code journal",
        "Général": "Compte général"
    }
};

function detectSeparator(text) {
    let start = 0;
    while (start < text.length) {
        const lineEnd = text.indexOf("\n", start);
        const end = lineEnd === -1 ? text.length : lineEnd;
        if (text.slice(start, end).trim() !== "") {
            break;
        }
        if (lineEnd === -1) return ",";
        start = lineEnd + 1;
    }

    let inQuotes = false;
    let fieldStart = true;
    let commas = 0;
    let semicolons = 0;

    for (let i = start; i < text.length; i++) {
        const char = text[i];
        if (inQuotes) {
            if (char === '"') {
                if (text[i + 1] === '"') {
                    i++;
                } else {
                    inQuotes = false;
                }
            }
        } else {
            if (char === '"' && fieldStart) {
                inQuotes = true;
                fieldStart = false;
            } else if (char === "\n") {
                break;
            } else if (char === ",") {
                commas++;
                fieldStart = true;
            } else if (char === ";") {
                semicolons++;
                fieldStart = true;
            } else {
                fieldStart = false;
            }
        }
    }

    return semicolons > commas ? ";" : ",";
}

export function parseCSV(rawText) {
    const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
    const separator = detectSeparator(text);

    let inQuotes = false;
    let fieldStart = true;
    let currentField = "";
    const rows = [];
    let currentRow = [];

    for (let i = 0; i < text.length; i++) {
        const char = text[i];

        if (inQuotes) {
            if (char === '"') {
                if (text[i + 1] === '"') {
                    currentField += '"';
                    i++;
                } else {
                    inQuotes = false;
                }
            } else {
                currentField += char;
            }
        } else {
            if (char === '"' && fieldStart) {
                inQuotes = true;
                fieldStart = false;
            } else if (char === "\n") {
                currentRow.push(currentField);
                rows.push(currentRow);
                currentField = "";
                currentRow = [];
                fieldStart = true;
            } else if (char === separator) {
                currentRow.push(currentField);
                currentField = "";
                fieldStart = true;
            } else {
                currentField += char;
                fieldStart = false;
            }
        }
    }

    if (currentField !== "" || currentRow.length > 0) {
        currentRow.push(currentField);
        rows.push(currentRow);
    }

    return rows.filter(row => row.some(cell => cell.trim() !== ""));
}

export function serializeCSV(headers, processedRows, selectedIndices, includeHeaders = true) {
    const indices = Array.isArray(selectedIndices)
        ? selectedIndices
        : headers.map((_, i) => i);

    const projectedRows = processedRows.map(row => indices.map(i => row.cells[i]));
    const allRows = includeHeaders
        ? [indices.map(i => headers[i]), ...projectedRows]
        : projectedRows;

    const lines = allRows.map(row =>
        row.map(cell => {
            const str = String(cell ?? "");
            if (str.includes(";") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
                return `"${str.replaceAll('"', '""')}"`;
            }
            return str;
        }).join(";")
    );

    return "\uFEFF" + lines.join("\n");
}
