import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json, queryList } from '../response';
import type { AppRequest } from '../types';
import { parseListQuery } from '../validators';

// GET /api/agencies — query: feed_id?, limit?, offset?
export function listAgencies(req: AppRequest, db: Database): Response {
    const { feedId, limit, offset } = parseListQuery(new URL(req.url));
    const filters = feedId ? [{ column: 'feed_id', value: feedId }] : [];

    return queryList(db, 'agency', 'agency_pk', filters, { limit, offset });
}

// GET /api/agencies/:id — params: id (agency_pk)
export function getAgency(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM agency WHERE agency_pk = ?').get(id);

    if (!row) throw new NotFoundError(`Agency not found: ${id}`);

    return json(row);
}
