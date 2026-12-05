import { explorationRoute, sampleExploration, mapEncounter, explorationScale, cameraTarget, advanceRouteDistance, SAILING_SPEED, ENCOUNTER_DISTANCE } from './exploration.js';
import {createSurveyRhythm,advanceSurveyRhythm,pressSurveyNote,restoreSurveyRhythm,SURVEY_STEPS} from './reef-rhythm.js';

export const REEF_CHOICES = {
    north: { label:'북쪽 우회', reply:'알겠어. 돌아가는 데 시간이 더 걸리지만, 새 항로로 표시할게.' },
    channel: { label:'암초 퍼즐', reply:'파도 방향을 보고 안전한 순서를 찾아보자.' },
    survey: { label:'해류 타기', reply:'좋아. 해류를 타고 숨은 물길을 찾아보자.' },
};
// Node 3 is a storm instead of a reef; only the wording changes.
const STORM_LABELS = { channel:'폭풍우 퍼즐' };
export const REEF_RECOMMENDATIONS = {
    safety:{choice:'north',text:'앞쪽 암초가 넓으니 북쪽 정박지로 돌아가는 물길을 추천할게.'},
    speed:{choice:'channel',text:'파도가 거칠긴 하지만 암초 사이 물길로 바로 통과하는 게 가장 빨라.'},
    discovery:{choice:'survey',text:'암초 주변의 해류를 타면 숨겨진 물길을 찾을 수 있을 거야.'}
};
const STORM_RECOMMENDATIONS = {
    safety:'폭풍우가 거세니 북쪽 정박지로 돌아가는 물길을 추천할게.',
    speed:'바람이 거칠긴 하지만 폭풍우 한가운데를 바로 지나는 게 가장 빨라.',
    discovery:'폭풍우 가장자리의 해류를 타면 숨겨진 물길을 찾을 수 있을 거야.'
};
export const reefRecommendation=state=>{
    if(state.compassVoyage)return reefNodeId(state)===3?{choice:'channel',text:'파도가 잠잠해지는 틈이 보여. 그쪽으로 돌파해보자.'}:{choice:'north',text:'우회 물길이 과거 기록에서 확인했어. 시간이 걸리고 지루하겠지만, 이 길이 좋아보여.'};
    const criterion=REEF_RECOMMENDATIONS[state.voyageCriterion]?state.voyageCriterion:'safety';
    const recommendation=REEF_RECOMMENDATIONS[criterion];
    return reefNodeId(state)===3?{...recommendation,text:STORM_RECOMMENDATIONS[criterion]}:recommendation;
};
// Korean object particle: 을 after a final consonant, 를 after a vowel.
export const objectParticle=word=>{const code=word.charCodeAt(word.length-1)-0xac00;return code>=0&&code<11172&&code%28?'을':'를';};
// Tini's line once the chosen way through is underway or solved.
export function reefSolvedLine(state,choice=state.reef?.choice){
    const title=reefTitle(state);
    if(state.compassVoyage)return choice==='north'&&reefNodeId(state)===3?'배를 정비했어. 이제 항구로 가자.':`${reefChoiceLabel(state,choice)} 항로를 지났어.`;
    if(choice==='north')return `북쪽 우회로 ${title}${objectParticle(title)} 해결했어!`;
    const label=reefChoiceLabel(state,choice);
    return label?`${label}${objectParticle(label)} 해결했어!`:'';
}
export const REEF_ZOOM_SECONDS=.7;
export const REEF_PIN_REACH=34;
export const REEF_ROCKS=[[-27,-32,19,27],[3,-45,23,31],[-2,53,24,25],[40,48,16,22]];
export const reefNodeId=state=>state.reef?.nodeId===3?3:1;
export const reefKind=state=>reefNodeId(state)===3?'climb':'pond';
export const reefTitle=state=>reefNodeId(state)===3?'폭풍우':'암초 해협';
export const reefChoiceLabel=(state,choice)=>state.compassVoyage?(reefNodeId(state)===3?{north:'정박',channel:'돌파 퍼즐',survey:'해류 타기'}:{north:'우회',channel:'암초 퍼즐',survey:'해류 타기'})[choice]:(reefNodeId(state)===3&&STORM_LABELS[choice])||REEF_CHOICES[choice]?.label;
const markerIndices={north:2,channel:1,survey:2};
const phases=['zoom','choice','survey','channel','sailing','zoomOut','complete'];
const initialReef=()=>({phase:'choice',choice:null,progress:0,inspected:[],surveySolved:false});

