import { describe, it, expect } from 'bun:test';
import {
    addRouteTypeLabel,
    addCurrentStatusLabel,
    addLocationTypeLabel,
    addAlertLabels,
} from '../../api/enums';

describe('addRouteTypeLabel', () => {
    it('maps known route types', () => {
        expect(addRouteTypeLabel({ route_type: 3 }).route_type_label).toBe('Bus');
        expect(addRouteTypeLabel({ route_type: 1 }).route_type_label).toBe('Subway');
        expect(addRouteTypeLabel({ route_type: 2 }).route_type_label).toBe('Rail');
    });

    it('returns null for unknown type', () => {
        expect(addRouteTypeLabel({ route_type: 999 }).route_type_label).toBeNull();
    });

    it('returns null for null/undefined', () => {
        expect(addRouteTypeLabel({ route_type: null }).route_type_label).toBeNull();
        expect(addRouteTypeLabel({}).route_type_label).toBeNull();
    });

    it('preserves other fields', () => {
        const result = addRouteTypeLabel({ route_type: 3, route_id: 'x' });
        expect(result.route_id).toBe('x');
    });
});

describe('addCurrentStatusLabel', () => {
    it('maps known statuses', () => {
        expect(addCurrentStatusLabel({ current_status: 0 }).current_status_label).toBe(
            'INCOMING_AT',
        );
        expect(addCurrentStatusLabel({ current_status: 1 }).current_status_label).toBe(
            'STOPPED_AT',
        );
        expect(addCurrentStatusLabel({ current_status: 2 }).current_status_label).toBe(
            'IN_TRANSIT_TO',
        );
    });

    it('returns null for unknown', () => {
        expect(addCurrentStatusLabel({ current_status: 99 }).current_status_label).toBeNull();
    });
});

describe('addLocationTypeLabel', () => {
    it('maps known location types', () => {
        expect(addLocationTypeLabel({ location_type: 0 }).location_type_label).toBe('Stop');
        expect(addLocationTypeLabel({ location_type: 1 }).location_type_label).toBe('Station');
    });

    it('returns null for null', () => {
        expect(addLocationTypeLabel({ location_type: null }).location_type_label).toBeNull();
    });
});

describe('addAlertLabels', () => {
    it('adds cause and effect labels', () => {
        const result = addAlertLabels({ cause: 4, effect: 1 });
        expect(result.cause_label).toBe('STRIKE');
        expect(result.effect_label).toBe('NO_SERVICE');
    });

    it('returns null for unknown values', () => {
        const result = addAlertLabels({ cause: 999, effect: 999 });
        expect(result.cause_label).toBeNull();
        expect(result.effect_label).toBeNull();
    });
});
