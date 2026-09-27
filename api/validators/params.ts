import { BadRequestError } from '../errors';

export function parseIntParam(
    name: string,
    value: string | null,
    opts: { min?: number; max?: number; default: number },
): number {
    if (value === null || value === '') return opts.default;
    const n = Number(value);
    if (!Number.isInteger(n) || isNaN(n)) throw new BadRequestError(`${name} must be an integer`);
    if (opts.min !== undefined && n < opts.min)
        throw new BadRequestError(`${name} must be >= ${opts.min}`);
    if (opts.max !== undefined && n > opts.max)
        throw new BadRequestError(`${name} must be <= ${opts.max}`);
    return n;
}

export function parseDateParam(name: string, value: string | null): string | null {
    if (value === null) return null;
    if (isNaN(Date.parse(value)))
        throw new BadRequestError(
            `${name} must be a valid ISO 8601 date (e.g. 2024-01-15T12:00:00Z or 2024-01-15)`,
        );
    return value;
}

export function parseFloatParam(
    name: string,
    value: string | null,
    opts: { required: true; min: number; max: number },
): number {
    if (value === null || value === '')
        throw new BadRequestError(`${name} query parameter is required`);
    const n = parseFloat(value);
    if (isNaN(n)) throw new BadRequestError(`${name} must be a number`);
    if (n < opts.min || n > opts.max)
        throw new BadRequestError(`${name} must be between ${opts.min} and ${opts.max}`);
    return n;
}

export function requireString(name: string, value: string | null): string {
    if (!value) throw new BadRequestError(`${name} query parameter is required`);
    return value;
}
