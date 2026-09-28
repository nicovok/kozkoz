import type { Logger, RtFeedConfig } from '@shared';
import { rtPositionsBus, fireAndForgetHook } from '@shared';
import {
    getRtDb,
    insertVehiclePosition,
    insertTripDelay,
    insertServiceAlert,
    type VehiclePositionRow,
    type TripDelayRow,
    type ServiceAlertRow,
    type ServiceAlertEntityRow,
} from '@store';
import { fetchAndDecode } from './decoder';
import { processVehiclePositions, processTripUpdates, processServiceAlerts } from './processor';

export async function pollFeed(config: RtFeedConfig, log: Logger, configDir: string): Promise<boolean> {
    const db = getRtDb();

    let vpRows: VehiclePositionRow[] = [];
    let tdRows: TripDelayRow[] = [];
    let saResults: { alert: ServiceAlertRow; entities: ServiceAlertEntityRow[] }[] = [];

    if (config.vehiclePositionsUrl) {
        try {
            const { feed, observedAt } = await fetchAndDecode(
                config.vehiclePositionsUrl,
                config.auth,
            );
            vpRows = processVehiclePositions(config.id, feed, observedAt);
        } catch (err) {
            log.warn(`[${config.id}] vehicle positions failed:`, err);
        }
    }

    if (config.tripUpdatesUrl) {
        try {
            const { feed, observedAt } = await fetchAndDecode(config.tripUpdatesUrl, config.auth);
            tdRows = processTripUpdates(config.id, feed, observedAt);
        } catch (err) {
            log.warn(`[${config.id}] trip updates failed:`, err);
        }
    }

    if (config.serviceAlertsUrl) {
        try {
            const { feed, observedAt } = await fetchAndDecode(config.serviceAlertsUrl, config.auth);
            saResults = processServiceAlerts(config.id, feed, observedAt);
        } catch (err) {
            log.warn(`[${config.id}] service alerts failed:`, err);
        }
    }

    if (vpRows.length || tdRows.length || saResults.length) {
        db.transaction(() => {
            for (const row of vpRows) insertVehiclePosition(db, row);
            for (const row of tdRows) insertTripDelay(db, row);
            for (const { alert, entities } of saResults) insertServiceAlert(db, alert, entities);
        })();
    }

    log.log(`[${config.id}] vp=${vpRows.length} td=${tdRows.length} sa=${saResults.length}`);

    for (const cmd of config.hooks.afterPoll) {
        fireAndForgetHook(
            cmd,
            { KOZKOZ_EVENT: 'after_poll', KOZKOZ_FEED_ID: config.id },
            configDir,
            log,
        );
    }

    return vpRows.length > 0;
}

export async function pollAllRtFeeds(configs: RtFeedConfig[], log: Logger, configDir: string): Promise<void> {
    let anyPositions = false;
    for (const config of configs) {
        try {
            const hadPositions = await pollFeed(config, log, configDir);
            if (hadPositions) anyPositions = true;
        } catch (err) {
            log.error(`[${config.id}] poll failed:`, err);
        }
    }
    if (anyPositions) rtPositionsBus.emit();
}
