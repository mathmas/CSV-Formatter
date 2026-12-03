import { EXPORT_PRESETS } from "./csv.js";

export function normalizeConfig(raw, availableHeaders = []) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        throw new Error("Le fichier JSON doit contenir un objet de configuration.");
    }

    const rawFormat = typeof raw.exportFormat === "string" ? raw.exportFormat.trim() : "";
    const exportFormat = (rawFormat === "CUSTOM" || Boolean(EXPORT_PRESETS[rawFormat]))
        ? rawFormat
        : "CUSTOM";

    const exportColumns = Array.isArray(raw.exportColumns)
        ? Array.from(new Set(
            raw.exportColumns
                .map(c => String(c ?? "").trim())
                .filter(Boolean)
        ))
        : [...availableHeaders];

    const acceptedCategories = Array.isArray(raw.acceptedCategories)
        ? Array.from(new Set(
            raw.acceptedCategories
                .filter(cat => cat !== null && cat !== undefined)
                .map(cat => String(cat).trim().toUpperCase())
        ))
        : [];

    const categoryLabels = {};
    if (raw.categoryLabels && typeof raw.categoryLabels === "object" && !Array.isArray(raw.categoryLabels)) {
        for (const [key, value] of Object.entries(raw.categoryLabels)) {
            const normKey = String(key ?? "").trim().toUpperCase();
            const normVal = String(value ?? "").trim();
            if (normVal) {
                categoryLabels[normKey] = normVal;
            }
        }
    }

    const rules = {};
    if (raw.rules && typeof raw.rules === "object" && !Array.isArray(raw.rules)) {
        for (const [src, tgt] of Object.entries(raw.rules)) {
            const normSrc = String(src ?? "").trim().toUpperCase();
            const normTgt = String(tgt ?? "").trim().toUpperCase();
            if (normTgt && normSrc !== normTgt) {
                rules[normSrc] = normTgt;
            }
        }
    }

    return {
        clientName: typeof raw.clientName === "string" ? raw.clientName : "Nouveau client",
        targetColumn: typeof raw.targetColumn === "string"
            ? raw.targetColumn.trim()
            : (availableHeaders[0] || ""),
        exportFormat,
        exportColumns,
        includeHeaders: typeof raw.includeHeaders === "boolean" ? raw.includeHeaders : true,
        acceptedCategories,
        categoryLabels,
        rules
    };
}

function resolveRuleChain(initialKey, normalizedRules) {
    let current = initialKey;
    const visited = new Set([current]);
    let matched = false;

    while (normalizedRules.has(current)) {
        const next = normalizedRules.get(current);
        matched = true;
        if (visited.has(next)) {
            // Arrêt propre en cas de cycle (ex: A -> B -> A)
            break;
        }
        visited.add(next);
        current = next;
    }

    return { finalValue: current, matched };
}

export function processRows(rows, config, targetColIndex) {
    const rawCategories = Array.isArray(config?.acceptedCategories) ? config.acceptedCategories : [];
    const rawRules = config?.rules && typeof config.rules === "object" ? config.rules : {};

    const acceptedSet = new Set(
        rawCategories
            .filter(cat => cat !== null && cat !== undefined)
            .map(cat => String(cat).trim().toUpperCase())
    );
    const normalizedRules = new Map(
        Object.entries(rawRules)
            .map(([src, tgt]) => [
                String(src ?? "").trim().toUpperCase(),
                String(tgt ?? "").trim().toUpperCase()
            ])
            .filter(([src, tgt]) => tgt !== "" && src !== tgt)
    );

    const results = [];

    for (let i = 1; i < rows.length; i++) {
        const newCells = [...rows[i]];
        const original = String(newCells[targetColIndex] ?? "").trim();
        const lookupKey = original.toUpperCase();

        const { finalValue, matched } = resolveRuleChain(lookupKey, normalizedRules);
        const final = matched ? finalValue : original;
        const isModified = matched && (final !== original);

        newCells[targetColIndex] = final;

        let status = "Correct";
        if (!acceptedSet.has(final.toUpperCase())) {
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
            const key = String(row.final ?? "").trim().toUpperCase();
            if (groups.has(key)) {
                groups.get(key).count++;
            } else {
                groups.set(key, { code: key, count: 1 });
            }
        }
    });

    return Array.from(groups.values()).sort(
        (a, b) => b.count - a.count || a.code.localeCompare(b.code)
    );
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
