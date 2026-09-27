import { Logger } from '@shared';
import { addCorsHeaders } from './cors';
import { jsonError } from '../response';
import type { Handler } from '../types';

const log = new Logger('auth');

let _keys: Set<string> | null = null;

export function initAuth(keys: string[]): void {
    if (keys.length === 0) {
        log.warn('API running without authentication -- all requests are allowed');
        _keys = null;
        return;
    }
    _keys = new Set(keys);
    log.log(`Auth enabled (${keys.length} key${keys.length === 1 ? '' : 's'})`);
}

export function withAuth(handler: Handler): Handler {
    return (req: Parameters<Handler>[0]): ReturnType<Handler> => {
        if (!_keys) return handler(req);

        const auth  = req.headers.get('Authorization');
        const token = auth?.startsWith('Bearer ') ? auth.slice(7) : null;

        if (!token || !_keys.has(token)) {
            return addCorsHeaders(jsonError('Unauthorized', 401));
        }

        return handler(req);
    };
}
