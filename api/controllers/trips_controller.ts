import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import { stopTimesWithRt, stopTimesCount, ACTIVE_SERVICES_SUBQUERY } from './queries';
import { parseTripListQuery, parsePagination } from '../validators';

const TRIP_STOP_TIMES_WITH_RT = stopTimesWithRt('trip_id', 'stop_sequence');

// GET /api/trips — query: feed_id?, route_id?, date?, limit?, offset?
export function listTrips(req: AppRequest, db: Database): Response {
    const { feedId, routeId, date, dateIso, limit, offset } = parseTripListQuery(new URL(req.url));

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId)  { conditions.push('feed_id = ?');   params.push(feedId); }
    if (routeId) { conditions.push('route_id = ?');  params.push(routeId); }
    if (date && dateIso) {
        conditions.push(`service_id IN (${ACTIVE_SERVICES_SUBQUERY})`);
        params.push(date, date, dateIso, date, date);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const data = db.query(`SELECT * FROM trips ${where} ORDER BY trip_id LIMIT ? OFFSET ?`)
        .all(...params, limit, offset);
    const { total } = db.query(`SELECT COUNT(*) as total FROM trips ${where}`)
        .get(...params) as { total: number };

    return json({ data, total, limit, offset });
}

// GET /api/trips/:id — params: id (trip_id)
export function getTrip(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM trips WHERE trip_id = ?').get(id);

    if (!row) throw new NotFoundError(`Trip not found: ${id}`);

    return json(row);
}

// GET /api/trips/:id/stop_times — params: id (trip_id), query: limit?, offset?
export function getTripStopTimes(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const trip = db.query('SELECT trip_id FROM trips WHERE trip_id = ?').get(id);

    if (!trip) throw new NotFoundError(`Trip not found: ${id}`);

    const { limit, offset } = parsePagination(new URL(req.url));
    const data = db.query(TRIP_STOP_TIMES_WITH_RT).all(id, limit, offset);
    const { total } = db.query(stopTimesCount('trip_id')).get(id) as { total: number };

    return json({ data, total, limit, offset });
}

// GET /api/trips/:id/shape — params: id (trip_id)
export function getTripShape(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const trip = db.query('SELECT shape_id FROM trips WHERE trip_id = ?').get(id) as {
        shape_id: string | null;
    } | null;

    if (!trip) throw new NotFoundError(`Trip not found: ${id}`);
    if (!trip.shape_id) throw new NotFoundError(`Trip has no associated shape: ${id}`);

    const data = db
        .query('SELECT * FROM shapes WHERE shape_id = ? ORDER BY shape_pt_sequence')
        .all(trip.shape_id);

    return json(data);
}
