import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let tempdir: string | null = null;

export async function getTempDir(): Promise<string> {
    if (tempdir === null) {
        tempdir = await mkdtemp(join(tmpdir(), 'transcore-'));
    }
    return tempdir;
}
