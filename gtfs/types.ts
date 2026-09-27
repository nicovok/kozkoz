export type GtfsAgency = {
    agency_id?: string;
    agency_name: string;
    agency_url: string;
    agency_timezone: string;
    agency_lang?: string;
    agency_phone?: string;
};

export type GtfsRoute = {
    route_id: string;
    agency_id?: string;
    route_short_name?: string;
    route_long_name?: string;
    route_type: string;
    route_color?: string;
    route_text_color?: string;
};

export type GtfsStop = {
    stop_id: string;
    stop_name?: string;
    stop_lat?: string;
    stop_lon?: string;
    stop_code?: string;
    location_type?: string;
    parent_station?: string;
};

export type GtfsTrip = {
    trip_id: string;
    route_id: string;
    service_id: string;
    trip_headsign?: string;
    direction_id?: string;
    shape_id?: string;
};

export type GtfsStopTime = {
    trip_id: string;
    stop_sequence: string;
    stop_id: string;
    arrival_time?: string;
    departure_time?: string;
    stop_headsign?: string;
    pickup_type?: string;
    drop_off_type?: string;
};

export type GtfsCalendar = {
    service_id: string;
    monday: string;
    tuesday: string;
    wednesday: string;
    thursday: string;
    friday: string;
    saturday: string;
    sunday: string;
    start_date: string;
    end_date: string;
};

export type GtfsCalendarDate = {
    service_id: string;
    date: string;
    exception_type: string;
};

export type GtfsShape = {
    shape_id: string;
    shape_pt_lat: string;
    shape_pt_lon: string;
    shape_pt_sequence: string;
    shape_dist_traveled?: string;
};

