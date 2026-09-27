const RESET = '\x1b[0m';
const DIM   = '\x1b[2m';

// Blue → cyan → green gradient using ANSI 256-color codes
const GRADIENT = [33, 39, 45, 51, 87, 86, 85, 84, 83, 82, 46];

// "kozkoz" in ANSI Shadow font — K(8) + space + O(9) + space + Z(8), repeated twice
const LINES = [
    '██╗  ██╗  ██████╗  ███████╗ ██╗  ██╗  ██████╗  ███████╗',
    '██║ ██╔╝ ██╔═══██╗ ╚═══██╔╝ ██║ ██╔╝ ██╔═══██╗ ╚═══██╔╝',
    '█████╔╝  ██║   ██║    ██╔╝  █████╔╝  ██║   ██║    ██╔╝ ',
    '██╔═██╗  ██║   ██║   ██╔╝   ██╔═██╗  ██║   ██║   ██╔╝  ',
    '██║  ██╗ ╚██████╔╝  ██████╗ ██║  ██╗ ╚██████╔╝  ██████╗',
    '╚═╝  ╚═╝  ╚═════╝   ╚═════╝ ╚═╝  ╚═╝  ╚═════╝   ╚═════╝',
];

function colorize(line: string): string {
    const chars = [...line]; // split by Unicode code points, not bytes
    const last  = chars.length - 1;
    let out      = '';
    let lastCode = -1;

    for (let i = 0; i <= last; i++) {
        const ch = chars[i]!;
        if (ch === ' ') { out += ch; continue; }

        const idx  = Math.round((i / Math.max(last, 1)) * (GRADIENT.length - 1));
        const code = GRADIENT[idx]!;
        if (code !== lastCode) { out += `\x1b[38;5;${code}m`; lastCode = code; }
        out += ch;
    }

    return out + RESET;
}

export function printBanner(): void {
    if (!process.stdout.isTTY) return;

    console.log('');
    for (const line of LINES) console.log(colorize(line));
    console.log(`\n${DIM}  KÖZösségi KÖZlekedés · realtime feed aggregator${RESET}\n`);
}
