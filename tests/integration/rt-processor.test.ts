import { describe, it, expect } from 'bun:test';
import { transit_realtime } from 'gtfs-realtime-bindings';
import {
    processVehiclePositions,
    processTripUpdates,
    processServiceAlerts,
} from '../../ingest/realtime/processor';

const OBS = '2024-03-15T08:00:00.000Z';

function makeFeed(entities: transit_realtime.IFeedEntity[]): transit_realtime.FeedMessage {
    return transit_realtime.FeedMessage.create({
        header: transit_realtime.FeedHeader.create({ gtfsRealtimeVersion: '2.0', timestamp: 0 }),
        entity: entities,
    });
}

describe('processVehiclePositions', () => {
    it('maps a complete entity to a VehiclePositionRow', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                vehicle: {
                    vehicle: { id: 'V1', licensePlate: 'ABC-123' },
                    trip: { tripId: 'T1', routeId: 'R1' },
                    position: { latitude: 47.5, longitude: 19.0, bearing: 90, speed: 10 },
                    currentStatus: transit_realtime.VehiclePosition.VehicleStopStatus.IN_TRANSIT_TO,
                    currentStopSequence: 3,
                    stopId: 'S1',
                    occupancyStatus:
                        transit_realtime.VehiclePosition.OccupancyStatus.MANY_SEATS_AVAILABLE,
                },
            },
        ]);

        const rows = processVehiclePositions('bkk', feed, OBS);
        expect(rows).toHaveLength(1);
        const row = rows[0]!;
        expect(row.vehicle_id).toBe('bkk:vehicle:V1');
        expect(row.feed_id).toBe('bkk');
        expect(row.license_plate).toBe('ABC-123');
        expect(row.trip_id).toBe('bkk:trip:T1');
        expect(row.route_id).toBe('bkk:route:R1');
        expect(row.latitude).toBeCloseTo(47.5);
        expect(row.longitude).toBeCloseTo(19.0);
        expect(row.bearing).toBeCloseTo(90);
        expect(row.speed).toBeCloseTo(10);
        expect(row.stop_id).toBe('bkk:stop:S1');
        expect(row.observed_at).toBe(OBS);
    });

    it('skips entity with no .vehicle', () => {
        const feed = makeFeed([{ id: 'e1' }]);
        expect(processVehiclePositions('bkk', feed, OBS)).toHaveLength(0);
    });

    it('skips vehicle with no vehicleId', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                vehicle: {
                    position: { latitude: 47.5, longitude: 19.0 },
                },
            },
        ]);
        expect(processVehiclePositions('bkk', feed, OBS)).toHaveLength(0);
    });

    it('skips vehicle with no position', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                vehicle: { vehicle: { id: 'V1' } },
            },
        ]);
        expect(processVehiclePositions('bkk', feed, OBS)).toHaveLength(0);
    });

    it('handles null optional fields gracefully', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                vehicle: {
                    vehicle: { id: 'V2' },
                    position: { latitude: 47.5, longitude: 19.0 },
                },
            },
        ]);
        const rows = processVehiclePositions('bkk', feed, OBS);
        expect(rows).toHaveLength(1);
        expect(rows[0]!.trip_id).toBeNull();
        expect(rows[0]!.route_id).toBeNull();
        expect(rows[0]!.bearing).toBeNull();
    });
});

describe('processTripUpdates', () => {
    it('produces one row per stop time update', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                tripUpdate: {
                    trip: { tripId: 'T1', routeId: 'R1' },
                    vehicle: { id: 'V1' },
                    stopTimeUpdate: [
                        {
                            stopSequence: 1,
                            stopId: 'S1',
                            arrival: { delay: 60 },
                            departure: { delay: 60 },
                        },
                        { stopSequence: 2, stopId: 'S2', arrival: { delay: 120 } },
                    ],
                },
            },
        ]);

        const rows = processTripUpdates('bkk', feed, OBS);
        expect(rows).toHaveLength(2);
        expect(rows[0]!.trip_id).toBe('bkk:trip:T1');
        expect(rows[0]!.stop_sequence).toBe(1);
        expect(rows[0]!.arrival_delay).toBe(60);
        expect(rows[1]!.stop_sequence).toBe(2);
        expect(rows[1]!.arrival_delay).toBe(120);
    });

    it('skips entity without tripId', () => {
        const feed = makeFeed([
            {
                id: 'e1',
                tripUpdate: {
                    trip: {},
                    stopTimeUpdate: [{ stopSequence: 1 }],
                },
            },
        ]);
        expect(processTripUpdates('bkk', feed, OBS)).toHaveLength(0);
    });
});

describe('processServiceAlerts', () => {
    it('maps alert with active period and entities', () => {
        const startTs = 1_700_000_000;
        const endTs = 1_800_000_000;

        const feed = makeFeed([
            {
                id: 'alert-1',
                alert: {
                    cause: transit_realtime.Alert.Cause.STRIKE,
                    effect: transit_realtime.Alert.Effect.NO_SERVICE,
                    activePeriod: [{ start: startTs, end: endTs }],
                    headerText: { translation: [{ language: 'en', text: 'Strike' }] },
                    informedEntity: [{ routeId: 'R1' }, { stopId: 'S1' }],
                },
            },
        ]);

        const results = processServiceAlerts('bkk', feed, OBS);
        expect(results).toHaveLength(1);

        const { alert, entities } = results[0]!;
        expect(alert.alert_id).toBe('alert-1');
        expect(alert.feed_id).toBe('bkk');
        expect(alert.cause).toBe(transit_realtime.Alert.Cause.STRIKE);
        expect(alert.active_start).toBe(new Date(startTs * 1000).toISOString());
        expect(alert.active_end).toBe(new Date(endTs * 1000).toISOString());
        expect(entities).toHaveLength(2);
        expect(entities[0]!.route_id).toBe('bkk:route:R1');
        expect(entities[1]!.stop_id).toBe('bkk:stop:S1');
    });

    it('sets active_end to null when end timestamp is 0', () => {
        const feed = makeFeed([
            {
                id: 'a2',
                alert: {
                    activePeriod: [{ start: 1_700_000_000, end: 0 }],
                },
            },
        ]);
        const results = processServiceAlerts('bkk', feed, OBS);
        expect(results[0]!.alert.active_end).toBeNull();
    });

    it('skips entity with no alert', () => {
        const feed = makeFeed([{ id: 'e1' }]);
        expect(processServiceAlerts('bkk', feed, OBS)).toHaveLength(0);
    });
});
