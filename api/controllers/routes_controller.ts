import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json, queryList } from '../response';
import type { AppRequest } from '../types';
import { parseListQuery } from '../validators';

// GET /api/routes — query: feed_id?, limit?, offset?
export function listRoutes(req: AppRequest, db: Database): Response {
    const { feedId, limit, offset } = parseListQuery(new URL(req.url));
    const filters = feedId ? [{ column: 'feed_id', value: feedId }] : [];

    return queryList(db, 'routes', 'route_id', filters, { limit, offset });
}

// GET /api/routes/:id — params: id (route_id)
export function getRoute(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM routes WHERE route_id = ?').get(id);

    if (!row) throw new NotFoundError(`Route not found: ${id}`);

    return json(row);
}
