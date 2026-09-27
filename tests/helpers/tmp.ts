import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlink } from 'node:fs/promises';

export function makeTmpHelper(prefix: string): {
    writeTmp: (name: string, content: string) => Promise<string>;
    cleanupTmp: () => Promise<void>;
} {
    const files: string[] = [];

    async function writeTmp(name: string, content: string): Promise<string> {
        const path = join(tmpdir(), `${prefix}-${Date.now()}-${name}`);
        await Bun.write(path, content);
        files.push(path);
        return path;
    }

    async function cleanupTmp(): Promise<void> {
        await Promise.all(files.splice(0).map((f) => unlink(f).catch(() => {})));
    }

    return { writeTmp, cleanupTmp };
}
