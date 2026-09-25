import { parsePagination, type Pagination } from './pagination';

export type ListQuery = Pagination & { feedId: string | null };

export function parseListQuery(url: URL): ListQuery {
    return {
        feedId: url.searchParams.get('feed_id'),
        ...parsePagination(url),
    };
}
