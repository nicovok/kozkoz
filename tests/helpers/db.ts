import Database from 'bun:sqlite';
import { applyGtfsSchema, registerFeed } from '@store';
import { applyRtSchema } from '../../store/rt/schema';

export function tables(db: Database): string[] {
    return (
        db.query("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as {
            name: string;
        }[]
    ).map((r) => r.name);
}

// Applies the RT schema to a DB that already has rt.* attached.
// We create tables explicitly in the rt namespace because applyRtSchema()
// targets the main schema of the db it receives.
function applyRtSchemaAttached(db: Database): void {
    db.run(`
        CREATE TABLE IF NOT EXISTS rt.vehicles (
            vehicle_id    TEXT NOT NULL,
            feed_id       TEXT NOT NULL,
            license_plate TEXT,
            first_seen    TEXT NOT NULL,
            last_seen     TEXT NOT NULL,
            PRIMARY KEY (vehicle_id, feed_id)
        );
        CREATE TABLE IF NOT EXISTS rt.vehicle_positions (
            id             INTEGER PRIMARY KEY AUTOINCREMENT,
            vehicle_id     TEXT NOT NULL,
            feed_id        TEXT NOT NULL,
            trip_id        TEXT,
            route_id       TEXT,
            latitude       REAL NOT NULL,
            longitude      REAL NOT NULL,
            bearing        REAL,
            speed          REAL,
            current_status INTEGER,
            stop_sequence  INTEGER,
            stop_id        TEXT,
            congestion     INTEGER,
            occupancy      INTEGER,
            observed_at    TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS rt.trip_delays (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            trip_id         TEXT NOT NULL,
            feed_id         TEXT NOT NULL,
            route_id        TEXT,
            vehicle_id      TEXT,
            start_date      TEXT,
            start_time      TEXT,
            stop_sequence   INTEGER,
            stop_id         TEXT,
            arrival_delay   INTEGER,
            departure_delay INTEGER,
            schedule_rel    INTEGER,
            observed_at     TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS rt.service_alerts (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            alert_id         TEXT NOT NULL,
            feed_id          TEXT NOT NULL,
            cause            INTEGER,
            effect           INTEGER,
            active_start     TEXT,
            active_end       TEXT,
            header_text      TEXT,
            description_text TEXT,
            url              TEXT,
            observed_at      TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS rt.service_alert_entities (
            id               INTEGER PRIMARY KEY AUTOINCREMENT,
            service_alert_id INTEGER NOT NULL,
            feed_id          TEXT NOT NULL,
            route_id         TEXT,
            route_type       INTEGER,
            trip_id          TEXT,
            stop_id          TEXT
        );
    `);
}

// GTFS-only in-memory DB with seed data.
// Used for controllers that don't touch rt.* tables.
export function makeGtfsDb(): Database {
    const db = new Database(':memory:');
    applyGtfsSchema(db);
    registerFeed(db, 'test');

    db.run(`
        INSERT INTO routes (route_id, feed_id, route_short_name, route_long_name, route_type)
        VALUES
            ('test:route:4', 'test', '4', 'Four Street', 3),
            ('test:route:5', 'test', '5', 'Five Avenue', 3);

        INSERT INTO stops (stop_id, feed_id, stop_name, stop_lat, stop_lon, location_type)
        VALUES
            ('test:stop:1', 'test', 'Central Station', 47.5,  19.0,  1),
            ('test:stop:2', 'test', 'North Square',    47.61, 19.05, 0),
            ('test:stop:3', 'test', 'South End',       47.41, 18.95, 0);

        INSERT INTO trips (trip_id, feed_id, route_id, service_id, trip_headsign)
        VALUES
            ('test:trip:T1', 'test', 'test:route:4', 'test:svc:WD', 'North Square'),
            ('test:trip:T2', 'test', 'test:route:5', 'test:svc:WD', 'South End');

        INSERT INTO calendar (service_id, feed_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday, start_date, end_date)
        VALUES ('test:svc:WD', 'test', 1, 1, 1, 1, 1, 0, 0, '20240101', '20301231');

        INSERT INTO stop_times (trip_id, stop_sequence, stop_id, arrival_time, departure_time)
        VALUES
            ('test:trip:T1', 1, 'test:stop:1', '08:00:00', '08:01:00'),
            ('test:trip:T1', 2, 'test:stop:2', '08:15:00', '08:16:00'),
            ('test:trip:T1', 3, 'test:stop:3', '08:30:00', '08:31:00'),
            ('test:trip:T2', 1, 'test:stop:3', '09:00:00', '09:01:00'),
            ('test:trip:T2', 2, 'test:stop:1', '09:20:00', '09:21:00');

        INSERT INTO shapes (shape_id, feed_id, shape_pt_sequence, shape_pt_lat, shape_pt_lon)
        VALUES
            ('test:shape:S1', 'test', 1, 47.5,  19.0),
            ('test:shape:S1', 'test', 2, 47.55, 19.02),
            ('test:shape:S1', 'test', 3, 47.61, 19.05);
    `);

    // Give trip T1 a shape
    db.run(`UPDATE trips SET shape_id = 'test:shape:S1' WHERE trip_id = 'test:trip:T1'`);

    return db;
}

// In-memory RT DB with schema only (no data).
export function makeRtDb(): Database {
    const db = new Database(':memory:');
    applyRtSchema(db);
    return db;
}

// Bridge-like DB: GTFS main schema + RT attached as rt.* + seed data in both.
// Used for controllers that join across GTFS and RT tables.
export function makeBridgeDb(): Database {
    const db = makeGtfsDb();
    db.run("ATTACH DATABASE ':memory:' AS rt");
    applyRtSchemaAttached(db);

    const now = new Date().toISOString();
    const past = new Date(Date.now() - 86_400_000).toISOString(); // -1 day
    const future = new Date(Date.now() + 86_400_000).toISOString(); // +1 day

    db.run(`
        INSERT INTO rt.vehicles (vehicle_id, feed_id, first_seen, last_seen)
        VALUES
            ('test:vehicle:V1', 'test', '${now}', '${now}'),
            ('test:vehicle:V2', 'test', '${now}', '${now}');

        INSERT INTO rt.vehicle_positions (vehicle_id, feed_id, trip_id, route_id, latitude, longitude, bearing, speed, current_status, observed_at)
        VALUES
            ('test:vehicle:V1', 'test', 'test:trip:T1', 'test:route:4', 47.5, 19.0, 90.0, 10.0, 2, '${now}'),
            ('test:vehicle:V2', 'test', 'test:trip:T2', 'test:route:5', 47.6, 19.1, 180.0, 8.0, 1, '${now}');

        INSERT INTO rt.service_alerts (alert_id, feed_id, cause, effect, active_start, active_end, header_text, observed_at)
        VALUES
            ('alert-1', 'test', 4, 1, '${past}', '${future}',
             '[{"language":"en","text":"Strike on route 4"}]', '${now}'),
            ('alert-2', 'test', 1, 7, '${past}', '${past}',
             '[{"language":"en","text":"Old alert"}]', '${past}');

        INSERT INTO rt.service_alert_entities (service_alert_id, feed_id, route_id)
        VALUES
            (1, 'test', 'test:route:4'),
            (2, 'test', 'test:route:5');
    `);

    return db;
}
