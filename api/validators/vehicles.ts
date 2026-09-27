import { BadRequestError } from '../errors';
import { parseDateParam, requireString } from './params';
import { parsePagination, type Pagination } from './pagination';

export type VehicleDetailQuery    = { feedId: string };
export type VehiclePositionsQuery = Pagination & { feedId: string; since: string | null; until: string | null };
export type BboxQuery = {
    minLat: number | null;
    minLng: number | null;
    maxLat: number | null;
    maxLng: number | null;
};
export type VehicleStreamQuery = { feedId: string | null } & BboxQuery;

function parseLatLng(name: string, value: string | null): number | null {
    if (value === null) return null;
    const n = parseFloat(value);
    if (isNaN(n)) throw new BadRequestError(`${name} must be a valid number`);
    return n;
}

export function parseBboxQuery(url: URL): BboxQuery {
    return {
        minLat: parseLatLng('min_lat', url.searchParams.get('min_lat')),
        minLng: parseLatLng('min_lng', url.searchParams.get('min_lng')),
        maxLat: parseLatLng('max_lat', url.searchParams.get('max_lat')),
        maxLng: parseLatLng('max_lng', url.searchParams.get('max_lng')),
    };
}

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

export function parseVehicleStreamQuery(url: URL): VehicleStreamQuery {
    return {
        feedId: url.searchParams.get('feed_id'),
        ...parseBboxQuery(url),
    };
}
