import { openSync, writeSync } from 'node:fs';

let _fd: number | null = null;
const isTTY = Boolean(process.stdout.isTTY);

const RESET  = '\x1b[0m';
const DIM    = '\x1b[2m';
const YELLOW = '\x1b[33m';
const RED    = '\x1b[31m';

const NS_CONFIG: Record<string, { emoji: string; color: string }> = {
    main:       { emoji: '🚀', color: '\x1b[37m'  },
    pipeline:   { emoji: '🔄', color: '\x1b[36m'  },
    db:         { emoji: '🗄️', color: '\x1b[35m'  },
    server:     { emoji: '🌐', color: '\x1b[34m'  },
    api:        { emoji: '📡', color: '\x1b[94m'  },
    'rt-poller': { emoji: '📶', color: '\x1b[32m'  },
};

const FALLBACK = { emoji: '▪', color: '\x1b[90m' };

const NS_WIDTH = Math.max(...Object.keys(NS_CONFIG).map(k => k.length)) + 2; // '[pipeline]' = 10

type Level = 'log' | 'warn' | 'error';

const LEVEL_EMOJI: Record<Level, string | null> = {
    log:   null,
    warn:  '⚠️',
    error: '💥',
};

const LEVEL_COLOR: Record<Level, string> = {
    log:   '',
    warn:  YELLOW,
    error: RED,
};

const CONSOLE_FN: Record<Level, (...args: unknown[]) => void> = {
    log:   console.log.bind(console),
    warn:  console.warn.bind(console),
    error: console.error.bind(console),
};

export function initLogger(opts?: { file?: string }): void {
    const filePath = opts?.file ?? Bun.env.LOG_FILE;
    if (filePath) _fd = openSync(filePath, 'a');
}

export class Logger {
    constructor(private readonly ns: string) {}

    log(...args: unknown[]): void   { this.write('log', args); }
    warn(...args: unknown[]): void  { this.write('warn', args); }
    error(...args: unknown[]): void { this.write('error', args); }

    child(childNs: string): Logger {
        return new Logger(childNs);
    }

    private write(level: Level, args: unknown[]): void {
        const timestamp = new Date().toTimeString().slice(0, 8);
        const config    = NS_CONFIG[this.ns] ?? FALLBACK;
        const emoji     = LEVEL_EMOJI[level] ?? config.emoji;
        const message   = args.map(arg => {
            if (arg instanceof Error) return arg.stack ?? arg.message;
            if (arg !== null && typeof arg === 'object' && 'message' in arg) return String((arg as { message: unknown }).message);
            return String(arg);
        }).join(' ');

        const label = `[${this.ns}]`.padEnd(NS_WIDTH);

        if (isTTY) {
            const prefix  = `${config.color}${label}${RESET}`;
            const colored = `${LEVEL_COLOR[level]}${message}${level !== 'log' ? RESET : ''}`;
            CONSOLE_FN[level](`${DIM}${timestamp}${RESET} ${emoji} ${prefix} ${colored}`);
        } else {
            CONSOLE_FN[level](`${timestamp} ${emoji} ${label} ${message}`);
        }

        if (_fd !== null) {
            writeSync(_fd, `${timestamp} [${level.toUpperCase()}] [${this.ns}] ${message}\n`);
        }
    }
}
