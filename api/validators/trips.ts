import { BadRequestError } from '../errors';
import { parseListQuery, type ListQuery } from './list';

export type TripListQuery = ListQuery & {
    routeId: string | null;
    date: string | null;    // YYYYMMDD (GTFS format)
    dateIso: string | null; // YYYY-MM-DD (SQLite strftime)
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseTripListQuery(url: URL): TripListQuery {
    const rawDate = url.searchParams.get('date');
    let date: string | null = null;
    let dateIso: string | null = null;

    if (rawDate !== null) {
        if (!DATE_RE.test(rawDate) || isNaN(Date.parse(rawDate)))
            throw new BadRequestError('date must be a valid date in YYYY-MM-DD format');
        dateIso = rawDate;
        date = rawDate.replace(/-/g, '');
    }

    return {
        ...parseListQuery(url),
        routeId: url.searchParams.get('route_id'),
        date,
        dateIso,
    };
}
