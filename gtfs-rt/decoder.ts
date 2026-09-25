import { transit_realtime } from 'gtfs-realtime-bindings';

export type DecodedFeed = {
    feed: transit_realtime.FeedMessage;
    observedAt: string;
};

export async function fetchAndDecode(url: string, auth?: string): Promise<DecodedFeed> {
    const headers: Record<string, string> = {};
    if (auth) headers['Authorization'] = `Bearer ${auth}`;

    const res = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(30_000),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status} fetching RT feed: ${url}`);

    const feed = transit_realtime.FeedMessage.decode(new Uint8Array(await res.arrayBuffer()));

    const rawTs = Number(feed.header.timestamp);
    const observedAt = rawTs > 0
        ? new Date(rawTs * 1000).toISOString()
        : new Date().toISOString();

    return { feed, observedAt };
}
