import { Logger } from '@core';
import { HttpError } from '../errors';
import { jsonError } from '../response';
import type { AppRequest, Handler, RouteHandler } from '../types';

const log = new Logger('api');

export function withErrors(handler: Handler): RouteHandler {
    return async (req: Request): Promise<Response> => {
        try {
            return await handler(req as AppRequest);
        } catch (err) {
            if (err instanceof HttpError) return jsonError(err.message, err.status);
            log.error('Unhandled error:', err);
            return jsonError('Internal server error', 500);
        }
    };
}
