import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,choose,advanceMap,restoreState,solvePuzzle,pressPondStone,pressClimbStone} from './model.js';
import {createExplorationMotion,mapEncounter,sampleExploration,explorationScale,SAILING_SPEED} from './exploration.js';
import {openNodePuzzle,completeNodePuzzle,cancelNodePuzzle} from './puzzle-flow.js';
import {enterReef,selectReef,playReefNote,returnToReef,sailReefChannel,advanceReef,reefGeometry,reefMapPoint,moveReefBoat,reefRecommendation,reefMarkers,reefChoiceMarkers,reefSurveyPath,reefCamera,reefSailingPath,reefSailingProgress,sampleReefPath,reefReturnCameraX,sailingMapRoute} from './reef.js';
import {surveyNotes,noteTime} from './reef-rhythm.js';
// Notes are random per round: read them from the rhythm, and pick a wrong one when needed.
const wrong=(state,i)=>['up','right','down','left'].find(d=>d!==surveyNotes(state.reef.rhythm)[i]);
function encounter(lane=1,zoom=false){
    const state=freshState();state.stage='fork';state.voyageCriterion='safety';
    for(let i=0;i<5;i++){state.fork.lane=lane;state.fork.progress=1;choose(state);}
    state.stage='map';advanceMap(state,1,100);assert(enterReef(state));
    if(!zoom)for(let i=0;i<15;i++)moveReefBoat(state,0,0,.05);
    return state;
}
function sail(state){for(let i=0;i<600&&state.stage==='reef';i++)advanceReef(state,1/60);assert.equal(state.stage,'map');}
function tick(state,seconds){while(seconds>1e-9){const dt=Math.min(.05,seconds);advanceReef(state,dt);seconds-=dt;}}
function finishSurvey(state){
    for(const [i,direction] of surveyNotes(state.reef.rhythm).entries()){
        tick(state,noteTime(i)-state.reef.rhythm.elapsed);assert.equal(playReefNote(state,direction),'hit');
    }
    assert.equal(state.reef.phase,'survey');tick(state,.79);assert.equal(state.reef.phase,'survey');
    for(let i=0;i<100&&state.reef.phase==='survey';i++)tick(state,.01);
    assert.equal(state.reef.phase,'zoomOut');
}
test('north detour stops at the anchorage, keeps the planned map, and unlocks node 2',()=>{
    for(const lane of [0,1,2]){
        const s=encounter(lane),planned=structuredClone(s.completedPaths),choices=structuredClone(s.choices),before=s.mapDistance;
        assert(selectReef(s,'north'));advanceMap(s,1,20);assert.equal(s.mapDistance,before);
        for(let i=0;i<60;i++)advanceReef(s,1/60);
        const reloaded=restoreState(JSON.stringify(s));assert.equal(reloaded.stage,'reef');assert.equal(reloaded.reef.progress,s.reef.progress);
        sail(reloaded);assert.deepEqual(reloaded.completedPaths,planned);assert.deepEqual(reloaded.choices,choices);
        const geometry=reefGeometry(reloaded),point=reefMapPoint(reloaded,reloaded.mapDistance);
        assert(Math.hypot(point.x-geometry.anchorage[0],point.y-geometry.anchorage[1])<.001);
        assert.deepEqual(reloaded.completed,['pond']);assert.equal(reloaded.pondTrail.length,0);
        const record=reloaded.events.find(e=>e.type==='reef-complete');assert.equal(record.planned,choices[3].label);
        assert.equal(advanceReef(reloaded,100),false);assert.equal(reloaded.events.filter(e=>e.type==='reef-complete').length,1);
        advanceMap(reloaded,1,100);assert.equal(mapEncounter(reloaded).id,'tutorial');
    }
});
test('channel requires the original puzzle and resumes in the narrow passage after solving',()=>{
    const s=encounter();assert.equal(sailReefChannel(s),false);assert(selectReef(s,'channel'));
    s.stage='map';const motion=createExplorationMotion(s);assert(openNodePuzzle(s,1,motion));
    assert.equal(completeNodePuzzle(s,1,motion),false);
    const solution=solvePuzzle('pond',0,[],s);
    solution.slice(0,5).forEach(i=>pressPondStone(s,i));
    const restored=restoreState(JSON.stringify(s));assert.equal(restored.stage,'pond');assert.deepEqual(restored.pondTrail,solution.slice(0,5));
    solution.slice(5).forEach(i=>pressPondStone(restored,i));
    assert(completeNodePuzzle(restored,1,motion));assert(sailReefChannel(restored));sail(restored);
    assert.equal(restored.mapDistance,reefGeometry(restored).to);
    assert.equal(restored.events.filter(e=>e.type==='puzzle-complete').length,1);
    assert.equal(restored.events.find(e=>e.type==='reef-complete').choice,'channel');
});
test('survey retries after a wrong beat and sails out without another choice',()=>{
    let s=encounter();s.voyageCriterion='discovery';assert(selectReef(s,'survey'));
    assert.equal(playReefNote(s,'left'),'early');tick(s,noteTime(0)-s.reef.rhythm.elapsed);assert.equal(playReefNote(s,wrong(s,0)),'miss');
    assert.deepEqual(s.completed,[]);assert.equal(s.reef.phase,'survey');
    s=restoreState(JSON.stringify(s));assert.equal(s.reef.rhythm.status,'retry');tick(s,1);
    finishSurvey(s);
    assert.equal(reefRecommendation(s).choice,'survey');assert.equal(selectReef(s,'survey'),false);
    assert.equal(s.stage,'reef');assert.deepEqual(s.completed,[]);
    const exit={...s.reef.boat};sail(s);
    assert(s.reef.surveySolved);assert.deepEqual(s.pondTrail,[]);
    const record=s.events.find(e=>e.type==='reef-complete');assert(record.surveySolved);assert.equal(record.choice,'survey');assert(record.followedRecommendation);
    assert.deepEqual(record.route,reefSailingPath(s));assert.deepEqual(reefMapPoint(s,s.mapDistance),{x:exit.x,y:exit.y,distance:s.mapDistance});
    assert.equal(s.events.filter(e=>e.type==='puzzle-complete').length,0);
    assert.deepEqual(restoreState(JSON.stringify(s)).reef,s.reef);
});
test('canceling channel returns to the three choices without clearing the reef',()=>{
    const s=encounter();selectReef(s,'channel');s.stage='map';openNodePuzzle(s,1,createExplorationMotion(s));
    assert(cancelNodePuzzle(s));assert(returnToReef(s));assert.equal(s.reef.phase,'choice');assert.deepEqual(s.completed,[]);
    assert.equal(selectReef(s,'constructor'),false);assert(selectReef(s,'survey'));
    assert.equal(selectReef(s,'north'),false);assert.equal(advanceReef(s,NaN),false);
});

