import type Database from 'bun:sqlite';
import { join, resolve } from 'node:path';

export let DB_DIR      = resolve('./data');
export let DB_NAME     = 'kozkoz';
export let symlinkPath = join(DB_DIR, `${DB_NAME}.db`);
export let rtDbPath    = join(DB_DIR, `${DB_NAME}-rt.db`);

export function initDatabaseConfig(dir: string, name: string): void {
    DB_DIR      = dir;
    DB_NAME     = name;
    symlinkPath = join(dir, `${name}.db`);
    rtDbPath    = join(dir, `${name}-rt.db`);
}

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
