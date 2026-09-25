export type RtFeedConfig = {
    id: string;
    vehiclePositionsUrl?: string;
    tripUpdatesUrl?: string;
    serviceAlertsUrl?: string;
    auth?: string;
};

const RT_FEEDS_FILE = Bun.env.RT_FEEDS_FILE ?? 'rt-feeds.json';

export async function loadRtFeedConfig(): Promise<RtFeedConfig[]> {
    const file = Bun.file(RT_FEEDS_FILE);
    if (!(await file.exists())) return [];
    return file.json() as Promise<RtFeedConfig[]>;
}
