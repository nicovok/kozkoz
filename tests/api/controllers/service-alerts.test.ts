import { describe, it, expect } from 'bun:test';
import { makeBridgeDb } from '../../helpers/db';
import { makeRequest } from '../../helpers/request';
import {
    listServiceAlerts,
    listServiceAlertsHistory,
} from '../../../api/controllers/service_alerts_controller';

// Service alerts live in rt.* — bridge DB required.
const db = makeBridgeDb();

describe('listServiceAlerts', () => {
    it('returns only active alerts', async () => {
        const res = await listServiceAlerts(makeRequest('http://x/api/service-alerts'), db);
        const body = (await res.json()) as unknown[];
        expect(res.status).toBe(200);
        // alert-1 is active (active_end in the future); alert-2 is expired
        expect(body).toHaveLength(1);
    });

    it('parses informed_entities as an array', async () => {
        const res = await listServiceAlerts(makeRequest('http://x/api/service-alerts'), db);
        const body = (await res.json()) as Record<string, unknown>[];
        const alert = body[0]!;
        expect(Array.isArray(alert['informed_entities'])).toBe(true);
    });

    it('includes cause_label and effect_label', async () => {
        const res = await listServiceAlerts(makeRequest('http://x/api/service-alerts'), db);
        const body = (await res.json()) as Record<string, unknown>[];
        const alert = body[0]!;
        expect('cause_label' in alert).toBe(true);
        expect('effect_label' in alert).toBe(true);
    });

    it('parses header_text as an array of translations', async () => {
        const res = await listServiceAlerts(makeRequest('http://x/api/service-alerts'), db);
        const body = (await res.json()) as Record<string, unknown>[];
        const alert = body[0]!;
        expect(Array.isArray(alert['header_text'])).toBe(true);
    });
});

describe('listServiceAlertsHistory', () => {
    it('returns all alerts including expired', async () => {
        const res = await listServiceAlertsHistory(
            makeRequest('http://x/api/service-alerts/history'),
            db,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(res.status).toBe(200);
        expect(body.total).toBe(2);
        expect(body.data).toHaveLength(2);
    });

    it('filters by route_id', async () => {
        const res = await listServiceAlertsHistory(
            makeRequest('http://x/api/service-alerts/history?route_id=test:route:4'),
            db,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.total).toBe(1); // only alert-1 is linked to route 4
    });

    it('returns zero for unknown route', async () => {
        const res = await listServiceAlertsHistory(
            makeRequest('http://x/api/service-alerts/history?route_id=test:route:nope'),
            db,
        );
        const body = (await res.json()) as { total: number };
        expect(body.total).toBe(0);
    });

    it('parses informed_entities as an array', async () => {
        const res = await listServiceAlertsHistory(
            makeRequest('http://x/api/service-alerts/history'),
            db,
        );
        const body = (await res.json()) as { data: Record<string, unknown>[] };
        const alert = body.data[0]!;
        expect(Array.isArray(alert['informed_entities'])).toBe(true);
    });

    it('respects limit and offset', async () => {
        const res = await listServiceAlertsHistory(
            makeRequest('http://x/api/service-alerts/history?limit=1&offset=0'),
            db,
        );
        const body = (await res.json()) as { data: unknown[]; total: number };
        expect(body.data).toHaveLength(1);
        expect(body.total).toBe(2);
    });
});
