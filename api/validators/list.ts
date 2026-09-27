import { parsePagination, type Pagination } from './pagination';

export type ListQuery = Pagination & { feedId: string | null; q: string | null };

export function parseListQuery(url: URL): ListQuery {
    return {
        feedId: url.searchParams.get('feed_id'),
        q:      url.searchParams.get('q') || null,
        ...parsePagination(url),
    };
}
