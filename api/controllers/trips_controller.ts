import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import {
    stopTimesWithRt,
    stopTimesCount,
    ACTIVE_SERVICES_SUBQUERY,
    TRIP_LATEST_VEHICLE,
    TRIP_LATEST_DELAY,
    TRIP_STOP_AT_SEQUENCE,
} from '../queries';
import { parseTripListQuery, parsePagination } from '../validators';
import { addCurrentStatusLabel, addRouteTypeLabel } from '../enums';

const TRIP_STOP_TIMES_WITH_RT = stopTimesWithRt('trip_id', 'stop_sequence');

// GET /api/trips — query: feed_id?, route_id?, date?, limit?, offset?
export function listTrips(req: AppRequest, db: Database): Response {
    const { feedId, routeId, date, dateIso, limit, offset } = parseTripListQuery(new URL(req.url));

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId) {
        conditions.push('feed_id = ?');
        params.push(feedId);
    }
    if (routeId) {
        conditions.push('t.route_id = ?');
        params.push(routeId);
    }
    if (date && dateIso) {
        conditions.push(`service_id IN (${ACTIVE_SERVICES_SUBQUERY})`);
        params.push(date, date, dateIso, date, date);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const data = db
        .query(
            `
        SELECT t.*, r.route_short_name, r.route_long_name, r.route_type, r.route_color
        FROM trips t
        LEFT JOIN routes r ON r.route_id = t.route_id
        ${where} ORDER BY t.trip_id LIMIT ? OFFSET ?
    `,
        )
        .all(...params, limit, offset) as { route_type?: number | null }[];
    const { total } = db.query(`SELECT COUNT(*) as total FROM trips t ${where}`).get(...params) as {
        total: number;
    };

    return json({ data: data.map(addRouteTypeLabel), total, limit, offset });
}

type StopRow = Record<string, unknown> & {
    arrival_time?: string;
    departure_time?: string;
    arrival_delay?: number | null;
    departure_delay?: number | null;
};

function addSecs(t: unknown, d: unknown): string | null {
    if (typeof t !== 'string' || typeof d !== 'number') return null;
    const [h, m, s] = t.split(':').map(Number);
    const total = h * 3600 + m * 60 + (s ?? 0) + d;
    const hh = Math.floor(total / 3600);
    const mm = Math.floor((total % 3600) / 60);
    const ss = total % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function resolveCurrentStop(
    db: Database,
    tripId: string,
    stopSeq: number,
): Record<string, unknown> | null {
    const row = db.query(TRIP_STOP_AT_SEQUENCE).get(tripId, stopSeq) as StopRow | null;
    if (!row) return null;
    return {
        ...row,
        rt_arrival_time: addSecs(row.arrival_time, row.arrival_delay),
        rt_departure_time: addSecs(row.departure_time, row.departure_delay),
    };
}

function getRtData(
    db: Database,
    tripId: string,
): {
    vehicle: Record<string, unknown> | null;
    delay: Record<string, unknown> | null;
    current_stop: Record<string, unknown> | null;
} {
    const vehicleRaw = db.query(TRIP_LATEST_VEHICLE).get(tripId) as
        | ({ current_status?: number | null; stop_sequence?: number | null } & Record<
              string,
              unknown
          >)
        | null;
    const delay = db.query(TRIP_LATEST_DELAY).get(tripId) as
        ({ stop_sequence?: number | null } & Record<string, unknown>) | null;

    const vehicle = vehicleRaw ? addCurrentStatusLabel(vehicleRaw) : null;
    const stopSeq = vehicleRaw?.stop_sequence ?? delay?.stop_sequence ?? null;
    const current_stop = stopSeq != null ? resolveCurrentStop(db, tripId, stopSeq) : null;

    return { vehicle, delay, current_stop };
}

// GET /api/trips/:id — params: id (trip_id)
export function getTrip(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db
        .query(
            `
        SELECT t.*, r.route_short_name, r.route_long_name, r.route_type, r.route_color
        FROM trips t
        LEFT JOIN routes r ON r.route_id = t.route_id
        WHERE t.trip_id = ?
    `,
        )
        .get(id) as { route_type?: number | null } | null;

    if (!row) throw new NotFoundError(`Trip not found: ${id}`);

    return json({ ...addRouteTypeLabel(row), rt: getRtData(db, id) });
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
