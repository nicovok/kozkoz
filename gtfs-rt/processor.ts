import { transit_realtime } from 'gtfs-realtime-bindings';
import type { VehiclePositionRow, TripDelayRow, ServiceAlertRow, ServiceAlertEntityRow } from '@database';
import { ns, nsOpt } from '@database';

export function processVehiclePositions(
    feedId: string,
    feed: transit_realtime.FeedMessage,
    observedAt: string,
): VehiclePositionRow[] {
    const rows: VehiclePositionRow[] = [];
    for (const entity of feed.entity) {
        const vp = entity.vehicle;
        if (!vp) continue;

        const vehicleId = vp.vehicle?.id;
        if (!vehicleId) continue;

        const pos = vp.position;
        if (!pos) continue;

        rows.push({
            vehicle_id:    ns(feedId, 'vehicle', vehicleId),
            feed_id:       feedId,
            license_plate: vp.vehicle?.licensePlate ?? null,
            trip_id:       nsOpt(feedId, 'trip',  vp.trip?.tripId),
            route_id:      nsOpt(feedId, 'route', vp.trip?.routeId),
            latitude:      pos.latitude,
            longitude:     pos.longitude,
            bearing:       pos.bearing ?? null,
            speed:         pos.speed ?? null,
            current_status:   vp.currentStatus ?? null,
            stop_sequence:    vp.currentStopSequence ?? null,
            stop_id:          nsOpt(feedId, 'stop', vp.stopId),
            congestion:    vp.congestionLevel ?? null,
            occupancy:     vp.occupancyStatus ?? null,
            observed_at:   observedAt,
        });
    }
    return rows;
}

export function processTripUpdates(
    feedId: string,
    feed: transit_realtime.FeedMessage,
    observedAt: string,
): TripDelayRow[] {
    const rows: TripDelayRow[] = [];
    for (const entity of feed.entity) {
        const tu = entity.tripUpdate;
        if (!tu) continue;

        const tripId = tu.trip.tripId;
        if (!tripId) continue;

        for (const stu of tu.stopTimeUpdate ?? []) {
            rows.push({
                trip_id:        ns(feedId, 'trip', tripId),
                feed_id:        feedId,
                route_id:       nsOpt(feedId, 'route',   tu.trip.routeId),
                vehicle_id:     nsOpt(feedId, 'vehicle', tu.vehicle?.id),
                start_date:     tu.trip.startDate ?? null,
                start_time:     tu.trip.startTime ?? null,
                stop_sequence:  stu.stopSequence ?? null,
                stop_id:        nsOpt(feedId, 'stop', stu.stopId),
                arrival_delay:  stu.arrival?.delay ?? null,
                departure_delay: stu.departure?.delay ?? null,
                schedule_rel:   stu.scheduleRelationship ?? null,
                observed_at:    observedAt,
            });
        }
    }
    return rows;
}

export function processServiceAlerts(
    feedId: string,
    feed: transit_realtime.FeedMessage,
    observedAt: string,
): { alert: ServiceAlertRow; entities: ServiceAlertEntityRow[] }[] {
    const results: { alert: ServiceAlertRow; entities: ServiceAlertEntityRow[] }[] = [];
    for (const entity of feed.entity) {
        const a = entity.alert;
        if (!a) continue;

        const period = a.activePeriod?.[0];
        const startRaw = period?.start;
        const endRaw = period?.end;
        const startTs = startRaw != null ? Number(startRaw) : 0;
        const endTs = endRaw != null ? Number(endRaw) : 0;

        const headerTranslations = a.headerText?.translation;
        const descTranslations = a.descriptionText?.translation;
        const urlTranslations = a.url?.translation;

        const alert: ServiceAlertRow = {
            alert_id: entity.id,
            feed_id: feedId,
            cause: a.cause ?? null,
            effect: a.effect ?? null,
            active_start: startTs > 0 ? new Date(startTs * 1000).toISOString() : null,
            active_end: endTs > 0 ? new Date(endTs * 1000).toISOString() : null,
            header_text: headerTranslations?.length ? JSON.stringify(headerTranslations) : null,
            description_text: descTranslations?.length ? JSON.stringify(descTranslations) : null,
            url: urlTranslations?.length ? JSON.stringify(urlTranslations) : null,
            observed_at: observedAt,
        };

        const entities: ServiceAlertEntityRow[] = (a.informedEntity ?? []).map(e => ({
            feed_id:    feedId,
            route_id:   nsOpt(feedId, 'route', e.routeId),
            route_type: e.routeType ?? null,
            trip_id:    nsOpt(feedId, 'trip',  e.trip?.tripId),
            stop_id:    nsOpt(feedId, 'stop',  e.stopId),
        }));

        results.push({ alert, entities });
    }
    return results;
}
