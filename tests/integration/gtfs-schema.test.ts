import { describe, it, expect } from 'bun:test';
import Database from 'bun:sqlite';
import {
    applyGtfsSchema,
    registerFeed,
    getSchemaVersion,
    GTFS_SCHEMA_VERSION,
} from '../../store/gtfs/schema';
import { tables } from '../helpers/db';

describe('applyGtfsSchema', () => {
    it('creates all required tables', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        const tableNames = tables(db);
        for (const table of [
            'feeds',
            'agency',
            'routes',
            'stops',
            'trips',
            'stop_times',
            'calendar',
            'calendar_dates',
            'shapes',
        ]) {
            expect(tableNames).toContain(table);
        }
    });

    it('sets user_version to GTFS_SCHEMA_VERSION', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        expect(getSchemaVersion(db)).toBe(GTFS_SCHEMA_VERSION);
    });

    it('is idempotent (can be applied twice)', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        expect(() => applyGtfsSchema(db)).not.toThrow();
    });
});

describe('registerFeed', () => {
    it('inserts a feed row', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        registerFeed(db, 'bkk');
        const row = db.query('SELECT feed_id FROM feeds WHERE feed_id = ?').get('bkk') as {
            feed_id: string;
        } | null;
        expect(row?.feed_id).toBe('bkk');
    });

    it('upserts -- calling twice does not create a duplicate', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        registerFeed(db, 'bkk');
        registerFeed(db, 'bkk');
        const { count } = db
            .query('SELECT COUNT(*) as count FROM feeds WHERE feed_id = ?')
            .get('bkk') as { count: number };
        expect(count).toBe(1);
    });

    it('can register multiple feeds', () => {
        const db = new Database(':memory:');
        applyGtfsSchema(db);
        registerFeed(db, 'bkk');
        registerFeed(db, 'mav');
        const { count } = db.query('SELECT COUNT(*) as count FROM feeds').get() as {
            count: number;
        };
        expect(count).toBe(2);
    });
});
