export function processRows(rows, config, targetColIndex) {
    const acceptedSet = new Set(config.acceptedCategories);
    const results = [];

    for (let i = 1; i < rows.length; i++) {
        const newCells = [...rows[i]];
        const original = (newCells[targetColIndex] ?? "").trim();

        let isModified = false;
        let final = original;

        if (Object.hasOwn(config.rules, original)) {
            final = config.rules[original];
            isModified = (final !== original);
        }
        newCells[targetColIndex] = final;

        let status = "Correct";
        if (!acceptedSet.has(final)) {
            status = "Anomalie";
        } else if (isModified) {
            status = "Modifie";
        }

        results.push({
            lineNumber: i + 1,
            cells: newCells,
            original,
            final,
            status
        });
    }

    return results;
}

export function groupAnomalies(processedRows) {
    const groups = new Map();

    processedRows.forEach(row => {
        if (row.status === "Anomalie") {
            if (groups.has(row.final)) {
                groups.get(row.final).count++;
            } else {
                groups.set(row.final, { code: row.final, count: 1 });
            }
        }
    });

    return Array.from(groups.values());
}

export function computeStats(processedRows) {
    const stats = {
        total: processedRows.length,
        valid: 0,
        modified: 0,
        anomalies: 0
    };

    for (const row of processedRows) {
        if (row.status === "Correct") stats.valid++;
        else if (row.status === "Modifie") stats.modified++;
        else if (row.status === "Anomalie") stats.anomalies++;
    }

    return stats;
}