import { NOTES, PASSWORD } from './content.js';
import { pointInPolygon } from './collision.js';

export const HARBOR_SIZE = { deck: [1672, 941], cabin: [1000, 1800] };
export const HARBOR_START = { x: 340, y: 483 };
export const CRATES = [[60, 225], [158, 225], [60, 330], [158, 330], [485, 220], [585, 220], [485, 325], [585, 325], [60, 576], [158, 576], [256, 576], [1207, 337, 86, 93], [1416, 380, 86, 93]];
export const BARRELS = [[270, 350], [420, 600], [1435, 490], [405, 350]];
export const LAMPS = [[395, 235], [582, 590], [365, 480]];
export const HARBOR_CRATES = CRATES.map(([x, y, w = 92, h = 99], index) => ({
    id: 'crate-' + index, room: 'deck', x: x + w / 2, y: y + h / 2,
    site: (index < 11 ? '부두' : '배 위') + ' 상자 ' + (index < 11 ? index + 1 : index - 10),
    interactionBox: [x, y, w, h], paper: [x + w / 2 - 16, y + h / 2 - 19, 32, 38], foundDepth: y + h + 2
}));
export const HARBOR_CONTAINERS = [...HARBOR_CRATES, ...BARRELS.map(([x, y], index) => ({
    id: 'barrel-' + index, room: 'deck', x: x + 22.5, y: y + 33.5, site: (index === 2 ? '배 위' : '부두') + ' 나무통 ' + (index + 1),
    interactionBox: [x, y, 45, 67], paper: [x + 6.5, y + 14, 32, 38], foundDepth: y + 69
}))];
export const isHarborContainer = target => /^(crate|barrel)-/.test(target.id);
export function harborNotes(state) {
    const slots = state.harborNoteCrates;
    // Keep the existing dock placements and collected clues when moving one ship clue into its barrel.
    if (Array.isArray(slots) && slots.length === 4 && slots.includes(11) && slots.includes(12)) slots[slots.indexOf(12)] = 15;
    if (!Array.isArray(slots) || slots.length !== 4 || new Set(slots).size !== 4 ||
        slots.some(i => !Number.isInteger(i) || i < 0 || !HARBOR_CONTAINERS[i]) || slots.filter(i => i < 11).length !== 2 || !slots.includes(15) || !slots.some(i => i === 11 || i === 12)) {
        const shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[list[i], list[j]] = [list[j], list[i]]; } return list; };
        state.harborNoteCrates = shuffle([...shuffle(Array.from({ length: 11 }, (_, i) => i)).slice(0, 2), Math.random() < .5 ? 11 : 12, 15]);
    }
    return NOTES.map((note, i) => {
        const crate = HARBOR_CONTAINERS[state.harborNoteCrates[i]];
        return { ...note, ...crate, id: note.id, crateId: crate.id };
    });
}
export const CHEST = { id: 'chest', room: 'deck', x: 1352, y: 728, site: '잠긴 보물상자', interactionBox: [1293, 675, 118, 101] };
export const CABIN_ENTRY = { id: 'cabin-entry', room: 'deck', x: 1352, y: 333, site: '선실로 내려가는 계단' };
export const CABIN_EXIT = { id: 'cabin-exit', room: 'cabin', x: 500, y: 520, site: '갑판으로 올라가는 계단' };
export const FURNITURE = [
    [1, 180, 550, 105, 245], [2, 290, 540, 100, 140], [9, 767, 540, 64, 96],
    [6, 180, 970, 100, 112], [6, 190, 1080, 100, 112],
    [9, 200, 1250, 66, 100], [9, 250, 1350, 66, 100], [9, 315, 1450, 66, 100],
    [5, 725, 1050, 75, 105], [5, 715, 1330, 70, 98], [5, 650, 1420, 70, 98],
    [4, 485, 695, 60, 100], [3, 550, 680, 260, 158], [7, 724, 686, 32, 63]
];
export const CABIN_EASTER_EGGS = [
    {
        id: 'cabin-desk-note', room: 'cabin', x: 660, y: 735, site: '책상 위 쪽지', interactionBox: [550, 680, 260, 158], paper: [641, 710, 32, 38], foundDepth: 840,
        easterEgg: { text: '고양이는 왜 이렇게 귀여울까.\n-누군가 휘갈겨 놓은 쪽지' }
    },
    {
        id: 'cabin-fur-note', room: 'cabin', x: 799, y: 588, site: '선실 나무통', interactionBox: [767, 540, 64, 96], paper: [783, 558, 32, 38], foundDepth: 638,
        easterEgg: { icon: 'cat-fur', name: '고양이 털', text: '고양이 한글의 털' }
    },
    {
        id: 'cabin-claw-note', room: 'cabin', x: 233, y: 1300, site: '선실 아래쪽 나무통', interactionBox: [200, 1250, 66, 100], paper: [217, 1270, 32, 38], foundDepth: 1352,
        easterEgg: { icon: 'cat-claw', name: '고양이 발톱', text: '고양이 타루의 발톱' }
    },
];
const deckGround = [
    [[35, 187], [689, 187], [689, 738], [35, 738]],
    [[660, 448], [1228, 448], [1228, 519], [660, 519]],
    [[1350, 65], [1430, 87], [1490, 155], [1518, 265], [1518, 657], [1480, 755], [1420, 841], [1352, 888], [1290, 841], [1228, 755], [1190, 640], [1190, 265], [1218, 155], [1280, 87]]
];
const cabinGround = [[[485, 150], [650, 185], [800, 300], [858, 475], [858, 1230], [800, 1425], [680, 1580], [500, 1690], [320, 1580], [195, 1425], [140, 1230], [140, 475], [195, 300], [350, 185]]];
export function harborObstacles(room) {
    if (room === 'cabin') return [
        ...FURNITURE.filter(([i]) => i !== 7).map(([, x, y, w, h]) => [x, y + 10, w, h - 10]),
        [425, 215, 155, 285], // stairs: approached from their bottom landing
    ];
    return [...CRATES.map(([x, y, w = 92, h = 99]) => [x + 3, y + 12, w - 6, h - 12]),
    ...BARRELS.map(([x, y]) => [x + 3, y + 12, 39, 55]),
    ...LAMPS.map(([x, y]) => [x + 43, y + 60, 17, 20]),
    [1242, 190, 220, 136], [1333, 466, 38, 36], [1296, 682, 112, 94],
    [1320, 100, 65, 58] // wheel pedestal
    ];
}
export function harborCanWalk(x, y, room = 'deck') {
    const ground = room === 'cabin' ? cabinGround : deckGround, boxes = harborObstacles(room);
    return [[0, 0], [-9, 0], [9, 0], [0, -5], [0, 5]].every(([dx, dy]) => {
        const px = x + dx, py = y + dy;
        return ground.some(p => pointInPolygon(px, py, p)) && !boxes.some(([a, b, w, h]) => px >= a && px <= a + w && py >= b && py <= b + h);
    });
}
// What the player is standing on, for footsteps: the cabin and the ship's hull
// (the deck room's third ground area, from x 1190) are ship; the rest is the pier.
export const harborSurface = (x, room = 'deck') => room === 'cabin' || x >= 1190 ? 'ship' : 'dock';
export function harborTargets(room) { return [...HARBOR_CONTAINERS, CHEST, CABIN_ENTRY, CABIN_EXIT, ...CABIN_EASTER_EGGS].filter(t => t.room === room); }
export function nearbyHarborTarget(player, room = 'deck') {
    let result = null, distance = Infinity;
    for (const target of harborTargets(room)) {
        // A chest can be examined from any edge, not only from its bottom anchor.
        const box = target.interactionBox;
        const d = box ? Math.hypot(Math.max(box[0] - player.x, 0, player.x - box[0] - box[2]), Math.max(box[1] - player.y, 0, player.y - box[1] - box[3])) : Math.hypot(player.x - target.x, player.y - target.y);
        const range = target.id === 'cabin-entry' ? 90 : room === 'cabin' ? 85 : 65;
        if (d <= range && d < distance) { result = target; distance = d; }
    }
    return result;
}
// A note already found can be reread from anywhere; everything else needs the
// player to walk up to it first.
export function canUseHarborTarget(state, target) {
    if (isHarborContainer(target)) {
        if (state.emptyHarborCrates?.includes(target.id)) return true;
        if (harborNotes(state).some(note => note.crateId === target.id && state.notes.includes(note.id))) return true;
        const crate = HARBOR_CONTAINERS.find(crate => crate.id === target.id);
        if (!crate || state.harborRoom !== crate.room) return false;
        const [x, y, w, h] = crate.interactionBox, p = state.player;
        return Math.hypot(Math.max(x - p.x, 0, p.x - x - w), Math.max(y - p.y, 0, p.y - y - h)) <= 65;
    }
    if (state.notes?.includes(target.id)) return true;
    return nearbyHarborTarget(state.player, state.harborRoom)?.id === target.id;
}
export function restoreHarbor(state) {
    const job = state.tinySearch;
    if (job && (!['outbound', 'return'].includes(job.phase) || job.room !== 'deck' || state.stage !== 'forest' || state.harborRoom !== 'deck' ||
        !NOTES.some(n => n.id === job.noteId) || !Number.isFinite(job.x) || !Number.isFinite(job.y) || !harborCanWalk(job.x, job.y, 'deck') ||
        !Array.isArray(job.route) || job.route.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !harborCanWalk(p.x, p.y, 'deck')))) delete state.tinySearch;
    const notes = harborNotes(state);
    state.emptyHarborCrates = Array.isArray(state.emptyHarborCrates) ? [...new Set(state.emptyHarborCrates)].filter(id => HARBOR_CONTAINERS.some(c => c.id === id) && !notes.some(n => n.crateId === id)) : [];
    if (state.harborVersion !== 1) { state.harborRoom = 'deck'; state.player = { ...HARBOR_START }; state.harborVersion = 1; }
    if (!['deck', 'cabin'].includes(state.harborRoom)) state.harborRoom = 'deck';
    state.chestOpened = state.chestOpened === true || state.events.some(e => e.type === 'password-solved');
    if (!harborCanWalk(state.player.x, state.player.y, state.harborRoom)) state.player = state.harborRoom === 'cabin' ? { x: 500, y: 570 } : { ...HARBOR_START };
}
export function changeHarborRoom(state) {
    state.harborRoom = state.harborRoom === 'cabin' ? 'deck' : 'cabin';
    state.player = state.harborRoom === 'cabin' ? { x: 500, y: 570 } : { x: 1385, y: 354 };
}
export function unlockHarborChest(state, password) {
    if (password !== PASSWORD) return false;
    if (!state.chestOpened) state.events.push({ type: 'password-solved' });
    state.chestOpened = true;
    return true;
}
