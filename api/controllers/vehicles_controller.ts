import type Database from 'bun:sqlite';
import { rtPositionsBus } from '@shared';
import { NotFoundError } from '../errors';
import { json } from '../response';
import type { AppRequest } from '../types';
import {
    parseListQuery,
    parseVehiclePositionsQuery,
    parseVehicleStreamQuery,
    parseVehicleTimelineQuery,
    parseBboxQuery,
    type BboxQuery,
} from '../validators';
import { addCurrentStatusLabel, addRouteTypeLabel, addAlertLabels } from '../enums';
import { getCorsHeaders } from '../middleware';

type VehicleRow = {
    current_status?: number | null;
    route_type?: number | null;
    [key: string]: unknown;
};
type PositionRow = { current_status?: number | null; [key: string]: unknown };

function enrichVehicle(row: VehicleRow) {
    return addRouteTypeLabel(addCurrentStatusLabel(row));
}
function enrichPosition(row: PositionRow) {
    return addCurrentStatusLabel(row);
}

const LATEST_POSITION_JOIN = `
    JOIN rt.vehicle_positions vp ON vp.id = (
        SELECT id FROM rt.vehicle_positions
        WHERE vehicle_id = v.vehicle_id
        ORDER BY observed_at DESC LIMIT 1
    )
`;

const VEHICLES_WITH_LAST_POSITION = `
    SELECT
        v.vehicle_id, v.feed_id, v.license_plate, v.first_seen, v.last_seen,
        vp.trip_id, vp.route_id, vp.latitude, vp.longitude,
        vp.bearing, vp.speed, vp.current_status,
        vp.stop_sequence, vp.stop_id, vp.observed_at,
        r.route_short_name, r.route_long_name, r.route_type, r.route_color
    FROM rt.vehicles v
    ${LATEST_POSITION_JOIN}
    LEFT JOIN routes r ON r.route_id = vp.route_id
`;

function buildVehicleFilters(
    feedId: string | null,
    bbox: BboxQuery,
): {
    where: string;
    params: (string | number)[];
} {
    const conditions: string[] = [];
    const params: (string | number)[] = [];

    if (feedId) {
        conditions.push('v.feed_id = ?');
        params.push(feedId);
    }
    if (bbox.minLat != null) {
        conditions.push('vp.latitude >= ?');
        params.push(bbox.minLat);
    }
    if (bbox.maxLat != null) {
        conditions.push('vp.latitude <= ?');
        params.push(bbox.maxLat);
    }
    if (bbox.minLng != null) {
        conditions.push('vp.longitude >= ?');
        params.push(bbox.minLng);
    }
    if (bbox.maxLng != null) {
        conditions.push('vp.longitude <= ?');
        params.push(bbox.maxLng);
    }

    return {
        where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '',
        params,
    };
}

function queryVehicles(db: Database, feedId: string | null, bbox: BboxQuery): VehicleRow[] {
    const { where, params } = buildVehicleFilters(feedId, bbox);
    return (
        db
            .query(`${VEHICLES_WITH_LAST_POSITION} ${where} ORDER BY v.last_seen DESC`)
            .all(...params) as VehicleRow[]
    ).map(enrichVehicle);
}

// GET /api/vehicles — query: feed_id?, min_lat?, min_lng?, max_lat?, max_lng?, limit?, offset?
export function listVehicles(req: AppRequest, db: Database): Response {
    const url = new URL(req.url);
    const { feedId, limit, offset } = parseListQuery(url);
    const bbox = parseBboxQuery(url);
    const { where, params } = buildVehicleFilters(feedId, bbox);

    const data = (
        db
            .query(
                `${VEHICLES_WITH_LAST_POSITION} ${where} ORDER BY v.last_seen DESC LIMIT ? OFFSET ?`,
            )
            .all(...params, limit, offset) as VehicleRow[]
    ).map(enrichVehicle);

    const { total } = db
        .query(
            `
        SELECT COUNT(*) AS total FROM rt.vehicles v
        ${LATEST_POSITION_JOIN} ${where}
    `,
        )
        .get(...params) as { total: number };

    return json({ data, total, limit, offset });
}

// GET /api/vehicles/:id — params: id (namespaced vehicle_id, e.g. bkk:vehicle:BKK-123)
export function getVehicle(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;

    const row = db
        .query(`${VEHICLES_WITH_LAST_POSITION} WHERE v.vehicle_id = ?`)
        .get(id) as VehicleRow | null;

    if (!row) throw new NotFoundError(`Vehicle not found: ${id}`);

    return json(enrichVehicle(row));
}

// GET /api/vehicles/:id/positions — params: id (namespaced), query: since?, until?, limit?, offset?
export function getVehiclePositions(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const { since, until, limit, offset } = parseVehiclePositionsQuery(new URL(req.url));

    const vehicle = db.query(`SELECT vehicle_id FROM rt.vehicles WHERE vehicle_id = ?`).get(id);
    if (!vehicle) throw new NotFoundError(`Vehicle not found: ${id}`);

    const conditions = ['vehicle_id = ?'];
    const params: (string | number)[] = [id];

    if (since) {
        conditions.push('observed_at >= ?');
        params.push(since);
    }
    if (until) {
        conditions.push('observed_at <= ?');
        params.push(until);
    }

    const where = `WHERE ${conditions.join(' AND ')}`;

    const data = (
        db
            .query(
                `
        SELECT * FROM rt.vehicle_positions ${where}
        ORDER BY observed_at DESC LIMIT ? OFFSET ?
    `,
            )
            .all(...params, limit, offset) as PositionRow[]
    ).map(enrichPosition);

    const { total } = db
        .query(
            `
        SELECT COUNT(*) AS total FROM rt.vehicle_positions ${where}
    `,
        )
        .get(...params) as { total: number };

    return json({ data, total, limit, offset });
}

