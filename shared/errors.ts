export class ConfigError extends Error {
    override readonly name = 'ConfigError';
}

export class DbError extends Error {
    override readonly name: string = 'DbError';
}

export class DbNotInitializedError extends DbError {
    override readonly name = 'DbNotInitializedError';
}

export class DbVersionNotFoundError extends DbError {
    override readonly name = 'DbVersionNotFoundError';
    constructor(
        message: string,
        public readonly nearest: string | null = null,
    ) {
        super(message);
    }
}

export class FeedFetchError extends Error {
    override readonly name = 'FeedFetchError';
}

export class FeedExtractError extends Error {
    override readonly name = 'FeedExtractError';
}

export class FeedLoadError extends Error {
    override readonly name = 'FeedLoadError';
}
