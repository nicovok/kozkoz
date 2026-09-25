import { FeedFetchError, type FeedConfig, type FeedSource } from '@core';
import { join } from 'node:path';

export abstract class FeedSourceBase implements FeedSource {
    abstract readonly isTemporary: boolean;
    abstract fetch(feedId: string, tempDir: string): Promise<string>;

    static from(config: FeedConfig): FeedSource {
        if (config.source.type === 'local') return new LocalFeedSource(config.source.path);
        return new RemoteFeedSource(config.source.url, config.source.auth);
    }
}

export class LocalFeedSource extends FeedSourceBase {
    readonly isTemporary = false;

    constructor(private readonly path: string) { super(); }

    async fetch(_feedId: string, _tempDir: string): Promise<string> {
        const file = Bun.file(this.path);
        if (!(await file.exists())) {
            throw new FeedFetchError(`Local feed not found: ${this.path}`);
        }
        return this.path;
    }
}

const FETCH_TIMEOUT_MS = 120_000;

export class RemoteFeedSource extends FeedSourceBase {
    readonly isTemporary = true;

    constructor(
        private readonly url: string,
        private readonly auth?: string,
    ) { super(); }

    async fetch(feedId: string, tempDir: string): Promise<string> {
        const destPath = join(tempDir, `${feedId}.zip`);
        const headers: Record<string, string> = {};
        if (this.auth) {
            headers['Authorization'] = `Bearer ${this.auth}`;
        }

        const response = await fetch(this.url, {
            headers,
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });

        if (!response.ok) {
            throw new FeedFetchError(
                `Failed to fetch feed "${feedId}": HTTP ${response.status} ${response.statusText}`,
            );
        }

        await Bun.write(destPath, response);
        return destPath;
    }
}

