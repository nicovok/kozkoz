import { describe, it, expect } from 'bun:test';
import { makeBridgeDb } from '../../helpers/db';
import { makeRequest } from '../../helpers/request';
import {
    listVehicles,
    getVehicle,
    getVehiclePositions,
} from '../../../api/controllers/vehicles_controller';
import { NotFoundError } from '../../../api/errors';

// All vehicle data lives in rt.* tables — bridge DB is required.
const db = makeBridgeDb();

describe('listVehicles', () => {
    it('returns all vehicles', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles'), db);
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(res.status).toBe(200);
        expect(body.total).toBe(2);
        expect(body.data).toHaveLength(2);
    });

    it('filters by feed_id', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles?feed_id=test'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(2);
    });

    it('returns zero when feed_id has no vehicles', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles?feed_id=other'), db);
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(0);
    });

    it('includes current_status_label on each vehicle', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        expect('current_status_label' in body.data[0]!).toBe(true);
    });

    it('includes last position fields', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles'), db);
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        const vehicle = body.data[0]!;
        expect(typeof vehicle['latitude']).toBe('number');
        expect(typeof vehicle['longitude']).toBe('number');
    });

    it('respects limit and offset', async () => {
        const res = await listVehicles(makeRequest('http://x/api/vehicles?limit=1&offset=0'), db);
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.data).toHaveLength(1);
        expect(body.total).toBe(2);
    });
});

describe('getVehicle', () => {
    it('returns a vehicle by namespaced id', async () => {
        const res = await getVehicle(makeRequest('http://x/', { id: 'test:vehicle:V1' }), db);
        const body = (await res.json()) as Record<string, unknown>;
        expect(res.status).toBe(200);
        expect(body['vehicle_id']).toBe('test:vehicle:V1');
    });

    it('includes enriched fields', async () => {
        const res = await getVehicle(makeRequest('http://x/', { id: 'test:vehicle:V1' }), db);
        const body = (await res.json()) as Record<string, unknown>;
        expect('current_status_label' in body).toBe(true);
    });

    it('throws NotFoundError for unknown vehicle', async () => {
        expect(() => getVehicle(makeRequest('http://x/', { id: 'test:vehicle:nope' }), db)).toThrow(
            NotFoundError,
        );
    });
});

describe('getVehiclePositions', () => {
    it('returns position history for a known vehicle', async () => {
        const res = await getVehiclePositions(
            makeRequest('http://x/', { id: 'test:vehicle:V1' }),
            db,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(res.status).toBe(200);
        expect(body.total).toBe(1);
        expect(body.data).toHaveLength(1);
    });

    it('throws NotFoundError for unknown vehicle', async () => {
        expect(() =>
            getVehiclePositions(makeRequest('http://x/', { id: 'test:vehicle:nope' }), db),
        ).toThrow(NotFoundError);
    });

    it('respects limit and offset', async () => {
        const res = await getVehiclePositions(
            makeRequest('http://x/?limit=1&offset=0', { id: 'test:vehicle:V1' }),
            db,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.data).toHaveLength(1);
        expect(body.total).toBe(1);
    });

    it('includes current_status_label on each position', async () => {
        const res = await getVehiclePositions(
            makeRequest('http://x/', { id: 'test:vehicle:V1' }),
            db,
        );
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        expect('current_status_label' in body.data[0]!).toBe(true);
    });
});
