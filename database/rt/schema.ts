import type Database from 'bun:sqlite';
import schemaSql from './schema.sql' with { type: 'text' };

// Increment when the schema changes in a backwards-incompatible way.
export const RT_SCHEMA_VERSION = 1;

export function applyRtSchema(db: Database): void {
    db.run(schemaSql);
    db.run(`PRAGMA user_version = ${RT_SCHEMA_VERSION}`);
}