test('completed passages and fresh journeys reload without duplicating or retaining the previous reef decision',()=>{
    const s=encounter();selectReef(s,'survey');finishSurvey(s);advanceReef(s,.1);
    const restored=restoreState(JSON.stringify(s));assert.equal(restored.reef.progress,s.reef.progress);sail(restored);
    const completed=restoreState(JSON.stringify(restored));assert.deepEqual(completed.events,restored.events);
    assert.equal(enterReef(completed),false);assert.equal(advanceReef(completed,1),false);
    assert.equal(freshState().reef,null);
});

test('zoom holds the boat for 0.7 seconds and interpolates the same world projection',()=>{
    const s=encounter(1,true),boat=structuredClone(s.reef.boat);
    for(let i=0;i<13;i++)moveReefBoat(s,1,1,.05);
    assert.equal(s.reef.phase,'zoom');assert.deepEqual(s.reef.boat,boat);
    assert.equal(selectReef(s,'north'),false);
    const start=reefCamera(s,800,120,0),middle=reefCamera(s,800,120,.5),end=reefCamera(s,800,120,1);
    assert.equal(start.sx,.58);assert.equal(start.sy,.5);
    for(const key of ['sx','sy','tx','ty'])assert(Math.abs(middle[key]-(start[key]+end[key])/2)<1e-8);
    moveReefBoat(s,1,1,.05);assert.equal(s.reef.phase,'choice');assert.deepEqual(s.reef.boat,boat);
});

function steer(s,choice,width=800){
    const g=reefGeometry(s),target=reefMarkers(g).find(m=>m.choice===choice),camera=reefCamera(s,width,0,1);
    let reached=null;
    for(let i=0;i<300&&!reached;i++){
        const dx=(target.x-s.reef.boat.x)*camera.sx,dy=(target.y-s.reef.boat.y)*camera.sy;
        reached=moveReefBoat(s,Math.abs(dx)>3?Math.sign(dx):0,Math.abs(dy)>3?Math.sign(dy):0,1/60,width);
    }
    assert.equal(reached,choice);assert(selectReef(s,reached));
}

