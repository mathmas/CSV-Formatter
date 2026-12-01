export function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
}

export function slugify(name) {
    return (name || "export")
        .toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
}

function decodeText(buffer) {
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

    // 1. Localiser la fin du Central Directory (signature 0x06054b50)
    let eocdOffset = -1;
    const minOffset = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minOffset; i--) {
        if (view.getUint32(i, true) === 0x06054b50) {
            eocdOffset = i;
            break;
        }
    }
    if (eocdOffset === -1) {
        throw new Error("Archive ZIP invalide.");
    }

    const totalEntries = view.getUint16(eocdOffset + 10, true);
    let offset = view.getUint32(eocdOffset + 16, true);
    const nameDecoder = new TextDecoder("utf-8");

    // 2. Parcourir les entrées du Central Directory
    for (let i = 0; i < totalEntries; i++) {
        if (view.getUint32(offset, true) !== 0x02014b50) {
            throw new Error("En-tête ZIP corrompu.");
        }

        const compressionMethod = view.getUint16(offset + 10, true);
        const compressedSize = view.getUint32(offset + 20, true);
        const nameLength = view.getUint16(offset + 28, true);
        const extraLength = view.getUint16(offset + 30, true);
        const commentLength = view.getUint16(offset + 32, true);
        const localHeaderOffset = view.getUint32(offset + 42, true);

        const fileName = nameDecoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength));
        offset += 46 + nameLength + extraLength + commentLength;

        const isMacJunk = fileName.startsWith("__MACOSX/") || fileName.split("/").pop().startsWith("._");
        if (isMacJunk || fileName.endsWith("/") || !fileName.toLowerCase().endsWith(".csv")) {
            continue;
        }

        // 3. Lire les données depuis le Local File Header
        const lfhNameLen = view.getUint16(localHeaderOffset + 26, true);
        const lfhExtraLen = view.getUint16(localHeaderOffset + 28, true);
        const dataStart = localHeaderOffset + 30 + lfhNameLen + lfhExtraLen;
        const compressedData = bytes.subarray(dataStart, dataStart + compressedSize);

        if (compressionMethod === 0) {
            // Non compressé (STORE)
            return decodeText(compressedData);
        } else if (compressionMethod === 8) {
            // Compressé (DEFLATE)
            const stream = new Blob([compressedData])
                .stream()
                .pipeThrough(new DecompressionStream("deflate-raw"));
            const decompressedBuffer = await new Response(stream).arrayBuffer();
            return decodeText(decompressedBuffer);
        } else {
            throw new Error(`Méthode de compression ZIP non supportée (${compressionMethod}).`);
        }
    }

    throw new Error("Aucun fichier .csv trouvé dans cette archive ZIP.");
}