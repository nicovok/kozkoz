import type { Logger } from './logger';

export type HookResult = { path?: string };

type ShellOutput = { stderr: Buffer; stdout: Buffer; exitCode: number };

function logHookStderr(result: ShellOutput, log: Logger): void {
    const text = result.stderr.toString().trim();
    if (!text) return;
    for (const line of text.split('\n')) {
        if (line) log.warn(`[hook] ${line}`);
    }
}

async function execHook(
    command: string,
    env: Record<string, string>,
    cwd: string,
): Promise<ShellOutput> {
    return Bun.$`sh -c ${command}`.env({ ...process.env, ...env }).cwd(cwd).quiet().nothrow();
}

export async function runHook(
    command: string,
    env: Record<string, string>,
    cwd: string,
    log: Logger,
): Promise<HookResult> {
    const result = await execHook(command, env, cwd);
    logHookStderr(result, log);

    if (result.exitCode !== 0) {
        throw new Error(`Hook "${command}" exited with code ${result.exitCode}`);
    }

    const stdoutText = result.stdout.toString().trim();
    if (!stdoutText) return {};

    try {
        return JSON.parse(stdoutText) as HookResult;
    } catch {
        throw new Error(`Hook "${command}" returned invalid JSON: ${stdoutText}`);
    }
}

export function fireAndForgetHook(
    command: string,
    env: Record<string, string>,
    cwd: string,
    log: Logger,
): void {
    execHook(command, env, cwd)
        .then((result) => {
            logHookStderr(result, log);
            if (result.exitCode !== 0) {
                log.error(`Hook "${command}" exited with code ${result.exitCode}`);
            }
        })
        .catch((err) => log.error(`Hook "${command}" failed:`, err));
}
