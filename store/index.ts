export {
    getDbDir,
    getDbName,
    getSymlinkPath,
    getRtDbPath,
    makeTimestamp,
    applyPragmas,
    applyReadPragmas,
    initDatabaseConfig,
} from './db';

export { getDb, initBridge, refreshBridge } from './bridge';
export { initGtfsDb, reopenGtfsDb, openShadowDb, swapDb, listTimestampedFiles } from './gtfs/db';

export type { DbVersionInfo } from './gtfs/versions';
export { getDbVersion, listDbVersions, resolveDbPath } from './gtfs/versions';

export {
    GTFS_SCHEMA_VERSION,
    getSchemaVersion,
    applyGtfsSchema,
    registerFeed,
} from './gtfs/schema';

export { RT_SCHEMA_VERSION } from './rt/schema';
export { initRtDb, getRtDb } from './rt/db';
export { insertVehiclePosition, insertTripDelay, insertServiceAlert } from './rt/db';
export type {
    VehiclePositionRow,
    TripDelayRow,
    ServiceAlertRow,
    ServiceAlertEntityRow,
} from './rt/db';
