import { loadConfig, bootstrapConfig, CONFIG_FILE, initLogger, printBanner, Logger, type FeedConfig } from '@core';
import { initGtfsDb, reopenGtfsDb, initRtDb, initBridge, refreshBridge } from '@database';
import { runPipeline } from '@gtfs';
import { pollAllRtFeeds } from '@gtfs-rt';
import { startServer } from '@api';

function resolveCmd(...args: string[]): string[] {
    const script = process.argv[1]?.endsWith('.ts') ? process.argv[1] : undefined;
    // Dev:      execPath = bun,    script = main.ts → bun main.ts ...args
    // Compiled: execPath = kozkoz, script = undefined → kozkoz ...args
    return script ? [process.execPath, script, ...args] : [process.execPath, ...args];
}

async function spawnPipeline(feeds: FeedConfig[]): Promise<void> {
    const proc = Bun.spawn(resolveCmd('--role=pipeline'), {
        stdout: 'inherit',
        stderr: 'inherit',
        env: { ...process.env, PIPELINE_FEEDS: JSON.stringify(feeds) },
    });
    const code = await proc.exited;
    if (code !== 0) throw new Error(`Pipeline process exited with code ${code}`);
}

async function afterPipelineSwap(schedule: string, log: Logger): Promise<void> {
    reopenGtfsDb();
    refreshBridge();
    const nextRun = Bun.cron.parse(schedule);
    if (nextRun) log.log(`Next import due at: ${nextRun.toISOString()}`);
}

async function runAsService(): Promise<void> {
    printBanner();
    initLogger();
    const log = new Logger('main');

    if (await bootstrapConfig()) {
        log.log(`Config created at ${CONFIG_FILE}. Fill it in and restart.`);
        process.exit(0);
    }

    startServer(log.child('server'));
    await initGtfsDb();
    await initRtDb();
    initBridge();

    let { feeds, rtFeeds } = await loadConfig();
    log.log(`Loaded ${feeds.length} feed(s), ${rtFeeds.length} RT feed(s)`);

    const schedule = Bun.env.REFRESH_CRON ?? '@hourly';
    const rtPollCron = Bun.env.RT_POLL_CRON ?? '* * * * *';
    Bun.cron(rtPollCron, () => pollAllRtFeeds(rtFeeds, log.child('rt-poller')));

    const refresh = async () => {
        try {
            ({ feeds, rtFeeds } = await loadConfig());
        } catch (err) {
            log.error('Config reload failed, using previous config:', err);
        }
        try {
            await spawnPipeline(feeds);
            await afterPipelineSwap(schedule, log);
        } catch (err) {
            log.error('Pipeline failed:', err);
        }
    };

    if (process.argv.includes('--reload')) refresh();

    Bun.cron(schedule, refresh);
}

async function runAsPipeline(): Promise<void> {
    initLogger();
    const log = new Logger('pipeline');
    const feeds = JSON.parse(Bun.env.PIPELINE_FEEDS ?? '[]') as FeedConfig[];
    if (!Array.isArray(feeds)) throw new Error('PIPELINE_FEEDS must be a JSON array');
    await runPipeline(feeds, log);
}

const ROLES: Record<string, () => Promise<void>> = {
    service:  runAsService,
    pipeline: runAsPipeline,
};

async function main(): Promise<void> {
    const arg = process.argv.find(a => a.startsWith('--role='));
    const roleName = arg?.slice('--role='.length) ?? 'service';
    const run = ROLES[roleName];
    if (!run) throw new Error(`Unknown role: "${roleName}". Available: ${Object.keys(ROLES).join(', ')}`);
    await run();
}

await main();
