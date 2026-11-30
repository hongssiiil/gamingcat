import { NOTES, PASSWORD } from './content.js';
import { pointInPolygon } from './collision.js';

export const HARBOR_SIZE = { deck: [1672,941], cabin: [1000,1800] };
export const HARBOR_START = { x:340, y:483 };
export const CRATES = [[60,225],[158,225],[60,330],[158,330],[485,220],[585,220],[485,325],[585,325],[60,576],[158,576],[256,576],[1207,337,86,93],[1416,380,86,93]];
export const BARRELS = [[270,350],[420,600],[1435,490],[405,350]];
export const LAMPS = [[395,235],[582,590],[365,480]];
// Unread notes are tucked behind cargo so only a corner peeks out (`depth`
// sits just under the covering prop). Once found, a note is drawn above that
// prop at `foundDepth` and shows its symbol.
const places = [
    {room:'deck',x:258,y:278,site:'부두 북쪽 상자 틈',paper:[234,253,32,38],depth:323},
    {room:'deck',x:354,y:628,site:'부두 남쪽 상자 틈',paper:[330,604,32,38],depth:674},
    {room:'deck',x:1300,y:389,site:'갑판 왼쪽 상자 틈',paper:[1277,360,32,38],depth:429},
    {room:'cabin',x:404,y:622,site:'선실 책장 틈',paper:[378,590,24,32],depth:679},
].map(p=>({...p,foundDepth:p.depth+2}));
export const HARBOR_NOTES = NOTES.map((note,i)=>({...note,...places[i]}));
export const CHEST = {id:'chest',room:'deck',x:1352,y:728,site:'잠긴 보물상자',interactionBox:[1293,675,118,101]};
export const CABIN_ENTRY = {id:'cabin-entry',room:'deck',x:1352,y:333,site:'선실로 내려가는 계단'};
export const CABIN_EXIT = {id:'cabin-exit',room:'cabin',x:500,y:520,site:'갑판으로 올라가는 계단'};
export const FURNITURE = [
    [1,180,550,105,245],[2,290,540,100,140],[9,767,540,64,96],
    [6,180,970,100,112],[6,190,1080,100,112],
    [9,200,1250,66,100],[9,250,1350,66,100],[9,315,1450,66,100],
    [5,725,1050,75,105],[5,715,1330,70,98],[5,650,1420,70,98],
    [4,485,695,60,100],[3,550,680,260,158],[7,724,686,32,63]
];
const deckGround = [
    [[35,187],[689,187],[689,738],[35,738]],
    [[660,448],[1228,448],[1228,519],[660,519]],
    [[1350,65],[1430,87],[1490,155],[1518,265],[1518,657],[1480,755],[1420,841],[1352,888],[1290,841],[1228,755],[1190,640],[1190,265],[1218,155],[1280,87]]
];
const cabinGround = [[[485,150],[650,185],[800,300],[858,475],[858,1230],[800,1425],[680,1580],[500,1690],[320,1580],[195,1425],[140,1230],[140,475],[195,300],[350,185]]];
export function harborObstacles(room){
    if(room==='cabin')return [
        ...FURNITURE.filter(([i])=>i!==7).map(([,x,y,w,h])=>[x,y+10,w,h-10]),
        [425,215,155,285], // stairs: approached from their bottom landing
    ];
    return [...CRATES.map(([x,y,w=92,h=99])=>[x+3,y+12,w-6,h-12]),
        ...BARRELS.map(([x,y])=>[x+3,y+12,39,55]),
        ...LAMPS.map(([x,y])=>[x+43,y+60,17,20]),
        [1242,190,220,136],[1333,466,38,36],[1296,682,112,94],
        [1320,100,65,58] // wheel pedestal
    ];
}
export function harborCanWalk(x,y,room='deck'){
    const ground=room==='cabin'?cabinGround:deckGround,boxes=harborObstacles(room);
    return [[0,0],[-9,0],[9,0],[0,-5],[0,5]].every(([dx,dy])=>{
        const px=x+dx,py=y+dy;
        return ground.some(p=>pointInPolygon(px,py,p))&&!boxes.some(([a,b,w,h])=>px>=a&&px<=a+w&&py>=b&&py<=b+h);
    });
}
export function harborTargets(room){return [...HARBOR_NOTES,CHEST,CABIN_ENTRY,CABIN_EXIT].filter(t=>t.room===room);}
export function nearbyHarborTarget(player,room='deck'){
    let result=null,distance=Infinity;
    for(const target of harborTargets(room)){
        // A chest can be examined from any edge, not only from its bottom anchor.
        const box=target.interactionBox;
        const d=box?Math.hypot(Math.max(box[0]-player.x,0,player.x-box[0]-box[2]),Math.max(box[1]-player.y,0,player.y-box[1]-box[3])):Math.hypot(player.x-target.x,player.y-target.y);
        const range=target.id==='cabin-entry'?90:room==='cabin'?85:65;
        if(d<=range&&d<distance){result=target;distance=d;}
    }
    return result;
}
// A note already found can be reread from anywhere; everything else needs the
// player to walk up to it first.
export function canUseHarborTarget(state,target){
    if(state.notes?.includes(target.id))return true;
    return nearbyHarborTarget(state.player,state.harborRoom)?.id===target.id;
}
export function restoreHarbor(state){
    if(state.harborVersion!==1){state.harborRoom='deck';state.player={...HARBOR_START};state.harborVersion=1;}
    if(!['deck','cabin'].includes(state.harborRoom))state.harborRoom='deck';
    state.chestOpened=state.chestOpened===true||state.events.some(e=>e.type==='password-solved');
    if(!harborCanWalk(state.player.x,state.player.y,state.harborRoom))state.player=state.harborRoom==='cabin'?{x:500,y:570}:{...HARBOR_START};
}
export function changeHarborRoom(state){
    state.harborRoom=state.harborRoom==='cabin'?'deck':'cabin';
    state.player=state.harborRoom==='cabin'?{x:500,y:570}:{x:1385,y:354};
}
export function unlockHarborChest(state,password){
    if(password!==PASSWORD)return false;
    if(!state.chestOpened)state.events.push({type:'password-solved'});
    state.chestOpened=true;
    return true;
}
