// 16-bit style pixel icons for the three fork choices (three kinds of island), shared by the fork
// screen and the "나의 항해도" overview so a chosen route keeps its icon.
// Each icon is a 32 × 32 grid; '.' is transparent, other letters index PALETTE.
// Muted to sit on the parchment chart rather than glow on top of it.
export const PALETTE = {
    K:'#3b2c1f', // outline
    w:'#ece0c1', c:'#c6b088', // sail cloth and its shade
    b:'#86603f', d:'#5a3f2a', h:'#a9845a', // hull wood, dark, highlight
    r:'#9a5039', R:'#bb7a5e', // pennant / needle red
    B:'#5f7f88', L:'#a2bbb5', // sea and foam
    g:'#6d8650', G:'#475b38', l:'#97a86c', // palm greens
    t:'#71563b', T:'#937052', // trunk
    y:'#d9c391', Y:'#ad9363', // sand
    o:'#9b7a45', O:'#cdb072', // brass ring
    n:'#e9ddbf', m:'#c6b590', // compass face
    s:'#3e4a52', // needle dark
    k:'#454b52', q:'#6d737c', Q:'#a2a7ad', // storm cloud dark / mid / light
    z:'#d8b965', Z:'#efe0ad', // lightning
    u:'#7e98a8', // rain
    i:'#8fa463', J:'#61793f', j:'#45582f', // rainforest canopy light / mid / dark
    p:'#8a8174', P:'#aaa293', // weathered stone
    x:'#d6ebe2', X:'#8fbcb3', // glowing crystal
    v:'#a59ab8', V:'#c3b8d4', e:'#efe4b0', // violet mist, glow and sparkles
    a:'#4f5d5e', A:'#6d7d7b', // slate roof tiles
};

// The second obstacle: a 16-bit storm cloud with lightning and slanted rain.
export const STORM_ICON = [
    '................................',
    '................................',
    '.............KKKKK..............',
    '...........KKQQQQQKK............',
    '..........KQQQQQQQQQK...........',
    '.....KKKKKQQQQqqqQQQQKKKK.......',
    '....KQQQQKQQQqqqqqqQQKQQQK......',
    '...KQQQQQQQQqqqqqqqqqQQQQQK.....',
    '..KQQQqqqqQqqqqqqqqqqqqQQQQK....',
    '..KQqqqqqqqqqqqqqqqqqqqqqqQQK...',
    '.KQqqqqqqqqqqqqqqqqqqqqqqqqqQK..',
    '.KqqqqqqqqqqqqqqqqqqqqqqqqqqqK..',
    '.KqqqqkkqqqqqqqqqkkqqqqqqqqqqK..',
    '.KqkkkkkkkqqqqkkkkkkkkqqqqkkkK..',
    '..KkkkkkkkkkkkkkkkkkkkkkkkkkK...',
    '...KKKKKKKKKKKZzKKKKKKKKKKKK....',
    '.............KZzK...............',
    '...u.....u..KZzK...u......u.....',
    '..u.....u..KZzzKKKK.u....u......',
    '.u.....u..KZZzzzzzK....u......u.',
    '.......u...KKKKZzK....u......u..',
    '....u.........KZK...u....u......',
    '...u......u..KZK...u....u.......',
    '..u......u...KK....u...u....u...',
    '........u..........u.......u....',
    '.......u.....u...u.....u........',
    '..u.........u...u.....u.........',
    '................................',
];
export function drawStormIcon(ctx, x, y, scale = 2) {
    STORM_ICON.forEach((row, ry) => [...row].forEach((key, rx) => {
        if (key === '.') return;
        ctx.fillStyle = PALETTE[key];
        ctx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
    }));
}

// Lane 0: a rainforest island: a dense, flowering canopy with a tall palm.
const RAINFOREST = [
    '................................',
    '....gg..........................',
    '..ggGggg........................',
    '.g.Gt.g.g.....KKKKK.............',
    '..g..t.Gg...KKiiiJJKK...........',
    '.....t.....KiiiiJJJJJK..........',
    '.....t....KiiiiJJJJJJJK.........',
    '......t...KiiiJJJJJJJJK.........',
    '......KKKKKiiJJJJJRJJjKKKKK.....',
    '.....KiiiJiiJJJJJJJJjjiiiJJK....',
    '....KiiiJJJJJJJJJJJjjiiiJJJJK...',
    '...KiiiJJJJJJJJJJJjjiRiJJJJJJK..',
    '...KiiJRJJiiiJJJJjiiiJJJJJJJjK..',
    '..KiiJJJJiiiJJJJjiiiJJJJJJJjjjK.',
    '...KJJJJJiiJJJJJjiiJJJJJJRjjjK..',
    '...KJJJJiiJJJRJjiiJJJJJjjjjjjK..',
    '....KJJJjJJJJJjjKJJJJJjjjjjjK...',
    '.....KJjjJJJJjjjKJJJJjjjjjjK....',
    '......KKKtJJjjjtKKJJjjtKKKK.....',
    '........KtyyyyytyyyyYYtK........',
    '.....KyyyyyyyyyyyyyyyyyYYK......',
    '..KyyyyyyyyyyyyyyyyyyyyyyyYYK...',
    '..KyyyyyyyyyyyyyyyyyyyyyyyyYYK..',
    '..KYYYYYYYYYYYYYYYYYYYYYYYYYYK..',
    '..LLLLLLLLLLLLLLLLLLLLLLLLLLLL..',
    'BBBBBBLLBBBBBBBBBBLLLBBBBBBBBBBB',
    '..BBBBBBB....BBBBBBBB...BBBBBB..',
];

