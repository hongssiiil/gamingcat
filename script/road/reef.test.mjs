import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,choose,advanceMap,restoreState,solvePuzzle,pressPondStone} from './model.js';
import {createExplorationMotion,mapEncounter} from './exploration.js';
import {openNodePuzzle,completeNodePuzzle,cancelNodePuzzle} from './puzzle-flow.js';
import {enterReef,selectReef,inspectReefMark,returnToReef,sailReefChannel,advanceReef,reefGeometry,reefMapPoint} from './reef.js';
function encounter(lane=1){
    const state=freshState();state.stage='fork';state.voyageCriterion='safety';
    for(let i=0;i<5;i++){state.fork.lane=lane;state.fork.progress=1;choose(state);}
    state.stage='map';advanceMap(state,1,100);assert(enterReef(state));return state;
}
function sail(state){for(let i=0;i<600&&state.stage==='reef';i++)advanceReef(state,1/60);assert.equal(state.stage,'map');}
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
test('survey wrong marks never unlock passage; matching water direction reveals and records a new route',()=>{
    let s=encounter();assert(selectReef(s,'survey'));assert.equal(inspectReefMark(s,0),false);assert.equal(inspectReefMark(s,2),false);
    assert.deepEqual(s.completed,[]);assert.equal(s.reef.phase,'survey');assert.equal(advanceReef(s,20),false);
    s=restoreState(JSON.stringify(s));assert.deepEqual(s.reef.inspected,[0,2]);
    assert(inspectReefMark(s,1));assert.equal(inspectReefMark(s,1),false);sail(s);
    assert(s.reef.surveySolved);assert.deepEqual(s.pondTrail,[]);
    const record=s.events.find(e=>e.type==='reef-complete');assert(record.surveySolved);assert.deepEqual(record.route,reefGeometry(s).survey);
    assert.deepEqual(restoreState(JSON.stringify(s)).reef,s.reef);
});
test('canceling channel returns to the three choices without clearing the reef',()=>{
    const s=encounter();selectReef(s,'channel');s.stage='map';openNodePuzzle(s,1,createExplorationMotion(s));
    assert(cancelNodePuzzle(s));assert(returnToReef(s));assert.equal(s.reef.phase,'choice');assert.deepEqual(s.completed,[]);
    assert.equal(selectReef(s,'constructor'),false);assert(selectReef(s,'survey'));
    assert.equal(selectReef(s,'north'),false);assert.equal(advanceReef(s,NaN),false);
});

test('completed passages and fresh journeys reload without duplicating or retaining the previous reef decision',()=>{
    const s=encounter();selectReef(s,'survey');inspectReefMark(s,1);
    for(let i=0;i<80;i++)advanceReef(s,1/60);
    const restored=restoreState(JSON.stringify(s));assert.equal(restored.reef.progress,s.reef.progress);sail(restored);
    const completed=restoreState(JSON.stringify(restored));assert.deepEqual(completed.events,restored.events);
    assert.equal(enterReef(completed),false);assert.equal(advanceReef(completed,1),false);
    assert.equal(freshState().reef,null);
});
