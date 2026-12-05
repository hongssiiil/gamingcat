import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,advanceMap,pressPondStone,solvePuzzle} from './model.js';
import {startCompassVoyage,recordCompassChoice,finishVoyageBattle,bringIslandNear,ISLAND_AHEAD} from './compass-voyage.js';
import {COMPASS_CHOICES} from './voyage-content.js';
import {explorationRoute,explorationLimit,mapEncounter,createExplorationMotion,sampleExploration} from './exploration.js';
import {enterReef,selectReef,advanceReef,reefRecommendation,sailReefChannel} from './reef.js';
import {finishMapTutorial} from './map-battle.js';
import {openNodePuzzle,completeNodePuzzle} from './puzzle-flow.js';
import {endingScenes} from '../ending-model.js';
test('only five confirmed decisions are recorded, with no recommendation on first and last',()=>{
 const s=freshState();startCompassVoyage(s);
 assert.equal(s.choices.length,0);assert.equal(s.completedPaths.length,5);
 assert.equal(recordCompassChoice(s,'storm',0),false);assert.equal(recordCompassChoice(s,'first',3),false);
 for(const q of COMPASS_CHOICES){assert.equal(q.stars.length,3);assert.equal(q.options.length,3);assert.equal(q.replies.length,3);recordCompassChoice(s,q.id,1);}
 assert.deepEqual(COMPASS_CHOICES.at(-1).stars,['같아','달라졌어','아직 모르겠어']);
 assert.equal(s.choices.length,5);assert.equal(s.choices[0].recommended,null);assert.equal(s.choices[4].recommended,null);
 const scenes=endingScenes({...s,compassVoyage:true});assert.equal(scenes.length,6);assert.deepEqual(scenes.map(n=>n.scene),['첫 방향','암초 해협','구조','폭풍우','해적 전투','마지막 마음']);assert.equal(scenes[5].summary,'달라졌어');assert.equal(scenes[5].accepted,null);assert.ok(scenes[1].detail.includes(COMPASS_CHOICES[1].reason));assert.equal(scenes[4].hasRecord,false);
});
test('compass detour returns to required tutorial; rescue changes future route or supplies',()=>{
 for(let rescue=0;rescue<3;rescue++){
  const s=freshState();startCompassVoyage(s);recordCompassChoice(s,'first',0);s.mapDistance=explorationLimit(s).distance;
  assert.equal(mapEncounter(s).id,'pond');enterReef(s);s.reef.phase='choice';recordCompassChoice(s,'reef',1);selectReef(s,'north');
  for(let i=0;i<2000&&s.stage!=='map';i++)advanceReef(s,.05);
  assert.equal(s.stage,'map');assert.ok(s.completed.includes('pond'));s.mapDistance=explorationLimit(s).distance;
  assert.equal(mapEncounter(s).id,'tutorial');assert.equal(finishMapTutorial(s,'escape'),false);assert.equal(finishMapTutorial(s,'victory'),true);
  const length=explorationRoute(s.completedPaths).total;recordCompassChoice(s,'rescue',rescue);
  assert.equal(s.supplies,rescue===1?1:3);assert.equal(explorationRoute(s.completedPaths).total>length,rescue===0);
  s.mapDistance=explorationLimit(s).distance;assert.equal(mapEncounter(s).id,'climb');enterReef(s);assert.equal(reefRecommendation(s).choice,'channel');
 }
});
test('compass channel uses the existing puzzle and can sail onwards on completion',()=>{
 const s=freshState();startCompassVoyage(s);recordCompassChoice(s,'first',2);recordCompassChoice(s,'reef',0);s.mapDistance=explorationLimit(s).distance;
 enterReef(s);s.reef.phase='choice';assert.equal(selectReef(s,'channel'),true);s.stage='map';const motion=createExplorationMotion(s);openNodePuzzle(s,1,motion);
 for(const cell of solvePuzzle('pond',0,[],s))pressPondStone(s,cell);
 assert.equal(completeNodePuzzle(s,1,motion),true);assert.equal(sailReefChannel(s),true);
 for(let i=0;i<2000&&s.stage!=='map';i++)advanceReef(s,.05);
 assert.equal(s.stage,'map');assert.ok(s.completed.includes('pond'));
});
test('all final battle outcomes return to sailing and allow a fifth reflection',()=>{
 for(const result of ['victory','escape','defeat']){
  const s=freshState();startCompassVoyage(s);for(const q of COMPASS_CHOICES.slice(0,4))recordCompassChoice(s,q.id,0);
  s.completed=['pond','tutorial','climb'];s.mapDistance=explorationLimit(s).distance;
  assert.equal(finishVoyageBattle(s,result),true);assert.equal(finishVoyageBattle(s,result),false);assert.equal(s.stage,'map');assert.ok(s.completed.includes('battle'));
  recordCompassChoice(s,'reflection',2);assert.equal(s.choices.length,5);
  const total=explorationRoute(s.completedPaths).total;for(let i=0;i<400;i++)advanceMap(s,1,.05);
  assert.equal(s.mapDistance,total);assert.equal(s.voyageResult,result);
 }
});
test('after the battle the island is placed a fixed distance ahead wherever the auto-sail stopped',()=>{
 const s=freshState();startCompassVoyage(s);for(const q of COMPASS_CHOICES.slice(0,4))recordCompassChoice(s,q.id,0);
 s.completed=['pond','tutorial','climb'];s.mapDistance=explorationLimit(s).distance;
 assert.equal(bringIslandNear(s),false);
 assert.equal(finishVoyageBattle(s,'victory'),true);
 for(let i=0;i<60;i++)advanceMap(s,1,.05);
 const before=sampleExploration(explorationRoute(s.completedPaths),s.mapDistance);
 assert.equal(bringIslandNear(s),true);
 const route=explorationRoute(s.completedPaths),after=sampleExploration(route,s.mapDistance);
 assert.ok(Math.abs(route.total-s.mapDistance-ISLAND_AHEAD)<1e-6);
 assert.ok(Math.hypot(after.x-before.x,after.y-before.y)<1e-6);
 assert.equal(s.completedPaths.at(-1).label,'별섬');
});
test('voyage constellation records how each obstacle was crossed and the battle outcome',()=>{
 const s=freshState();startCompassVoyage(s);for(const q of COMPASS_CHOICES)recordCompassChoice(s,q.id,1);
 s.events.push({type:'reef-complete',nodeId:1,label:'북쪽 우회'},{type:'reef-complete',nodeId:3,label:'폭풍우 퍼즐'});
 const scenes=endingScenes({...s,compassVoyage:true,battles:[{playerChoice:'일반 공격',result:'victory'}]},'victory');
 assert.equal(scenes[1].summary,'우회 · 북쪽 우회');assert.equal(scenes[3].summary,'돌파 퍼즐 · 폭풍우 퍼즐');
 assert.equal(scenes[4].scene,'해적 전투');assert.equal(scenes[4].summary,'해적 전투에서 승리했어요.');
});
