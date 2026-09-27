# kozkoz

Merges multiple [GTFS](https://gtfs.org/schedule/) static feeds into a single SQLite database and continuously polls [GTFS-RT](https://gtfs.org/realtime/) protobuf feeds for realtime vehicle positions, trip delays, and service alerts. Exposes everything through a read-only HTTP API.

Distributable as a **single self-contained binary**. No Node.js, no Bun runtime, no external SQLite library required at the destination.

---

## Quick start

```sh
# Install dependencies
bun install

# Run (generates a starter config on first launch)
bun main.ts

# Edit the generated kozkoz.toml, then restart
bun main.ts
```

On the first run with no config file, the app writes a `kozkoz.toml` template and exits. Fill in at least one `[[feeds]]` entry, then start again.

---

## Configuration

All settings live in `kozkoz.toml` (path overridable via `CONFIG_FILE` env var).

### Static feeds

```toml
[[feeds]]
id = "bkk"
url = "https://example.com/gtfs.zip"

[[feeds]]
id = "mav"
path = "/data/local-feed.zip"   # local file instead of remote URL
```

Each feed requires a unique `id`. The source is either a remote `url` (downloaded on each pipeline run) or a local `path`.

### Realtime feeds

```toml
[[rt_feeds]]
id = "bkk"
vehicle_positions_url = "https://example.com/vehicle_positions.pb"
trip_updates_url      = "https://example.com/trip_updates.pb"
service_alerts_url    = "https://example.com/service_alerts.pb"
auth                  = "Bearer <token>"   # optional
```

All three URL fields are optional — include only the endpoints you have access to.

### Full options

```toml
[api]
port        = 3000       # HTTP port
cors_origin = "*"        # Access-Control-Allow-Origin header
api_keys    = []         # if non-empty, Bearer token auth is required

[database]
dir  = "./data"          # directory for DB files and symlink
name = "kozkoz"          # base name: kozkoz.db is the symlink

[pipeline]
refresh_cron = "@hourly"    # GTFS static rebuild schedule
rt_poll_cron = "* * * * *"  # Realtime poll schedule (every minute by default)

[logging]
file = ""                # append logs to this file (empty = stdout only)
```

---

## Build

```sh
bun build --compile main.ts --outfile kozkoz
```

Produces a single binary. Copy it anywhere; configure via `CONFIG_FILE` and `kozkoz.toml`.

---

## API

All list endpoints return `{ data: [...], total: N, limit: N, offset: N }`.  
Pagination: `?limit=` (max 1000, default 100) + `?offset=`.

| Method | Path | Query params |
|--------|------|--------------|
| GET | `/api/feeds` | — |
| GET | `/api/agencies` | `feed_id?`, `limit?`, `offset?` |
| GET | `/api/agencies/:id` | — |
| GET | `/api/routes` | `feed_id?`, `limit?`, `offset?` |
| GET | `/api/routes/:id` | — |
| GET | `/api/stops` | `feed_id?`, `q?`, `limit?`, `offset?` |
| GET | `/api/stops/nearby` | `lat`, `lng`, `radius_m?`, `feed_id?`, `limit?` |
| GET | `/api/stops/:id` | — |
| GET | `/api/stops/:id/departures` | `date?`, `time?`, `limit?` |
| GET | `/api/stops/:id/stop_times` | — |
| GET | `/api/trips` | `feed_id?`, `route_id?`, `date?`, `limit?`, `offset?` |
| GET | `/api/trips/:id` | — |
| GET | `/api/trips/:id/stop_times` | — |
| GET | `/api/trips/:id/shape` | — |
| GET | `/api/shapes/:id` | — |
| GET | `/api/vehicles` | `feed_id?`, `limit?`, `offset?` |
| GET | `/api/vehicles/:id` | — |
| GET | `/api/vehicles/:id/positions` | `since?`, `until?`, `limit?`, `offset?` |
| GET | `/api/service-alerts` | — |
| GET | `/api/service-alerts/history` | `feed_id?`, `since?`, `until?`, `route_id?`, `stop_id?`, `limit?`, `offset?` |
| GET | `/api/databases` | — |
| GET | `/api/databases/:version/download` | — |

---

## Architecture

```
main.ts                 entry point; dispatches to a role via --role=<name>
  shared/               infrastructure: logger, config, errors, event bus, scheduler
  ingest/
    static/             GTFS static pipeline: fetch → unzip → load CSV → SQLite
    realtime/           GTFS-RT pipeline: fetch protobuf → decode → write to RT DB
  store/
    gtfs/               shadow DB pattern: each build writes to a timestamped file,
                        then atomically swaps a symlink
    rt/                 realtime DB: grows indefinitely, never rebuilt
    bridge.ts           opens the GTFS symlink read-only + attaches RT DB as rt.*
  api/                  Bun HTTP server; read-only; queries the bridge DB
```

### Roles

The binary dispatches to a role via `--role=<name>` (default: `service`):

- **`service`** — starts the HTTP server, schedules the pipeline and RT polling
- **`pipeline`** — runs a one-shot GTFS static rebuild (spawned as a child process by `service`)

### ID namespacing

All entity IDs are stored as `{feedId}:{type}:{originalId}` (e.g. `bkk:route:14`) to avoid collisions when merging multiple feeds.

---

## Development

```sh
bun main.ts             # run
bun test                # run tests (203 tests across unit / integration / API)
bun run lint            # ESLint
bun run lint:fix        # ESLint auto-fix
bun run format          # Prettier
```