export function enterReef(state){
    const at=mapEncounter(state);
    if(state.stage!=='map'||!['pond','climb'].includes(at?.id))return false;
    if(state.reef?.phase==='complete'){
        state.reefRoutes??=[];
        if(!state.reefRoutes.some(r=>(r.nodeId??1)===reefNodeId(state)))state.reefRoutes.push(state.reef);
    }
    state.reef={...initialReef(),nodeId:at.at,phase:'zoom',zoomProgress:0};state.stage='reef';
    resetReefBoat(state);return true;
}
export function selectReef(state,choice){
    if(state.stage!=='reef'||state.reef?.phase!=='choice'||!Object.hasOwn(REEF_CHOICES,choice))return false;
    if(choice==='survey'&&state.reef.surveySolved)return false;
    if(!state.reef.boat||!state.reef.trail?.length)resetReefBoat(state);
    Object.assign(state.reef,{choice,progress:0,phase:choice==='north'||(choice==='channel'&&state.reef.surveySolved)?'sailing':choice});
    if(choice==='survey'){
        state.reef.rhythm=createSurveyRhythm();
        state.reef.surveyPath=reefSurveyPath(reefGeometry(state),state.reef.boat);
    }
    const recommended=reefRecommendation(state).choice;
    state.events.push({type:'reef-choice',nodeId:reefNodeId(state),choice,criterion:state.voyageCriterion,recommended,followedRecommendation:choice===recommended,
        route:(state.reef.trail??[]).map(p=>[...p]),planned:state.choices[3]?.label??state.choices[0]?.label??''});
    return true;
}
export function playReefNote(state,direction){
    if(state.stage!=='reef'||state.reef?.phase!=='survey')return null;
    const result=pressSurveyNote(state.reef.rhythm,direction);
    if(result==='miss')state.reef.retryFrom=state.reef.rhythm.reveal;
    return result;
}
export function returnToReef(state){
    if(!state.reef||state.reef.phase==='complete')return false;
    state.stage='reef';state.reef.phase='choice';state.reef.choice=null;state.reef.progress=0;state.reef.zoomProgress=1;resetReefBoat(state);return true;
}
export function sailReefChannel(state){
    if(!state.completed.includes(reefKind(state)))return false;
    state.reef??=initialReef();
    Object.assign(state.reef,{choice:'channel',phase:'sailing',progress:0});state.stage='reef';return true;
}

