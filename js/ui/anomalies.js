export function renderAnomalies(anomalyGroups, config, onUpdate) {
    const container = document.getElementById("anomalies-container");
    container.innerHTML = "";

    if (anomalyGroups.length === 0) {
        container.textContent = "Aucune anomalie détectée.";
        return;
    }

    anomalyGroups.forEach(group => {
        const item = document.createElement("form");
        const label = document.createElement("span");
        label.textContent = `${group.code} (${group.count} ligne(s))`;

        const btnAllow = document.createElement("button");
        btnAllow.type = "button";
        btnAllow.textContent = "Autoriser";
        btnAllow.addEventListener("click", () => {
            if (!config.acceptedCategories.includes(group.code)) {
                config.acceptedCategories.push(group.code);
            }
            onUpdate();
        });

        const input = document.createElement("input");
        input.type = "text";
        input.placeholder = "Ex: 401REST";

        const btnReplace = document.createElement("button");
        btnReplace.type = "submit";
        btnReplace.textContent = "Remplacer";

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

        item.append(label, btnAllow, input, btnReplace);
        container.appendChild(item);
    });
}