import { describe, it, expect } from 'bun:test';
import { parseIntParam, parseFloatParam, parseDateParam } from '../../api/validators/params';
import { parsePagination } from '../../api/validators/pagination';
import { parseDeparturesQuery } from '../../api/validators/departures';
import { parseNearbyQuery } from '../../api/validators/nearby';
import { parseTripListQuery } from '../../api/validators/trips';
import { parseServiceAlertHistoryQuery } from '../../api/validators/service_alerts';
import { parseBboxQuery } from '../../api/validators/vehicles';
import { BadRequestError } from '../../api/errors';

function makeUrl(path: string): URL {
    return new URL(`http://x${path}`);
}

describe('parseIntParam', () => {
    it('returns value for a valid integer', () => {
        expect(parseIntParam('n', '5', { default: 0 })).toBe(5);
    });

    it('returns default for null', () => {
        expect(parseIntParam('n', null, { default: 10 })).toBe(10);
    });

    it('returns default for empty string', () => {
        expect(parseIntParam('n', '', { default: 10 })).toBe(10);
    });

    it('throws for non-integer', () => {
        expect(() => parseIntParam('n', 'abc', { default: 0 })).toThrow(BadRequestError);
    });

    it('throws for float string', () => {
        expect(() => parseIntParam('n', '1.5', { default: 0 })).toThrow(BadRequestError);
    });

    it('throws below min', () => {
        expect(() => parseIntParam('n', '0', { min: 1, default: 5 })).toThrow(BadRequestError);
    });

    it('throws above max', () => {
        expect(() => parseIntParam('n', '1001', { max: 1000, default: 100 })).toThrow(
            BadRequestError,
        );
    });

    it('accepts value at boundary', () => {
        expect(parseIntParam('n', '1', { min: 1, max: 1, default: 0 })).toBe(1);
    });
});

describe('parseFloatParam', () => {
    it('parses a valid float', () => {
        expect(parseFloatParam('lat', '47.5', { required: true, min: -90, max: 90 })).toBeCloseTo(
            47.5,
        );
    });

    it('throws when missing and required', () => {
        expect(() => parseFloatParam('lat', null, { required: true, min: -90, max: 90 })).toThrow(
            BadRequestError,
        );
    });

    it('throws for non-numeric string', () => {
        expect(() => parseFloatParam('lat', 'abc', { required: true, min: -90, max: 90 })).toThrow(
            BadRequestError,
        );
    });

    it('throws below min', () => {
        expect(() => parseFloatParam('lat', '-91', { required: true, min: -90, max: 90 })).toThrow(
            BadRequestError,
        );
    });

    it('throws above max', () => {
        expect(() =>
            parseFloatParam('lng', '181', { required: true, min: -180, max: 180 }),
        ).toThrow(BadRequestError);
    });
});

describe('parseDateParam', () => {
    it('returns null for null input', () => {
        expect(parseDateParam('since', null)).toBeNull();
    });

    it('accepts ISO date string', () => {
        expect(parseDateParam('since', '2024-03-15')).toBe('2024-03-15');
    });

    it('throws for invalid date', () => {
        expect(() => parseDateParam('since', 'not-a-date')).toThrow(BadRequestError);
    });
});

describe('parsePagination', () => {
    it('returns defaults when no params', () => {
        expect(parsePagination(makeUrl('/'))).toEqual({ limit: 100, offset: 0 });
    });

    it('parses limit', () => {
        expect(parsePagination(makeUrl('/?limit=50')).limit).toBe(50);
    });

    it('parses offset', () => {
        expect(parsePagination(makeUrl('/?offset=20')).offset).toBe(20);
    });

    it('throws when limit > 1000', () => {
        expect(() => parsePagination(makeUrl('/?limit=1001'))).toThrow(BadRequestError);
    });

    it('throws when limit < 1', () => {
        expect(() => parsePagination(makeUrl('/?limit=0'))).toThrow(BadRequestError);
    });

    it('throws for negative offset', () => {
        expect(() => parsePagination(makeUrl('/?offset=-1'))).toThrow(BadRequestError);
    });
});

describe('parseDeparturesQuery', () => {
    it('normalizes HH:MM time to HH:MM:SS', () => {
        const q = parseDeparturesQuery(makeUrl('/?date=2024-03-15&time=08:30'));
        expect(q.time).toBe('08:30:00');
    });

    it('keeps HH:MM:SS as-is', () => {
        const q = parseDeparturesQuery(makeUrl('/?date=2024-03-15&time=08:30:45'));
        expect(q.time).toBe('08:30:45');
    });

    it('converts date to YYYYMMDD', () => {
        const q = parseDeparturesQuery(makeUrl('/?date=2024-03-15'));
        expect(q.date).toBe('20240315');
        expect(q.dateIso).toBe('2024-03-15');
    });

    it('throws for invalid date', () => {
        expect(() => parseDeparturesQuery(makeUrl('/?date=not-a-date'))).toThrow(BadRequestError);
    });

    it('throws for wrong time format (letters)', () => {
        expect(() => parseDeparturesQuery(makeUrl('/?time=ab:cd'))).toThrow(BadRequestError);
    });

    it('does not throw for 99:99 -- GTFS allows times past midnight', () => {
        // The validator only enforces format, not range, because GTFS uses e.g. 25:30:00
        expect(() => parseDeparturesQuery(makeUrl('/?time=99:99'))).not.toThrow();
    });

    it('returns a valid structure when no params (uses current time)', () => {
        const q = parseDeparturesQuery(makeUrl('/'));
        expect(q.date).toMatch(/^\d{8}$/);
        expect(q.dateIso).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(q.time).toMatch(/^\d{2}:\d{2}:\d{2}$/);
    });
});

