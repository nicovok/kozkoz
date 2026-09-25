export class HttpError extends Error {
    override readonly name: string = 'HttpError';
    constructor(
        public readonly status: number,
        message: string,
    ) {
        super(message);
    }
}

export class BadRequestError extends HttpError {
    override readonly name = 'BadRequestError';
    constructor(message: string) {
        super(400, message);
    }
}

export class NotFoundError extends HttpError {
    override readonly name = 'NotFoundError';
    constructor(message: string) {
        super(404, message);
    }
}

export class ServiceUnavailableError extends HttpError {
    override readonly name = 'ServiceUnavailableError';
    constructor(message: string) {
        super(503, message);
    }
}
