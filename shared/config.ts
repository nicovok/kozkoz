import { dirname, resolve } from 'node:path';
import { ConfigError } from './errors';

export const CONFIG_FILE = Bun.env.CONFIG_FILE ?? 'kozkoz.toml';

export interface FeedSource {
    fetch(feedId: string, tempDir: string): Promise<string>;
    readonly isTemporary: boolean;
}

export type FeedSourceConfig =
    { type: 'remote'; url: string; auth?: string } | { type: 'local'; path: string };

export type FeedHooks = {
    afterFetch: string[];
    beforeIngest: string[];
    afterIngest: string[];
};

export type RtFeedHooks = {
    afterPoll: string[];
};

export type GlobalHooks = {
    onError: string[];
};

export type FeedConfig = {
    id: string;
    source: FeedSourceConfig;
    hooks: FeedHooks;
};

export type RtFeedConfig = {
    id: string;
    vehiclePositionsUrl?: string;
    tripUpdatesUrl?: string;
    serviceAlertsUrl?: string;
    auth?: string;
    hooks: RtFeedHooks;
};

export type ApiConfig = {
    port: number;
    corsOrigin: string;
    apiKeys: string[];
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
    hooks: GlobalHooks;
    configDir: string;
};

function requireString(raw: Record<string, unknown>, field: string, ctx: string): string {
    const val = raw[field];
    if (typeof val !== 'string' || !val) {
        throw new ConfigError(`${ctx}: ${field} must be a non-empty string`);
    }
    return val;
}

function optStr(raw: Record<string, unknown>, field: string, fallback: string): string {
    const val = raw[field];
    return typeof val === 'string' && val ? val : fallback;
}

function optNum(
    raw: Record<string, unknown>,
    field: string,
    check: (n: number) => boolean,
    fallback: number,
): number {
    const val = raw[field];
    return typeof val === 'number' && check(val) ? val : fallback;
}

function parseHookArray(raw: Record<string, unknown>, field: string): string[] {
    const val = raw[field];
    if (!Array.isArray(val)) return [];
    return val.filter((v): v is string => typeof v === 'string');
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

    const source: FeedSourceConfig =
        typeof url === 'string'
            ? { type: 'remote', url, ...(typeof auth === 'string' ? { auth } : {}) }
            : { type: 'local', path: path as string };

    const hooks: FeedHooks = {
        afterFetch: parseHookArray(raw, 'after_fetch'),
        beforeIngest: parseHookArray(raw, 'before_ingest'),
        afterIngest: parseHookArray(raw, 'after_ingest'),
    };

    return { id, source, hooks };
}

function parseRtFeed(raw: Record<string, unknown>, index: number): RtFeedConfig {
    const id = requireString(raw, 'id', `rt_feeds[${index}]`);
    return {
        id,
        ...(typeof raw['vehicle_positions_url'] === 'string' && { vehiclePositionsUrl: raw['vehicle_positions_url'] }),
        ...(typeof raw['trip_updates_url'] === 'string' && { tripUpdatesUrl: raw['trip_updates_url'] }),
        ...(typeof raw['service_alerts_url'] === 'string' && { serviceAlertsUrl: raw['service_alerts_url'] }),
        ...(typeof raw['auth'] === 'string' && { auth: raw['auth'] }),
        hooks: { afterPoll: parseHookArray(raw, 'after_poll') },
    };
}

export async function loadConfig(configFile = CONFIG_FILE): Promise<AppConfig> {
    const file = Bun.file(configFile);
    if (!(await file.exists())) {
        throw new ConfigError(`Config file not found: ${configFile}`);
    }

    const text = await file.text();
    const raw = Bun.TOML.parse(text) as Record<string, unknown>;

    const rawFeeds = raw['feeds'];
    if (!Array.isArray(rawFeeds) || rawFeeds.length === 0) {
        throw new ConfigError(`No feeds defined in ${configFile}`);
    }
    const feeds = rawFeeds.map((f, i) => parseFeed(f as Record<string, unknown>, i));

    const rawRtFeeds = raw['rt_feeds'];
    const rtFeeds = Array.isArray(rawRtFeeds)
        ? rawRtFeeds.map((f, i) => parseRtFeed(f as Record<string, unknown>, i))
        : [];

    const sec = (key: string): Record<string, unknown> => {
        const val = raw[key];
        return typeof val === 'object' && val !== null ? (val as Record<string, unknown>) : {};
    };

    const rawApi = sec('api');
    const rawDatabase = sec('database');
    const rawPipeline = sec('pipeline');
    const rawLogging = sec('logging');

    const rawApiKeys = rawApi['api_keys'];
    const apiKeys = Array.isArray(rawApiKeys)
        ? rawApiKeys.filter((k): k is string => typeof k === 'string' && k.length > 0)
        : [];

    const api: ApiConfig = {
        port: optNum(rawApi, 'port', (n) => n > 0, 3000),
        corsOrigin: optStr(rawApi, 'cors_origin', '*'),
        apiKeys,
    };

    const database: DatabaseConfig = {
        dir: resolve(optStr(rawDatabase, 'dir', './data')),
        name: optStr(rawDatabase, 'name', 'kozkoz'),
    };

    const pipeline: PipelineConfig = {
        refreshCron: optStr(rawPipeline, 'refresh_cron', '@hourly'),
        rtPollCron: optStr(rawPipeline, 'rt_poll_cron', '* * * * *'),
    };

    const logging: LoggingConfig = {
        file: optStr(rawLogging, 'file', '') || null,
    };

    const rawGlobalHooks = sec('hooks');
    const hooks: GlobalHooks = {
        onError: parseHookArray(rawGlobalHooks, 'on_error'),
    };

    const configDir = dirname(resolve(configFile));

    return { feeds, rtFeeds, api, database, pipeline, logging, hooks, configDir };
}
