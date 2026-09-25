import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json, queryList } from '../response';
import type { AppRequest } from '../types';
import { stopTimesWithRt } from './queries';
import { parseListQuery } from '../validators';

const STOP_STOP_TIMES_WITH_RT = stopTimesWithRt('stop_id', 'arrival_time');

// GET /api/stops — query: feed_id?, limit?, offset?
export function listStops(req: AppRequest, db: Database): Response {
    const { feedId, limit, offset } = parseListQuery(new URL(req.url));
    const filters = feedId ? [{ column: 'feed_id', value: feedId }] : [];

    return queryList(db, 'stops', 'stop_id', filters, { limit, offset });
}

// GET /api/stops/:id — params: id (stop_id)
export function getStop(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const row = db.query('SELECT * FROM stops WHERE stop_id = ?').get(id);

    if (!row) throw new NotFoundError(`Stop not found: ${id}`);

    return json(row);
}

// GET /api/stops/:id/stop_times — params: id (stop_id)
export function getStopStopTimes(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const stop = db.query('SELECT stop_id FROM stops WHERE stop_id = ?').get(id);

    if (!stop) throw new NotFoundError(`Stop not found: ${id}`);

    const data = db.query(STOP_STOP_TIMES_WITH_RT).all(id);

    return json(data);
}
