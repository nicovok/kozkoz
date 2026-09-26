import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import { parseListQuery, parseVehicleDetailQuery, parseVehiclePositionsQuery } from '../validators';
import { addCurrentStatusLabel, addRouteTypeLabel } from './enums';

type VehicleRow = { current_status?: number | null; route_type?: number | null; [key: string]: unknown };
type PositionRow = { current_status?: number | null; [key: string]: unknown };

function enrichVehicle(row: VehicleRow) { return addRouteTypeLabel(addCurrentStatusLabel(row)); }
function enrichPosition(row: PositionRow) { return addCurrentStatusLabel(row); }

const VEHICLES_WITH_LAST_POSITION = `
    SELECT
        v.vehicle_id, v.feed_id, v.license_plate, v.first_seen, v.last_seen,
        vp.trip_id, vp.route_id, vp.latitude, vp.longitude,
        vp.bearing, vp.speed, vp.current_status,
        vp.stop_sequence, vp.stop_id, vp.observed_at,
        r.route_short_name, r.route_long_name, r.route_type, r.route_color
    FROM rt.vehicles v
    JOIN rt.vehicle_positions vp ON vp.id = (
        SELECT id FROM rt.vehicle_positions
        WHERE vehicle_id = v.vehicle_id AND feed_id = v.feed_id
        ORDER BY observed_at DESC LIMIT 1
    )
    LEFT JOIN routes r ON r.route_id = v.feed_id || ':' || vp.route_id
`;

// GET /api/vehicles — query: feed_id?, limit?, offset?
export function listVehicles(req: AppRequest, db: Database): Response {
    const { feedId, limit, offset } = parseListQuery(new URL(req.url));

    const feedFilter = feedId ? 'WHERE v.feed_id = ?' : '';
    const params: (string | number)[] = feedId ? [feedId] : [];

    const data = (db.query(
        `${VEHICLES_WITH_LAST_POSITION} ${feedFilter} ORDER BY v.last_seen DESC LIMIT ? OFFSET ?`
    ).all(...params, limit, offset) as VehicleRow[]).map(enrichVehicle);

    const { total } = db.query(`
        SELECT COUNT(*) AS total FROM rt.vehicles v ${feedFilter}
    `).get(...params) as { total: number };

    return json({ data, total, limit, offset });
}

// GET /api/vehicles/:id — params: id (vehicle_id), query: feed_id (required)
export function getVehicle(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const { feedId } = parseVehicleDetailQuery(new URL(req.url));

    const row = db.query(
        `${VEHICLES_WITH_LAST_POSITION} WHERE v.vehicle_id = ? AND v.feed_id = ?`
    ).get(id, feedId) as VehicleRow | null;

    if (!row) throw new NotFoundError(`Vehicle not found: ${id}`);

    return json(enrichVehicle(row));
}

// GET /api/vehicles/:id/positions — params: id, query: feed_id (required), since?, until?, limit?, offset?
export function getVehiclePositions(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const { feedId, since, until, limit, offset } = parseVehiclePositionsQuery(new URL(req.url));

    const vehicle = db.query(`SELECT vehicle_id FROM rt.vehicles WHERE vehicle_id = ? AND feed_id = ?`).get(id, feedId);
    if (!vehicle) throw new NotFoundError(`Vehicle not found: ${id}`);

    const conditions = ['vehicle_id = ?', 'feed_id = ?'];
    const params: (string | number)[] = [id, feedId];

    if (since) { conditions.push('observed_at >= ?'); params.push(since); }
    if (until) { conditions.push('observed_at <= ?'); params.push(until); }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const data = (db.query(`
        SELECT * FROM rt.vehicle_positions ${where}
        ORDER BY observed_at DESC LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as PositionRow[]).map(enrichPosition);

    const { total } = db.query(`
        SELECT COUNT(*) AS total FROM rt.vehicle_positions ${where}
    `).get(...params) as { total: number };

    return json({ data, total, limit, offset });
}
