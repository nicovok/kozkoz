import { describe, it, expect } from 'bun:test';
import { transit_realtime } from 'gtfs-realtime-bindings';

// Boundary tests: verify transit_realtime.FeedMessage.decode() behaves as decoder.ts expects.
// These tests catch breaking changes when the gtfs-realtime-bindings package is upgraded.

describe('transit_realtime FeedMessage.decode boundary', () => {
    it('round-trips a minimal feed (header fields preserved)', () => {
        const original = transit_realtime.FeedMessage.create({
            header: transit_realtime.FeedHeader.create({
                gtfsRealtimeVersion: '2.0',
                timestamp: 1710489600,
            }),
            entity: [],
        });
        const bytes = transit_realtime.FeedMessage.encode(original).finish();
        const decoded = transit_realtime.FeedMessage.decode(new Uint8Array(bytes));

        expect(decoded.header.gtfsRealtimeVersion).toBe('2.0');
        expect(Number(decoded.header.timestamp)).toBe(1710489600);
        expect(decoded.entity).toHaveLength(0);
    });

    it('preserves vehicle position fields used in processVehiclePositions', () => {
        const feed = transit_realtime.FeedMessage.create({
            header: transit_realtime.FeedHeader.create({
                gtfsRealtimeVersion: '2.0',
                timestamp: 0,
            }),
            entity: [
                {
                    id: 'e1',
                    vehicle: {
                        vehicle: { id: 'V1', licensePlate: 'ABC-123' },
                        trip: { tripId: 'T1', routeId: 'R1' },
                        position: { latitude: 47.5, longitude: 19.0, bearing: 90, speed: 10 },
                        currentStatus:
                            transit_realtime.VehiclePosition.VehicleStopStatus.IN_TRANSIT_TO,
                        currentStopSequence: 3,
                        stopId: 'S1',
                        occupancyStatus:
                            transit_realtime.VehiclePosition.OccupancyStatus.MANY_SEATS_AVAILABLE,
                    },
                },
            ],
        });
        const bytes = transit_realtime.FeedMessage.encode(feed).finish();
        const decoded = transit_realtime.FeedMessage.decode(new Uint8Array(bytes));
        const vp = decoded.entity[0]?.vehicle;

        expect(vp?.vehicle?.id).toBe('V1');
        expect(vp?.vehicle?.licensePlate).toBe('ABC-123');
        expect(vp?.trip?.tripId).toBe('T1');
        expect(vp?.position?.latitude).toBeCloseTo(47.5);
        expect(vp?.position?.bearing).toBeCloseTo(90);
        expect(vp?.currentStatus).toBe(
            transit_realtime.VehiclePosition.VehicleStopStatus.IN_TRANSIT_TO,
        );
        expect(vp?.currentStopSequence).toBe(3);
        expect(vp?.occupancyStatus).toBe(
            transit_realtime.VehiclePosition.OccupancyStatus.MANY_SEATS_AVAILABLE,
        );
    });

    it('preserves service alert fields used in processServiceAlerts', () => {
        const feed = transit_realtime.FeedMessage.create({
            header: transit_realtime.FeedHeader.create({
                gtfsRealtimeVersion: '2.0',
                timestamp: 0,
            }),
            entity: [
                {
                    id: 'alert-1',
                    alert: {
                        activePeriod: [{ start: 1710432000, end: 1710518400 }],
                        cause: transit_realtime.Alert.Cause.STRIKE,
                        effect: transit_realtime.Alert.Effect.NO_SERVICE,
                        headerText: {
                            translation: [{ language: 'en', text: 'Strike action' }],
                        },
                        informedEntity: [{ routeId: 'R1' }, { stopId: 'S1' }],
                    },
                },
            ],
        });
        const bytes = transit_realtime.FeedMessage.encode(feed).finish();
        const decoded = transit_realtime.FeedMessage.decode(new Uint8Array(bytes));
        const alert = decoded.entity[0]?.alert;

        expect(Number(alert?.activePeriod?.[0]?.start)).toBe(1710432000);
        expect(Number(alert?.activePeriod?.[0]?.end)).toBe(1710518400);
        expect(alert?.cause).toBe(transit_realtime.Alert.Cause.STRIKE);
        expect(alert?.effect).toBe(transit_realtime.Alert.Effect.NO_SERVICE);
        expect(alert?.headerText?.translation?.[0]?.text).toBe('Strike action');
        expect(alert?.informedEntity).toHaveLength(2);
    });

    it('header.timestamp=0 indicates no timestamp (not a real Unix epoch)', () => {
        const feed = transit_realtime.FeedMessage.create({
            header: transit_realtime.FeedHeader.create({
                gtfsRealtimeVersion: '2.0',
                timestamp: 0,
            }),
            entity: [],
        });
        const bytes = transit_realtime.FeedMessage.encode(feed).finish();
        const decoded = transit_realtime.FeedMessage.decode(new Uint8Array(bytes));
        expect(Number(decoded.header.timestamp)).toBe(0);
    });
});
