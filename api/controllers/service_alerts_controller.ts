import type Database from 'bun:sqlite';
import { json } from '../response';
import type { AppRequest } from '../types';
import { parseServiceAlertHistoryQuery } from '../validators';
import { addAlertLabels } from './enums';

type RawAlertRow = {
    informed_entities: string | null;
    header_text: string | null;
    description_text: string | null;
    url: string | null;
    cause?: number | null;
    effect?: number | null;
    [key: string]: unknown;
};

function parseAlertTexts(row: RawAlertRow) {
    return {
        ...row,
        header_text:      row.header_text      ? JSON.parse(row.header_text)      : null,
        description_text: row.description_text ? JSON.parse(row.description_text) : null,
        url:              row.url              ? JSON.parse(row.url)              : null,
    };
}

function parseAlert(row: RawAlertRow) {
    return addAlertLabels({
        ...parseAlertTexts(row),
        informed_entities: JSON.parse(row.informed_entities ?? '[]'),
    });
}

const ACTIVE_SERVICE_ALERTS = `
    SELECT
        sa.id, sa.alert_id, sa.feed_id, sa.cause, sa.effect,
        sa.active_start, sa.active_end,
        sa.header_text, sa.description_text, sa.url, sa.observed_at,
        COALESCE(
            json_group_array(json_object(
                'route_id',         sae.route_id,
                'route_type',       sae.route_type,
                'trip_id',          sae.trip_id,
                'stop_id',          sae.stop_id,
                'route_short_name', r.route_short_name,
                'route_long_name',  r.route_long_name
            )) FILTER (WHERE sae.id IS NOT NULL),
            '[]'
        ) AS informed_entities
    FROM rt.service_alerts sa
    LEFT JOIN rt.service_alert_entities sae ON sae.service_alert_id = sa.id
    LEFT JOIN routes r ON r.route_id = sa.feed_id || ':' || sae.route_id
    WHERE (sa.active_end IS NULL OR sa.active_end > datetime('now'))
      AND sa.id IN (
          SELECT MAX(id) FROM rt.service_alerts
          WHERE (active_end IS NULL OR active_end > datetime('now'))
          GROUP BY alert_id, feed_id
      )
    GROUP BY sa.id
    ORDER BY sa.observed_at DESC
`;

// GET /api/service-alerts — active alerts, latest observation per alert, with entity info
export function listServiceAlerts(_req: AppRequest, db: Database): Response {
    const rows = db.query(ACTIVE_SERVICE_ALERTS).all() as RawAlertRow[];

    return json(rows.map(parseAlert));
}

// GET /api/service-alerts/history — query: feed_id?, since?, until?, route_id?, stop_id?, limit?, offset?
export function listServiceAlertsHistory(req: AppRequest, db: Database): Response {
    const { feedId, since, until, routeId, stopId, limit, offset } = parseServiceAlertHistoryQuery(new URL(req.url));

    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId)  { conditions.push('sa.feed_id = ?');             params.push(feedId); }
    if (since)   { conditions.push('sa.observed_at >= ?');        params.push(since); }
    if (until)   { conditions.push('sa.observed_at <= ?');        params.push(until); }
    if (routeId) {
        conditions.push('EXISTS (SELECT 1 FROM rt.service_alert_entities WHERE service_alert_id = sa.id AND route_id = ?)');
        params.push(routeId);
    }
    if (stopId) {
        conditions.push('EXISTS (SELECT 1 FROM rt.service_alert_entities WHERE service_alert_id = sa.id AND stop_id = ?)');
        params.push(stopId);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const data = (db.query(`
        SELECT
            sa.id, sa.alert_id, sa.feed_id, sa.cause, sa.effect,
            sa.active_start, sa.active_end,
            sa.header_text, sa.description_text, sa.url, sa.observed_at,
            COALESCE(
                json_group_array(json_object(
                    'route_id',         sae.route_id,
                    'route_type',       sae.route_type,
                    'trip_id',          sae.trip_id,
                    'stop_id',          sae.stop_id,
                    'route_short_name', r.route_short_name,
                    'route_long_name',  r.route_long_name
                )) FILTER (WHERE sae.id IS NOT NULL),
                '[]'
            ) AS informed_entities
        FROM rt.service_alerts sa ${where}
        LEFT JOIN rt.service_alert_entities sae ON sae.service_alert_id = sa.id
        LEFT JOIN routes r ON r.route_id = sa.feed_id || ':' || sae.route_id
        GROUP BY sa.id
        ORDER BY sa.observed_at DESC LIMIT ? OFFSET ?
    `).all(...params, limit, offset) as RawAlertRow[]).map(parseAlert);

    const { total } = db.query(`
        SELECT COUNT(*) AS total FROM rt.service_alerts sa ${where}
    `).get(...params) as { total: number };

    return json({ data, total, limit, offset });
}
