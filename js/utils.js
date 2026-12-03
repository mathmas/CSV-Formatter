export function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugify(name) {
    return (name || "")
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "export";
}

export function decodeText(buffer) {
    try {
        return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch {
        return new TextDecoder("windows-1252").decode(buffer);
    }
}

export async function extractCsvFromZip(file) {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);

    if (bytes.length < 22) {
        throw new Error("Archive ZIP invalide.");
    }

    // 1. Localiser la fin du Central Directory (signature 0x06054b50 + longueur commentaire cohérente)
    let eocdOffset = -1;
    const minOffset = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOffset; i--) {
        if (
            view.getUint32(i, true) === 0x06054b50 &&
            view.getUint16(i + 20, true) === bytes.length - i - 22
        ) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error("Archive ZIP invalide.");
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let offset = view.getUint32(eocdOffset + 16, true);

    if (totalEntries === 0xFFFF || offset === 0xFFFFFFFF) {
        throw new Error("Archive ZIP64 non supportée.");
    }

    const nameDecoder = new TextDecoder("utf-8");
    const csvEntries = [];

    // 2. Parcourir les entrées du Central Directory
    for (let i = 0; i < totalEntries; i++) {
        if (offset + 46 > bytes.length || view.getUint32(offset, true) !== 0x02014b50) {
            throw new Error("En-tête ZIP corrompu.");
        }

        const generalFlag = view.getUint16(offset + 8, true);
        const compressionMethod = view.getUint16(offset + 10, true);
        const compressedSize = view.getUint32(offset + 20, true);
        const nameLength = view.getUint16(offset + 28, true);
        const extraLength = view.getUint16(offset + 30, true);
        const commentLength = view.getUint16(offset + 32, true);
        const localHeaderOffset = view.getUint32(offset + 42, true);

        const nextOffset = offset + 46 + nameLength + extraLength + commentLength;
        if (nextOffset > bytes.length) {
            throw new Error("En-tête ZIP tronqué.");
        }

        const fileName = nameDecoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
        offset = nextOffset;

        const isMacJunk = fileName.startsWith("__MACOSX/") || fileName.split("/").pop().startsWith("._");
        if (isMacJunk || fileName.endsWith("/") || !fileName.toLowerCase().endsWith(".csv")) {
            continue;
        }

        csvEntries.push({
            fileName,
            generalFlag,
            compressionMethod,
            compressedSize,
            localHeaderOffset
        });
    }

    if (csvEntries.length === 0) {
        throw new Error("Aucun fichier .csv trouvé dans cette archive ZIP.");
    }

    const target = csvEntries[0];

    if ((target.generalFlag & 0x0001) !== 0) {
        throw new Error("Archive ZIP chiffrée (protégée par mot de passe) non supportée.");
    }
    if (target.compressedSize === 0xFFFFFFFF || target.localHeaderOffset === 0xFFFFFFFF) {
        throw new Error("Entrée ZIP64 non supportée.");
    }
    if (
        target.localHeaderOffset + 30 > bytes.length ||
        view.getUint32(target.localHeaderOffset, true) !== 0x04034b50
    ) {
        throw new Error("En-tête local ZIP corrompu.");
    }

    // 3. Lire les données depuis le Local File Header
    const lfhNameLen = view.getUint16(target.localHeaderOffset + 26, true);
    const lfhExtraLen = view.getUint16(target.localHeaderOffset + 28, true);
    const dataStart = target.localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
    const dataEnd = dataStart + target.compressedSize;

    if (dataEnd > bytes.length) {
        throw new Error("Données ZIP corrompues ou tronquées.");
    }

    const compressedData = bytes.subarray(dataStart, dataEnd);
    let text;

    if (target.compressionMethod === 0) {
        // Non compressé (STORE)
        text = decodeText(compressedData);
    } else if (target.compressionMethod === 8) {
        // Compressé (DEFLATE)
        const stream = new Blob([compressedData])
            .stream()
            .pipeThrough(new DecompressionStream("deflate-raw"));
        const decompressedBuffer = await new Response(stream).arrayBuffer();
        text = decodeText(decompressedBuffer);
    } else {
        throw new Error(`Méthode de compression ZIP non supportée (${target.compressionMethod}).`);
    }

    return {
        text,
        fileName: target.fileName,
        totalCsvCount: csvEntries.length
    };
}
