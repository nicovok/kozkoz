import { json } from '../response';
import type { AppRequest } from '../types';

// GET /health
export function health(_req: AppRequest): Response {
    return json({ status: 'ok', uptime: Math.floor(process.uptime()) });
}
