import Database from 'bun:sqlite';
import { readlink, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DbVersionNotFoundError } from '@shared';
import { applyReadPragmas, getDbDir, getDbName, getSymlinkPath } from '../db';
import { getSchemaVersion } from './schema';
import { listTimestampedFiles } from './db';

export type DbVersionInfo = {
    version: string;
    path: string;
    sizeBytes: number;
    isLatest: boolean;
    schemaVersion: number;
};

const _versionCache = new Map<string, Database>();

async function findNearestFloor(timestamp: string): Promise<string | null> {
    const prefix = `${getDbName()}.`;
    const suffix = '.db';
    const files = await listTimestampedFiles(); // newest-first
    for (const filename of files) {
        const ts = filename.slice(prefix.length, -suffix.length);
        if (ts <= timestamp) return ts;
    }
    return null;
}

const TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$/;

// Opens a historical DB snapshot by timestamp. Connections are cached for the process lifetime
// since snapshots are immutable — the pipeline never modifies a file after writing it.
export async function getDbVersion(timestamp: string): Promise<Database> {
    if (!TIMESTAMP_RE.test(timestamp)) {
        throw new DbVersionNotFoundError(`DB version not found: ${timestamp}`, null);
    }

    const cached = _versionCache.get(timestamp);
    if (cached) return cached;

    const dbPath = join(getDbDir(), `${getDbName()}.${timestamp}.db`);
    if (!(await Bun.file(dbPath).exists())) {
        const nearest = await findNearestFloor(timestamp);
        throw new DbVersionNotFoundError(`DB version not found: ${timestamp}`, nearest);
    }

    const db = new Database(dbPath, { readonly: true });
    applyReadPragmas(db);
    _versionCache.set(timestamp, db);
    return db;
}

export async function listDbVersions(): Promise<DbVersionInfo[]> {
    const prefix = `${getDbName()}.`;
    const suffix = '.db';
    const filenames = await listTimestampedFiles();

    let latestTarget: string | null = null;
    try {
        latestTarget = await readlink(getSymlinkPath());
    } catch {
        // symlink doesn't exist yet
    }

    const results: DbVersionInfo[] = [];
    for (const filename of filenames) {
        const filePath = join(getDbDir(), filename);
        const version = filename.slice(prefix.length, -suffix.length);
        const fileStat = await stat(filePath);
        const isLatest = latestTarget !== null && basename(latestTarget) === filename;

        let schemaVersion = 0;
        try {
            schemaVersion = getSchemaVersion(await getDbVersion(version));
        } catch {
            // unreadable DB, skip schema version
        }

        results.push({
            version,
            path: filePath,
            sizeBytes: fileStat.size,
            isLatest,
            schemaVersion,
        });
    }
    return results;
}

// Resolves a version string to a file path and download filename.
// Used by the API to locate the correct DB file without knowing the naming convention.
export function resolveDbPath(version: string): { path: string; filename: string } {
    const name = getDbName();
    if (version === 'latest') {
        return {
            path: getSymlinkPath(),
            filename: `${name}.latest.db`,
        };
    }
    if (!TIMESTAMP_RE.test(version)) {
        throw new Error(`Invalid DB version: ${version}`);
    }
    return {
        path: join(getDbDir(), `${name}.${version}.db`),
        filename: `${name}.${version}.db`,
    };
}
