import { Logger } from '@shared';
import { HttpError } from '../errors';
import { jsonError } from '../response';
import type { AppRequest, Handler, RouteHandler } from '../types';
import { addCorsHeaders } from './cors';

const log = new Logger('api');

export function withErrors(handler: Handler): RouteHandler {
    return async (req: Request): Promise<Response> => {
        try {
            return addCorsHeaders(await handler(req as AppRequest));
        } catch (err) {
            if (err instanceof HttpError) return addCorsHeaders(jsonError(err.message, err.status));
            log.error('Unhandled error:', err);
            return addCorsHeaders(jsonError('Internal server error', 500));
        }
    };
}