// Keep the original player-drawn points immutable. Alternative paths share the
// same entry/exit and use the original map's distance for subsequent encounters.
export function reefGeometry(state,passage=state.reef){
    const route=explorationRoute(state.completedPaths),node=route.nodes[(passage?.nodeId??1)-1];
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
export function reefMarkers(g){
    // Pins sit in open water; the same positions drive rendering and arrival.
    return [
        {choice:'north',x:g.north[2][0],y:g.anchorage[1]-26},
        // The puzzle pin sits in the gap between the reef rocks, well clear of
        // the ship's starting point, so the three choices read as separate places.
        {choice:'channel',x:g.node.x+8,y:g.node.y-14},
        {choice:'survey',x:g.node.x-28,y:g.node.y+100}
    ];
}
export const reefChoiceMarkers=(state,g=reefGeometry(state))=>reefMarkers(g).filter(p=>p.choice!=='survey'||!state.reef?.surveySolved);
export function reefSurveyPath(g,origin=g.entry){
    const start=[origin.x,origin.y],middle=[g.node.x+6,g.node.y],end=[g.exit.x,g.exit.y];
    const curves=[
        [start,[origin.x+32,origin.y-38],[g.node.x-24,g.node.y+36],middle],
        [middle,[g.node.x+32,g.node.y-36],[g.exit.x-28,g.exit.y+30],end]
    ];
    const points=[start];
    for(const [a,b,c,d] of curves)for(let i=1;i<=24;i++){
        const t=i/24;points.push(a.map((v,k)=>(1-t)**3*v+3*(1-t)**2*t*b[k]+3*(1-t)*t*t*c[k]+t**3*d[k]));
    }
    return points;
}
function resetReefBoat(state){
    const g=reefGeometry(state);if(!g)return;
    state.reef.boat={x:g.entry.x,y:g.entry.y,angle:0};state.reef.trail=[[g.entry.x,g.entry.y]];
    state.reef.guideOrigin={x:g.entry.x,y:g.entry.y};
}
export function reefCamera(state,width,cameraX,progress=state.reef?.zoomProgress??1){
    const g=reefGeometry(state),all=[...g.north,...g.channel,...g.survey,...reefMarkers(g).map(p=>[p.x,p.y])];
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
    const minX=Math.min(...xs)-32,maxX=Math.max(...xs)+32,minY=Math.min(...ys)-28,maxY=Math.max(...ys)+32;
    const sx=(width-160)/(maxX-minX),sy=(width<600?150:236)/(maxY-minY),base=explorationScale(width);
    if(state.reef?.phase==='zoomOut')cameraX=reefReturnCameraX(state,width);
    const t=Math.max(0,Math.min(1,progress)),ease=t*t*(3-2*t);
    const mix=(a,b)=>a+(b-a)*ease;
    return {sx:mix(base,sx),sy:mix(.5,sy),tx:mix(48-cameraX*base,80-minX*sx),ty:mix(135,108-minY*sy)};
}
export function reefReturnCameraX(state,width=800){
    const g=reefGeometry(state),point=sampleReefPath(reefSailingPath(state,g),reefSailingStop(state,g));
    return cameraTarget(explorationRoute(state.completedPaths),point,width);
}
export function moveReefBoat(state,dx,dy,dt,width=800){
    const reef=state.reef;if(state.stage!=='reef'||!reef||!Number.isFinite(dt)||dt<=0)return null;
    dt=Math.min(dt,.05);
    if(reef.phase==='zoom'){
        reef.zoomProgress=Math.min(1,(reef.zoomProgress??0)+dt/REEF_ZOOM_SECONDS);
        if(reef.zoomProgress>=1-1e-9){reef.zoomProgress=1;reef.phase='choice';}return null;
    }
    if(reef.phase!=='choice'||!Number.isFinite(dx)||!Number.isFinite(dy)||(!dx&&!dy))return null;
    if(!reef.boat)resetReefBoat(state);
    const g=reefGeometry(state),camera=reefCamera(state,width,0,1),length=Math.hypot(dx,dy),speed=SAILING_SPEED;
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    reef.boat.x=clamp(reef.boat.x+dx/length*speed*dt/camera.sx,(48-camera.tx)/camera.sx,(width-48-camera.tx)/camera.sx);
    reef.boat.y=clamp(reef.boat.y+dy/length*speed*dt/camera.sy,(96-camera.ty)/camera.sy,((width<600?275:345)-camera.ty)/camera.sy);
    reef.boat.angle=Math.atan2(dy,dx);
    const last=reef.trail.at(-1);
    if(Math.hypot((reef.boat.x-last[0])*camera.sx,(reef.boat.y-last[1])*camera.sy)>=4)reef.trail.push([reef.boat.x,reef.boat.y]);
    if(reef.trail.length>12000)reef.trail=reef.trail.filter((_,i)=>i===0||i===reef.trail.length-1||i%2===0);
    // Arriving near a pin is enough to choose it; no need to land exactly on it.
    const marker=reefChoiceMarkers(state,g).find(p=>Math.hypot((p.x-reef.boat.x)*camera.sx,(p.y-reef.boat.y)*camera.sy)<REEF_PIN_REACH);
    if(!marker)return null;
    // Select within reach without snapping the ship to the pin.
    reef.trail.push([reef.boat.x,reef.boat.y]);
    return marker.choice;
}
function roundSailingCorners(points){
    const result=[points[0]];
    for(let i=1;i<points.length-1;i++){
        const a=points[i-1],b=points[i],c=points[i+1],before=Math.hypot(b[0]-a[0],b[1]-a[1]),after=Math.hypot(c[0]-b[0],c[1]-b[1]);
        const radius=Math.min(24,before/3,after/3);
        if(radius<.001){result.push(b);continue;}
        const entry=b.map((v,k)=>v+(a[k]-v)*radius/before),exit=b.map((v,k)=>v+(c[k]-v)*radius/after);
        result.push(entry);
        for(let step=1;step<=8;step++){
            const t=step/8;result.push(b.map((v,k)=>(1-t)**2*entry[k]+2*(1-t)*t*v+t*t*exit[k]));
        }
    }
    result.push(points.at(-1));return result;
}
export function reefSailingPath(state,geometry=reefGeometry(state)){
    if(state.reef.choice==='survey'&&state.reef.surveyPath)return [...state.reef.trail,...state.reef.surveyPath.slice(1)];
    const reef=state.reef,discovered=reef.choice==='channel'&&reef.surveySolved,path=discovered?reefSurveyPath(geometry):geometry[reef.choice];
    if(!reef.trail||reef.trail.length<=1)return path;
    const marker=reefMarkers(geometry).find(p=>p.choice===reef.choice);
    const continuation=[reef.trail.at(-1),[marker.x,marker.y],...(discovered?path.filter(p=>p[0]>marker.x):path.slice(markerIndices[reef.choice]+1))];
    // Keep the anchorage exact; round the moving portions on both sides of it.
    const anchor=continuation.findIndex(p=>p[0]===geometry.anchorage[0]&&p[1]===geometry.anchorage[1]);
    const smooth=anchor>0?[...roundSailingCorners(continuation.slice(0,anchor+1)),...roundSailingCorners(continuation.slice(anchor)).slice(1)]:roundSailingCorners(continuation);
    return [...reef.trail,...smooth.slice(1)];
}
function measuredPath(points){
    let distance=0;
    return points.map(([x,y],i)=>{if(i)distance+=Math.hypot(x-points[i-1][0],y-points[i-1][1]);return {x,y,distance};});
}
const mapRoutes=new WeakMap();
export function completedReefs(state){
    return [...(state.reefRoutes??[]),...(state.reef?.phase==='complete'?[state.reef]:[])];
}
export function sailingMapRoute(state){
    const route=explorationRoute(state.completedPaths),passages=completedReefs(state);
    if(!passages.length)return route;
    const cached=mapRoutes.get(state);
    if(cached?.source===route&&cached.passages.length===passages.length&&passages.every((p,i)=>p===cached.passages[i]))return cached.route;
    let points=route.points;
    for(const reef of passages){
        const view={...state,reef},g=reefGeometry(view),path=measuredPath(reefSailingPath(view,g)),total=path.at(-1).distance;
        const stop=reefStopFraction(g,reef.choice),actualStop=reefSailingStop(view,g);
        const actual=path.map(p=>{
            const t=p.distance/total,canonical=t<=actualStop?t/(actualStop||1)*stop:stop+(t-actualStop)/(1-actualStop)*(1-stop);
            return {...p,distance:g.from+(g.to-g.from)*canonical};
        });
        points=[...points.filter(p=>p.distance<g.from),...actual,...points.filter(p=>p.distance>g.to)];
    }
    const result={...route,points};mapRoutes.set(state,{source:route,passages,route:result});return result;
}
export function sailingMapDistance(state,direction,dt,width=800){
    return advanceRouteDistance(sailingMapRoute(state).points,state.mapDistance,Math.sign(direction)*Math.max(0,dt)*SAILING_SPEED,explorationScale(width),.5);
}
export function reefSailingStop(state,geometry=reefGeometry(state)){
    if(state.reef.choice!=='north')return 1;
    const path=reefSailingPath(state,geometry),end=path.findIndex(p=>p[0]===geometry.anchorage[0]&&p[1]===geometry.anchorage[1]);
    const length=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    return length(path.slice(0,end+1))/length(path);
}
export function reefSailingProgress(state,geometry=reefGeometry(state)){
    const path=reefSailingPath(state,geometry),length=points=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p[0]-points[i][0],p[1]-points[i][1]),0);
    const start=state.reef.trail?.length>1?length(state.reef.trail)/length(path):0;
    return start+(reefSailingStop(state,geometry)-start)*state.reef.progress;
}
export function reefMapPoint(state,distance){
    if(!completedReefs(state).some(p=>{const g=reefGeometry(state,p);return distance>=g.from&&distance<=g.to;}))return null;
    return sampleExploration(sailingMapRoute(state),distance);
}
export function reefMapProgress(state,distance,g=reefGeometry(state)){
    const canonical=Math.min(1,Math.max(0,(distance-g.from)/(g.to-g.from))),stop=reefStopFraction(g,state.reef.choice),actualStop=reefSailingStop(state,g);
    return canonical<=stop?canonical/stop*actualStop:actualStop+(canonical-stop)/(1-stop)*(1-actualStop);
}
export function advanceReef(state,dt,width=800){
    const reef=state.reef;
    if(state.stage==='reef'&&reef?.phase==='survey'){
        if(!Number.isFinite(dt)||dt<=0)return false;
        dt=Math.min(.05,dt);
        const rhythm=reef.rhythm,before=rhythm.reveal,status=rhythm.status;
        const cleared=advanceSurveyRhythm(rhythm,dt);
        reef.surveyPath??=reefSurveyPath(reefGeometry(state),reef.boat);
        if(rhythm.status==='retry'){
            if(status!=='retry')reef.retryFrom=before;
            const t=rhythm.wait;rhythm.reveal=(reef.retryFrom??before)*t*t*(3-2*t);
        }else if(status==='retry')rhythm.reveal=0;
        else{
            const path=measuredPath(reef.surveyPath),total=path.at(-1).distance,camera=reefCamera(state,width,0,1);
            const travelled=advanceRouteDistance(path,before/SURVEY_STEPS*total,SAILING_SPEED*dt,camera.sx,camera.sy);
            rhythm.reveal=Math.min(rhythm.hits,travelled/total*SURVEY_STEPS);
        }
        reef.boat=sampleReefPath(reef.surveyPath,rhythm.reveal/SURVEY_STEPS);
        if(cleared&&rhythm.reveal>=SURVEY_STEPS-1e-8){
            rhythm.reveal=SURVEY_STEPS;reef.surveySolved=true;reef.phase='zoomOut';reef.progress=1;reef.zoomProgress=1;
            reef.boat=sampleReefPath(reef.surveyPath,1);
            state.events.push({type:'reef-survey-complete',nodeId:reefNodeId(state),notes:SURVEY_STEPS,attempts:rhythm.attempt});
        }
        return false;
    }
    if(state.stage!=='reef'||!['sailing','zoomOut'].includes(reef?.phase)||!Number.isFinite(dt)||dt<=0)return false;
    const geometry=reefGeometry(state);
    if(!geometry)return false;
    if(reef.phase==='sailing'){
        const path=measuredPath(reefSailingPath(state,geometry)),total=path.at(-1).distance,camera=reefCamera(state,width,0,1);
        const current=reefSailingProgress(state,geometry)*total,stop=reefSailingStop(state,geometry)*total;
        const start=reef.trail?.length>1?measuredPath(reef.trail).at(-1).distance:0;
        const distance=Math.min(stop,advanceRouteDistance(path,current,SAILING_SPEED*Math.min(.1,dt),camera.sx,camera.sy));
        reef.progress=stop>start?Math.min(1,(distance-start)/(stop-start)):1;
        reef.boat=sampleReefPath(reefSailingPath(state,geometry),distance/total);
        if(reef.progress>=1-1e-9){reef.progress=1;reef.phase='zoomOut';reef.zoomProgress=1;}
        return false;
    }
    reef.zoomProgress=Math.max(0,reef.zoomProgress-Math.min(.1,dt)/REEF_ZOOM_SECONDS);
    if(reef.zoomProgress>1e-9)return false;
    reef.zoomProgress=0;
    reef.phase='complete';
    if(!state.completed.includes(reefKind(state)))state.completed.push(reefKind(state));
    state.mapDistance=geometry.from+(geometry.to-geometry.from)*reefStopFraction(geometry,reef.choice);
    state.mapFurthest=Math.max(state.mapFurthest,state.mapDistance);state.stage='map';
    const actual=reefSailingPath(state,geometry),anchor=actual.findIndex(p=>p[0]===geometry.anchorage[0]&&p[1]===geometry.anchorage[1]);
    state.events.push({type:'reef-complete',nodeId:reefNodeId(state),choice:reef.choice,criterion:state.voyageCriterion,recommended:reefRecommendation(state).choice,
        followedRecommendation:reef.choice===reefRecommendation(state).choice,planned:state.choices[3]?.label??state.choices[0]?.label??'',
        label:reefChoiceLabel(state,reef.choice),route:(reef.choice==='north'?actual.slice(0,anchor+1):actual).map(p=>[...p]),surveySolved:reef.surveySolved});
    return true;
}
export function restoreReef(state,history=true){
    if(history){
        state.reefRoutes=(Array.isArray(state.reefRoutes)?state.reefRoutes:[]).slice(0,2).flatMap(saved=>{
            if(!saved||saved.phase!=='complete')return [];
            const view={...state,stage:'map',reef:saved,completed:[...state.completed]};restoreReef(view,false);
            return view.reef?.phase==='complete'?[view.reef]:[];
        });
    }
    const reef=state.reef;
    if(!reef){state.reef=null;if(state.stage==='reef'){state.reef=initialReef();}return;}
    if(!phases.includes(reef.phase)||!Number.isFinite(reef.progress)||reef.progress<0||reef.progress>1||
        (!['choice','zoom'].includes(reef.phase)&&!Object.hasOwn(REEF_CHOICES,reef.choice))||
        (reef.phase==='survey'&&reef.choice!=='survey')||(reef.phase==='channel'&&reef.choice!=='channel')||
        (reef.choice==='survey'&&['sailing','zoomOut','complete'].includes(reef.phase)&&reef.surveySolved!==true)){
        state.reef=initialReef();return;
    }
    reef.inspected=Array.isArray(reef.inspected)?[...new Set(reef.inspected.filter(i=>Number.isInteger(i)&&i>=0&&i<3))]:[];
    reef.surveySolved=reef.surveySolved===true;
    reef.nodeId=reef.nodeId===3?3:1;
    if(reef.phase==='survey')reef.rhythm=restoreSurveyRhythm(reef.rhythm);
    reef.zoomProgress=['zoom','zoomOut'].includes(reef.phase)&&Number.isFinite(reef.zoomProgress)?Math.max(0,Math.min(1,reef.zoomProgress)):reef.phase==='complete'?0:1;
    if(!reef.boat||!['x','y','angle'].every(k=>Number.isFinite(reef.boat[k]))||!Array.isArray(reef.trail)||!reef.trail.length||reef.trail.length>20000||reef.trail.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)))resetReefBoat(state);
    if(!reef.guideOrigin||!['x','y'].every(k=>Number.isFinite(reef.guideOrigin[k])))reef.guideOrigin={x:reefGeometry(state).entry.x,y:reefGeometry(state).entry.y};
    if(reef.surveyPath&&(!Array.isArray(reef.surveyPath)||reef.surveyPath.length<2||reef.surveyPath.length>100||reef.surveyPath.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))))delete reef.surveyPath;
    if(reef.phase==='survey'&&!reef.surveyPath){reef.surveyPath=reefSurveyPath(reefGeometry(state),reef.boat);reef.rhythm=createSurveyRhythm();}
    if(reef.phase==='complete'&&!state.completed.includes(reefKind(state)))state.completed.push(reefKind(state));
    if(state.stage==='reef'&&reef.phase==='complete')state.stage='map';
    // A persisted grid puzzle resumes through the existing pond board loader.
    if(state.stage==='reef'&&reef.phase==='channel')state.stage=reefKind(state);
}
