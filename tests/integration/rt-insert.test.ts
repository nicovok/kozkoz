import { describe, it, expect } from 'bun:test';
import { makeRtDb } from '../helpers/db';
import { insertVehiclePosition, insertTripDelay, insertServiceAlert } from '../../store/rt/db';
import type {
    VehiclePositionRow,
    TripDelayRow,
    ServiceAlertRow,
    ServiceAlertEntityRow,
} from '../../store/rt/db';

// Note: insertVehiclePosition / insertTripDelay / insertServiceAlert use a module-level
// prepared-statement cache keyed to the first DB they see. All tests in this file
// share one DB so the stmts stay valid across describe blocks.

const db = makeRtDb();
const OBS = '2024-03-15T08:00:00.000Z';
const OBS2 = '2024-03-15T09:00:00.000Z';

const baseVehicleRow = (): VehiclePositionRow => ({
    vehicle_id: 'bkk:vehicle:V1',
    feed_id: 'bkk',
    trip_id: 'bkk:trip:T1',
    route_id: 'bkk:route:R1',
    latitude: 47.5,
    longitude: 19.0,
    bearing: 90,
    speed: 10,
    current_status: 2,
    observed_at: OBS,
});

describe('insertVehiclePosition', () => {
    it('inserts a vehicle row and a position row', () => {
        insertVehiclePosition(db, baseVehicleRow());
        const vehicle = db
            .query('SELECT * FROM vehicles WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as Record<string, unknown> | null;
        expect(vehicle).toBeTruthy();
        expect(vehicle!['feed_id']).toBe('bkk');
        const positions = db
            .query('SELECT * FROM vehicle_positions WHERE vehicle_id = ?')
            .all('bkk:vehicle:V1');
        expect(positions).toHaveLength(1);
    });

    it('upserts the vehicle row and appends a position row when coords change', () => {
        insertVehiclePosition(db, {
            ...baseVehicleRow(),
            latitude: 47.6,
            longitude: 19.1,
            observed_at: OBS2,
        });

        // Still only one vehicle row
        const { count } = db
            .query('SELECT COUNT(*) AS count FROM vehicles WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as { count: number };
        expect(count).toBe(1);

        // Now two position rows (coords changed)
        const { pcount } = db
            .query('SELECT COUNT(*) AS pcount FROM vehicle_positions WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as { pcount: number };
        expect(pcount).toBe(2);
    });

    it('updates last_seen on upsert', () => {
        const vehicle = db
            .query('SELECT last_seen FROM vehicles WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as { last_seen: string };
        expect(vehicle.last_seen).toBe(OBS2);
    });

    it('skips position insert when coords are unchanged', () => {
        insertVehiclePosition(db, {
            ...baseVehicleRow(),
            latitude: 47.6,
            longitude: 19.1,
            observed_at: OBS2,
        });

        const { pcount } = db
            .query('SELECT COUNT(*) AS pcount FROM vehicle_positions WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as { pcount: number };
        expect(pcount).toBe(2); // still 2, not 3
    });

    it('inserts a new position row when coords change again', () => {
        insertVehiclePosition(db, {
            ...baseVehicleRow(),
            latitude: 47.7,
            longitude: 19.2,
            observed_at: OBS2,
        });

        const { pcount } = db
            .query('SELECT COUNT(*) AS pcount FROM vehicle_positions WHERE vehicle_id = ?')
            .get('bkk:vehicle:V1') as { pcount: number };
        expect(pcount).toBe(3);
    });
});

describe('insertTripDelay', () => {
    it('inserts a trip delay row', () => {
        const row: TripDelayRow = {
            trip_id: 'bkk:trip:T1',
            feed_id: 'bkk',
            route_id: 'bkk:route:R1',
            stop_sequence: 3,
            arrival_delay: 120,
            departure_delay: 90,
            observed_at: OBS,
        };
        insertTripDelay(db, row);
        const saved = db
            .query('SELECT * FROM trip_delays WHERE trip_id = ?')
            .get('bkk:trip:T1') as Record<string, unknown> | null;
        expect(saved).toBeTruthy();
        expect(saved!['arrival_delay']).toBe(120);
        expect(saved!['departure_delay']).toBe(90);
    });
});

describe('insertServiceAlert', () => {
    it('inserts alert and its entities', () => {
        const alert: ServiceAlertRow = {
            alert_id: 'alert-1',
            feed_id: 'bkk',
            cause: 4,
            effect: 1,
            active_start: '2024-03-15T07:00:00.000Z',
            active_end: '2024-03-15T18:00:00.000Z',
            header_text: '[{"language":"en","text":"Strike"}]',
            observed_at: OBS,
        };
        const entities: ServiceAlertEntityRow[] = [
            { feed_id: 'bkk', route_id: 'bkk:route:R1' },
            { feed_id: 'bkk', stop_id: 'bkk:stop:S1' },
        ];

        insertServiceAlert(db, alert, entities);

        const saved = db
            .query('SELECT * FROM service_alerts WHERE alert_id = ?')
            .get('alert-1') as Record<string, unknown> | null;
        expect(saved).toBeTruthy();
        expect(saved!['cause']).toBe(4);

        const ents = db
            .query('SELECT * FROM service_alert_entities WHERE service_alert_id = ?')
            .all(saved!['id']);
        expect(ents).toHaveLength(2);
    });

    it('inserts alert with no entities', () => {
        const alert: ServiceAlertRow = {
            alert_id: 'alert-2',
            feed_id: 'bkk',
            observed_at: OBS,
        };
        insertServiceAlert(db, alert, []);
        const saved = db.query('SELECT * FROM service_alerts WHERE alert_id = ?').get('alert-2');
        expect(saved).toBeTruthy();
    });
});
