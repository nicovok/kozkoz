import type Database from 'bun:sqlite';
import schemaSql from './schema.sql' with { type: 'text' };

// Increment when the schema changes in a backwards-incompatible way.
export const GTFS_SCHEMA_VERSION = 2;

export function getSchemaVersion(db: Database): number {
    return (db.query('PRAGMA user_version').get() as { user_version: number }).user_version;
}

export function applyGtfsSchema(db: Database): void {
    db.run(schemaSql);
    db.run(`PRAGMA user_version = ${GTFS_SCHEMA_VERSION}`);
}

export function registerFeed(db: Database, feedId: string): void {
    db.prepare(`INSERT OR REPLACE INTO feeds (feed_id, fetched_at) VALUES (?, ?)`)
        .run(feedId, new Date().toISOString());
}

// Prefixes an entity ID with the feed ID to avoid collisions when merging multiple feeds.
// e.g. ns('bkk', 'route_42') → 'bkk:route_42'
export function ns(feedId: string, id: string): string {
    return `${feedId}:${id}`;
}

// Same as ns() but returns null for absent optional IDs rather than a namespaced empty string.
export function nsOpt(feedId: string, id: string | undefined | null): string | null {
    return id ? ns(feedId, id) : null;
}
