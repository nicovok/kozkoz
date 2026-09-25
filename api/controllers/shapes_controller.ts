import type Database from 'bun:sqlite';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';

// GET /api/shapes/:id — params: id (shape_id)
export function getShape(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const data = db
        .query('SELECT * FROM shapes WHERE shape_id = ? ORDER BY shape_pt_sequence')
        .all(id);

    if (data.length === 0) throw new NotFoundError(`Shape not found: ${id}`);

    return json(data);
}