test('all opening criteria recommend the specified route but every marker remains independently selectable',()=>{
    for(const [criterion,recommended] of [['safety','north'],['speed','channel'],['discovery','survey']]){
        for(const choice of ['north','channel','survey'])for(const width of [480,800])for(const lane of [0,1,2]){
            const s=encounter(lane);s.voyageCriterion=criterion;const planned=structuredClone(s.completedPaths);
            assert.equal(reefRecommendation(s).choice,recommended);
            steer(s,choice,width);
            const record=s.events.findLast(e=>e.type==='reef-choice');
            assert.equal(record.choice,choice);assert.equal(record.recommended,recommended);
            assert.equal(record.followedRecommendation,choice===recommended);assert(record.route.length>1);
            assert.deepEqual(s.completedPaths,planned);
            assert.equal(moveReefBoat(s,1,1,.05),null);
        }
    }
});

function projectedDistance(points,from,to,sx,sy){
    let total=0;
    for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],span=b.distance-a.distance;
        const covered=Math.max(0,Math.min(to,b.distance)-Math.max(from,a.distance));
        if(span>0)total+=covered/span*Math.hypot((b.x-a.x)*sx,(b.y-a.y)*sy);
    }
    return total;
}
test('manual, automatic and overview sailing cover the same screen distance per second',()=>{
    for(const width of [480,800]){
        for(const [dx,dy] of [[-1,0],[0,-1],[-1,-1]]){
            const s=encounter(),before={...s.reef.boat},camera=reefCamera(s,width,0,1);
            moveReefBoat(s,dx,dy,.04,width);
            assert(Math.abs(Math.hypot((s.reef.boat.x-before.x)*camera.sx,(s.reef.boat.y-before.y)*camera.sy)-SAILING_SPEED*.04)<1e-7);
        }
        const s=encounter();steer(s,'north',width);
        const camera=reefCamera(s,width,0,1),raw=reefSailingPath(s);let length=0;
        const points=raw.map(([x,y],i)=>{if(i)length+=Math.hypot(x-raw[i-1][0],y-raw[i-1][1]);return {x,y,distance:length};});
        const from=reefSailingProgress(s)*length;
        advanceReef(s,.04,width);
        assert(Math.abs(projectedDistance(points,from,reefSailingProgress(s)*length,camera.sx,camera.sy)-SAILING_SPEED*.04)<1e-6);
        sail(s);
        const route=sailingMapRoute(s),start=s.mapDistance;advanceMap(s,1,.04,width);
        assert(Math.abs(projectedDistance(route.points,start,s.mapDistance,explorationScale(width),.5)-SAILING_SPEED*.04)<1e-6);
    }
});
test('arrival preserves the last manual position instead of snapping onto the pin',()=>{
    const s=encounter(),g=reefGeometry(s),pin=reefMarkers(g).find(p=>p.choice==='north');
    steer(s,'north');
    assert(Math.hypot(s.reef.boat.x-pin.x,s.reef.boat.y-pin.y)>0);
    const point=sampleReefPath(reefSailingPath(s),reefSailingProgress(s));
    assert(Math.hypot(point.x-s.reef.boat.x,point.y-s.reef.boat.y)<1e-7);
});
test('zooming out holds the arrived ship and meets the overview at the same position after reload',()=>{
    let s=encounter();steer(s,'north');
    for(let i=0;i<600&&s.reef.phase==='sailing';i++)advanceReef(s,1/60);
    assert.equal(s.stage,'reef');assert.equal(s.reef.phase,'zoomOut');
    const boat={...s.reef.boat},cameraX=reefReturnCameraX(s),zoomed=reefCamera(s,800,cameraX);
    advanceReef(s,.1);s=restoreState(JSON.stringify(s));
    assert(s.reef.zoomProgress>0&&s.reef.zoomProgress<1);assert.deepEqual(s.reef.boat,boat);
    const mid=reefCamera(s,800,cameraX);assert(mid.sx<zoomed.sx);
    moveReefBoat(s,1,1,.05);assert.deepEqual(s.reef.boat,boat);
    const destination=reefCamera(s,800,cameraX,0);sail(s);
    const point=sampleExploration(sailingMapRoute(s),s.mapDistance);
    assert(Math.hypot(point.x-boat.x,point.y-boat.y)<1e-6);
    assert.equal(destination.sx,explorationScale(800));assert.equal(destination.sy,.5);
    assert.equal(destination.tx,48-cameraX*destination.sx);assert.equal(destination.ty,135);
});

