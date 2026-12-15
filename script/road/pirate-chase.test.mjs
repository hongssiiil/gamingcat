import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,advanceMap} from './model.js';
import {startCompassVoyage,recordCompassChoice,finishVoyageBattle} from './compass-voyage.js';
import {COMPASS_CHOICES} from './voyage-content.js';
import {explorationRoute,explorationLimit,explorationScale,mapEncounter,sampleExploration} from './exploration.js';
import {roadBattleKind} from './map-battle.js';
import {createHelm,updateHelm} from './voyage-sailing.js';
import {CATCH_GRACE,pirateAlongside,pirateChaseStart,pirateEncounterReached,updatePirateChase} from './pirate-chase.js';

function chaseState(){
 const s=freshState();startCompassVoyage(s);for(const q of COMPASS_CHOICES.slice(0,4))recordCompassChoice(s,q.id,1);
 s.completed=['pond','tutorial','climb'];s.mapDistance=pirateChaseStart(s);s.pirateChasing=true;return s;
}
const shipAt=s=>sampleExploration(explorationRoute(s.completedPaths),s.mapDistance);
const gapTo=s=>{const ship=shipAt(s);return Math.hypot((ship.x-s.pirateShip.x)*explorationScale(800),(ship.y-s.pirateShip.y)*.5);};
// speed is the signed gear speed; each is called after every frame. Returns how the chase ended.
function sail(s,speed,{dt=1/60,seconds=20,width=800,each=()=>{}}={}){
 for(let t=0;t<seconds;t+=dt){
  if(speed)advanceMap(s,Math.sign(speed),dt*Math.abs(speed),width);
  const end=updatePirateChase(s,dt,{width});each(t);if(end)return end;
 }
 return null;
}
test('the pirates only turn up once the storm is behind the player',()=>{
 const s=chaseState();s.pirateChasing=false;
 assert.equal(sail(s,0,{seconds:3}),null);assert.equal(s.pirateShip,undefined);assert.equal(mapEncounter(s),null);
 s.completed=['pond','tutorial'];assert.equal(pirateChaseStart(s),null);
});
test('they sail in from outside the chart, behind and north of the player, and are never idle',()=>{
 for(const width of [480,800]){
  const s=chaseState();updatePirateChase(s,1/60,{width});const ship=shipAt(s);
  const edge=(width*.36-28)/explorationScale(width);
  assert.ok(ship.x-s.pirateShip.x>edge,'outside the left edge');assert.ok(s.pirateShip.y<ship.y-100);
  let last={...s.pirateShip},end=null;
  for(let i=0;i<1200&&!end;i++){end=updatePirateChase(s,1/60,{width});const p=s.pirateShip;
   if(!end)assert.ok(Math.hypot((p.x-last.x)*explorationScale(width),(p.y-last.y)*.5)>.5,'keeps moving');last={...p};}
  assert.equal(end,'caught');
 }
});
test('the speed of the pirates never jumps, not even when the player reaches the island',()=>{
 for(const speed of [0,.6,1,1.6]){
  const s=chaseState();let last=null;
  const each=()=>{const v=s.pirateShip.speed;if(last!==null)assert.ok(Math.abs(v-last)<=3,`${last} -> ${v}`);last=v;};
  const end=sail(s,speed,{each});assert.equal(end,speed?'island':'caught');
  assert.equal(pirateAlongside(s),false,'the talk waits for them');
  let t=0;for(;t<6&&!pirateAlongside(s);t+=1/60){updatePirateChase(s,1/60);each();if(t>.8)assert.ok(s.pirateShip.speed<=71);}
  assert.ok(t<5.1,'and never for long');
 }
});
test('behind a moving ship they close in on the way to the island',()=>{
 for(const speed of [.6,1,1.6]){
  const s=chaseState();let first=null;
  assert.equal(sail(s,speed,{each:t=>{if(t>1.8)first??=gapTo(s);}}),'island');
  assert.ok(gapTo(s)<first,`${speed}: ${first} -> ${gapTo(s)}`);
 }
});
test('a ship that stops is caught where it is',()=>{
 const s=chaseState(),from=s.mapDistance;
 assert.equal(sail(s,0),'caught');assert.equal(s.mapDistance,from);
 assert.equal(mapEncounter(s)?.id,'battle');assert.equal(roadBattleKind(s),'wolf');
});
test('touching the pirates early in the chase does not start the talk until the grace is over',()=>{
 const s=chaseState();
 for(let t=0;t<CATCH_GRACE-.05;t+=1/60){
  const ship=sampleExploration(explorationRoute(s.completedPaths),s.mapDistance);
  s.pirateShip={...s.pirateShip,x:ship.x,y:ship.y,time:s.pirateShip?.time??0};
  assert.equal(updatePirateChase(s,1/60),null);assert.equal(mapEncounter(s),null);
 }
 assert.equal(sail(s,0,{seconds:.2}),'caught');
});
test('turning back does not scare the pirates off; they still catch the ship',()=>{
 for(const speed of [-.6,-1,-1.6]){
  const s=chaseState();assert.equal(sail(s,speed),'caught');
  assert.ok(s.mapDistance>=s.pirateShip.from);
  assert.equal(mapEncounter(s)?.id,'battle');
 }
});
test('sailing on reaches the island first in every gear, without touching the pirates',()=>{
 for(const width of [480,800]){
  for(const speed of [.6,1,1.6]){
   const s=chaseState(),limit=explorationLimit(s).distance;
   assert.equal(sail(s,speed,{width}),'island');assert.equal(s.mapDistance,limit);assert.equal(mapEncounter(s)?.id,'battle');
  }
 }
});
test('after a collision the pirates stay where they touched the ship, and the talk is due at once',()=>{
 for(const speed of [0,-1]){
  const s=chaseState();assert.equal(sail(s,speed),'caught');const {x,y}=s.pirateShip;
  updatePirateChase(s,1/60);assert.equal(pirateAlongside(s),true);
  for(let i=0;i<120;i++)updatePirateChase(s,1/60);
  assert.deepEqual([s.pirateShip.x,s.pirateShip.y],[x,y]);
 }
});
test('a ship caught off the course line is not pulled back to it',()=>{
 const s=chaseState(),helm=createHelm();helm.lateral=50;assert.equal(sail(s,0),'caught');
 for(let i=0;i<60;i++)updateHelm(helm,s,1,1/60);
 assert.equal(helm.lateral,50);
});
test('only a real collision counts: a ship passing close by is left alone',()=>{
 for(const [dx,dy,end] of [[60,0,null],[0,50,null],[10,5,'caught']]){
  const s=chaseState(),ship=shipAt(s);
  s.pirateShip={x:ship.x+dx,y:ship.y+dy,time:CATCH_GRACE};
  assert.equal(updatePirateChase(s,1/60),end,`${dx},${dy}`);
 }
});
test('once the talk is due the ship cannot leave, and the battle still returns to sailing',()=>{
 for(const [result,ahead] of [['victory',0],['escape',300],['defeat',600]]){
  const s=chaseState();s.mapDistance+=ahead;assert.equal(sail(s,0),'caught');const at=s.mapDistance;
  assert.equal(pirateEncounterReached(s),true);
  advanceMap(s,1,.5);assert.equal(s.mapDistance,at);
  for(let i=0;i<120;i++)assert.equal(updatePirateChase(s,1/60),null);
  assert.equal(finishVoyageBattle(s,result),true);assert.equal(pirateEncounterReached(s),false);assert.equal(pirateChaseStart(s),null);
  const route=explorationRoute(s.completedPaths);
  assert.ok(route.points.every((p,i)=>!i||p.x>=route.points[i-1].x-1e-6),'course never doubles back');
  advanceMap(s,1,.5);assert.ok(s.mapDistance>at);
 }
});
