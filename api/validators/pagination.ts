import { parseIntParam } from './params';

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;

export type Pagination = { limit: number; offset: number };

export function parsePagination(url: URL): Pagination {
    return {
        limit: parseIntParam('limit', url.searchParams.get('limit'), {
            min: 1,
            max: MAX_LIMIT,
            default: DEFAULT_LIMIT,
        }),
        offset: parseIntParam('offset', url.searchParams.get('offset'), { min: 0, default: 0 }),
    };
}
