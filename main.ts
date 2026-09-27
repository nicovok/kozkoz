import {
    loadConfig,
    bootstrapConfig,
    CONFIG_FILE,
    openLogFile,
    printBanner,
    Logger,
    startScheduler,
    type FeedConfig,
} from '@shared';
import { initCors } from '@api';
import {
    initDatabaseConfig,
    initGtfsDb,
    reopenGtfsDb,
    initRtDb,
    initBridge,
    refreshBridge,
} from '@store';
import { runPipeline } from '@gtfs';
import { pollAllRtFeeds } from '@gtfs-rt';
import { startServer } from '@api';

function resolveCmd(...args: string[]): string[] {
    const script = process.argv[1]?.endsWith('.ts') ? process.argv[1] : undefined;
    // Dev:      execPath = bun,    script = main.ts → bun main.ts ...args
    // Compiled: execPath = kozkoz, script = undefined → kozkoz ...args
    return script ? [process.execPath, script, ...args] : [process.execPath, ...args];
}

type PipelineEnv = { feeds: FeedConfig[]; dbDir: string; dbName: string };

function packPipelineEnv({ feeds, dbDir, dbName }: PipelineEnv): Record<string, string> {
    return {
        PIPELINE_FEEDS: JSON.stringify(feeds),
        PIPELINE_DB_DIR: dbDir,
        PIPELINE_DB_NAME: dbName,
    };
}

function unpackPipelineEnv(): PipelineEnv {
    const feeds = JSON.parse(Bun.env.PIPELINE_FEEDS ?? '[]') as FeedConfig[];
    if (!Array.isArray(feeds)) throw new Error('PIPELINE_FEEDS must be a JSON array');
    const dbDir = Bun.env.PIPELINE_DB_DIR;
    const dbName = Bun.env.PIPELINE_DB_NAME;
    if (!dbDir || !dbName) throw new Error('PIPELINE_DB_DIR and PIPELINE_DB_NAME must be set');
    return { feeds, dbDir, dbName };
}

async function spawnPipeline(env: PipelineEnv): Promise<void> {
    const proc = Bun.spawn(resolveCmd('--role=pipeline'), {
        stdout: 'inherit',
        stderr: 'inherit',
        env: { ...process.env, ...packPipelineEnv(env) },
    });
    const code = await proc.exited;
    if (code !== 0) throw new Error(`Pipeline process exited with code ${code}`);
}

async function afterPipelineSwap(): Promise<void> {
    reopenGtfsDb();
    refreshBridge();
}

async function runAsService(): Promise<void> {
    printBanner();
    const log = new Logger('main');

    if (await bootstrapConfig()) {
        log.log(`Config created at ${CONFIG_FILE}. Fill it in and restart.`);
        process.exit(0);
    }

    let config = await loadConfig();
    log.log(`Loaded ${config.feeds.length} feed(s), ${config.rtFeeds.length} RT feed(s)`);

    initDatabaseConfig(config.database.dir, config.database.name);
    if (config.logging.file) openLogFile(config.logging.file);
    initCors(config.api.corsOrigin);
    startServer(config.api, log.child('server'));
    await initGtfsDb();
    await initRtDb();
    initBridge();

    const { refreshCron, rtPollCron } = config.pipeline;

    const refresh = async () => {
        try {
            config = await loadConfig();
            initCors(config.api.corsOrigin);
        } catch (err) {
            log.error('Config reload failed, using previous config:', err);
        }
        try {
            await spawnPipeline({
                feeds: config.feeds,
                dbDir: config.database.dir,
                dbName: config.database.name,
            });
            await afterPipelineSwap();
        } catch (err) {
            log.error('Pipeline failed:', err);
        }
    };

    if (process.argv.includes('--reload')) refresh();

    startScheduler(
        [
            {
                name: 'rt-poll',
                cron: rtPollCron,
                run: () => pollAllRtFeeds(config.rtFeeds, log.child('rt-poller')),
            },
            { name: 'gtfs-refresh', cron: refreshCron, run: refresh },
        ],
        log,
    );
}

async function runAsPipeline(): Promise<void> {
    const log = new Logger('pipeline');
    const { feeds, dbDir, dbName } = unpackPipelineEnv();
    initDatabaseConfig(dbDir, dbName);
    await runPipeline(feeds, log);
}

const ROLES: Record<string, () => Promise<void>> = {
    service: runAsService,
    pipeline: runAsPipeline,
};

async function main(): Promise<void> {
    const arg = process.argv.find((a) => a.startsWith('--role='));
    const roleName = arg?.slice('--role='.length) ?? 'service';
    const run = ROLES[roleName];
    if (!run)
        throw new Error(`Unknown role: "${roleName}". Available: ${Object.keys(ROLES).join(', ')}`);
    await run();
}

await main();
