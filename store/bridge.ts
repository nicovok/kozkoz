import Database from 'bun:sqlite';
import { existsSync } from 'node:fs';
import { DbNotInitializedError } from '@shared';
import { applyReadPragmas, getSymlinkPath, getRtDbPath } from './db';

let _bridge: Database | null = null;

function openConnection(): Database {
    const db = new Database(getSymlinkPath(), { readonly: true });
    applyReadPragmas(db);
    db.run(`ATTACH '${getRtDbPath()}' AS rt`);
    db.run(`PRAGMA rt.cache_size = -32000`);
    return db;
}

export function initBridge(): void {
    if (!existsSync(getSymlinkPath())) return; // no GTFS DB yet, first run, wait for pipeline
    _bridge = openConnection();
}

export function getDb(): Database {
    if (!_bridge) throw new DbNotInitializedError('DB not initialized, call initBridge() first');
    return _bridge;
}

// Re-opens the bridge after the pipeline swaps the GTFS symlink to a new build.
// Opens the new connection before closing the old one so _bridge is never null mid-swap.
export function refreshBridge(): void {
    if (!existsSync(getSymlinkPath())) {
        _bridge?.close();
        _bridge = null;
        return;
    }
    const next = openConnection();
    const old = _bridge;
    _bridge = next;
    old?.close();
}
