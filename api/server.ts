import type { ApiConfig, Logger } from '@shared';
import { getCorsHeaders, addCorsHeaders, initAuth } from './middleware';
import { jsonError } from './response';
import { routes } from './routes';

export function startServer(api: ApiConfig, logger: Logger): void {
    initAuth(api.apiKeys);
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
