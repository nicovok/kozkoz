import type Database from 'bun:sqlite';
import { parseCsv } from './csv';

const BATCH_SIZE = 1000;

export type SQLValue = string | number | bigint | boolean | null | Uint8Array;

async function batchInsert<T>(
    source: AsyncGenerator<T>,
    inserter: (batch: T[]) => void,
): Promise<number> {
    let batch: T[] = [];
    let total = 0;

    for await (const row of source) {
        batch.push(row);
        if (batch.length >= BATCH_SIZE) {
            inserter(batch);
            total += batch.length;
            batch = [];
        }
    }
    if (batch.length > 0) {
        inserter(batch);
        total += batch.length;
    }
    return total;
}

export async function loadFile<T extends Record<string, string>>(
    db: Database,
    filePath: string,
    sql: string,
    mapper: (row: T) => SQLValue[],
): Promise<number> {
    const stmt = db.prepare(sql);
    const insert = db.transaction((batch: T[]) => {
        for (const row of batch) stmt.run(...mapper(row));
    });
    return batchInsert(parseCsv<T>(filePath), insert);
}
