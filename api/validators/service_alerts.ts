import { parseDateParam } from './params';
import { parsePagination, type Pagination } from './pagination';

export type ServiceAlertHistoryQuery = Pagination & {
    feedId:  string | null;
    since:   string | null;
    until:   string | null;
    routeId: string | null;
    stopId:  string | null;
};

export function parseServiceAlertHistoryQuery(url: URL): ServiceAlertHistoryQuery {
    return {
        feedId:  url.searchParams.get('feed_id'),
        since:   parseDateParam('since', url.searchParams.get('since')),
        until:   parseDateParam('until', url.searchParams.get('until')),
        routeId: url.searchParams.get('route_id'),
        stopId:  url.searchParams.get('stop_id'),
        ...parsePagination(url),
    };
}
