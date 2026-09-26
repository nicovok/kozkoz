import { mkdir } from 'node:fs/promises';
import { CONFIG_FILE } from './config';

const DEFAULT_DATA_DIR = './data';

const TEMPLATE = `\
# kozkoz.toml — fill in the feed URLs and restart.

[api]
# port        = 3000
# cors_origin = "*"

[database]
# dir  = "./data"
# name = "kozkoz"

[pipeline]
# refresh_cron = "@hourly"
# rt_poll_cron = "* * * * *"

[logging]
# file = "/var/log/kozkoz.log"

# GTFS static feed (repeat [[feeds]] for each feed source)
[[feeds]]
id  = "example"
url = "https://example.com/gtfs.zip"
# auth = "Bearer your-token"  # optional, sent as Authorization header
# path = "/local/gtfs.zip"    # use path instead of url for local files

# GTFS-RT realtime feed (optional, repeat [[rt_feeds]] for each)
# [[rt_feeds]]
# id                    = "example"
# vehicle_positions_url = "https://example.com/VehiclePositions.pb"
# trip_updates_url      = "https://example.com/TripUpdates.pb"
# service_alerts_url    = "https://example.com/Alerts.pb"
# auth                  = "your-api-key"  # optional
`;

// Creates data/ dir and writes a config template if no config file exists.
// Returns true if bootstrap happened (first run), false if config already exists.
export async function bootstrapConfig(): Promise<boolean> {
    await mkdir(DEFAULT_DATA_DIR, { recursive: true });
    if (await Bun.file(CONFIG_FILE).exists()) return false;
    await Bun.write(CONFIG_FILE, TEMPLATE);
    return true;
}
