import type Database from 'bun:sqlite';
import { join } from 'node:path';
import { ns, nsOpt } from './ids';
import { FeedLoadError, Logger } from '@shared';
import type { FeedStats } from '@shared';
import { loadFile, type SQLValue } from './insert';

type EntityDefinition = {
    file: string;
    required: boolean;
    statsKey?: keyof Omit<FeedStats, 'feedId'>;
    sql: string;
    map: (row: Record<string, string>) => SQLValue[];
};

export class GtfsFeedLoader {
    constructor(
        private readonly db: Database,
        private readonly feedId: string,
        private readonly log: Logger,
    ) {}

    async load(extractDir: string): Promise<FeedStats> {
        const stats: FeedStats = {
            feedId: this.feedId,
            routes: 0,
            stops: 0,
            trips: 0,
            stopTimes: 0,
        };

        for (const entity of this.entityDefinitions()) {
            const filePath = join(extractDir, entity.file);
            const exists = await Bun.file(filePath).exists();

            if (!exists) {
                if (entity.required)
                    throw new FeedLoadError(`${this.feedId}: ${entity.file} missing`);
                continue;
            }

            const count = await loadFile(this.db, filePath, entity.sql, entity.map);
            this.log.log(`  ${entity.file}: ${count.toLocaleString()} rows ✅`);

            if (entity.statsKey) stats[entity.statsKey] = count;
        }

        return stats;
    }

    private entityDefinitions(): EntityDefinition[] {
        const { feedId } = this;
        return [
            {
                file: 'agency.txt',
                required: false,
                sql: `INSERT OR IGNORE INTO agency
                     (agency_pk, feed_id, agency_id, agency_name, agency_url, agency_timezone, agency_lang, agency_phone)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'agency', row['agency_id'] ?? feedId),
                    feedId,
                    row['agency_id'] ?? null,
                    row['agency_name']!,
                    row['agency_url']!,
                    row['agency_timezone']!,
                    row['agency_lang'] ?? null,
                    row['agency_phone'] ?? null,
                ],
            },
            {
                file: 'routes.txt',
                required: true,
                statsKey: 'routes',
                sql: `INSERT OR IGNORE INTO routes
                     (route_id, feed_id, agency_id, route_short_name, route_long_name, route_type, route_color, route_text_color)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'route', row['route_id']!),
                    feedId,
                    nsOpt(feedId, 'agency', row['agency_id']),
                    row['route_short_name'] ?? null,
                    row['route_long_name'] ?? null,
                    parseInt(row['route_type']!, 10),
                    row['route_color'] ?? null,
                    row['route_text_color'] ?? null,
                ],
            },
            {
                file: 'stops.txt',
                required: true,
                statsKey: 'stops',
                sql: `INSERT OR IGNORE INTO stops
                     (stop_id, feed_id, stop_name, stop_lat, stop_lon, stop_code, location_type, parent_station)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'stop', row['stop_id']!),
                    feedId,
                    row['stop_name'] ?? null,
                    row['stop_lat'] ? parseFloat(row['stop_lat']) : null,
                    row['stop_lon'] ? parseFloat(row['stop_lon']) : null,
                    row['stop_code'] ?? null,
                    row['location_type'] ? parseInt(row['location_type'], 10) : null,
                    nsOpt(feedId, 'stop', row['parent_station']),
                ],
            },
            {
                file: 'trips.txt',
                required: true,
                statsKey: 'trips',
                sql: `INSERT OR IGNORE INTO trips
                     (trip_id, feed_id, route_id, service_id, trip_headsign, direction_id, shape_id)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'trip', row['trip_id']!),
                    feedId,
                    ns(feedId, 'route', row['route_id']!),
                    ns(feedId, 'service', row['service_id']!),
                    row['trip_headsign'] ?? null,
                    row['direction_id'] ? parseInt(row['direction_id'], 10) : null,
                    nsOpt(feedId, 'shape', row['shape_id']),
                ],
            },
            {
                file: 'stop_times.txt',
                required: true,
                statsKey: 'stopTimes',
                sql: `INSERT OR IGNORE INTO stop_times
                     (trip_id, stop_sequence, stop_id, arrival_time, departure_time, stop_headsign, pickup_type, drop_off_type)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'trip', row['trip_id']!),
                    parseInt(row['stop_sequence']!, 10),
                    ns(feedId, 'stop', row['stop_id']!),
                    row['arrival_time'] ?? null,
                    row['departure_time'] ?? null,
                    row['stop_headsign'] ?? null,
                    row['pickup_type'] ? parseInt(row['pickup_type'], 10) : null,
                    row['drop_off_type'] ? parseInt(row['drop_off_type'], 10) : null,
                ],
            },
            {
                file: 'calendar.txt',
                required: false,
                sql: `INSERT OR IGNORE INTO calendar
                     (service_id, feed_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday, start_date, end_date)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'service', row['service_id']!),
                    feedId,
                    parseInt(row['monday']!, 10),
                    parseInt(row['tuesday']!, 10),
                    parseInt(row['wednesday']!, 10),
                    parseInt(row['thursday']!, 10),
                    parseInt(row['friday']!, 10),
                    parseInt(row['saturday']!, 10),
                    parseInt(row['sunday']!, 10),
                    row['start_date']!,
                    row['end_date']!,
                ],
            },
            {
                file: 'calendar_dates.txt',
                required: false,
                sql: `INSERT OR IGNORE INTO calendar_dates
                     (service_id, feed_id, date, exception_type)
                     VALUES (?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'service', row['service_id']!),
                    feedId,
                    row['date']!,
                    parseInt(row['exception_type']!, 10),
                ],
            },
            {
                file: 'shapes.txt',
                required: false,
                sql: `INSERT OR IGNORE INTO shapes
                     (shape_id, feed_id, shape_pt_sequence, shape_pt_lat, shape_pt_lon, shape_dist_traveled)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                map: (row) => [
                    ns(feedId, 'shape', row['shape_id']!),
                    feedId,
                    parseInt(row['shape_pt_sequence']!, 10),
                    parseFloat(row['shape_pt_lat']!),
                    parseFloat(row['shape_pt_lon']!),
                    row['shape_dist_traveled'] ? parseFloat(row['shape_dist_traveled']) : null,
                ],
            },
        ];
    }
}
