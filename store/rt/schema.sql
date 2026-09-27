CREATE TABLE IF NOT EXISTS vehicles (
    vehicle_id  TEXT NOT NULL,
    feed_id     TEXT NOT NULL,
    license_plate TEXT,
    first_seen  TEXT NOT NULL,
    last_seen   TEXT NOT NULL,
    PRIMARY KEY (vehicle_id, feed_id)
);

CREATE TABLE IF NOT EXISTS vehicle_positions (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id     TEXT NOT NULL,
    feed_id        TEXT NOT NULL,
    trip_id        TEXT,
    route_id       TEXT,
    latitude       REAL NOT NULL,
    longitude      REAL NOT NULL,
    bearing        REAL,
    speed          REAL,            -- m/s
    current_status INTEGER,         -- VehicleStopStatus enum
    stop_sequence  INTEGER,
    stop_id        TEXT,
    congestion     INTEGER,
    occupancy      INTEGER,
    observed_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trip_delays (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id         TEXT NOT NULL,
    feed_id         TEXT NOT NULL,
    route_id        TEXT,
    vehicle_id      TEXT,
    start_date      TEXT,           -- YYYYMMDD
    start_time      TEXT,           -- HH:MM:SS
    stop_sequence   INTEGER,
    stop_id         TEXT,
    arrival_delay   INTEGER,        -- seconds, positive = late
    departure_delay INTEGER,
    schedule_rel    INTEGER,        -- ScheduleRelationship enum
    observed_at     TEXT NOT NULL
);

-- Service alerts: historically stored — minden poll egy új sort ír
-- header_text / description_text / url: JSON [{language, text}, ...] (TranslatedString)
CREATE TABLE IF NOT EXISTS service_alerts (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_id         TEXT NOT NULL,    -- FeedEntity.id
    feed_id          TEXT NOT NULL,
    cause            INTEGER,          -- Cause enum
    effect           INTEGER,          -- Effect enum
    active_start     TEXT,             -- ISO-8601 UTC
    active_end       TEXT,             -- ISO-8601 UTC
    header_text      TEXT,             -- JSON
    description_text TEXT,             -- JSON
    url              TEXT,             -- JSON
    observed_at      TEXT NOT NULL
);

-- Melyik route/trip/stop érinti az alertet (egy alerthez több is lehet)
CREATE TABLE IF NOT EXISTS service_alert_entities (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    service_alert_id INTEGER NOT NULL REFERENCES service_alerts(id),
    feed_id          TEXT NOT NULL,
    route_id         TEXT,             -- raw (nem namespaced)
    route_type       INTEGER,
    trip_id          TEXT,             -- raw
    stop_id          TEXT              -- raw
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_vehicles_feed      ON vehicles(feed_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_last_seen ON vehicles(last_seen);
CREATE INDEX IF NOT EXISTS idx_vp_vehicle   ON vehicle_positions(vehicle_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_vp_trip      ON vehicle_positions(trip_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_vp_observed  ON vehicle_positions(observed_at);
CREATE INDEX IF NOT EXISTS idx_td_trip      ON trip_delays(trip_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_td_vehicle   ON trip_delays(vehicle_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_td_observed  ON trip_delays(observed_at);
CREATE INDEX IF NOT EXISTS idx_sa_alert     ON service_alerts(alert_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_sa_observed  ON service_alerts(observed_at);
CREATE INDEX IF NOT EXISTS idx_sa_active    ON service_alerts(active_start, active_end);
CREATE INDEX IF NOT EXISTS idx_sae_alert    ON service_alert_entities(service_alert_id);
CREATE INDEX IF NOT EXISTS idx_sae_route    ON service_alert_entities(route_id, feed_id);
CREATE INDEX IF NOT EXISTS idx_sae_stop     ON service_alert_entities(stop_id, feed_id);