test('manual position, zoom and actual wake survive reload and sailing starts at the reached marker',()=>{
    let s=encounter(2,true);moveReefBoat(s,0,0,.05);s=restoreState(JSON.stringify(s));
    assert(s.reef.zoomProgress>0&&s.reef.zoomProgress<1);
    for(let i=0;i<15;i++)moveReefBoat(s,0,0,.05);
    moveReefBoat(s,0,1,.05);const boat=structuredClone(s.reef.boat),trail=structuredClone(s.reef.trail);
    s=restoreState(JSON.stringify(s));assert.deepEqual(s.reef.boat,boat);assert.deepEqual(s.reef.trail,trail);
    steer(s,'north');
    const before=sampleReefPath(reefSailingPath(s),reefSailingProgress(s));
    assert(Math.hypot(before.x-s.reef.boat.x,before.y-s.reef.boat.y)<1e-6);
    const reachedTrail=structuredClone(s.reef.trail);sail(s);
    const record=s.events.findLast(e=>e.type==='reef-complete');
    assert.deepEqual(record.route.slice(0,reachedTrail.length),reachedTrail);
    const g=reefGeometry(s),p=reefMapPoint(s,s.mapDistance);
    assert(Math.hypot(p.x-g.anchorage[0],p.y-g.anchorage[1])<1e-6);
});

test('each successful beat moves the boat with the revealed path, including a smooth retry and reload',()=>{
    let s=encounter();steer(s,'survey');
    const start={...s.reef.boat};tick(s,.5);assert.deepEqual(s.reef.boat,{x:start.x,y:start.y,angle:sampleReefPath(s.reef.surveyPath,0).angle});
    tick(s,noteTime(0)-s.reef.rhythm.elapsed);assert.equal(playReefNote(s,surveyNotes(s.reef.rhythm)[0]),'hit');tick(s,.2);
    assert(s.reef.rhythm.reveal>0&&s.reef.rhythm.reveal<=1);
    assert(Math.hypot(s.reef.boat.x-start.x,s.reef.boat.y-start.y)>0);
    assert.deepEqual(s.reef.boat,sampleReefPath(s.reef.surveyPath,s.reef.rhythm.reveal/surveyNotes(s.reef.rhythm).length));
    tick(s,noteTime(1)-s.reef.rhythm.elapsed-.1);
    const before={...s.reef.boat};assert.equal(playReefNote(s,wrong(s,1)),'miss');assert.deepEqual(s.reef.boat,before);
    tick(s,.5);s=restoreState(JSON.stringify(s));tick(s,.5);
    assert(Math.hypot(s.reef.boat.x-start.x,s.reef.boat.y-start.y)<1e-6);
    // The boat sails at a steady speed, so on the half-beat pickup it may trail
    // the hits briefly; it always moves forward and never passes them.
    let last=0;
    for(const [i,key] of surveyNotes(s.reef.rhythm).entries()){
        tick(s,noteTime(i)-s.reef.rhythm.elapsed);assert.equal(playReefNote(s,key),'hit');tick(s,.1);
        assert(s.reef.rhythm.reveal>last&&s.reef.rhythm.reveal<=i+1);last=s.reef.rhythm.reveal;
        assert.deepEqual(s.reef.boat,sampleReefPath(s.reef.surveyPath,s.reef.rhythm.reveal/surveyNotes(s.reef.rhythm).length));
    }
    sail(s);assert.equal(s.reef.choice,'survey');assert.equal(s.mapDistance,reefGeometry(s).to);
});

