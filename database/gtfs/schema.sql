CREATE TABLE IF NOT EXISTS feeds (
    feed_id    TEXT PRIMARY KEY,
    fetched_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agency (
    agency_pk       TEXT PRIMARY KEY,
    feed_id         TEXT NOT NULL REFERENCES feeds(feed_id),
    agency_id       TEXT,
    agency_name     TEXT NOT NULL,
    agency_url      TEXT NOT NULL,
    agency_timezone TEXT NOT NULL,
    agency_lang     TEXT,
    agency_phone    TEXT
);

CREATE TABLE IF NOT EXISTS routes (
    route_id         TEXT PRIMARY KEY,
    feed_id          TEXT NOT NULL REFERENCES feeds(feed_id),
    agency_id        TEXT REFERENCES agency(agency_pk),
    route_short_name TEXT,
    route_long_name  TEXT,
    route_type       INTEGER NOT NULL,
    route_color      TEXT,
    route_text_color TEXT
);
CREATE INDEX IF NOT EXISTS idx_routes_feed ON routes(feed_id);

CREATE TABLE IF NOT EXISTS stops (
    stop_id        TEXT PRIMARY KEY,
    feed_id        TEXT NOT NULL REFERENCES feeds(feed_id),
    stop_name      TEXT,
    stop_lat       REAL,
    stop_lon       REAL,
    stop_code      TEXT,
    location_type  INTEGER,
    parent_station TEXT REFERENCES stops(stop_id)
);
CREATE INDEX IF NOT EXISTS idx_stops_feed ON stops(feed_id);

CREATE TABLE IF NOT EXISTS trips (
    trip_id       TEXT PRIMARY KEY,
    feed_id       TEXT NOT NULL REFERENCES feeds(feed_id),
    route_id      TEXT NOT NULL REFERENCES routes(route_id),
    service_id    TEXT NOT NULL,
    trip_headsign TEXT,
    direction_id  INTEGER,
    shape_id      TEXT REFERENCES shapes(shape_id)
);
CREATE INDEX IF NOT EXISTS idx_trips_route   ON trips(route_id);
CREATE INDEX IF NOT EXISTS idx_trips_service ON trips(service_id);

CREATE TABLE IF NOT EXISTS stop_times (
    trip_id        TEXT NOT NULL REFERENCES trips(trip_id),
    stop_sequence  INTEGER NOT NULL,
    stop_id        TEXT NOT NULL REFERENCES stops(stop_id),
    arrival_time   TEXT,
    departure_time TEXT,
    stop_headsign  TEXT,
    pickup_type    INTEGER,
    drop_off_type  INTEGER,
    PRIMARY KEY (trip_id, stop_sequence)
);
CREATE INDEX IF NOT EXISTS idx_stop_times_stop ON stop_times(stop_id);
CREATE INDEX IF NOT EXISTS idx_stop_times_trip ON stop_times(trip_id);
CREATE INDEX IF NOT EXISTS idx_stop_times_stop_dep ON stop_times(stop_id, departure_time);

CREATE TABLE IF NOT EXISTS calendar (
    service_id TEXT PRIMARY KEY,
    feed_id    TEXT NOT NULL REFERENCES feeds(feed_id),
    monday     INTEGER NOT NULL,
    tuesday    INTEGER NOT NULL,
    wednesday  INTEGER NOT NULL,
    thursday   INTEGER NOT NULL,
    friday     INTEGER NOT NULL,
    saturday   INTEGER NOT NULL,
    sunday     INTEGER NOT NULL,
    start_date TEXT NOT NULL,
    end_date   TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS calendar_dates (
    service_id     TEXT NOT NULL,
    feed_id        TEXT NOT NULL REFERENCES feeds(feed_id),
    date           TEXT NOT NULL,
    exception_type INTEGER NOT NULL,
    PRIMARY KEY (service_id, date)
);
CREATE INDEX IF NOT EXISTS idx_cal_dates_service ON calendar_dates(service_id);

CREATE TABLE IF NOT EXISTS shapes (
    shape_id            TEXT NOT NULL,
    feed_id             TEXT NOT NULL REFERENCES feeds(feed_id),
    shape_pt_sequence   INTEGER NOT NULL,
    shape_pt_lat        REAL NOT NULL,
    shape_pt_lon        REAL NOT NULL,
    shape_dist_traveled REAL,
    PRIMARY KEY (shape_id, shape_pt_sequence)
);
CREATE INDEX IF NOT EXISTS idx_shapes_shape ON shapes(shape_id);
