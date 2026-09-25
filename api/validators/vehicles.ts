import { parseDateParam, requireString } from './params';
import { parsePagination, type Pagination } from './pagination';

export type VehicleDetailQuery   = { feedId: string };
export type VehiclePositionsQuery = Pagination & { feedId: string; since: string | null; until: string | null };

export function parseVehicleDetailQuery(url: URL): VehicleDetailQuery {
    return { feedId: requireString('feed_id', url.searchParams.get('feed_id')) };
}

export function parseVehiclePositionsQuery(url: URL): VehiclePositionsQuery {
    return {
        feedId: requireString('feed_id', url.searchParams.get('feed_id')),
        since:  parseDateParam('since', url.searchParams.get('since')),
        until:  parseDateParam('until', url.searchParams.get('until')),
        ...parsePagination(url),
    };
}