// Lane 1: a palm island rising from the sea.
const ISLAND = [
    '................................',
    '..........GGGG...GGGG...........',
    '........GGggggG.GgggggGG........',
    '.......GgglllggGgglllgggG.......',
    '......GggG..GgglGgggG..GgG......',
    '.....GgG.....GgTgG.......GG.....',
    '.....GG.....GggtggG......G......',
    '...........Gg..t.gG.............',
    '...........G...tT..G............',
    '...............tT...............',
    '...............tT...............',
    '..............tT................',
    '..............tT................',
    '..............tT................',
    '.............ttT................',
    '.............tT.................',
    '.............tT.................',
    '...........KKtTKKKK.............',
    '.........KKyyyyyyyyKK...........',
    '.......KKyyyyyyyyyyyyKK.........',
    '......KyyyyyyyyyyyyyyyyK........',
    '.....KyyyyyyyyyyyyyyyyyYK.......',
    '....KYyyyyyyyyyyyyyyyyyYYK......',
    '...KYYYyyyyyyyyyyyyyyYYYYYK.....',
    '..LLLLLLLLLLLLLLLLLLLLLLLLLLLL..',
    'BBBBBBLLBBBBBBBBBBLLLBBBBBBBBBBB',
    '..BBBBBBB....BBBBBBBB...BBBBBB..',
];

// Lane 2: a volcano island: a stone cone with a glowing crater, lava
// streaks and drifting smoke above green foothills.
const VOLCANO_ISLAND = [
    '...................Q...Q........',
    '..................QQq.Qqq.......',
    '...............QQqQqq..q........',
    '...............Qqq.q............',
    '...............qqq..............',
    '...............KKK..............',
    '.............KKZzZK.............',
    '............KPzzzzzK............',
    '...........KPPPrprppK...........',
    '..........KPPPPRprpppK..........',
    '..........KPPPrppprppK..........',
    '.........KPPPPrpppRpppK.........',
    '........KPPPPPprppprpppK........',
    '.......KPPPPPPppppprppppK.......',
    '......KPPPPPPppppppppppppK......',
    '.....KPPPPPPPpppppppppppppK.....',
    '.....KggGPPPPppppppppppGggK.....',
    '....KggGPPPPPpppppppppppgGgK....',
    '...KggGPPPPPpppppppppppppggGK...',
    '..KggGPPPPPPppppppppppppppGggK..',
    '...KKKKKKyyyyyyyyyyyYYKKKKKKK...',
    '.....KyyyyyyyyyyyyyyyyyYYK......',
    '..KyyyyyyyyyyyyyyyyyyyyyyyYYK...',
    '..KYYYYYYYYYYYYYYYYYYYYYYYYYYK..',
    '..LLLLLLLLLLLLLLLLLLLLLLLLLLLL..',
    'BBBBBBLLBBBBBBBBBBLLLBBBBBBBBBBB',
    '..BBBBBBB....BBBBBBBB...BBBBBB..',
];

// All three fork choices are islands, so none can be mistaken for the
// player's ship on 나의 항해도.
export const VOYAGE_ICONS = [RAINFOREST, ISLAND, VOLCANO_ISLAND];
export const VOYAGE_ICON_NAMES = ['열대우림 섬', '야자수 섬', '화산섬'];

// An icon's rows, optionally resampled to `size` (e.g. .9) on its own pixel
// grid by nearest neighbour, so a smaller icon still has whole, even pixels.
const resampled = new Map();
export function voyageIconRows(lane, size = 1) {
    const rows = VOYAGE_ICONS[lane];
    if (!rows || size === 1) return rows ?? [];
    const id = lane + '|' + size;
    if (!resampled.has(id)) {
        const pick = (n, i) => Math.min(n - 1, Math.round((i + .5) / size - .5));
        const h = Math.round(rows.length * size), w = Math.round(rows[0].length * size);
        resampled.set(id, Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => rows[pick(rows.length, y)][pick(rows[0].length, x)]).join('')));
    }
    return resampled.get(id);
}

// Draws one icon with its top-left at (x, y), each grid cell `scale` pixels.
export function drawVoyageIcon(ctx, lane, x, y, scale = 2, size = 1) {
    const rows = voyageIconRows(lane, size);
    if (!rows.length) return;
    rows.forEach((row, ry) => [...row].forEach((key, rx) => {
        if (key === '.') return;
        ctx.fillStyle = PALETTE[key];
        ctx.fillRect(x + rx * scale, y + ry * scale, scale, scale);
    }));
}
