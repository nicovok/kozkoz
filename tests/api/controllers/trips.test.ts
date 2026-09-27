import { describe, it, expect } from 'bun:test';
import { makeGtfsDb, makeBridgeDb } from '../../helpers/db';
import { makeRequest } from '../../helpers/request';
import {
    listTrips,
    getTrip,
    getTripStopTimes,
    getTripShape,
} from '../../../api/controllers/trips_controller';
import { NotFoundError } from '../../../api/errors';

// listTrips / getTripShape only need GTFS tables
const db = makeGtfsDb();
// getTrip, getTripStopTimes query rt.vehicle_positions / rt.trip_delays
const bridgeDb = makeBridgeDb();

describe('listTrips', () => {
    it('returns all trips', async () => {
        const res = await listTrips(makeRequest('http://x/api/trips'), db);
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.total).toBe(2);
        expect(body.data).toHaveLength(2);
    });

    it('filters by route_id', async () => {
        const res = await listTrips(makeRequest('http://x/api/trips?route_id=test:route:4'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(1);
    });

    it('includes route_type_label on each trip', async () => {
        const res = await listTrips(makeRequest('http://x/api/trips'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        expect('route_type_label' in body.data[0]!).toBe(true);
    });

    it('filters by date using calendar', async () => {
        // test:svc:WD runs on weekdays only
        // We use a date that is a Monday (2025-01-06) -- should match
        const res = await listTrips(makeRequest('http://x/api/trips?date=2025-01-06'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(2);
    });
});

describe('getTrip', () => {
    it('returns a trip with rt key', async () => {
        const res = await getTrip(makeRequest('http://x/', { id: 'test:trip:T1' }), bridgeDb);
        const body = (await res.json()) as Record<string, unknown>;
        expect(res.status).toBe(200);
        expect(body['trip_id']).toBe('test:trip:T1');
        expect('rt' in body).toBe(true);
    });

    it('includes route fields via join', async () => {
        const res = await getTrip(makeRequest('http://x/', { id: 'test:trip:T1' }), bridgeDb);
        const body = (await res.json()) as Record<string, unknown>;
        expect(body['route_short_name']).toBe('4');
        expect(body['route_type_label']).toBe('Bus');
    });

    it('throws NotFoundError for unknown trip', async () => {
        expect(() => getTrip(makeRequest('http://x/', { id: 'test:trip:nope' }), bridgeDb)).toThrow(
            NotFoundError,
        );
    });
});

describe('getTripStopTimes', () => {
    it('returns stop_times for a valid trip', async () => {
        const res = await getTripStopTimes(
            makeRequest('http://x/', { id: 'test:trip:T1' }),
            bridgeDb,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(res.status).toBe(200);
        expect(body.total).toBe(3); // T1 has 3 stop_times
        expect(body.data).toHaveLength(3);
    });

    it('throws NotFoundError for unknown trip', async () => {
        expect(() =>
            getTripStopTimes(makeRequest('http://x/', { id: 'test:trip:nope' }), bridgeDb),
        ).toThrow(NotFoundError);
    });

    it('respects pagination', async () => {
        const res = await getTripStopTimes(
            makeRequest('http://x/?limit=2', { id: 'test:trip:T1' }),
            bridgeDb,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.data).toHaveLength(2);
        expect(body.total).toBe(3);
    });
});

describe('getTripShape', () => {
    it('returns shape points for trip with shape_id', async () => {
        const res = await getTripShape(makeRequest('http://x/', { id: 'test:trip:T1' }), db);
        const body = (await res.json()) as unknown[];
        expect(res.status).toBe(200);
        expect(body).toHaveLength(3); // 3 shape points in seed
    });

    it('throws NotFoundError for trip without shape', async () => {
        expect(() => getTripShape(makeRequest('http://x/', { id: 'test:trip:T2' }), db)).toThrow(
            NotFoundError,
        );
    });

    it('throws NotFoundError for unknown trip', async () => {
        expect(() => getTripShape(makeRequest('http://x/', { id: 'test:trip:nope' }), db)).toThrow(
            NotFoundError,
        );
    });
});
