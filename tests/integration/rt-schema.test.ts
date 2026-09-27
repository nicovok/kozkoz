import { describe, it, expect } from 'bun:test';
import Database from 'bun:sqlite';
import { applyRtSchema, RT_SCHEMA_VERSION } from '../../store/rt/schema';

function tables(db: Database): string[] {
    return (db.query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as { name: string }[])
        .map(r => r.name);
}

describe('applyRtSchema', () => {
    it('creates all RT tables', () => {
        const db = new Database(':memory:');
        applyRtSchema(db);
        const t = tables(db);
        for (const table of ['vehicles', 'vehicle_positions', 'trip_delays', 'service_alerts', 'service_alert_entities']) {
            expect(t).toContain(table);
        }
    });

    it('sets user_version to RT_SCHEMA_VERSION', () => {
        const db = new Database(':memory:');
        applyRtSchema(db);
        const { user_version } = db.query('PRAGMA user_version').get() as { user_version: number };
        expect(user_version).toBe(RT_SCHEMA_VERSION);
    });

    it('is idempotent (can be applied twice)', () => {
        const db = new Database(':memory:');
        applyRtSchema(db);
        expect(() => applyRtSchema(db)).not.toThrow();
    });

    it('drops and recreates tables on schema upgrade', () => {
        const db = new Database(':memory:');
        // Simulate an old schema version
        db.run(`
            CREATE TABLE IF NOT EXISTS vehicles (id TEXT PRIMARY KEY);
            PRAGMA user_version = 1;
        `);
        applyRtSchema(db);
        // Tables should still exist after upgrade
        expect(tables(db)).toContain('vehicles');
        expect(tables(db)).toContain('vehicle_positions');
    });
});
