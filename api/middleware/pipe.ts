import type { Handler } from '../types';

// Wraps a handler with middleware applied left to right.
// pipe(handler, withDb, withErrors) → withErrors(withDb(handler))
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/explicit-module-boundary-types
export function pipe(handler: any, ...middlewares: Array<(h: any) => any>): Handler {
    return middlewares.reduce((h, m) => m(h), handler);
}
