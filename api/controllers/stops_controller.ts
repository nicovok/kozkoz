import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import { stopTimesWithRt, stopTimesCount, departuresFromStop, nearbyStops } from '../queries';
import {
    parseListQuery,
    parsePagination,
    parseDeparturesQuery,
    parseNearbyQuery,
    parseBboxQuery,
} from '../validators';
import { addRouteTypeLabel, addLocationTypeLabel } from '../enums';

const STOP_STOP_TIMES_WITH_RT = stopTimesWithRt('stop_id', 'arrival_time');

// GET /api/stops/nearby — query: lat, lng, radius_m?, feed_id?, limit?
export function getNearbyStops(req: AppRequest, db: Database): Response {
    const { lat, lng, radiusM, deltaLat, deltaLng, feedId, limit } = parseNearbyQuery(
        new URL(req.url),
    );

    const params: (number | string)[] = [
        lat,
        lat,
        lat,
        lng,
        lng, // haversine args
        lat - deltaLat,
        lat + deltaLat, // bbox lat range
        lng - deltaLng,
        lng + deltaLng, // bbox lng range
    ];
    if (feedId) params.push(feedId);
    params.push(radiusM, limit);

    const data = db.query(nearbyStops(feedId !== null)).all(...params);
    return json({ data, lat, lng, radius_m: radiusM, limit });
}

// GET /api/stops — query: feed_id?, q?, min_lat?, min_lng?, max_lat?, max_lng?, limit?, offset?
export function listStops(req: AppRequest, db: Database): Response {
    const url = new URL(req.url);
    const { feedId, q, limit, offset } = parseListQuery(url);
    const bbox = parseBboxQuery(url);

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId) {
        conditions.push('feed_id = ?');
        params.push(feedId);
    }
    if (q) {
        conditions.push('LOWER(stop_name) LIKE LOWER(?)');
        params.push(`%${q}%`);
    }
    if (bbox.minLat != null) {
        conditions.push('stop_lat >= ?');
        params.push(bbox.minLat);
    }
    if (bbox.maxLat != null) {
        conditions.push('stop_lat <= ?');
        params.push(bbox.maxLat);
    }
    if (bbox.minLng != null) {
        conditions.push('stop_lon >= ?');
        params.push(bbox.minLng);
    }
    if (bbox.maxLng != null) {
        conditions.push('stop_lon <= ?');
        params.push(bbox.maxLng);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const data = (
        db
            .query(`SELECT * FROM stops ${where} ORDER BY stop_id LIMIT ? OFFSET ?`)
            .all(...params, limit, offset) as { location_type?: number | null }[]
    ).map(addLocationTypeLabel);
    const { total } = db.query(`SELECT COUNT(*) as total FROM stops ${where}`).get(...params) as {
        total: number;
    };

    return json({ data, total, limit, offset });
}

// GET /api/stops/:id — params: id (stop_id)
export function getStop(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM stops WHERE stop_id = ?').get(id) as {
        location_type?: number | null;
    } | null;

    if (!row) throw new NotFoundError(`Stop not found: ${id}`);

    return json(addLocationTypeLabel(row));
}

// GET /api/stops/:id/departures — params: id (stop_id), query: date?, time?, limit?
export function getStopDepartures(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const stop = db.query('SELECT stop_id FROM stops WHERE stop_id = ?').get(id);

    if (!stop) throw new NotFoundError(`Stop not found: ${id}`);

    const { date, dateIso, time, routeId, limit } = parseDeparturesQuery(new URL(req.url));

    const params: (string | number)[] = [date, date, dateIso, date, date, id, time];
    if (routeId) params.push(routeId);
    params.push(limit);

    const rows = db.query(departuresFromStop(routeId !== null)).all(...params) as Record<
        string,
        unknown
    >[];

    const data = rows.map((row) => addRouteTypeLabel(row as { route_type?: number | null }));

    return json({ data, date, time, route_id: routeId, limit });
}

// GET /api/stops/:id/stop_times — params: id (stop_id), query: limit?, offset?
export function getStopStopTimes(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const stop = db.query('SELECT stop_id FROM stops WHERE stop_id = ?').get(id);

    if (!stop) throw new NotFoundError(`Stop not found: ${id}`);

    const { limit, offset } = parsePagination(new URL(req.url));
    const data = db.query(STOP_STOP_TIMES_WITH_RT).all(id, limit, offset);
    const { total } = db.query(stopTimesCount('stop_id')).get(id) as { total: number };

    return json({ data, total, limit, offset });
}
