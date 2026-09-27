import { describe, it, expect } from 'bun:test';
import { makeGtfsDb } from '../../helpers/db';
import { makeRequest } from '../../helpers/request';
import { listStops, getStop, getNearbyStops } from '../../../api/controllers/stops_controller';
import { NotFoundError } from '../../../api/errors';

const db = makeGtfsDb();

describe('listStops', () => {
    it('returns all stops', async () => {
        const res = await listStops(makeRequest('http://x/api/stops'), db);
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.total).toBe(3);
        expect(body.data).toHaveLength(3);
    });

    it('filters by feed_id', async () => {
        const res = await listStops(makeRequest('http://x/api/stops?feed_id=test'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(3);
    });

    it('filters by q (case-insensitive)', async () => {
        const res = await listStops(makeRequest('http://x/api/stops?q=central'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[]; total: number };
        expect(body.total).toBe(1);
        expect(body.data[0]!['stop_name']).toBe('Central Station');
    });

    it('filters by bbox (lat range)', async () => {
        // Stops: Central(47.5), North(47.61), South(47.41)
        const res = await listStops(
            makeRequest('http://x/api/stops?min_lat=47.45&max_lat=47.55'),
            db,
        );
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(1); // only Central Station at 47.5
    });

    it('respects limit and offset', async () => {
        const res = await listStops(makeRequest('http://x/api/stops?limit=2&offset=1'), db);
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.data).toHaveLength(2);
        expect(body.total).toBe(3); // total is always the full count
    });

    it('includes location_type_label on each stop', async () => {
        const res = await listStops(makeRequest('http://x/api/stops'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        expect('location_type_label' in body.data[0]!).toBe(true);
    });
});

describe('getStop', () => {
    it('returns a stop with location_type_label', async () => {
        const res = await getStop(makeRequest('http://x/', { id: 'test:stop:1' }), db);
        const body = (await res.json()) as Record<string, unknown>;
        expect(res.status).toBe(200);
        expect(body['stop_name']).toBe('Central Station');
        expect('location_type_label' in body).toBe(true);
    });

    it('throws NotFoundError for unknown stop', async () => {
        expect(() => getStop(makeRequest('http://x/', { id: 'test:stop:nope' }), db)).toThrow(
            NotFoundError,
        );
    });
});

describe('getNearbyStops', () => {
    it('finds Central Station when querying its exact coords', async () => {
        // Central Station is at 47.5, 19.0
        const res = await getNearbyStops(
            makeRequest('http://x/api/stops/nearby?lat=47.5&lng=19.0&radius_m=100'),
            db,
        );
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        expect(res.status).toBe(200);
        const names = body.data.map((s) => s['stop_name']);
        expect(names).toContain('Central Station');
    });

    it('returns empty when nothing is nearby', async () => {
        const res = await getNearbyStops(
            makeRequest('http://x/api/stops/nearby?lat=0.0&lng=0.0&radius_m=100'),
            db,
        );
        const body = (await res.json()) as { data: unknown[] };
        expect(body.data).toHaveLength(0);
    });
});
