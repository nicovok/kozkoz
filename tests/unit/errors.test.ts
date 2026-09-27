import { describe, it, expect } from 'bun:test';
import {
    HttpError,
    BadRequestError,
    NotFoundError,
    ServiceUnavailableError,
} from '../../api/errors';

describe('HttpError subclasses', () => {
    it('BadRequestError has status 400', () => {
        const e = new BadRequestError('bad input');
        expect(e.status).toBe(400);
        expect(e.message).toBe('bad input');
        expect(e instanceof HttpError).toBe(true);
    });

    it('NotFoundError has status 404', () => {
        const e = new NotFoundError('not found');
        expect(e.status).toBe(404);
        expect(e instanceof HttpError).toBe(true);
    });

    it('ServiceUnavailableError has status 503', () => {
        const e = new ServiceUnavailableError('down');
        expect(e.status).toBe(503);
        expect(e instanceof HttpError).toBe(true);
    });

    it('all subclasses are instanceof Error', () => {
        expect(new BadRequestError('x') instanceof Error).toBe(true);
        expect(new NotFoundError('x') instanceof Error).toBe(true);
        expect(new ServiceUnavailableError('x') instanceof Error).toBe(true);
    });
});
