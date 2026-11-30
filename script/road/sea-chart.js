// Decorative sea-chart backdrop for "나의 항해도": a few scattered pixel islands
// above and below the route with plenty of open water between them, wave
// marks and a faint chart grid. Islands are laid out around a clearance band
// so the route, landmarks, anchorages and reef pins always stay on open water.

// The chart fills the whole parchment; the map's title is kept readable by a
// bay carved around it (see ink-map).
export const CHART_TOP = 28, CHART_BOTTOM = 452, CELL = 4;

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const snap = v => Math.round(v / CELL) * CELL;

// Occupied screen band per CELL-wide column. Shapes are world-space rects
// [x0, x1, y0, y1] and polylines; the camera maps world → screen as
// u = x * sx (before horizontal scroll) and v = y * sy + ty.
export function chartClearance({ rects = [], lines = [] }, { sx, sy, ty, width }) {
    const cols = Math.ceil(width / CELL) + 1;
    const top = new Array(cols).fill(Infinity), bottom = new Array(cols).fill(-Infinity);
    const mark = (u0, u1, v0, v1) => {
        for (let c = Math.max(0, Math.floor(u0 / CELL)); c <= Math.min(cols - 1, Math.ceil(u1 / CELL)); c++) {
            top[c] = Math.min(top[c], v0); bottom[c] = Math.max(bottom[c], v1);
        }
    };
    for (const [x0, x1, y0, y1] of rects) mark(x0 * sx, x1 * sx, y0 * sy + ty, y1 * sy + ty);
    for (const { points, pad = 18 } of lines) {
        for (let i = 0; i < points.length; i++) {
            const a = points[i], b = points[i + 1] ?? a, steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6));
            for (let s = 0; s <= steps; s++) {
                const x = (a[0] + (b[0] - a[0]) * s / steps) * sx, y = (a[1] + (b[1] - a[1]) * s / steps) * sy + ty;
                mark(x - pad, x + pad, y - pad, y + pad);
            }
        }
    }
    return { top, bottom };
}

// Islands as per-column land spans {c, top, bottom} in screen pixels. They sit
// in an upper and a lower lane, mostly alternating, with wide gaps of open
// water. An island that would reach the clearance band steps away and shrinks;
// one that still does not fit is dropped, leaving open sea.
export function chartIslands(clearance, width) {
    const islands = [];
    for (let k = 0, u = 40; u < width; k++) {
        const big = k === 0 || hash(k, 3) < .55, want = big ? 22 + hash(k, 7) * 14 : 9 + hash(k, 7) * 5;
        // A round main body with one or two smaller lobes, so each island is a
        // soft blob rather than a flat lens. Lobe offsets scale with the size.
        const lobes = [[0, 0, 1.15, 1]];
        if (big || hash(k, 9) < .5) lobes.push([-(.95 + hash(k, 10) * .2), .25, .68, .62]);
        if (big && hash(k, 11) < .7) lobes.push([.9 + hash(k, 12) * .2, -.15, .6, .58]);
        const reach = Math.max(...lobes.map(([dx, , rx]) => Math.abs(dx) + rx));
        const cx = Math.round(u + want * reach), upper = k % 2 === 0 ? hash(k, 5) < .8 : hash(k, 5) < .2;
        u = cx + want * reach + 46 + hash(k, 6) * 80;
        // Fit the island into the open water between the parchment edge (or,
        // below, the controls label) and the route's clearance band.
        const c0 = Math.max(0, Math.floor((cx - want * reach) / CELL)), c1 = Math.min(clearance.top.length - 1, Math.ceil((cx + want * reach) / CELL));
        let near = upper ? Infinity : -Infinity;
        for (let c = c0; c <= c1; c++) near = upper ? Math.min(near, clearance.top[c]) : Math.max(near, clearance.bottom[c]);
        // Each lane keeps to its own band so islands frame the route rather than drift into it.
        const roomTop = upper ? CHART_TOP + 8 : Math.max(near + 14, CHART_BOTTOM - 190);
        const roomBottom = upper ? Math.min(near - 14, CHART_TOP + 150) : CHART_BOTTOM - 40;
        let size = Math.min(want, (roomBottom - roomTop) / 2.3 - 2);
        if (size < 7) continue;
        const slack = Math.max(0, roomBottom - roomTop - size * 2.6);
        let cy = upper ? roomBottom - size * 1.3 - slack * hash(k, 8) * .5 : roomTop + size * 1.3 + slack * hash(k, 8) * .5;
        const columns = () => {
            const cols = [], half = size * reach;
            for (let x = Math.ceil((cx - half) / CELL) * CELL; x <= cx + half; x += CELL) {
                let top = Infinity, bottom = -Infinity;
                for (const [dx, dy, rx, ry] of lobes) {
                    const t = 1 - ((x - cx - dx * size) / (rx * size)) ** 2; if (t <= 0) continue;
                    const h = Math.sqrt(t) * ry * size, mid = cy + dy * size;
                    top = Math.min(top, mid - h * (.92 + .08 * Math.sin(x * .09 + k))); bottom = Math.max(bottom, mid + h);
                }
                top = snap(top); bottom = snap(bottom);
                if (bottom - top >= CELL * 2 && x / CELL < clearance.top.length) cols.push({ c: x / CELL, top, bottom });
            }
            return cols;
        };
        let cols = null;
        for (let tries = 0; tries < 10 && size >= 7; tries++) {
            const candidate = columns();
            const clash = candidate.some(({ c, top, bottom }) => top < (clearance.bottom[c] ?? -Infinity) + 12 && bottom > (clearance.top[c] ?? Infinity) - 12);
            const inFrame = candidate.every(({ top, bottom }) => top >= CHART_TOP + 4 && bottom <= CHART_BOTTOM - 4);
            if (!clash && inFrame && candidate.length) { cols = candidate; break; }
            if (clash) cy += upper ? -6 : 6;
            if (!inFrame || (clash && tries > 2)) size *= .85;
        }
        if (cols) islands.push({ cx, cy, hw: size * reach, hh: size, size, lobes, big, upper, seed: k, cols });
    }
    return islands;
}

