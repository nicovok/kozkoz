import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import { parseListQuery } from '../validators';
import { addRouteTypeLabel } from './enums';

// GET /api/routes — query: feed_id?, q?, limit?, offset?
export function listRoutes(req: AppRequest, db: Database): Response {
    const { feedId, q, limit, offset } = parseListQuery(new URL(req.url));

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId) { conditions.push('feed_id = ?'); params.push(feedId); }
    if (q) {
        conditions.push('(LOWER(route_short_name) LIKE LOWER(?) OR LOWER(route_long_name) LIKE LOWER(?))');
        params.push(`%${q}%`, `%${q}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const data = (db.query(`SELECT * FROM routes ${where} ORDER BY route_id LIMIT ? OFFSET ?`)
        .all(...params, limit, offset) as { route_type?: number | null }[])
        .map(addRouteTypeLabel);

    const { total } = db.query(`SELECT COUNT(*) as total FROM routes ${where}`)
        .get(...params) as { total: number };

    return json({ data, total, limit, offset });
}

// GET /api/routes/:id — params: id (route_id)
export function getRoute(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM routes WHERE route_id = ?').get(id) as { route_type?: number | null } | null;

    if (!row) throw new NotFoundError(`Route not found: ${id}`);

    return json(addRouteTypeLabel(row));
}
