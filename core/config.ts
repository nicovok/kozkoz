import { resolve } from 'node:path';
import { ConfigError } from './errors';

export const CONFIG_FILE = Bun.env.CONFIG_FILE ?? 'kozkoz.toml';
export const DB_DIR = resolve(Bun.env.DB_DIR ?? './data');

export interface FeedSource {
    fetch(feedId: string, tempDir: string): Promise<string>;
    readonly isTemporary: boolean;
}

export type FeedSourceConfig =
    | { type: 'remote'; url: string; auth?: string }
    | { type: 'local'; path: string };

export type FeedConfig = {
    id: string;
    source: FeedSourceConfig;
};

export type RtFeedConfig = {
    id: string;
    vehiclePositionsUrl?: string;
    tripUpdatesUrl?: string;
    serviceAlertsUrl?: string;
    auth?: string;
};

export type AppConfig = {
    feeds: FeedConfig[];
    rtFeeds: RtFeedConfig[];
};

function requireString(raw: Record<string, unknown>, field: string, ctx: string): string {
    const val = raw[field];
    if (typeof val !== 'string' || !val) {
        throw new ConfigError(`${ctx}: ${field} must be a non-empty string`);
    }
    return val;
}

function parseFeed(raw: Record<string, unknown>, index: number): FeedConfig {
    const ctx = `feeds[${index}]`;
    const id = requireString(raw, 'id', ctx);
    const url = raw['url'];
    const path = raw['path'];
    const auth = raw['auth'];

    if (typeof url !== 'string' && typeof path !== 'string') {
        throw new ConfigError(`${ctx}: either url or path is required`);
    }

    const source: FeedSourceConfig = typeof url === 'string'
        ? { type: 'remote', url, ...(typeof auth === 'string' ? { auth } : {}) }
        : { type: 'local', path: path as string };

    return { id, source };
}

function parseRtFeed(raw: Record<string, unknown>, index: number): RtFeedConfig {
    const id = requireString(raw, 'id', `rt_feeds[${index}]`);

    const result: RtFeedConfig = { id };
    if (typeof raw['vehicle_positions_url'] === 'string') result.vehiclePositionsUrl = raw['vehicle_positions_url'];
    if (typeof raw['trip_updates_url'] === 'string') result.tripUpdatesUrl = raw['trip_updates_url'];
    if (typeof raw['service_alerts_url'] === 'string') result.serviceAlertsUrl = raw['service_alerts_url'];
    if (typeof raw['auth'] === 'string') result.auth = raw['auth'];

    return result;
}

export async function loadConfig(): Promise<AppConfig> {
    const file = Bun.file(CONFIG_FILE);
    if (!(await file.exists())) {
        throw new ConfigError(`Config file not found: ${CONFIG_FILE}`);
    }

    const text = await file.text();
    const raw = Bun.TOML.parse(text) as Record<string, unknown>;

    const rawFeeds = raw['feeds'];
    if (!Array.isArray(rawFeeds) || rawFeeds.length === 0) {
        throw new ConfigError(`No feeds defined in ${CONFIG_FILE}`);
    }
    const feeds = rawFeeds.map((f, i) => parseFeed(f as Record<string, unknown>, i));

    const rawRtFeeds = raw['rt_feeds'];
    const rtFeeds = Array.isArray(rawRtFeeds)
        ? rawRtFeeds.map((f, i) => parseRtFeed(f as Record<string, unknown>, i))
        : [];

    return { feeds, rtFeeds };
}