function secondEncounter(){
    const s=encounter();selectReef(s,'north');sail(s);s.completed.push('tutorial');
    const firstRoute=structuredClone(s.reef),firstRecord=structuredClone(s.events.find(e=>e.type==='reef-complete'));
    advanceMap(s,1,100);assert.equal(mapEncounter(s).id,'climb');assert(enterReef(s));
    for(let i=0;i<15;i++)moveReefBoat(s,0,0,.05);
    assert.equal(s.reef.nodeId,3);assert.deepEqual(s.reefRoutes,[firstRoute]);
    return {s,firstRecord};
}
test('the second puzzle offers the same three routes and preserves the first passage through reload',()=>{
    for(const choice of ['north','channel','survey']){
        const {s,firstRecord}=secondEncounter();
        const firstGeometry=reefGeometry(s,s.reefRoutes[0]),before=reefMapPoint(s,firstGeometry.from+10);
        steer(s,choice);
        if(choice==='channel'){
            s.stage='map';const motion=createExplorationMotion(s);assert(openNodePuzzle(s,3,motion));
            const board=structuredClone(s.puzzleBoards.climb),solution=solvePuzzle('climb',0,[],s);
            solution.forEach(i=>pressClimbStone(s,i));assert.deepEqual(s.puzzleBoards.climb,board);
            assert(completeNodePuzzle(s,3,motion));assert(sailReefChannel(s));
        }else if(choice==='survey')finishSurvey(s);
        const restored=restoreState(JSON.stringify(s));sail(restored);
        assert.deepEqual(restored.events.find(e=>e.type==='reef-complete'&&e.nodeId===1),firstRecord);
        assert.deepEqual(reefMapPoint(restored,firstGeometry.from+10),before);
        assert.deepEqual(restored.completed,['pond','tutorial','climb']);
        assert.equal(restored.events.findLast(e=>e.type==='reef-complete').nodeId,3);
        assert.equal(restored.events.findLast(e=>e.type==='reef-complete').choice,choice);
        assert.equal(restored.events.filter(e=>e.type==='puzzle-complete'&&e.puzzle==='climb').length,choice==='channel'?1:0);
        advanceMap(restored,1,100);assert.equal(mapEncounter(restored).id,'battle');
    }
});
test('canceling the unchanged second puzzle returns to its own route selection',()=>{
    const {s}=secondEncounter();steer(s,'channel');s.stage='map';assert(openNodePuzzle(s,3,createExplorationMotion(s)));
    const restored=restoreState(JSON.stringify(s));assert.equal(restored.stage,'climb');
    assert(cancelNodePuzzle(restored));assert(returnToReef(restored));assert.equal(restored.reef.nodeId,3);
    assert.equal(restored.reefRoutes.length,1);assert(!restored.completed.includes('climb'));
});

test('reef and storm choices use voyage wording, and Tini names what was solved',async()=>{
    const {reefSolvedLine,reefChoiceLabel:label,reefTitle:title}=await import('./reef.js');
    const reef={reef:{nodeId:1}},storm={reef:{nodeId:3}};
    assert.deepEqual(['north','channel','survey'].map(c=>label(reef,c)),['북쪽 우회','암초 퍼즐','해류 타기']);
    assert.deepEqual(['north','channel','survey'].map(c=>label(storm,c)),['북쪽 우회','폭풍우 퍼즐','해류 타기']);
    assert.equal(title(storm),'폭풍우');
    assert.equal(reefSolvedLine(reef,'north'),'북쪽 우회로 암초 해협을 해결했어!');
    assert.equal(reefSolvedLine(storm,'north'),'북쪽 우회로 폭풍우를 해결했어!');
    assert.equal(reefSolvedLine(reef,'channel'),'암초 퍼즐을 해결했어!');
    assert.equal(reefSolvedLine(storm,'channel'),'폭풍우 퍼즐을 해결했어!');
    assert.equal(reefSolvedLine(reef,'survey'),'해류 타기를 해결했어!');
});

test('sailing near a reef pin chooses it without landing exactly on it',async()=>{
    const {REEF_PIN_REACH}=await import('./reef.js');
    const s=encounter(),g=reefGeometry(s),pin=reefMarkers(g).find(m=>m.choice==='channel'),camera=reefCamera(s,800,0,1);
    // Park the boat just outside the old 15px reach, then nudge it towards the pin.
    s.reef.boat={x:pin.x-(REEF_PIN_REACH-4)/camera.sx,y:pin.y,angle:0};
    assert.equal(moveReefBoat(s,1,0,1/600),'channel');
    s.reef.boat={x:pin.x-(REEF_PIN_REACH+20)/camera.sx,y:pin.y,angle:0};
    assert.equal(moveReefBoat(s,1,0,1/600),null);
});
