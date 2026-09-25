import type Database from 'bun:sqlite';

type Filter = { column: string; value: string };

export function json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

export function jsonError(message: string, status: number): Response {
    return json({ error: message }, status);
}

export function queryList(
    db: Database,
    table: string,
    orderBy: string,
    filters: Filter[],
    pagination: { limit: number; offset: number },
): Response {
    const { limit, offset } = pagination;

    // Build WHERE clause and bound params from filters
    const where  = filters.length
        ? `WHERE ${filters.map((filter) => `${filter.column} = ?`).join(' AND ')}`
        : '';
    const params = filters.map((filter) => filter.value);

    const data = db
        .query(`SELECT * FROM ${table} ${where} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
        .all(...params, limit, offset);

    // Reuse same WHERE + params for the total count (no extra round-trip for filters)
    const { total } = db
        .query(`SELECT COUNT(*) as total FROM ${table} ${where}`)
        .get(...params) as { total: number };

    return json({ data, total, limit, offset });
}
