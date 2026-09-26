let _origin = '*';

function buildHeaders(origin: string): Record<string, string> {
    return {
        'Access-Control-Allow-Origin':  origin,
        'Access-Control-Allow-Methods': 'GET, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age':       '86400',
    };
}

export function initCors(origin: string): void {
    _origin = origin;
}

export function getCorsHeaders(): Record<string, string> {
    return buildHeaders(_origin);
}

export function addCorsHeaders(res: Response): Response {
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(buildHeaders(_origin))) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
}
