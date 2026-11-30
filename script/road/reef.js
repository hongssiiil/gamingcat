import { explorationRoute, sampleExploration, mapEncounter, ENCOUNTER_DISTANCE } from './exploration.js';

export const REEF_CHOICES = {
    north: { label:'북쪽으로 돌아간다', reply:'알겠어. 돌아가는 데 시간이 더 걸리지만, 새 항로로 표시할게.', seconds:8 },
    channel: { label:'암초 사이를 통과한다', reply:'파도 방향을 보고 안전한 순서를 찾아보자.', seconds:4.5 },
    survey: { label:'주변을 먼저 살핀다', reply:'좋아. 물살이 흐르는 방향을 살펴보자.', seconds:5.5 },
};
export const SURVEY_MARKS = ['↑','→','↓'];
const phases=['choice','survey','channel','sailing','complete'];
const initialReef=()=>({phase:'choice',choice:null,progress:0,inspected:[],surveySolved:false});

export function enterReef(state){
    if(state.stage!=='map'||mapEncounter(state)?.id!=='pond')return false;
    state.reef??=initialReef();state.reef.phase='choice';state.stage='reef';return true;
}
export function selectReef(state,choice){
    if(state.stage!=='reef'||state.reef?.phase!=='choice'||!Object.hasOwn(REEF_CHOICES,choice))return false;
    Object.assign(state.reef,{choice,progress:0,phase:choice==='north'?'sailing':choice});
    state.events.push({type:'reef-choice',choice,planned:state.choices[3]?.label??state.choices[0]?.label??''});
    return true;
}
export function inspectReefMark(state,index){
    if(state.stage!=='reef'||state.reef?.phase!=='survey'||!Number.isInteger(index)||!SURVEY_MARKS[index])return false;
    if(!state.reef.inspected.includes(index))state.reef.inspected.push(index);
    if(SURVEY_MARKS[index]!=='→')return false;
    state.reef.surveySolved=true;state.reef.phase='sailing';state.reef.progress=0;return true;
}
export function returnToReef(state){
    if(!state.reef||state.reef.phase==='complete')return false;
    state.stage='reef';state.reef.phase='choice';state.reef.choice=null;state.reef.progress=0;return true;
}
export function sailReefChannel(state){
    if(!state.completed.includes('pond'))return false;
    state.reef??=initialReef();
    Object.assign(state.reef,{choice:'channel',phase:'sailing',progress:0});state.stage='reef';return true;
}

// Keep the original player-drawn points immutable. Alternative paths share the
// same entry/exit and use the original map's distance for subsequent encounters.
export function reefGeometry(state){
    const route=explorationRoute(state.completedPaths),node=route.nodes[0];
    if(!node)return null;
    const from=Math.max(0,node.distance-ENCOUNTER_DISTANCE),to=Math.min(route.total,node.distance+105);
    const entry=sampleExploration(route,from),exit=sampleExploration(route,to),northY=Math.min(entry.y,node.y,exit.y)-145;
    const start=[entry.x,entry.y],end=[exit.x,exit.y],anchorage=[node.x,northY];
    const planned=[start,...route.points.filter(p=>p.distance>from&&p.distance<to).map(p=>[p.x,p.y]),end];
    return {from,to,node,entry,exit,planned,anchorage,
        north:[start,[entry.x-24,entry.y-72],[entry.x-10,northY],anchorage,[exit.x+20,northY+20],[exit.x+28,exit.y-40],end],
        channel:[start,[node.x-38,node.y+22],[node.x-12,node.y-13],[node.x+15,node.y+20],[node.x+47,node.y-12],end],
        survey:[start,[node.x-54,node.y+74],[node.x-12,node.y+68],[node.x+24,node.y+43],[node.x+52,node.y+30],end],
        surveySite:[node.x-54,node.y+74]};
}
export function sampleReefPath(points,progress){
    const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
    let remaining=lengths.reduce((a,b)=>a+b,0)*Math.max(0,Math.min(1,progress));
    for(let i=0;i<lengths.length;i++){
        if(remaining<=lengths[i]||i===lengths.length-1){
            const a=points[i],b=points[i+1],t=lengths[i]?Math.min(1,remaining/lengths[i]):1;
            return {x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
        }
        remaining-=lengths[i];
    }
    return {x:points[0][0],y:points[0][1],angle:0};
}
export function reefStopFraction(geometry,choice){
    if(choice!=='north')return 1;
    const path=geometry.north,lengths=path.slice(1).map((p,i)=>Math.hypot(p[0]-path[i][0],p[1]-path[i][1]));
    return lengths.slice(0,3).reduce((a,b)=>a+b,0)/lengths.reduce((a,b)=>a+b,0);
}
export function reefMapPoint(state,distance){
    const geometry=state.reef?.phase==='complete'&&reefGeometry(state);
    if(!geometry||distance<geometry.from||distance>geometry.to)return null;
    return sampleReefPath(geometry[state.reef.choice],(distance-geometry.from)/(geometry.to-geometry.from));
}
export function advanceReef(state,dt){
    const reef=state.reef;
    if(state.stage!=='reef'||reef?.phase!=='sailing'||!Number.isFinite(dt)||dt<=0)return false;
    reef.progress=Math.min(1,reef.progress+Math.min(.1,dt)/REEF_CHOICES[reef.choice].seconds);
    if(reef.progress<1)return false;
    const geometry=reefGeometry(state);
    if(!geometry)return false;
    reef.phase='complete';
    if(!state.completed.includes('pond'))state.completed.push('pond');
    state.mapDistance=geometry.from+(geometry.to-geometry.from)*reefStopFraction(geometry,reef.choice);
    state.mapFurthest=Math.max(state.mapFurthest,state.mapDistance);state.stage='map';
    state.events.push({type:'reef-complete',choice:reef.choice,planned:state.choices[3]?.label??state.choices[0]?.label??'',
        label:REEF_CHOICES[reef.choice].label,route:(reef.choice==='north'?geometry.north.slice(0,4):geometry[reef.choice]).map(p=>[...p]),surveySolved:reef.surveySolved});
    return true;
}
export function restoreReef(state){
    const reef=state.reef;
    if(!reef){state.reef=null;if(state.stage==='reef'){state.reef=initialReef();}return;}
    if(!phases.includes(reef.phase)||!Number.isFinite(reef.progress)||reef.progress<0||reef.progress>1||
        (reef.phase!=='choice'&&!Object.hasOwn(REEF_CHOICES,reef.choice))||
        (reef.phase==='survey'&&reef.choice!=='survey')||(reef.phase==='channel'&&reef.choice!=='channel')||
        (reef.choice==='survey'&&['sailing','complete'].includes(reef.phase)&&reef.surveySolved!==true)){
        state.reef=initialReef();return;
    }
    reef.inspected=Array.isArray(reef.inspected)?[...new Set(reef.inspected.filter(i=>Number.isInteger(i)&&i>=0&&i<3))]:[];
    reef.surveySolved=reef.surveySolved===true;
    if(reef.phase==='complete'&&!state.completed.includes('pond'))state.completed.push('pond');
    if(state.stage==='reef'&&reef.phase==='complete')state.stage='map';
    // A persisted grid puzzle resumes through the existing pond board loader.
    if(state.stage==='reef'&&reef.phase==='channel')state.stage='pond';
}
