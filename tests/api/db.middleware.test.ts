import { describe, it, expect } from 'bun:test';
import { mock } from 'bun:test';
import { withErrors } from '../../api/middleware/errors';
import { ServiceUnavailableError } from '../../api/errors';
import { DbNotInitializedError } from '../../shared/errors';
import type { AppRequest, DbHandler } from '../../api/types';

// withDb depends on getDb() from @store which requires a real DB on disk.
// We test its behaviour by importing the module after mocking @store.
// Because Bun resolves path aliases at module load, we mock the resolved path.

const rawReq = new Request('http://x/');
const appReq = Object.assign(rawReq, { params: {} }) as AppRequest;

// A minimal mock that satisfies the Database interface for our tests
const fakeDb = { query: () => ({ get: () => null, all: () => [] }) } as never;

describe('withDb', () => {
    it('injects the DB into the handler when getDb() succeeds', async () => {
        let receivedDb: unknown = undefined;

        await mock.module('../../store/bridge', () => ({
            getDb: () => fakeDb,
            initBridge: () => {},
            refreshBridge: () => {},
        }));

        const { withDb } = await import('../../api/middleware/db');

        const handler: DbHandler = (_req, db) => {
            receivedDb = db;
            return new Response('ok');
        };

        await withDb(handler)(appReq);
        expect(receivedDb).toBe(fakeDb);
    });

    it('re-throws DbNotInitializedError as ServiceUnavailableError', async () => {
        await mock.module('../../store/bridge', () => ({
            getDb: () => { throw new DbNotInitializedError('not ready'); },
            initBridge: () => {},
            refreshBridge: () => {},
        }));

        const { withDb } = await import('../../api/middleware/db');
        const handler: DbHandler = () => new Response('ok');

        await expect(withDb(handler)(appReq)).rejects.toBeInstanceOf(ServiceUnavailableError);
    });

    it('re-throws other errors unchanged', async () => {
        const boom = new Error('some other error');
        await mock.module('../../store/bridge', () => ({
            getDb: () => { throw boom; },
            initBridge: () => {},
            refreshBridge: () => {},
        }));

        const { withDb } = await import('../../api/middleware/db');
        const handler: DbHandler = () => new Response('ok');

        await expect(withDb(handler)(appReq)).rejects.toBe(boom);
    });

    it('combined with withErrors: DbNotInitializedError produces 503 JSON', async () => {
        await mock.module('../../store/bridge', () => ({
            getDb: () => { throw new DbNotInitializedError('not ready'); },
            initBridge: () => {},
            refreshBridge: () => {},
        }));

        const { withDb } = await import('../../api/middleware/db');
        const handler: DbHandler = () => new Response('ok');
        const piped = withErrors(withDb(handler));
        const res = await piped(rawReq);

        expect(res.status).toBe(503);
        const body = await res.json() as { error: string };
        expect(body.error).toContain('not yet available');
    });
});
