import { listDbVersions, resolveDbPath } from '@database';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';

// GET /api/databases
export async function list(_req: AppRequest): Promise<Response> {
    const versions = await listDbVersions();
    return json(versions);
}

// GET /api/databases/:version/download — params: version (timestamp or "latest")
export async function download(req: AppRequest): Promise<Response> {
    const version = req.params['version']!;
    let resolved: ReturnType<typeof resolveDbPath>;
    try {
        resolved = resolveDbPath(version);
    } catch {
        throw new NotFoundError(`DB version not found: ${version}`);
    }
    const { path, filename } = resolved;

    const file = Bun.file(path);
    const exists = await file.exists();

    if (!exists) throw new NotFoundError(`DB version not found: ${version}`);

    return new Response(file, {
        headers: {
            'Content-Type': 'application/x-sqlite3',
            'Content-Disposition': `attachment; filename="${filename}"`,
            'Content-Length': String(file.size),
        },
    });
}
