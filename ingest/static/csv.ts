import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

function parseCsvLine(line: string): string[] {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
        const char = line[i]!;

        if (inQuotes) {
            const isEscapedQuote = char === '"' && line[i + 1] === '"';
            const isClosingQuote = char === '"' && !isEscapedQuote;

            if (isEscapedQuote) {
                current += '"';
                i++;
                continue;
            }
            if (isClosingQuote) {
                inQuotes = false;
                continue;
            }

            current += char;
            continue;
        }

        if (char === '"') {
            inQuotes = true;
            continue;
        }
        if (char === ',') {
            fields.push(current);
            current = '';
            continue;
        }

        current += char;
    }

    fields.push(current);
    return fields;
}

export async function* parseCsv<T extends Record<string, string>>(
    filePath: string,
): AsyncGenerator<T> {
    const reader = createInterface({
        input: createReadStream(filePath),
        crlfDelay: Infinity,
    });

    let headers: string[] | null = null;

    for await (const line of reader) {
        if (!line.trim()) continue;

        if (headers === null) {
            const raw = parseCsvLine(line);
            raw[0] = raw[0]?.replace(/^\uFEFF/, '') ?? ''; // strip UTF-8 BOM
            headers = raw.map((header) => header.trim());
            continue;
        }

        const values = parseCsvLine(line);
        yield Object.fromEntries(
            headers.map((header, index) => [header, values[index]?.trim() ?? '']),
        ) as T;
    }
}
