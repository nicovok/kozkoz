import { describe, it, expect } from 'bun:test';
import { withErrors } from '../../api/middleware/errors';
import { NotFoundError, BadRequestError } from '../../api/errors';
import type { AppRequest } from '../../api/types';

const rawReq = new Request('http://x/test');
const appReq = Object.assign(rawReq, { params: {} }) as AppRequest;

// withErrors accepts a Handler (AppRequest => Response) but returns a RouteHandler (Request => Response)
describe('withErrors', () => {
    it('passes through a successful response', async () => {
        const handler = withErrors(() => new Response('ok', { status: 200 }));
        const res = await handler(rawReq);
        expect(res.status).toBe(200);
    });

    it('adds CORS headers to successful response', async () => {
        const handler = withErrors(() => new Response('ok'));
        const res = await handler(rawReq);
        expect(res.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
    });

    it('converts HttpError to JSON response with correct status', async () => {
        const handler = withErrors(() => { throw new NotFoundError('not found'); });
        const res = await handler(rawReq);
        expect(res.status).toBe(404);
        const body = await res.json() as { error: string };
        expect(body.error).toBe('not found');
    });

    it('adds CORS headers on HttpError response', async () => {
        const handler = withErrors(() => { throw new BadRequestError('bad'); });
        const res = await handler(rawReq);
        expect(res.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
    });

    it('converts unknown Error to 500', async () => {
        const handler = withErrors(() => { throw new Error('boom'); });
        const res = await handler(rawReq);
        expect(res.status).toBe(500);
        const body = await res.json() as { error: string };
        expect(body.error).toBe('Internal server error');
    });

    it('adds CORS headers on 500 response', async () => {
        const handler = withErrors(() => { throw new Error('boom'); });
        const res = await handler(rawReq);
        expect(res.headers.get('Access-Control-Allow-Origin')).toBeTruthy();
    });

    it('handles non-Error throws without crashing', async () => {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        const handler = withErrors(() => { throw 'string error'; });
        const res = await handler(rawReq);
        expect(res.status).toBe(500);
    });
});
