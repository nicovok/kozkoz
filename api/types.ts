import type Database from 'bun:sqlite';

export type AppRequest = Request & { params: Record<string, string> };

export type RouteHandler = (req: Request) => Response | Promise<Response>;
export type Handler = (req: AppRequest) => Response | Promise<Response>;
export type DbHandler = (req: AppRequest, db: Database) => Response | Promise<Response>;
