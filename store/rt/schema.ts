import type Database from 'bun:sqlite';
import schemaSql from './schema.sql' with { type: 'text' };

// Increment when the schema changes in a backwards-incompatible way.
export const RT_SCHEMA_VERSION = 3;

export function applyRtSchema(db: Database): void {
    const { user_version } = db.query('PRAGMA user_version').get() as { user_version: number };
    if (user_version > 0 && user_version < RT_SCHEMA_VERSION) {
        // RT data is ephemeral — drop all tables and recreate on schema change
        for (const table of [
            'service_alert_entities',
            'service_alerts',
            'trip_delays',
            'vehicle_positions',
            'vehicles',
        ]) {
            db.run(`DROP TABLE IF EXISTS ${table}`);
        }
    }
    db.run(schemaSql);
    db.run(`PRAGMA user_version = ${RT_SCHEMA_VERSION}`);
}
