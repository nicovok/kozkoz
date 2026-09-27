import type Database from 'bun:sqlite';
import { join } from 'node:path';
import { DbNotInitializedError } from '@shared';

type DbConfig = {
    dir: string;
    name: string;
    symlinkPath: string;
    rtDbPath: string;
};

let _cfg: DbConfig | null = null;

export function initDatabaseConfig(dir: string, name: string): void {
    _cfg = {
        dir,
        name,
        symlinkPath: join(dir, `${name}.db`),
        rtDbPath: join(dir, `${name}-rt.db`),
    };
}

function getCfg(): DbConfig {
    if (!_cfg)
        throw new DbNotInitializedError(
            'DB config not initialized -- call initDatabaseConfig() first',
        );
    return _cfg;
}

export function getDbDir(): string {
    return getCfg().dir;
}
export function getDbName(): string {
    return getCfg().name;
}
export function getSymlinkPath(): string {
    return getCfg().symlinkPath;
}
export function getRtDbPath(): string {
    return getCfg().rtDbPath;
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
