import Database from 'bun:sqlite';
import { existsSync } from 'node:fs';
import { DbNotInitializedError } from '@core';
import { applyReadPragmas, symlinkPath } from './db';
import { rtDbPath } from './rt/db';

let _bridge: Database | null = null;

export function initBridge(): void {
    if (!existsSync(symlinkPath)) return; // no GTFS DB yet — first run, wait for pipeline
    const db = new Database(symlinkPath, { readonly: true });
    applyReadPragmas(db);
    db.run(`ATTACH '${rtDbPath}' AS rt`);
    db.run(`PRAGMA rt.cache_size = -32000`);
    _bridge = db;
}

export function getDb(): Database {
    if (!_bridge) throw new DbNotInitializedError('DB not initialized — call initBridge() first');
    return _bridge;
}

// Re-opens the bridge after the pipeline swaps the GTFS symlink to a new build.
export function refreshBridge(): void {
    _bridge?.close();
    initBridge();
}
