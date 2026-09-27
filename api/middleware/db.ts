import { DbNotInitializedError } from '@shared';
import { getDb } from '@store';
import { ServiceUnavailableError } from '../errors';
import type { AppRequest, DbHandler, Handler } from '../types';

export function withDb(handler: DbHandler): Handler {
    return async (req: AppRequest): Promise<Response> => {
        try {
            const db = getDb();
            return await handler(req, db);
        } catch (err) {
            if (err instanceof DbNotInitializedError)
                throw new ServiceUnavailableError(
                    'Database not yet available — pipeline is still building',
                );
            throw err;
        }
    };
}