// Vertical extent of an island at screen x (same lobes as its 4px columns).
function islandSpan({ cx, cy, size, lobes, seed }, x) {
    let top = Infinity, bottom = -Infinity;
    for (const [dx, dy, rx, ry] of lobes) {
        const t = 1 - ((x - cx - dx * size) / (rx * size)) ** 2; if (t <= 0) continue;
        const h = Math.sqrt(t) * ry * size, mid = cy + dy * size;
        top = Math.min(top, mid - h * (.92 + .08 * Math.sin(x * .09 + seed))); bottom = Math.max(bottom, mid + h);
    }
    return top < bottom ? { top, bottom } : null;
}

// Everything on the chart shares one pixel size: it is painted on a grid of
// PX-sized pixels (the same 2px pixels as the voyage icons) and scaled up
// without smoothing, so no element mixes finer or coarser pixels.
export const PX = 2;

// Muted sepia-olive tones so the land reads as an inked chart, not a game board.
const COLORS = {
    grid:'#a88a5c30', wave:'#93a7a2', shallow:'#cdd0b6',
    edge:'#6b5a42', sand:'#d8c597', land:'#aaa077', landShade:'#a0966c', cliff:'#8e7c5e',
    pine:'#5f704d', pineDark:'#4a5a3e', leaf:'#76894f', leafDark:'#5a6b41', trunk:'#5d4a33',
    hill:'#9a8665', hillLight:'#b19e7c', path:'#c4ad80',
};
// Sprites in grid pixels; '.' is empty.
const SPRITES = {
    pine: { rows: ['..d..', '.ddd.', '.dpd.', 'ddpdd', 'ddddd', '..t..'], key: { d: 'pineDark', p: 'pine', t: 'trunk' } },
    round: { rows: ['.lll.', 'llLll', 'lllll', '.lll.', '..t..'], key: { l: 'leafDark', L: 'leaf', t: 'trunk' } },
    hill: { rows: ['....h....', '...hHh...', '..hHHhh..', '.hHHhhhh.', 'hhhhhhhhh'], key: { h: 'hill', H: 'hillLight' } },
    wave: { rows: ['.w...w.', 'w.w.w.w'], key: { w: 'wave' } },
};
function sprite(ctx, name, x, y) {
    const { rows, key } = SPRITES[name];
    rows.forEach((row, ry) => [...row].forEach((k, rx) => { if (k !== '.') { ctx.fillStyle = COLORS[key[k]]; ctx.fillRect(x + rx, y + ry, 1, 1); } }));
}

// Paints the whole chart strip once; callers blit it with the map scroll.
// Returns land spans per 4px column so the title bay can redraw a shoreline.
export function paintSeaChart(ctx, clearance, width) {
    const islands = chartIslands(clearance, width), height = CHART_BOTTOM - CHART_TOP;
    const land = [];
    for (const island of islands) for (const { c, top, bottom } of island.cols) (land[c] ??= []).push([top, bottom]);
    const onLand = (x, v, pad) => (land[Math.floor(x / CELL)] ?? []).some(([a, b]) => v > a - pad && v < b + pad);
    const gw = Math.ceil(width / PX), gh = Math.ceil(height / PX);
    const grid = (ctx.canvas.ownerDocument ?? document).createElement('canvas');
    grid.width = gw; grid.height = gh;
    const g = grid.getContext('2d');
    // A barely-there dotted chart grid and a few wave marks in open water.
    g.fillStyle = COLORS.grid;
    for (let x = 18; x < gw; x += 48) for (let y = 0; y < gh; y += 3) g.fillRect(x, y, 1, 1);
    for (let y = 28; y < gh; y += 48) for (let x = 0; x < gw; x += 3) g.fillRect(x, y, 1, 1);
    for (let gx = 0; gx < width; gx += 58) for (let gy = 12; gy < height - 10; gy += 30) {
        const x = gx + Math.floor(hash(gx, gy) * 24), y = gy + Math.floor(hash(gy, gx) * 10), c = Math.floor(x / CELL), v = y + CHART_TOP;
        if (hash(gx * 3, gy * 7) < .62 || onLand(x, v, 12) || onLand(x + 14, v, 12)) continue;
        if (v > clearance.top[c] - 8 && v < clearance.bottom[c] + 8) continue;
        sprite(g, 'wave', Math.round(x / PX), Math.round(y / PX));
    }
    for (const island of islands) paintIsland(g, island);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(grid, 0, 0, gw * PX, gh * PX);
    return land;
}

