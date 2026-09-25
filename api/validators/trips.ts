import { parseListQuery, type ListQuery } from './list';

export type TripListQuery = ListQuery & { routeId: string | null };

export function parseTripListQuery(url: URL): TripListQuery {
    return {
        ...parseListQuery(url),
        routeId: url.searchParams.get('route_id'),
    };
}
