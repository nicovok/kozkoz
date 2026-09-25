import type { Logger } from '@core';
import { routes } from './routes';

const API_PORT = parseInt(Bun.env.API_PORT ?? '3000', 10);

export function startServer(logger: Logger): void {
    Bun.serve({ port: API_PORT, routes });
    logger.log(`Listening on http://localhost:${API_PORT}`);
}
