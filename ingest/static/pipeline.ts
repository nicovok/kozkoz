import { rm, unlink } from 'node:fs/promises';
import type Database from 'bun:sqlite';
import type { FeedConfig } from '@shared';
import { Logger, runHook } from '@shared';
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
    configDir: string,
): Promise<string[]> {
    const cleanupPaths: string[] = [];

    try {
        log.log(`Fetching ${config.id}...`);
        const source = FeedSourceBase.from(config);
        let zipPath = await source.fetch(config.id, tempDir);
        if (source.isTemporary) cleanupPaths.push(zipPath); // local feeds are not downloaded, so don't delete them

        for (const cmd of config.hooks.afterFetch) {
            const result = await runHook(
                cmd,
                { KOZKOZ_EVENT: 'after_fetch', KOZKOZ_FEED_ID: config.id, KOZKOZ_ZIP_PATH: zipPath },
                configDir,
                log,
            );
            if (result.path) zipPath = result.path;
        }

        log.log(`Extracting ${config.id}...`);
        const extractDir = await extractFeed(zipPath, config.id, tempDir);
        cleanupPaths.push(extractDir);

        for (const cmd of config.hooks.beforeIngest) {
            await runHook(
                cmd,
                { KOZKOZ_EVENT: 'before_ingest', KOZKOZ_FEED_ID: config.id, KOZKOZ_EXTRACT_DIR: extractDir },
                configDir,
                log,
            );
        }

        // Insert feeds row first so FK references (feed_id → feeds) are valid
        registerFeed(shadow, config.id);

        log.log(`Loading ${config.id}...`);
        const stats = await new GtfsFeedLoader(shadow, config.id, log).load(extractDir);
        log.log(
            `${config.id}: ${stats.routes} routes, ${stats.stops} stops, ` +
                `${stats.trips} trips, ${stats.stopTimes} stop_times`,
        );

        for (const cmd of config.hooks.afterIngest) {
            await runHook(
                cmd,
                { KOZKOZ_EVENT: 'after_ingest', KOZKOZ_FEED_ID: config.id, KOZKOZ_EXTRACT_DIR: extractDir },
                configDir,
                log,
            );
        }
    } catch (err) {
        log.error(`Feed "${config.id}" failed:`, err);
    }

    return cleanupPaths;
}

export async function runPipeline(feeds: FeedConfig[], log: Logger, configDir: string): Promise<void> {
    const startedAt = Date.now();
    log.log(`Starting rebuild for ${feeds.length} feed(s)`);

    const { db: shadow, path: shadowPath } = await openShadowDb();
    applyGtfsSchema(shadow);
    const tempDir = await getTempDir();

    const cleanupPaths: string[] = [];
    let swapped = false;
    try {
        for (const config of feeds) {
            cleanupPaths.push(...(await processFeed(config, shadow, tempDir, log, configDir)));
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
