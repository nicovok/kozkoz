import { readlink, stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { json } from '../response';
import type { AppRequest } from '../types';
import { getSymlinkPath, getRtDbPath, getDbName, getRtDb } from '@store';

type GtfsHealth = {
    status: 'ok' | 'unavailable';
    last_build: string | null;
    size_bytes: number | null;
};

type RtFeedHealth = {
    feed_id: string;
    last_vehicle_poll: string | null;
    last_trip_update_poll: string | null;
};

type RtHealth = {
    size_bytes: number | null;
    feeds: RtFeedHealth[];
};

async function getGtfsHealth(): Promise<GtfsHealth> {
    try {
        const target = await readlink(getSymlinkPath());
        const filename = basename(target);
        const prefix = `${getDbName()}.`;
        const ts = filename.slice(prefix.length, -'.db'.length);
        const last_build = ts.replace(/T(\d{2})-(\d{2})-(\d{2})Z$/, 'T$1:$2:$3Z');
        const fileStat = await stat(getSymlinkPath());
        return { status: 'ok', last_build, size_bytes: fileStat.size };
    } catch {
        return { status: 'unavailable', last_build: null, size_bytes: null };
    }
}

async function getRtHealth(): Promise<RtHealth> {
    let size_bytes: number | null = null;
    try {
        size_bytes = (await stat(getRtDbPath())).size;
    } catch {
        /* not yet created */
    }

    try {
        const db = getRtDb();

        const vpRows = db
            .query(
                `
            SELECT feed_id, MAX(observed_at) AS last_poll
            FROM vehicle_positions GROUP BY feed_id
        `,
            )
            .all() as { feed_id: string; last_poll: string }[];

        const tdRows = db
            .query(
                `
            SELECT feed_id, MAX(observed_at) AS last_poll
            FROM trip_delays GROUP BY feed_id
        `,
            )
            .all() as { feed_id: string; last_poll: string }[];

        const vpMap = new Map(vpRows.map((r) => [r.feed_id, r.last_poll]));
        const tdMap = new Map(tdRows.map((r) => [r.feed_id, r.last_poll]));

        const feedIds = new Set([...vpMap.keys(), ...tdMap.keys()]);
        const feeds: RtFeedHealth[] = [...feedIds].map((feed_id) => ({
            feed_id,
            last_vehicle_poll: vpMap.get(feed_id) ?? null,
            last_trip_update_poll: tdMap.get(feed_id) ?? null,
        }));

        return { size_bytes, feeds };
    } catch {
        return { size_bytes, feeds: [] };
    }
}

// GET /health
export async function health(_req: AppRequest): Promise<Response> {
    const [gtfs, rt] = await Promise.all([getGtfsHealth(), getRtHealth()]);
    return json({ status: 'ok', uptime: Math.floor(process.uptime()), gtfs, rt });
}
