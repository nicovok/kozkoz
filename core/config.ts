import { resolve } from 'node:path';
import { ConfigError } from './errors';

export const CONFIG_FILE = Bun.env.CONFIG_FILE ?? 'kozkoz.toml';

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

export type ApiConfig = {
    port: number;
    corsOrigin: string;
};

export type DatabaseConfig = {
    dir: string;
    name: string;
};

export type PipelineConfig = {
    refreshCron: string;
    rtPollCron: string;
};

export type LoggingConfig = {
    file: string | null;
};

export type AppConfig = {
    feeds: FeedConfig[];
    rtFeeds: RtFeedConfig[];
    api: ApiConfig;
    database: DatabaseConfig;
    pipeline: PipelineConfig;
    logging: LoggingConfig;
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

    const sec = (key: string): Record<string, unknown> => {
        const val = raw[key];
        return typeof val === 'object' && val !== null ? val as Record<string, unknown> : {};
    };

    const rawApi      = sec('api');
    const rawDatabase = sec('database');
    const rawPipeline = sec('pipeline');
    const rawLogging  = sec('logging');

    const api: ApiConfig = {
        port:       typeof rawApi['port'] === 'number' && rawApi['port'] > 0 ? rawApi['port'] : 3000,
        corsOrigin: typeof rawApi['cors_origin'] === 'string' && rawApi['cors_origin'] ? rawApi['cors_origin'] : '*',
    };

    const database: DatabaseConfig = {
        dir:  resolve(typeof rawDatabase['dir']  === 'string' && rawDatabase['dir']  ? rawDatabase['dir']  : './data'),
        name: typeof rawDatabase['name'] === 'string' && rawDatabase['name'] ? rawDatabase['name'] : 'kozkoz',
    };

    const pipeline: PipelineConfig = {
        refreshCron: typeof rawPipeline['refresh_cron'] === 'string' && rawPipeline['refresh_cron'] ? rawPipeline['refresh_cron'] : '@hourly',
        rtPollCron:  typeof rawPipeline['rt_poll_cron'] === 'string' && rawPipeline['rt_poll_cron'] ? rawPipeline['rt_poll_cron'] : '* * * * *',
    };

    const logging: LoggingConfig = {
        file: typeof rawLogging['file'] === 'string' && rawLogging['file'] ? rawLogging['file'] : null,
    };

    return { feeds, rtFeeds, api, database, pipeline, logging };
}
