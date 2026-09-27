import { describe, it, expect, afterEach } from 'bun:test';
import { loadConfig } from '../../shared/config';
import { ConfigError } from '../../shared/errors';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlink } from 'node:fs/promises';

const tmpFiles: string[] = [];

async function writeTmp(name: string, content: string): Promise<string> {
    const path = join(tmpdir(), `config-test-${Date.now()}-${name}`);
    await Bun.write(path, content);
    tmpFiles.push(path);
    return path;
}

afterEach(async () => {
    await Promise.all(tmpFiles.splice(0).map(f => unlink(f).catch(() => {})));
});

const MINIMAL_TOML = `
[[feeds]]
id = "bkk"
url = "https://example.com/gtfs.zip"
`;

const FULL_TOML = `
[[feeds]]
id = "bkk"
url = "https://example.com/gtfs.zip"
auth = "Bearer token123"

[[rt_feeds]]
id = "bkk"
vehicle_positions_url = "https://example.com/vp.pb"
trip_updates_url = "https://example.com/tu.pb"

[api]
port = 8080
cors_origin = "https://app.example.com"
api_keys = ["key1", "key2"]

[database]
dir = "/data"
name = "transit"

[pipeline]
refresh_cron = "@daily"
rt_poll_cron = "*/5 * * * *"
`;

describe('loadConfig', () => {
    it('parses a minimal config', async () => {
        const path = await writeTmp('minimal.toml', MINIMAL_TOML);
        const cfg = await loadConfig(path);
        expect(cfg.feeds).toHaveLength(1);
        expect(cfg.feeds[0]!.id).toBe('bkk');
        expect(cfg.feeds[0]!.source).toMatchObject({ type: 'remote', url: 'https://example.com/gtfs.zip' });
    });

    it('applies defaults when sections are absent', async () => {
        const path = await writeTmp('defaults.toml', MINIMAL_TOML);
        const cfg = await loadConfig(path);
        expect(cfg.api.port).toBe(3000);
        expect(cfg.api.corsOrigin).toBe('*');
        expect(cfg.api.apiKeys).toEqual([]);
        expect(cfg.pipeline.refreshCron).toBe('@hourly');
        expect(cfg.pipeline.rtPollCron).toBe('* * * * *');
    });

    it('parses full config with all sections', async () => {
        const path = await writeTmp('full.toml', FULL_TOML);
        const cfg = await loadConfig(path);
        expect(cfg.api.port).toBe(8080);
        expect(cfg.api.corsOrigin).toBe('https://app.example.com');
        expect(cfg.api.apiKeys).toEqual(['key1', 'key2']);
        expect(cfg.database.dir).toContain('/data');
        expect(cfg.database.name).toBe('transit');
        expect(cfg.pipeline.refreshCron).toBe('@daily');
        expect(cfg.rtFeeds).toHaveLength(1);
        expect(cfg.rtFeeds[0]!.vehiclePositionsUrl).toBe('https://example.com/vp.pb');
    });

    it('parses local feed with path', async () => {
        const path = await writeTmp('local.toml', `
[[feeds]]
id = "local"
path = "/data/gtfs.zip"
`);
        const cfg = await loadConfig(path);
        expect(cfg.feeds[0]!.source).toMatchObject({ type: 'local', path: '/data/gtfs.zip' });
    });

    it('throws ConfigError when no feeds defined', async () => {
        const path = await writeTmp('no-feeds.toml', '[api]\nport = 3000\n');
        await expect(loadConfig(path)).rejects.toThrow(ConfigError);
    });

    it('throws ConfigError when feed has neither url nor path', async () => {
        const path = await writeTmp('bad-feed.toml', '[[feeds]]\nid = "x"\n');
        await expect(loadConfig(path)).rejects.toThrow(ConfigError);
    });

    it('throws ConfigError when config file does not exist', async () => {
        await expect(loadConfig('/nonexistent/path/config.toml')).rejects.toThrow(ConfigError);
    });

    it('filters out non-string api_keys entries', async () => {
        const path = await writeTmp('bad-keys.toml', `
[[feeds]]
id = "x"
url = "https://x.com/f.zip"
[api]
api_keys = ["valid", 123, true, "also-valid"]
`);
        const cfg = await loadConfig(path);
        expect(cfg.api.apiKeys).toEqual(['valid', 'also-valid']);
    });
});
