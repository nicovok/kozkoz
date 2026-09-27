import { BadRequestError } from '../errors';
import { parseIntParam } from './params';

export type DeparturesQuery = {
    date: string;          // YYYYMMDD — GTFS format
    dateIso: string;       // YYYY-MM-DD — for SQLite strftime
    time: string;          // HH:MM:SS
    routeId: string | null;
    limit: number;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

export function parseDeparturesQuery(url: URL): DeparturesQuery {
    const rawDate = url.searchParams.get('date');
    const rawTime = url.searchParams.get('time');

    let dateIso: string;
    if (rawDate === null) {
        dateIso = new Date().toISOString().slice(0, 10);
    } else {
        if (!DATE_RE.test(rawDate) || isNaN(Date.parse(rawDate)))
            throw new BadRequestError('date must be a valid date in YYYY-MM-DD format');
        dateIso = rawDate;
    }

    let time: string;
    if (rawTime === null) {
        time = new Date().toTimeString().slice(0, 8);
    } else {
        if (!TIME_RE.test(rawTime))
            throw new BadRequestError('time must be in HH:MM or HH:MM:SS format');
        time = rawTime.length === 5 ? `${rawTime}:00` : rawTime;
    }

    const date    = dateIso.replace(/-/g, '');
    const routeId = url.searchParams.get('route_id') || null;
    const limit   = parseIntParam('limit', url.searchParams.get('limit'), { min: 1, max: 100, default: 10 });

    return { date, dateIso, time, routeId, limit };
}
