// Builds a globally unique, self-describing entity ID: {feedId}:{type}:{originalId}
// e.g. ns('bkk', 'route', '1928') → 'bkk:route:1928'
export function ns(feedId: string, type: string, id: string): string {
    return `${feedId}:${type}:${id}`;
}

// Same as ns() but returns null for absent optional IDs.
export function nsOpt(feedId: string, type: string, id: string | undefined | null): string | null {
    return id ? ns(feedId, type, id) : null;
}
