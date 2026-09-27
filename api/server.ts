import type { ApiConfig, Logger } from '@core';
import { getCorsHeaders } from './middleware';
import { jsonError } from './response';
import { addCorsHeaders } from './middleware';
import { routes } from './routes';

export function startServer(api: ApiConfig, logger: Logger): void {
    Bun.serve({
        port: api.port,
        routes,
        fetch(req) {
            if (req.method === 'OPTIONS') {
                return new Response(null, { status: 204, headers: getCorsHeaders() });
            }
            return addCorsHeaders(jsonError('Not Found', 404));
        },
    });
    logger.log(`Listening on http://localhost:${api.port}`);
}
