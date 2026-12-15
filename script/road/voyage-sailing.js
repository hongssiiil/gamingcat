import { explorationLimit, explorationRoute } from './exploration.js';

// The helm: the lever sets the top speed; the ship moves only while the
// joystick is pushed (thrust), and stops as soon as it is released.
export const GEARS=Object.freeze([
    {label:'정지',speed:0},
    {label:'느리게',speed:.6},
    {label:'보통',speed:1},
    {label:'빠르게',speed:1.6},
]);
export const STEER_LIMIT=70;   // how far (map units) the ship may leave the course line
export const STEER_SPEED=150;  // map units per second while steering
const HAZARD_GAP=200,BEFORE_NODE=170,AFTER_NODE=180;
const OFFSETS=[0,-36,32,0,40,-30,-8,34];
const KINDS=['rock','drift','whirl'];
const RANGE={d:24,lateral:28};

// A gentle S-bend between two fixed ends, so the course never runs as a ruler line.
export function curvedCourse(start,end,index,samples=160){
    const bends=[[-62,26],[58,-30],[-48,34],[66,-22],[-56,28]][index%5];
    return Array.from({length:samples+1},(_,k)=>{
        const t=k/samples,ease=Math.sin(Math.PI*t);
        // The leg toward the storm winds more, so there is time to talk on the way.
        const extra=index===2?Math.sin(5*Math.PI*t)*Math.sin(Math.PI*t)*92:0;
        return [start[0]+(end[0]-start[0])*t,start[1]+(end[1]-start[1])*t+ease*bends[0]+Math.sin(2*Math.PI*t)*bends[1]+extra];
    });
}
// Small floating obstacles between the big encounters. They are placed
// deterministically along the course, away from every story obstacle.
export function voyageHazards(route){
    const stops=[0,...route.nodes.map(n=>n.distance)],list=[];let n=0;
    for(let i=1;i<stops.length;i++){
        const from=stops[i-1]+(i===1?150:AFTER_NODE),to=stops[i]-BEFORE_NODE;
        for(let d=from;d<=to;d+=HAZARD_GAP){list.push({id:n,distance:d,offset:OFFSETS[n%OFFSETS.length],kind:KINDS[n%KINDS.length]});n++;}
    }
    return list;
}
export function createHelm(){return {gear:2,thrust:0,lateral:0,stun:0,hit:new Set(),flash:0};}
// How far ahead the course line is drawn: nothing until the first star is
// chosen, then up to the next story obstacle (or the end once the way is open).
export function courseRevealTarget(state){
    if(!state.compassVoyage)return Infinity;
    if(!state.choices.length)return 0;
    const route=explorationRoute(state.completedPaths),limit=explorationLimit(state,route);
    return limit.node?limit.node.distance:route.total;
}
export function setGear(helm,gear){
    helm.gear=Math.max(1,Math.min(GEARS.length-1,gear));
    return helm.gear;
}
// Returns the hazard hit this frame, if any.
export function updateHelm(helm,state,steer,dt){
    helm.flash=Math.max(0,helm.flash-dt);
    if(helm.stun>0){helm.stun=Math.max(0,helm.stun-dt);return null;}
    // Held by the pirates the ship stays exactly where they met, on or off the course line.
    if(Number.isFinite(state.pirateCaughtAt)&&!state.completed.includes('battle'))return null;
    const limit=explorationLimit(state).distance,near=limit-state.mapDistance<90;
    // Close to a story obstacle the ship eases back onto the course line.
    if(near)helm.lateral*=Math.exp(-5*dt);
    else helm.lateral=Math.max(-STEER_LIMIT,Math.min(STEER_LIMIT,helm.lateral+steer*STEER_SPEED*dt));
    if(!helm.thrust||state.voyageResult)return null;
    for(const hazard of voyageHazards(explorationRoute(state.completedPaths))){
        if(helm.hit.has(hazard.id))continue;
        if(Math.abs(hazard.distance-state.mapDistance)<RANGE.d&&Math.abs(hazard.offset-helm.lateral)<RANGE.lateral){
            helm.hit.add(hazard.id);helm.stun=.8;helm.flash=.8;
            state.mapDistance=Math.max(0,state.mapDistance-34);
            return hazard;
        }
    }
    return null;
}
// Signed speed: forward when the stick is pushed right, astern when pushed left.
export function helmSpeed(helm){return helm.stun>0?0:GEARS[helm.gear].speed*helm.thrust;}
