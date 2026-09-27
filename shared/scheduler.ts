import type { Logger } from './logger';

export interface ScheduledJob {
    name: string;
    cron: string;
    run: () => Promise<void>;
}

export function startScheduler(jobs: ScheduledJob[], log: Logger): void {
    for (const { name, cron, run } of jobs) {
        const next = Bun.cron.parse(cron);
        if (next) log.log(`[${name}] first run at ${next.toISOString()}`);
        Bun.cron(cron, run);
    }
}
