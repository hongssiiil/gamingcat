import { explorationRoute, sampleExploration } from './exploration.js';
import { COMPASS_CHOICES } from './voyage-content.js';
import { makeCompletedPath } from './journey.js';
import { curvedCourse } from './voyage-sailing.js';

// Map geometry is independent of decisions. Never invent choices for unvisited scenes.
export function startCompassVoyage(state) {
    if(state.compassVoyage)return false;
    state.compassVoyage=true;state.stage='map';state.choices=[];state.completedPaths=[];
    for(let i=0;i<5;i++){
        const path=makeCompletedPath({}, {selected:1,label:['암초','코코넛 해적','폭풍우','항구','별섬'][i]},i,270);
        path.points=curvedCourse(path.points[0],[path.end.x,path.end.y],i);
        state.completedPaths.push(path);
    }
    state.mapDistance=0;state.mapFurthest=0;state.wake=[];state.supplies=3;state.voyageVisits=[];
    return true;
}
export function recordCompassChoice(state,id,selected) {
    const q=COMPASS_CHOICES.find(q=>q.id===id);
    if(!q||!Number.isInteger(selected)||!q.options[selected])return false;
    const index=COMPASS_CHOICES.indexOf(q),existing=state.choices.find(c=>c.compass===id);
    if(!existing&&state.choices.length!==index)return false;
    const record={scene:`fork-${index+1}`,compass:id,title:q.stars[selected],prompt:q.prompt,options:[...q.options],recommended:q.recommended,reason:q.reason,selected,label:q.options[selected],recordedAt:Date.now(),helpCount:state.events.filter(e=>e.type==='help').length};
    // Returning from a cancelled obstacle changes its decision, without duplicating a star.
    if(existing)state.choices[state.choices.indexOf(existing)]=record;else state.choices.push(record);
    if(id==='first')state.firstStar=q.stars[selected];
    if(id==='rescue'){
        state.supplies=selected===1?1:3;
        if(selected===0){
            state.voyageVisits.push('구조 항구');
            const path=state.completedPaths[2],start=path.points[0];
            state.completedPaths=state.completedPaths.map((p,i)=>i===2?{...path,points:[start,[start[0]+90,100],[start[0]+220,100],...path.points.filter(([x])=>x>start[0]+260)]}:p);
            state.rescuePort={x:start[0]+155,y:100};
        }
        state.events.push({type:'rescue-choice',choice:q.stars[selected],supplies:state.supplies,port:selected===0?'구조 항구':null});
    }
    return record;
}
export function finishVoyageBattle(state,result) {
    if(!state.compassVoyage||!['victory','escape','defeat'].includes(result)||state.voyageResult)return false;
    state.voyageResult=result;state.stage='map';
    if(!state.completed.includes('battle'))state.completed.push('battle');
    // A long runway: the ship sails on by itself through the battle-result talk,
    // and bringIslandNear() places the island once the talk is over.
    const route=explorationRoute(state.completedPaths),ship=sampleExploration(route,state.mapDistance);
    const end={x:ship.x+2600,y:ship.y};
    // The pirates may catch the ship on the leg before the last: its course then ends there, while its island stays in place.
    state.completedPaths=state.completedPaths.map((p,i)=>i===4?{...p,points:[...p.points.filter(([x])=>x<ship.x),[ship.x,ship.y],[end.x,end.y]],end,label:'별섬'}
        :i===3&&p.end.x>ship.x?{...p,points:[...p.points.filter(([x])=>x<ship.x),[ship.x,ship.y]]}:p);
    state.events.push({type:'voyage-battle-result',result});
    return true;
}
// The star island is set a given distance ahead of the ship, wherever the
// automatic sail after the battle has reached; the ship then glides up to it.
export const ISLAND_AHEAD=400;
export function bringIslandNear(state,ahead=ISLAND_AHEAD){
    if(!state.voyageResult)return false;
    const route=explorationRoute(state.completedPaths),ship=sampleExploration(route,state.mapDistance),end={x:ship.x+ahead,y:ship.y};
    const last=state.completedPaths.length-1;
    state.completedPaths=state.completedPaths.map((p,i)=>i===last?{...p,points:[...p.points.filter(([x])=>x<ship.x),[ship.x,ship.y],[end.x,end.y]],end}:p);
    return true;
}
