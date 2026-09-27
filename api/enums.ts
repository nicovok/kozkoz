const CURRENT_STATUS_LABELS: Record<number, string> = {
    0: 'INCOMING_AT',
    1: 'STOPPED_AT',
    2: 'IN_TRANSIT_TO',
};

const ROUTE_TYPE_LABELS: Record<number, string> = {
    0:  'Tram',
    1:  'Subway',
    2:  'Rail',
    3:  'Bus',
    4:  'Ferry',
    5:  'CableTram',
    6:  'AerialLift',
    7:  'Funicular',
    11: 'Trolleybus',
    12: 'Monorail',
};

const CAUSE_LABELS: Record<number, string> = {
    1:  'UNKNOWN_CAUSE',
    2:  'OTHER_CAUSE',
    3:  'TECHNICAL_PROBLEM',
    4:  'STRIKE',
    5:  'DEMONSTRATION',
    6:  'ACCIDENT',
    7:  'HOLIDAY',
    8:  'WEATHER',
    9:  'MAINTENANCE',
    10: 'CONSTRUCTION',
    11: 'POLICE_ACTIVITY',
    12: 'MEDICAL_EMERGENCY',
};

const EFFECT_LABELS: Record<number, string> = {
    1:  'NO_SERVICE',
    2:  'REDUCED_SERVICE',
    3:  'SIGNIFICANT_DELAYS',
    4:  'DETOUR',
    5:  'ADDITIONAL_SERVICE',
    6:  'MODIFIED_SERVICE',
    7:  'OTHER_EFFECT',
    8:  'UNKNOWN_EFFECT',
    9:  'STOP_MOVED',
    10: 'NO_EFFECT',
    11: 'ACCESSIBILITY_ISSUE',
};

const LOCATION_TYPE_LABELS: Record<number, string> = {
    0: 'Stop',
    1: 'Station',
    2: 'EntranceExit',
    3: 'GenericNode',
    4: 'BoardingArea',
};

function label(val: number | null | undefined, map: Record<number, string>): string | null {
    if (val == null) return null;
    return map[val] ?? null;
}

export function addCurrentStatusLabel<T extends { current_status?: number | null }>(
    row: T,
): T & { current_status_label: string | null } {
    return { ...row, current_status_label: label(row.current_status, CURRENT_STATUS_LABELS) };
}

export function addRouteTypeLabel<T extends { route_type?: number | null }>(
    row: T,
): T & { route_type_label: string | null } {
    return { ...row, route_type_label: label(row.route_type, ROUTE_TYPE_LABELS) };
}

export function addLocationTypeLabel<T extends { location_type?: number | null }>(
    row: T,
): T & { location_type_label: string | null } {
    return { ...row, location_type_label: label(row.location_type, LOCATION_TYPE_LABELS) };
}

export function addAlertLabels<T extends { cause?: number | null; effect?: number | null }>(
    row: T,
): T & { cause_label: string | null; effect_label: string | null } {
    return {
        ...row,
        cause_label:  label(row.cause,  CAUSE_LABELS),
        effect_label: label(row.effect, EFFECT_LABELS),
    };
}
