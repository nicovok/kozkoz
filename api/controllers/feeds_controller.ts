import type Database from 'bun:sqlite';
import { json } from '../response';
import type { AppRequest } from '../types';

// GET /api/feeds
export function listFeeds(req: AppRequest, db: Database): Response {
    const data = db.query('SELECT * FROM feeds ORDER BY fetched_at DESC').all();
    return json(data);
}
