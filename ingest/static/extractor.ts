import { FeedExtractError } from '@shared';
import { join } from 'node:path';

export async function extractFeed(
    zipPath: string,
    feedId: string,
    tempDir: string,
): Promise<string> {
    const destDir = join(tempDir, feedId);
    const result = await Bun.$`unzip -o ${zipPath} -d ${destDir}`.quiet().nothrow();
    if (result.exitCode !== 0) {
        throw new FeedExtractError(
            `Failed to extract feed "${feedId}": unzip exited ${result.exitCode}\n${result.stderr.toString()}`,
        );
    }

    return destDir;
}
