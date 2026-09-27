import { describe, it, expect, beforeEach } from 'bun:test';
import {
    makeTimestamp,
    getDbDir,
    getDbName,
    getSymlinkPath,
    getRtDbPath,
    initDatabaseConfig,
} from '../../store/db';

describe('makeTimestamp', () => {
    it('returns a filesystem-safe ISO-8601 string', () => {
        const ts = makeTimestamp();
        expect(ts).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z$/);
    });

    it('contains no colons', () => {
        expect(makeTimestamp()).not.toContain(':');
    });

    it('ends with Z', () => {
        expect(makeTimestamp().endsWith('Z')).toBe(true);
    });
});

describe('initDatabaseConfig / getters', () => {
    beforeEach(() => {
        initDatabaseConfig('/data/test', 'mydb');
    });

    it('getDbDir returns the configured dir', () => {
        expect(getDbDir()).toBe('/data/test');
    });

    it('getDbName returns the configured name', () => {
        expect(getDbName()).toBe('mydb');
    });

    it('getSymlinkPath is dir/name.db', () => {
        expect(getSymlinkPath()).toBe('/data/test/mydb.db');
    });

    it('getRtDbPath is dir/name-rt.db', () => {
        expect(getRtDbPath()).toBe('/data/test/mydb-rt.db');
    });

    it('re-initializing with new values updates getters', () => {
        initDatabaseConfig('/other', 'other');
        expect(getDbDir()).toBe('/other');
        expect(getDbName()).toBe('other');
    });
});
