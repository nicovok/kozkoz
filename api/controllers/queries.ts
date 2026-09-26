export function stopTimesWithRt(filterColumn: 'trip_id' | 'stop_id', orderBy: 'stop_sequence' | 'arrival_time'): string {
    return `
    WITH base AS (
        SELECT
            st.trip_id, st.stop_sequence, st.stop_id,
            st.arrival_time, st.departure_time,
            st.stop_headsign, st.pickup_type, st.drop_off_type,
            (SELECT arrival_delay FROM rt.trip_delays
             WHERE feed_id || ':' || trip_id = st.trip_id
               AND stop_sequence = st.stop_sequence
             ORDER BY observed_at DESC LIMIT 1) AS arrival_delay,
            (SELECT departure_delay FROM rt.trip_delays
             WHERE feed_id || ':' || trip_id = st.trip_id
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
