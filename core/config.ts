/*
Feed config format (feeds.txt), pipe-separated:
  [id]|[url or path]|[auth?]

- id: unique identifier, used to namespace GTFS entity IDs when merging
- url or path: https://... for remote, or an absolute/relative local path
- auth: optional Bearer token (sent as Authorization: Bearer <token>)

Lines starting with # are comments. Empty lines are ignored.
The file path defaults to feeds.txt in CWD; override with FEEDS_FILE env var.
*/

import { ConfigError } from './errors';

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

function parseLine(line: string, lineNumber: number): FeedConfig {
    const parts = line.split('|');
    if (parts.length < 2) {
        throw new ConfigError(`feeds.txt:${lineNumber}: expected at least 2 fields, got ${parts.length}`);
    }

    const id = parts[0]!.trim();
    const sourceStr = parts[1]!.trim();
    const auth = parts[2]?.trim() || undefined;

    if (!id) throw new ConfigError(`feeds.txt:${lineNumber}: id cannot be empty`);
    if (!sourceStr) throw new ConfigError(`feeds.txt:${lineNumber}: url/path cannot be empty`);


    const source: FeedSourceConfig =
        sourceStr.startsWith('http://') || sourceStr.startsWith('https://')
            ? { type: 'remote', url: sourceStr, ...(auth ? { auth } : {}) }
            : { type: 'local', path: sourceStr };

    return { id, source };
}

export async function loadFeedConfig(): Promise<FeedConfig[]> {
    const feedsPath = Bun.env.FEEDS_FILE ?? 'feeds.txt';
    const file = Bun.file(feedsPath);

    if (!(await file.exists())) {
        throw new ConfigError(`Feed config file not found: ${feedsPath}`);
    }

    const text = await file.text();
    const feeds: FeedConfig[] = [];

    for (const [i, rawLine] of text.split('\n').entries()) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        feeds.push(parseLine(line, i + 1));
    }

    if (feeds.length === 0) {
        throw new ConfigError(`No feeds defined in ${feedsPath}`);
    }

    return feeds;
}