type SegmentRow = {
    trip_id: string | null;
    route_id: string | null;
    route_short_name: string | null;
    route_long_name: string | null;
    route_type: number | null;
    route_color: string | null;
    started_at: string;
    ended_at: string;
};

type RawAlertRow = {
    informed_entities: string | null;
    header_text: string | null;
    description_text: string | null;
    url: string | null;
    cause?: number | null;
    effect?: number | null;
    [key: string]: unknown;
};

const TIMELINE_ALERT_JOINS = `
    LEFT JOIN rt.service_alert_entities sae ON sae.service_alert_id = sa.id
    LEFT JOIN routes r ON r.route_id = sae.route_id
`;

const TIMELINE_ENTITIES_AGGREGATE = `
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
`;

function parseAlert(row: RawAlertRow) {
    return addAlertLabels({
        ...row,
        header_text: row.header_text ? JSON.parse(row.header_text) : null,
        description_text: row.description_text ? JSON.parse(row.description_text) : null,
        url: row.url ? JSON.parse(row.url) : null,
        informed_entities: JSON.parse(row.informed_entities ?? '[]'),
    });
}

// GET /api/vehicles/:id/timeline — params: id, query: since?, until?
// Returns trip segments and affecting service alerts for a vehicle in a time window
export function getVehicleTimeline(req: AppRequest, db: Database): Response {
    const id = req.params['id']!;
    const { since, until } = parseVehicleTimelineQuery(new URL(req.url));

    const vehicle = db.query(`SELECT vehicle_id FROM rt.vehicles WHERE vehicle_id = ?`).get(id);
    if (!vehicle) throw new NotFoundError(`Vehicle not found: ${id}`);

    const conditions = ['vp.vehicle_id = ?', 'vp.trip_id IS NOT NULL'];
    const params: (string | number)[] = [id];
    if (since) {
        conditions.push('vp.observed_at >= ?');
        params.push(since);
    }
    if (until) {
        conditions.push('vp.observed_at <= ?');
        params.push(until);
    }

    const segments = db
        .query(
            `
        SELECT
            vp.trip_id,
            vp.route_id,
            r.route_short_name,
            r.route_long_name,
            r.route_type,
            r.route_color,
            MIN(vp.observed_at) AS started_at,
            MAX(vp.observed_at) AS ended_at
        FROM rt.vehicle_positions vp
        LEFT JOIN routes r ON r.route_id = vp.route_id
        WHERE ${conditions.join(' AND ')}
        GROUP BY vp.trip_id
        ORDER BY started_at ASC
    `,
        )
        .all(...params) as SegmentRow[];

    const routeIds = [...new Set(segments.map((s) => s.route_id).filter(Boolean))] as string[];

    let alerts: ReturnType<typeof parseAlert>[] = [];
    if (routeIds.length > 0) {
        const placeholders = routeIds.map(() => '?').join(', ');
        const alertParams: (string | number)[] = [...routeIds];
        const alertConditions = [
            `EXISTS (SELECT 1 FROM rt.service_alert_entities e2 WHERE e2.service_alert_id = sa.id AND e2.route_id IN (${placeholders}))`,
        ];
        if (since) {
            alertConditions.push('sa.observed_at >= ?');
            alertParams.push(since);
        }
        if (until) {
            alertConditions.push('sa.observed_at <= ?');
            alertParams.push(until);
        }

        alerts = (
            db
                .query(
                    `
            SELECT
                sa.id, sa.alert_id, sa.feed_id, sa.cause, sa.effect,
                sa.active_start, sa.active_end,
                sa.header_text, sa.description_text, sa.url, sa.observed_at,
                ${TIMELINE_ENTITIES_AGGREGATE}
            FROM rt.service_alerts sa
            ${TIMELINE_ALERT_JOINS}
            WHERE ${alertConditions.join(' AND ')}
            GROUP BY sa.id
            ORDER BY sa.active_start ASC
        `,
                )
                .all(...alertParams) as RawAlertRow[]
        ).map(parseAlert);
    }

    return json({ segments: segments.map(addRouteTypeLabel), alerts });
}

// GET /api/vehicles/stream — query: feed_id?, min_lat?, min_lng?, max_lat?, max_lng?
// SSE stream: emits a "positions" event on every RT vehicle positions update
export function streamVehicles(req: AppRequest, db: Database): Response {
    const { feedId, ...bbox } = parseVehicleStreamQuery(new URL(req.url));

    const sseHeaders = {
        ...getCorsHeaders(),
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
    };

    const stream = new ReadableStream({
        start(controller) {
            const send = (vehicles: VehicleRow[]): void => {
                const event = `event: positions\ndata: ${JSON.stringify(vehicles)}\n\n`;
                controller.enqueue(new TextEncoder().encode(event));
            };

            // Send current snapshot immediately on connect
            send(queryVehicles(db, feedId, bbox));

            // Subscribe to RT position updates
            const unsubscribe = rtPositionsBus.on(() => {
                send(queryVehicles(db, feedId, bbox));
            });

            // Clean up when client disconnects
            req.signal.addEventListener('abort', () => {
                unsubscribe();
                controller.close();
            });
        },
    });

    return new Response(stream, { headers: sseHeaders });
}
