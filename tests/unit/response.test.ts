import { describe, it, expect } from 'bun:test';
import { json, jsonError } from '../../api/response';

describe('json', () => {
    it('sets Content-Type to application/json', () => {
        const res = json({ a: 1 });
        expect(res.headers.get('Content-Type')).toBe('application/json');
    });

    it('defaults to status 200', () => {
        expect(json({}).status).toBe(200);
    });

    it('respects custom status', () => {
        expect(json({}, 201).status).toBe(201);
    });

    it('serializes the body', async () => {
        const res = json({ hello: 'world' });
        const body = await res.json();
        expect(body).toEqual({ hello: 'world' });
    });
});

describe('jsonError', () => {
    it('wraps message in error key', async () => {
        const res = jsonError('Not Found', 404);
        expect(res.status).toBe(404);
        const body = await res.json();
        expect(body).toEqual({ error: 'Not Found' });
    });
});
