import { describe, it, expect, beforeEach } from 'bun:test';
import { withAuth, initAuth } from '../../api/middleware/auth';
import type { Handler } from '../../api/types';

const ok: Handler = () => new Response('ok', { status: 200 });
const req = (authHeader?: string): Parameters<Handler>[0] => {
    const headers: Record<string, string> = {};
    if (authHeader) headers['Authorization'] = authHeader;
    return Object.assign(new Request('http://x/', { headers }), { params: {} }) as Parameters<Handler>[0];
};

beforeEach(() => initAuth([])); // reset to no-auth mode before each test

describe('withAuth -- no keys configured', () => {
    it('passes all requests through', async () => {
        const res = await withAuth(ok)(req());
        expect(res.status).toBe(200);
    });

    it('passes even when Authorization header is absent', async () => {
        const res = await withAuth(ok)(req());
        expect(res.status).toBe(200);
    });
});

describe('withAuth -- keys configured', () => {
    beforeEach(() => initAuth(['secret-key']));

    it('returns 401 with no Authorization header', async () => {
        const res = await withAuth(ok)(req());
        expect(res.status).toBe(401);
        const body = await res.json() as { error: string };
        expect(body.error).toBe('Unauthorized');
    });

    it('returns 401 for wrong token', async () => {
        const res = await withAuth(ok)(req('Bearer wrong-key'));
        expect(res.status).toBe(401);
    });

    it('returns 401 when Authorization is not Bearer', async () => {
        const res = await withAuth(ok)(req('Basic dXNlcjpwYXNz'));
        expect(res.status).toBe(401);
    });

    it('calls handler for correct token', async () => {
        const res = await withAuth(ok)(req('Bearer secret-key'));
        expect(res.status).toBe(200);
    });

    it('includes CORS headers on 401', async () => {
        const res = await withAuth(ok)(req());
        expect(res.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
    });
});

describe('withAuth -- multiple keys', () => {
    beforeEach(() => initAuth(['key-a', 'key-b']));

    it('accepts key-a', async () => {
        expect((await withAuth(ok)(req('Bearer key-a'))).status).toBe(200);
    });

    it('accepts key-b', async () => {
        expect((await withAuth(ok)(req('Bearer key-b'))).status).toBe(200);
    });

    it('rejects unknown key', async () => {
        expect((await withAuth(ok)(req('Bearer key-c'))).status).toBe(401);
    });
});
