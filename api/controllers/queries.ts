// Params: lat, lat+deltaLat, lat-deltaLat, lng+deltaLng, lng-deltaLng [, feed_id], lat ×2, lng ×2, radius_m, limit
export function nearbyStops(withFeedFilter: boolean): string {
    const feedFilter = withFeedFilter ? 'AND feed_id = ?' : '';
    return `
    SELECT * FROM (
        SELECT *,
            6371000 * 2 * asin(sqrt(
                sin(radians((stop_lat - ?) / 2)) * sin(radians((stop_lat - ?) / 2)) +
                cos(radians(?)) * cos(radians(stop_lat)) *
                sin(radians((stop_lon - ?) / 2)) * sin(radians((stop_lon - ?) / 2))
            )) AS distance_m
        FROM stops
        WHERE stop_lat IS NOT NULL
          AND stop_lon IS NOT NULL
          AND stop_lat BETWEEN ? AND ?
          AND stop_lon BETWEEN ? AND ?
          ${feedFilter}
    )
    WHERE distance_m <= ?
    ORDER BY distance_m
    LIMIT ?
    `;
}

// Returns an inline subquery selecting service_ids active on the given date.
// Caller must append 5 params: date ×4 (YYYYMMDD), dateIso ×1 (YYYY-MM-DD).
export const ACTIVE_SERVICES_SUBQUERY = `
    SELECT service_id FROM calendar
    WHERE start_date <= ?
      AND end_date   >= ?
      AND CASE strftime('%w', ?)
              WHEN '0' THEN sunday
              WHEN '1' THEN monday
              WHEN '2' THEN tuesday
              WHEN '3' THEN wednesday
              WHEN '4' THEN thursday
              WHEN '5' THEN friday
              WHEN '6' THEN saturday
          END = 1
      AND service_id NOT IN (
          SELECT service_id FROM calendar_dates
          WHERE date = ? AND exception_type = 2
      )
    UNION
    SELECT service_id FROM calendar_dates
    WHERE date = ? AND exception_type = 1
`;

// Params: date YYYYMMDD ×4, dateIso YYYY-MM-DD ×1, stop_id, time HH:MM:SS, limit
export const DEPARTURES_FROM_STOP = `
    WITH active_services AS (${ACTIVE_SERVICES_SUBQUERY}),
    base AS (
        SELECT
            st.trip_id, st.stop_sequence, st.stop_id,
            st.arrival_time, st.departure_time,
            st.pickup_type, st.drop_off_type,
            t.route_id, t.trip_headsign, t.direction_id,
            r.route_short_name, r.route_long_name, r.route_type,
            (SELECT departure_delay FROM rt.trip_delays
             WHERE trip_id = st.trip_id AND stop_sequence = st.stop_sequence
             ORDER BY observed_at DESC LIMIT 1) AS departure_delay,
            (SELECT arrival_delay FROM rt.trip_delays
             WHERE trip_id = st.trip_id AND stop_sequence = st.stop_sequence
             ORDER BY observed_at DESC LIMIT 1) AS arrival_delay
        FROM stop_times st
        JOIN trips t ON t.trip_id = st.trip_id
        JOIN routes r ON r.route_id = t.route_id
        WHERE st.stop_id = ?
          AND t.service_id IN (SELECT service_id FROM active_services)
          AND st.departure_time >= ?
    )
    SELECT *,
        CASE WHEN arrival_delay IS NOT NULL
             THEN time(arrival_time, '+' || arrival_delay || ' seconds')
             ELSE NULL END AS rt_arrival_time,
        CASE WHEN departure_delay IS NOT NULL
             THEN time(departure_time, '+' || departure_delay || ' seconds')
             ELSE NULL END AS rt_departure_time
    FROM base
    ORDER BY departure_time
    LIMIT ?
`;

export function stopTimesWithRt(filterColumn: 'trip_id' | 'stop_id', orderBy: 'stop_sequence' | 'arrival_time'): string {
    return `
    WITH base AS (
        SELECT
            st.trip_id, st.stop_sequence, st.stop_id,
            st.arrival_time, st.departure_time,
            st.stop_headsign, st.pickup_type, st.drop_off_type,
            (SELECT arrival_delay FROM rt.trip_delays
             WHERE trip_id = st.trip_id
               AND stop_sequence = st.stop_sequence
             ORDER BY observed_at DESC LIMIT 1) AS arrival_delay,
            (SELECT departure_delay FROM rt.trip_delays
             WHERE trip_id = st.trip_id
               AND stop_sequence = st.stop_sequence
             ORDER BY observed_at DESC LIMIT 1) AS departure_delay
        FROM stop_times st
        WHERE st.${filterColumn} = ?
    )
    SELECT *,
        CASE WHEN arrival_delay IS NOT NULL
            THEN time(arrival_time, '+' || arrival_delay || ' seconds')
            ELSE NULL END AS rt_arrival_time,
        CASE WHEN departure_delay IS NOT NULL
            THEN time(departure_time, '+' || departure_delay || ' seconds')
            ELSE NULL END AS rt_departure_time
    FROM base
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
`;
}

export function stopTimesCount(filterColumn: 'trip_id' | 'stop_id'): string {
    return `SELECT COUNT(*) as total FROM stop_times WHERE ${filterColumn} = ?`;
}
