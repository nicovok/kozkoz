import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import { stopTimesWithRt, stopTimesCount, ACTIVE_SERVICES_SUBQUERY,
         TRIP_LATEST_VEHICLE, TRIP_LATEST_DELAY, TRIP_STOP_AT_SEQUENCE } from './queries';
import { parseTripListQuery, parsePagination } from '../validators';
import { addCurrentStatusLabel } from './enums';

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

// GET /api/trips/:id/realtime — params: id (trip_id)
export function getTripRealtime(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const trip = db.query('SELECT trip_id FROM trips WHERE trip_id = ?').get(id);

    if (!trip) throw new NotFoundError(`Trip not found: ${id}`);

    const vehicleRaw = db.query(TRIP_LATEST_VEHICLE).get(id) as
        ({ current_status?: number | null; stop_sequence?: number | null } & Record<string, unknown>) | null;
    const delay = db.query(TRIP_LATEST_DELAY).get(id) as
        ({ stop_sequence?: number | null } & Record<string, unknown>) | null;

    const vehicle = vehicleRaw ? addCurrentStatusLabel(vehicleRaw) : null;

    // Prefer vehicle stop_sequence for currency; fall back to delay's stop_sequence
    const stopSeq = vehicleRaw?.stop_sequence ?? delay?.stop_sequence ?? null;
    type StopRow = Record<string, unknown> & {
        arrival_time?: string; departure_time?: string;
        arrival_delay?: number | null; departure_delay?: number | null;
    };

    const addSecs = (t: unknown, d: unknown): string | null => {
        if (typeof t !== 'string' || typeof d !== 'number') return null;
        const [h, m, s] = t.split(':').map(Number);
        const total = (h * 3600 + m * 60 + (s ?? 0)) + d;
        const hh = Math.floor(total / 3600) % 24;
        const mm = Math.floor((total % 3600) / 60);
        const ss = total % 60;
        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    };

    const currentStop = stopSeq != null
        ? (() => {
            const row = db.query(TRIP_STOP_AT_SEQUENCE).get(id, stopSeq) as StopRow | null;
            if (!row) return null;
            return {
                ...row,
                rt_arrival_time:   addSecs(row.arrival_time,   row.arrival_delay),
                rt_departure_time: addSecs(row.departure_time, row.departure_delay),
            };
        })()
        : null;

    return json({ trip_id: id, vehicle, delay, current_stop: currentStop });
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
