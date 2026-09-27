import { describe, it, expect } from 'bun:test';
import { mock } from 'bun:test';
import type Database from 'bun:sqlite';
import { withErrors } from '../../api/middleware/errors';
import { ServiceUnavailableError } from '../../api/errors';
import { DbNotInitializedError } from '../../shared/errors';
import type { DbHandler } from '../../api/types';
import { makeRequest } from '../helpers/request';

// withDb depends on getDb() from @store which requires a real DB on disk.
// We test its behaviour by importing the module after mocking @store.
// Because Bun resolves path aliases at module load, we mock the resolved path.

const appReq = makeRequest('http://x/');
const fakeDb = { query: () => ({ get: () => null, all: () => [] }) } as unknown as Database;

async function setupMock(getDb: () => unknown) {
    await mock.module('../../store/bridge', () => ({
        getDb,
        initBridge: () => {},
        refreshBridge: () => {},
    }));
    return import('../../api/middleware/db');
}

describe('withDb', () => {
    it('injects the DB into the handler when getDb() succeeds', async () => {
        let receivedDb: unknown = undefined;
        const { withDb } = await setupMock(() => fakeDb);

        const handler: DbHandler = (_req, db) => {
            receivedDb = db;
            return new Response('ok');
        };

        await withDb(handler)(appReq);
        expect(receivedDb).toBe(fakeDb);
    });

    it('re-throws DbNotInitializedError as ServiceUnavailableError', async () => {
        const { withDb } = await setupMock(() => {
            throw new DbNotInitializedError('not ready');
        });
        const handler: DbHandler = () => new Response('ok');

        await expect(withDb(handler)(appReq)).rejects.toBeInstanceOf(ServiceUnavailableError);
    });

    it('re-throws other errors unchanged', async () => {
        const boom = new Error('some other error');
        const { withDb } = await setupMock(() => {
            throw boom;
        });
        const handler: DbHandler = () => new Response('ok');

        await expect(withDb(handler)(appReq)).rejects.toBe(boom);
    });

    it('combined with withErrors: DbNotInitializedError produces 503 JSON', async () => {
        const { withDb } = await setupMock(() => {
            throw new DbNotInitializedError('not ready');
        });
        const handler: DbHandler = () => new Response('ok');
        const piped = withErrors(withDb(handler));
        const res = await piped(appReq);

        expect(res.status).toBe(503);
        const body = (await res.json()) as { error: string };
        expect(body.error).toContain('not yet available');
    });
});
