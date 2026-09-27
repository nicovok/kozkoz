import { describe, it, expect } from 'bun:test';
import { ns, nsOpt } from '../../ingest/static/ids';

describe('ns', () => {
    it('builds a namespaced ID', () => {
        expect(ns('bkk', 'route', '123')).toBe('bkk:route:123');
    });

    it('handles empty segments without error', () => {
        expect(ns('', 'route', '1')).toBe(':route:1');
    });
});

describe('nsOpt', () => {
    it('returns namespaced ID when value is present', () => {
        expect(nsOpt('bkk', 'route', '123')).toBe('bkk:route:123');
    });

    it('returns null for null', () => {
        expect(nsOpt('bkk', 'route', null)).toBeNull();
    });

    it('returns null for undefined', () => {
        expect(nsOpt('bkk', 'route', undefined)).toBeNull();
    });

    it('returns null for empty string', () => {
        expect(nsOpt('bkk', 'route', '')).toBeNull();
    });
});
