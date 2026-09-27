import { describe, it, expect, afterEach } from 'bun:test';
import { parseCsv } from '../../ingest/static/csv';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlink } from 'node:fs/promises';

const tmpFiles: string[] = [];

async function writeTmp(name: string, content: string): Promise<string> {
    const path = join(tmpdir(), `csv-test-${Date.now()}-${name}`);
    await Bun.write(path, content);
    tmpFiles.push(path);
    return path;
}

async function collect<T>(gen: AsyncGenerator<T>): Promise<T[]> {
    const rows: T[] = [];
    for await (const row of gen) rows.push(row);
    return rows;
}

afterEach(async () => {
    await Promise.all(tmpFiles.splice(0).map(f => unlink(f).catch(() => {})));
});

describe('parseCsv', () => {
    it('parses a basic two-column CSV', async () => {
        const path = await writeTmp('basic.csv', 'id,name\n1,Alice\n2,Bob\n');
        const rows = await collect(parseCsv(path));
        expect(rows).toEqual([
            { id: '1', name: 'Alice' },
            { id: '2', name: 'Bob' },
        ]);
    });

    it('handles quoted field containing a comma', async () => {
        const path = await writeTmp('quoted.csv', 'a,b\n"hello, world",test\n');
        const rows = await collect(parseCsv(path));
        expect(rows[0]).toEqual({ a: 'hello, world', b: 'test' });
    });

    it('handles escaped double-quote inside quoted field', async () => {
        const path = await writeTmp('escaped.csv', 'a,b\n"say ""hi""",ok\n');
        const rows = await collect(parseCsv(path));
        expect(rows[0]!.a).toBe('say "hi"');
    });

    it('strips UTF-8 BOM from first header', async () => {
        const path = await writeTmp('bom.csv', '﻿id,name\n1,Test\n');
        const rows = await collect(parseCsv(path));
        expect(Object.keys(rows[0]!)).toContain('id');
        expect(Object.keys(rows[0]!)).not.toContain('﻿id');
    });

    it('skips empty lines', async () => {
        const path = await writeTmp('empty-lines.csv', 'id,name\n1,Alice\n\n2,Bob\n');
        const rows = await collect(parseCsv(path));
        expect(rows).toHaveLength(2);
    });

    it('yields zero rows for header-only file', async () => {
        const path = await writeTmp('header-only.csv', 'id,name\n');
        const rows = await collect(parseCsv(path));
        expect(rows).toHaveLength(0);
    });

    it('trims whitespace from field values', async () => {
        const path = await writeTmp('spaces.csv', 'id,name\n 1 , Alice \n');
        const rows = await collect(parseCsv(path));
        expect(rows[0]).toEqual({ id: '1', name: 'Alice' });
    });
});
