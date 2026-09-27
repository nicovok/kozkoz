import { describe, it, expect } from 'bun:test';
import { makeGtfsDb } from '../../helpers/db';
import { makeRequest } from '../../helpers/request';
import { listRoutes, getRoute, getRouteTrips } from '../../../api/controllers/routes_controller';
import { NotFoundError } from '../../../api/errors';

const db = makeGtfsDb();

describe('listRoutes', () => {
    it('returns all routes with route_type_label', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[]; total: number };
        expect(body.total).toBe(2);
        expect(body.data).toHaveLength(2);
        expect(body.data[0]!['route_type_label']).toBeDefined();
    });

    it('filters by feed_id', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes?feed_id=test'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(2);
    });

    it('filters by q matching short name', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes?q=4'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[]; total: number };
        expect(body.total).toBe(1);
        expect(body.data[0]!['route_short_name']).toBe('4');
    });

    it('filters by q matching long name (case-insensitive)', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes?q=five'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(1);
    });

    it('returns empty when q has no match', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes?q=zzz'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(0);
    });

    it('respects limit and offset', async () => {
        const res = await listRoutes(makeRequest('http://x/api/routes?limit=1&offset=0'), db);
        const body = (await res.json()) as { data: unknown[] };
        expect(body.data).toHaveLength(1);
    });
});

describe('getRoute', () => {
    it('returns a route with route_type_label', async () => {
        const res = await getRoute(makeRequest('http://x/', { id: 'test:route:4' }), db);
        const body = (await res.json()) as Record<string, unknown>;
        expect(res.status).toBe(200);
        expect(body['route_short_name']).toBe('4');
        expect(body['route_type_label']).toBe('Bus');
    });

    it('throws NotFoundError for unknown route', async () => {
        expect(() => getRoute(makeRequest('http://x/', { id: 'test:route:nope' }), db)).toThrow(
            NotFoundError,
        );
    });
});

describe('getRouteTrips', () => {
    it('returns trips for a valid route', async () => {
        const res = await getRouteTrips(makeRequest('http://x/', { id: 'test:route:4' }), db);
        const body = (await res.json()) as { total: number };
        expect(res.status).toBe(200);
        expect(body.total).toBeGreaterThan(0);
    });

    it('throws NotFoundError for unknown route', async () => {
        expect(() =>
            getRouteTrips(makeRequest('http://x/', { id: 'test:route:nope' }), db),
        ).toThrow(NotFoundError);
    });
});