// One island in grid pixels: a pale shallow-water rim, a one-pixel inked
// outline, a sand beach, a low cliff on the south shore and grass inside.
// Big islands may get a hill (never wooded) and a short path; trees, pines
// mixed with round broadleaves, fill the grass. Small islands keep one or two.
function paintIsland(g, island) {
    const { cx, size, lobes, big, seed } = island;
    const reach = Math.max(...lobes.map(([dx, , rx]) => Math.abs(dx) + rx)) * size;
    const cols = [];
    for (let gx = Math.floor((cx - reach) / PX); gx <= Math.ceil((cx + reach) / PX); gx++) {
        const span = islandSpan(island, gx * PX + PX / 2); if (!span) continue;
        const top = Math.round((span.top - CHART_TOP) / PX), bottom = Math.round((span.bottom - CHART_TOP) / PX);
        if (bottom - top >= 3) cols.push({ gx, top, bottom });
    }
    if (!cols.length) return;
    const first = cols[0].gx, last = cols.at(-1).gx, at = gx => cols.find(c => c.gx === gx);
    g.fillStyle = COLORS.shallow;
    for (const { gx, top, bottom } of cols) { g.fillRect(gx, top - 1, 1, 1); g.fillRect(gx, bottom + 1, 1, 1); }
    g.fillRect(first - 1, at(first).top, 1, at(first).bottom - at(first).top + 1);
    g.fillRect(last + 1, at(last).top, 1, at(last).bottom - at(last).top + 1);
    for (const { gx, top, bottom } of cols) {
        // Neighbouring columns decide where the outline steps, so the edge stays one pixel wide.
        const left = at(gx - 1), right = at(gx + 1);
        const outside = (n, y) => !n || y < n.top || y > n.bottom;
        for (let y = top; y <= bottom; y++) {
            const outline = y === top || y === bottom || outside(left, y) || outside(right, y);
            const beach = !outline && (y === top + 1 || outside(at(gx - 2), y) || outside(at(gx + 2), y));
            const cliff = !outline && bottom - top >= 8 && y >= bottom - 2;
            g.fillStyle = outline ? COLORS.edge : cliff ? COLORS.cliff : beach ? COLORS.sand : hash(gx, y) < .08 ? COLORS.landShade : COLORS.land;
            g.fillRect(gx, y, 1, 1);
        }
    }
    // Grass: the cells a w×h sprite at (x, y) may cover.
    const grass = (x, y, w, h) => { for (let i = 0; i < w; i++) { const c = at(x + i); if (!c || y < c.top + 2 || y + h > c.bottom - 3) return false; } return true; };
    const taken = [];
    const free = (x, y, w, h) => !taken.some(([a, b, c, d]) => x < c && x + w > a && y < d && y + h > b);
    const place = (name, x, y, w, h) => { if (!grass(x, y, w, h) || !free(x, y, w, h)) return false; sprite(g, name, x, y); taken.push([x, y, x + w, y + h]); return true; };
    const middle = Math.round(cx / PX);
    if (big && hash(seed, 12) < .35) {
        const hx = middle - 4 + Math.round((hash(seed, 13) - .5) * 6), c = at(hx + 4);
        if (c) place('hill', hx, c.top + 2, 9, 5);
    }
    if (big && hash(seed, 15) < .5) {
        for (let x = first + 4; x < last - 4; x += 2) {
            const c = at(x); if (!c) continue;
            const y = Math.round((c.top + c.bottom) / 2 + Math.sin(x * .3 + seed));
            if (free(x, y, 1, 1) && grass(x, y, 1, 1)) { g.fillStyle = COLORS.path; g.fillRect(x, y, 1, 1); taken.push([x, y - 1, x + 1, y + 2]); }
        }
    }
    let placed = 0;
    for (let x = first + 1; x < last - 3; x += 4) {
        const c = at(x); if (!c) continue;
        for (let y = c.top + 2; y < c.bottom - 6; y += 3) {
            if (!big && placed >= 1) return;
            if (big && placed >= 5) return;
            if (hash(x * 1.7, y * .9) >= (big ? .32 : .4)) continue;
            const round = hash(x, y * 3) < .45;
            if (place(round ? 'round' : 'pine', x, y, 5, round ? 5 : 6)) placed++;
        }
    }
}
