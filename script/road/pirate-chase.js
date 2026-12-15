import { explorationLimit, explorationRoute, explorationScale, sampleExploration, SAILING_SPEED } from './exploration.js';

// After the storm the pirates' ship sails onto the chart from beyond its upper left edge,
// passes north of the course, then swings toward the player and closes in little by little.
// It heads for the player's ship itself, never for a spot behind it, so stopping or turning
// back always lets it catch up, while sailing on in any gear reaches the island first.

// Its own pace, as a share of the player's middle gear. This is how fast it closes on a ship
// that has stopped; behind a moving ship it keeps up (see FOLLOW_*).
export const PIRATE_SPEED=.45;
// Map units: where it appears, measured from the player's ship (just outside the chart).
const APPEAR_BEHIND=510,APPEAR_NORTH=170,APPEAR_AFTER_STORM=90;
// Seconds until it has noticed the player, and how long it then takes to turn fully toward them.
export const NOTICE=1.4;const TURN=2.6,PASS_NORTH=120;
// Touching the pirates does not start the talk in the first moments of the chase.
export const CATCH_GRACE=2.6;
// Screen pixels on an 800 wide chart: the distance it keeps behind a moving ship, shrinking on
// the way to the island, and how strongly it makes up for falling further back. On a narrow
// chart the course is shorter on screen, so these distances and its own pace shrink as well.
const FOLLOW_FAR=150,FOLLOW_NEAR=80,FOLLOW_GAIN=2;
// Screen pixels per second (and per second squared). Speed never jumps: every change is gradual.
const ENTER_SPEED=90,CLOSE_SPEED=95,ALONGSIDE_SPEED=70,ACCELERATE=130,SLOW_DOWN=170;
// Screen pixels. Only a real collision counts as being caught; near misses let the player
// sail on to the island, where the pirates then draw up alongside without covering the ship.
const CATCH_X=24,CATCH_Y=12,BESIDE_X=66,BESIDE_Y=40,MAP_SY=.5;
// The talk waits for the pirates to draw up, but never longer than this.
const ALONGSIDE_WAIT=5;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

// A small islet on the last leg, north of the course.
export function pirateAnchor(state){
    const route=explorationRoute(state.completedPaths),a=route.nodes[3],b=route.nodes[4];
    if(!a||!b||state.completed.includes('battle'))return null;
    const distance=a.distance+(b.distance-a.distance)*.3,p=sampleExploration(route,distance);
    return {distance,x:p.x+40,y:Math.max(40,p.y-95)};
}
// Where the player has to be, once the storm is behind them, for the pirates to turn up.
export function pirateChaseStart(state){
    const storm=explorationRoute(state.completedPaths).nodes[2];
    return storm&&state.completed.includes('climb')&&pirateAnchor(state)?storm.distance+APPEAR_AFTER_STORM:null;
}
export function pirateEncounterReached(state){
    return Number.isFinite(state.pirateCaughtAt)&&!state.completed.includes('battle');
}
// True once the pirates lie beside the stopped ship, so the talk can begin.
export function pirateAlongside(state){
    return pirateEncounterReached(state)&&(!state.pirateShip||Boolean(state.pirateShip.beside));
}
// One frame of the chase. Returns 'caught' or 'island' on the frame it ends; from then
// on explorationLimit holds the ship there while the pirates draw up alongside.
export function updatePirateChase(state,dt,{lateral=0,width=800}={}){
    if(!state.pirateChasing||!pirateAnchor(state))return null;
    const route=explorationRoute(state.completedPaths),sx=explorationScale(width),ease=Math.sqrt(sx/explorationScale(800));
    const reached=pirateEncounterReached(state);
    let ship=sampleExploration(route,state.mapDistance);
    const p=state.pirateShip??={x:ship.x-APPEAR_BEHIND,y:Math.max(40,ship.y-APPEAR_NORTH),time:0};
    p.from??=state.mapDistance;p.speed??=ENTER_SPEED;
    // There is no escaping back past the place where they turned up.
    if(!reached&&state.mapDistance<p.from){state.mapDistance=p.from;ship=sampleExploration(route,p.from);}
    const sailed=dt>0&&Number.isFinite(p.shipX)?Math.abs(ship.x-p.shipX)*sx/dt:0;p.shipX=ship.x;
    p.time+=dt;
    const turned=clamp((p.time-NOTICE)/TURN,0,1),dx=(ship.x-p.x)*sx;
    // It passes north of the player at first; the nearer it is, the more directly it comes.
    const north=reached?0:PASS_NORTH*(1-turned*turned*(3-2*turned))*clamp(Math.abs(dx)/120,0,1);
    const shipY=ship.y+lateral,dy=(shipY-north-p.y)*MAP_SY,far=Math.hypot(dx,dy);
    const gap=reached?Math.hypot(dx/BESIDE_X,dy/BESIDE_Y):Math.hypot(dx/CATCH_X,dy/CATCH_Y),left=gap>1?far*(1-1/gap):0;
    const limit=explorationLimit(state,route).distance;
    let wanted;
    if(reached)wanted=Math.min(ALONGSIDE_SPEED,12+left*1.1);
    else{
        const along=clamp((state.mapDistance-p.from)/(limit-p.from||1),0,1),follow=(FOLLOW_FAR+(FOLLOW_NEAR-FOLLOW_FAR)*along)*ease;
        const own=SAILING_SPEED*PIRATE_SPEED*ease;
        wanted=clamp(own+FOLLOW_GAIN*(far-follow),own,Math.max(CLOSE_SPEED,sailed+35));
    }
    p.speed=clamp(wanted,p.speed-SLOW_DOWN*dt,p.speed+ACCELERATE*dt);
    if(gap>1){
        const step=Math.min(p.speed*dt,left)/far;
        p.x+=dx*step/sx;p.y+=dy*step/MAP_SY;
    }
    if(reached){
        // After a collision it is already close enough: both ships stay right where they touched.
        p.waited=(p.waited??0)+dt;
        if(gap<1.04||p.waited>=ALONGSIDE_WAIT)p.beside=true;
        return null;
    }
    const island=state.mapDistance>=limit-.1;
    // Measured again after moving, with a hair of slack for rounding.
    const met=Math.hypot((ship.x-p.x)*sx/CATCH_X,(shipY-p.y)*MAP_SY/CATCH_Y)<=1.001;
    if(!island&&!(met&&p.time>=CATCH_GRACE))return null;
    state.pirateCaughtAt=state.mapDistance;
    return island?'island':'caught';
}
