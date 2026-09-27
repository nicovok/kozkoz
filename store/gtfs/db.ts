import Database from 'bun:sqlite';
import { mkdir, rename, symlink, unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { DbNotInitializedError, Logger } from '@shared';
import { getDbDir, getDbName, makeTimestamp, applyPragmas, getSymlinkPath } from '../db';
import { GTFS_SCHEMA_VERSION, getSchemaVersion } from './schema';

const log = new Logger('db');

let _db: Database | null = null;

// Returns timestamped DB filenames sorted newest-first, excluding the symlink itself.
export async function listTimestampedFiles(): Promise<string[]> {
    try {
        const files = await Array.fromAsync(new Bun.Glob(`${getDbName()}.*.db`).scan(getDbDir()));
        return files.sort().reverse();
    } catch (err) {
        log.warn('Could not read DB dir:', err);
        return [];
    }
}

async function findLatestDbFile(): Promise<string | null> {
    const files = await listTimestampedFiles();
    return files[0] ? join(getDbDir(), files[0]) : null;
}

async function ensureSymlink(): Promise<boolean> {
    if (await Bun.file(getSymlinkPath()).exists()) return true;

    const latest = await findLatestDbFile();
    if (!latest) return false;

    log.log(`Symlink missing. Recovering to: ${latest}`);
    await symlink(latest, getSymlinkPath());
    return true;
}

export async function initGtfsDb(): Promise<boolean> {
    await mkdir(getDbDir(), { recursive: true });
    const available = await ensureSymlink();

    if (available && !_db) {
        _db = new Database(getSymlinkPath(), { readwrite: true });
        applyPragmas(_db);
        const version = getSchemaVersion(_db);
        if (version !== GTFS_SCHEMA_VERSION) {
            log.warn(
                `Schema version mismatch: DB has v${version}, binary expects v${GTFS_SCHEMA_VERSION}. ` +
                    `A rebuild will produce a correctly versioned DB.`,
            );
        }
    }

    return available;
}

export function getGtfsDb(): Database {
    if (!_db) throw new DbNotInitializedError('DB not initialized — call initGtfsDb() first');
    return _db;
}

// Re-opens the DB after the pipeline subprocess swaps the symlink to a new build.
export function reopenGtfsDb(): void {
    if (_db) {
        _db.close();
        _db = new Database(getSymlinkPath(), { readwrite: true });
        applyPragmas(_db);
    }
}

export async function openShadowDb(): Promise<{ db: Database; path: string }> {
    await mkdir(getDbDir(), { recursive: true });
    const shadowPath = join(getDbDir(), `${getDbName()}.${makeTimestamp()}.db`);
    const db = new Database(shadowPath, { create: true, readwrite: true });
    applyPragmas(db);
    return { db, path: shadowPath };
}

export async function swapDb(shadow: Database, shadowPath: string): Promise<void> {
    shadow.run('PRAGMA wal_checkpoint(TRUNCATE)');
    shadow.close();

    // Atomic symlink swap: create a temp link then rename it over the existing symlink
    const tmpLink = getSymlinkPath() + '.tmp';
    await unlink(tmpLink).catch(() => {});
    await symlink(shadowPath, tmpLink);
    await rename(tmpLink, getSymlinkPath());

    _db?.close();
    _db = new Database(getSymlinkPath(), { readwrite: true });
    applyPragmas(_db);
    log.log(`Active DB: ${shadowPath} (schema v${getSchemaVersion(_db)})`);

    await pruneOldDbFiles(shadowPath);
}

async function pruneOldDbFiles(keepPath: string): Promise<void> {
    const files = await listTimestampedFiles();
    const keepName = basename(keepPath);
    for (const filename of files) {
        if (filename === keepName) continue;
        for (const suffix of ['', '-shm', '-wal']) {
            await unlink(join(getDbDir(), filename + suffix)).catch(() => {});
        }
    }
}
