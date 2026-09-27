import Database from 'bun:sqlite';
import type { Statement } from 'bun:sqlite';
import { mkdir } from 'node:fs/promises';
import { DbNotInitializedError, Logger } from '@shared';
import { getDbDir, applyPragmas, getRtDbPath } from '../db';
import { applyRtSchema } from './schema';

const log = new Logger('db');

let _rtDb: Database | null = null;

type RtStmts = {
    upsertVehicle: Statement;
    lastPosition: Statement;
    insertPosition: Statement;
    insertTripDelay: Statement;
    insertServiceAlert: Statement;
    insertServiceAlertEntity: Statement;
};

let _stmts: RtStmts | null = null;

function getStmts(db: Database): RtStmts {
    if (_stmts) return _stmts;
    _stmts = {
        upsertVehicle: db.prepare(`
            INSERT INTO vehicles (vehicle_id, feed_id, license_plate, first_seen, last_seen)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(vehicle_id, feed_id) DO UPDATE SET
                license_plate = excluded.license_plate,
                last_seen = excluded.last_seen
        `),
        lastPosition: db.prepare(`
            SELECT latitude, longitude
            FROM vehicle_positions
            WHERE vehicle_id = ?
            ORDER BY id DESC
            LIMIT 1
        `),
        insertPosition: db.prepare(`
            INSERT INTO vehicle_positions
                (vehicle_id, feed_id, trip_id, route_id, latitude, longitude,
                 bearing, speed, current_status, stop_sequence, stop_id,
                 congestion, occupancy, observed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        insertTripDelay: db.prepare(`
            INSERT INTO trip_delays
                (trip_id, feed_id, route_id, vehicle_id, start_date, start_time,
                 stop_sequence, stop_id, arrival_delay, departure_delay, schedule_rel, observed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        insertServiceAlert: db.prepare(`
            INSERT INTO service_alerts
                (alert_id, feed_id, cause, effect, active_start, active_end,
                 header_text, description_text, url, observed_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `),
        insertServiceAlertEntity: db.prepare(`
            INSERT INTO service_alert_entities
                (service_alert_id, feed_id, route_id, route_type, trip_id, stop_id)
            VALUES (?, ?, ?, ?, ?, ?)
        `),
    };
    return _stmts;
}

export async function initRtDb(): Promise<void> {
    await mkdir(getDbDir(), { recursive: true });
    _rtDb = new Database(getRtDbPath(), { create: true, readwrite: true });
    _stmts = null; // reset so getStmts() re-prepares against the new connection
    applyPragmas(_rtDb);
    applyRtSchema(_rtDb);
    log.log(`RT DB ready: ${getRtDbPath()}`);
}

export function getRtDb(): Database {
    if (!_rtDb) throw new DbNotInitializedError('RT DB not initialized — call initRtDb() first');
    return _rtDb;
}

export type VehiclePositionRow = {
    vehicle_id: string;
    feed_id: string;
    license_plate?: string | null;
    trip_id?: string | null;
    route_id?: string | null;
    latitude: number;
    longitude: number;
    bearing?: number | null;
    speed?: number | null;
    current_status?: number | null;
    stop_sequence?: number | null;
    stop_id?: string | null;
    congestion?: number | null;
    occupancy?: number | null;
    observed_at: string;
};

export type TripDelayRow = {
    trip_id: string;
    feed_id: string;
    route_id?: string | null;
    vehicle_id?: string | null;
    start_date?: string | null;
    start_time?: string | null;
    stop_sequence?: number | null;
    stop_id?: string | null;
    arrival_delay?: number | null;
    departure_delay?: number | null;
    schedule_rel?: number | null;
    observed_at: string;
};

export type ServiceAlertRow = {
    alert_id: string;
    feed_id: string;
    cause?: number | null;
    effect?: number | null;
    active_start?: string | null;
    active_end?: string | null;
    header_text?: string | null;
    description_text?: string | null;
    url?: string | null;
    observed_at: string;
};

export type ServiceAlertEntityRow = {
    feed_id: string;
    route_id?: string | null;
    route_type?: number | null;
    trip_id?: string | null;
    stop_id?: string | null;
};

export function insertVehiclePosition(db: Database, row: VehiclePositionRow): void {
    const { upsertVehicle, lastPosition, insertPosition } = getStmts(db);
    upsertVehicle.run(
        row.vehicle_id,
        row.feed_id,
        row.license_plate ?? null,
        row.observed_at,
        row.observed_at,
    );
    const last = lastPosition.get(row.vehicle_id) as { latitude: number; longitude: number } | null;
    if (last && last.latitude === row.latitude && last.longitude === row.longitude) {
        return;
    }
    insertPosition.run(
        row.vehicle_id,
        row.feed_id,
        row.trip_id ?? null,
        row.route_id ?? null,
        row.latitude,
        row.longitude,
        row.bearing ?? null,
        row.speed ?? null,
        row.current_status ?? null,
        row.stop_sequence ?? null,
        row.stop_id ?? null,
        row.congestion ?? null,
        row.occupancy ?? null,
        row.observed_at,
    );
}

export function insertTripDelay(db: Database, row: TripDelayRow): void {
    const { insertTripDelay: stmt } = getStmts(db);
    stmt.run(
        row.trip_id,
        row.feed_id,
        row.route_id ?? null,
        row.vehicle_id ?? null,
        row.start_date ?? null,
        row.start_time ?? null,
        row.stop_sequence ?? null,
        row.stop_id ?? null,
        row.arrival_delay ?? null,
        row.departure_delay ?? null,
        row.schedule_rel ?? null,
        row.observed_at,
    );
}

export function insertServiceAlert(
    db: Database,
    alert: ServiceAlertRow,
    entities: ServiceAlertEntityRow[],
): void {
    const { insertServiceAlert: alertStmt, insertServiceAlertEntity: entityStmt } = getStmts(db);
    const { lastInsertRowid } = alertStmt.run(
        alert.alert_id,
        alert.feed_id,
        alert.cause ?? null,
        alert.effect ?? null,
        alert.active_start ?? null,
        alert.active_end ?? null,
        alert.header_text ?? null,
        alert.description_text ?? null,
        alert.url ?? null,
        alert.observed_at,
    );

    const alertId = Number(lastInsertRowid);
    for (const entity of entities) {
        entityStmt.run(
            alertId,
            entity.feed_id,
            entity.route_id ?? null,
            entity.route_type ?? null,
            entity.trip_id ?? null,
            entity.stop_id ?? null,
        );
    }
}