describe('parseNearbyQuery', () => {
    it('parses valid lat/lng', () => {
        const q = parseNearbyQuery(makeUrl('/?lat=47.5&lng=19.0'));
        expect(q.lat).toBeCloseTo(47.5);
        expect(q.lng).toBeCloseTo(19.0);
    });

    it('computes positive deltaLat and deltaLng', () => {
        const q = parseNearbyQuery(makeUrl('/?lat=47.5&lng=19.0'));
        expect(q.deltaLat).toBeGreaterThan(0);
        expect(q.deltaLng).toBeGreaterThan(0);
    });

    it('throws for lat > 90', () => {
        expect(() => parseNearbyQuery(makeUrl('/?lat=91&lng=0'))).toThrow(BadRequestError);
    });

    it('throws for lng < -180', () => {
        expect(() => parseNearbyQuery(makeUrl('/?lat=0&lng=-181'))).toThrow(BadRequestError);
    });

    it('throws when lat is missing', () => {
        expect(() => parseNearbyQuery(makeUrl('/?lng=19.0'))).toThrow(BadRequestError);
    });
});

describe('parseTripListQuery', () => {
    it('returns null dates when no date param', () => {
        const q = parseTripListQuery(makeUrl('/'));
        expect(q.date).toBeNull();
        expect(q.dateIso).toBeNull();
    });

    it('converts date param to YYYYMMDD and YYYY-MM-DD', () => {
        const q = parseTripListQuery(makeUrl('/?date=2024-03-15'));
        expect(q.date).toBe('20240315');
        expect(q.dateIso).toBe('2024-03-15');
    });

    it('throws for invalid date', () => {
        expect(() => parseTripListQuery(makeUrl('/?date=2024-13-01'))).toThrow(BadRequestError);
    });

    it('passes through route_id', () => {
        expect(parseTripListQuery(makeUrl('/?route_id=test:route:4')).routeId).toBe('test:route:4');
    });
});

describe('parseServiceAlertHistoryQuery', () => {
    it('returns null filters when none provided', () => {
        const q = parseServiceAlertHistoryQuery(makeUrl('/'));
        expect(q.feedId).toBeNull();
        expect(q.since).toBeNull();
        expect(q.until).toBeNull();
        expect(q.routeId).toBeNull();
        expect(q.stopId).toBeNull();
    });

    it('passes through route_id and stop_id', () => {
        const q = parseServiceAlertHistoryQuery(makeUrl('/?route_id=r1&stop_id=s1'));
        expect(q.routeId).toBe('r1');
        expect(q.stopId).toBe('s1');
    });

    it('parses since/until as ISO dates', () => {
        const q = parseServiceAlertHistoryQuery(makeUrl('/?since=2024-01-01&until=2024-06-30'));
        expect(q.since).toBe('2024-01-01');
        expect(q.until).toBe('2024-06-30');
    });

    it('throws for invalid since date', () => {
        expect(() => parseServiceAlertHistoryQuery(makeUrl('/?since=not-a-date'))).toThrow(
            BadRequestError,
        );
    });
});

describe('parseBboxQuery', () => {
    it('returns all nulls when no params', () => {
        const q = parseBboxQuery(makeUrl('/'));
        expect(q).toEqual({ minLat: null, minLng: null, maxLat: null, maxLng: null });
    });

    it('parses all four bbox params', () => {
        const q = parseBboxQuery(makeUrl('/?min_lat=47.4&max_lat=47.6&min_lng=18.9&max_lng=19.1'));
        expect(q.minLat).toBeCloseTo(47.4);
        expect(q.maxLat).toBeCloseTo(47.6);
        expect(q.minLng).toBeCloseTo(18.9);
        expect(q.maxLng).toBeCloseTo(19.1);
    });

    it('partial bbox -- only provided fields are non-null', () => {
        const q = parseBboxQuery(makeUrl('/?min_lat=47.4'));
        expect(q.minLat).toBeCloseTo(47.4);
        expect(q.maxLat).toBeNull();
    });

    it('throws for invalid float', () => {
        expect(() => parseBboxQuery(makeUrl('/?min_lat=abc'))).toThrow(BadRequestError);
    });
});
