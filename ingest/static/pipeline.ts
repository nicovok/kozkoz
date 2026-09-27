import { rm, unlink } from 'node:fs/promises';
import type Database from 'bun:sqlite';
import type { FeedConfig } from '@shared';
import { Logger } from '@shared';
import { openShadowDb, swapDb, applyGtfsSchema, registerFeed } from '@store';
import { extractFeed } from './extractor';
import { FeedSourceBase } from './fetcher';
import { GtfsFeedLoader } from './loader';
import { getTempDir } from './tmp';

async function processFeed(
    config: FeedConfig,
    shadow: Database,
    tempDir: string,
    log: Logger,
): Promise<string[]> {
    const cleanupPaths: string[] = [];

    try {
        log.log(`Fetching ${config.id}...`);
        const source = FeedSourceBase.from(config);
        const zipPath = await source.fetch(config.id, tempDir);
        if (source.isTemporary) cleanupPaths.push(zipPath); // local feeds are not downloaded, so don't delete them

        log.log(`Extracting ${config.id}...`);
        const extractDir = await extractFeed(zipPath, config.id, tempDir);
        cleanupPaths.push(extractDir);

        // Insert feeds row first so FK references (feed_id → feeds) are valid
        registerFeed(shadow, config.id);

        log.log(`Loading ${config.id}...`);
        const stats = await new GtfsFeedLoader(shadow, config.id, log).load(extractDir);
        log.log(
            `${config.id}: ${stats.routes} routes, ${stats.stops} stops, ` +
                `${stats.trips} trips, ${stats.stopTimes} stop_times`,
        );
    } catch (err) {
        log.error(`Feed "${config.id}" failed:`, err);
    }

    return cleanupPaths;
}

export async function runPipeline(feeds: FeedConfig[], log: Logger): Promise<void> {
    const startedAt = Date.now();
    log.log(`Starting rebuild for ${feeds.length} feed(s)`);

    const { db: shadow, path: shadowPath } = await openShadowDb();
    applyGtfsSchema(shadow);
    const tempDir = await getTempDir();

    const cleanupPaths: string[] = [];
    let swapped = false;
    try {
        for (const config of feeds) {
            cleanupPaths.push(...(await processFeed(config, shadow, tempDir, log)));
        }
        await swapDb(shadow, shadowPath);
        swapped = true;
    } finally {
        if (!swapped) {
            for (const suffix of ['', '-shm', '-wal']) {
                await unlink(shadowPath + suffix).catch(() => {});
            }
        }
        await Promise.all(cleanupPaths.map((p) => rm(p, { recursive: true, force: true })));
    }

    const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
    log.log(`Done in ${elapsed}s`);
}
