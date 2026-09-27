import { BadRequestError } from '../errors';
import { parseIntParam } from './params';

export type NearbyQuery = {
    lat: number;
    lng: number;
    radiusM: number;
    deltaLat: number;
    deltaLng: number;
    feedId: string | null;
    limit: number;
};

function parseFloatParam(name: string, value: string | null, opts: { required: true; min: number; max: number }): number {
    if (value === null || value === '') throw new BadRequestError(`${name} query parameter is required`);
    const n = parseFloat(value);
    if (isNaN(n)) throw new BadRequestError(`${name} must be a number`);
    if (n < opts.min || n > opts.max) throw new BadRequestError(`${name} must be between ${opts.min} and ${opts.max}`);
    return n;
}

export function parseNearbyQuery(url: URL): NearbyQuery {
    const lat    = parseFloatParam('lat', url.searchParams.get('lat'), { required: true, min: -90,  max: 90  });
    const lng    = parseFloatParam('lng', url.searchParams.get('lng'), { required: true, min: -180, max: 180 });
    const radiusM = parseIntParam('radius_m', url.searchParams.get('radius_m'), { min: 1, max: 5000, default: 500 });
    const feedId  = url.searchParams.get('feed_id') || null;
    const limit   = parseIntParam('limit', url.searchParams.get('limit'), { min: 1, max: 100, default: 10 });

    const deltaLat = radiusM / 111_320;
    const deltaLng = radiusM / (111_320 * Math.cos(lat * Math.PI / 180));

    return { lat, lng, radiusM, deltaLat, deltaLng, feedId, limit };
}
