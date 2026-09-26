import type { Logger } from '@core';
import { CORS_HEADERS } from './middleware';
import { routes } from './routes';

const API_PORT = parseInt(Bun.env.API_PORT ?? '3000', 10);

export function startServer(logger: Logger): void {
    Bun.serve({
        port: API_PORT,
        routes,
        fetch(req) {
            if (req.method === 'OPTIONS') {
                return new Response(null, { status: 204, headers: CORS_HEADERS });
            }
        },
    });
    logger.log(`Listening on http://localhost:${API_PORT}`);
}
