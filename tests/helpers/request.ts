import type { AppRequest } from '../../api/types';

export function makeRequest(url: string, params: Record<string, string> = {}): AppRequest {
    return Object.assign(new Request(url), { params }) as AppRequest;
}
