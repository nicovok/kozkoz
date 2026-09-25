import type Database from 'bun:sqlite';
import { join, resolve } from 'node:path';

export const DB_DIR = resolve(Bun.env.DB_DIR ?? './data');
export const DB_NAME = Bun.env.DB_NAME ?? 'transcore';
export const symlinkPath = join(DB_DIR, `${DB_NAME}.db`);

// Returns a filesystem-safe timestamp: ISO-8601 with colons replaced, e.g. 2026-09-17T10-30-00Z
export function makeTimestamp(): string {
    return new Date().toISOString().slice(0, 19).replace(/:/g, '-') + 'Z';
}

// WAL mode for concurrent reads during pipeline writes; NORMAL sync balances durability and speed.
// cache_size = -32000 means 32MB in-memory page cache.
export function applyPragmas(db: Database): void {
    db.run(`
        PRAGMA journal_mode = WAL;
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -32000;
    `);
}

export function applyReadPragmas(db: Database): void {
    db.run(`
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -32000;
    `);
}
