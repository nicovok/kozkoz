import { describe, it, expect } from 'bun:test';
import { pipe } from '../../api/middleware/pipe';
import type { Handler } from '../../api/types';
import { makeRequest } from '../helpers/request';

const req = makeRequest('http://x/');

describe('pipe', () => {
    it('returns handler unchanged when no middleware', () => {
        const handler: Handler = () => new Response('ok');
        const piped = pipe(handler);
        expect(piped).toBe(handler);
    });

    it('applies one middleware', () => {
        const calls: string[] = [];
        const handler: Handler = () => {
            calls.push('handler');
            return new Response('ok');
        };
        const m1 =
            (h: Handler): Handler =>
            (r) => {
                calls.push('m1');
                return h(r);
            };

        const piped = pipe(handler, m1);
        piped(req);
        expect(calls).toEqual(['m1', 'handler']);
    });

    it('applies middlewares left to right (pipe order)', () => {
        // pipe(handler, m1, m2) = m2(m1(handler))
        // so the outermost call is m2, then m1, then handler
        const calls: string[] = [];
        const handler: Handler = () => {
            calls.push('handler');
            return new Response('ok');
        };
        const m1 =
            (h: Handler): Handler =>
            (r) => {
                calls.push('m1');
                return h(r);
            };
        const m2 =
            (h: Handler): Handler =>
            (r) => {
                calls.push('m2');
                return h(r);
            };

        const piped = pipe(handler, m1, m2);
        piped(req);
        expect(calls).toEqual(['m2', 'm1', 'handler']);
    });
});
