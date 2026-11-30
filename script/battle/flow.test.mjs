import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleFlow } from './flow.js';
import { createBattleState, MOLE_INITIAL_HEALTH, ENEMY_INITIAL_HEALTH } from './state.js';
import {freshState,choose,advanceMap,restoreState,solvePuzzle,pressClimbStone} from '../road/model.js';
import {finishMapTutorial,roadBattleKind} from '../road/map-battle.js';
import {createExplorationMotion,mapEncounter} from '../road/exploration.js';
import {enterReef,moveReefBoat,selectReef,sailReefChannel,advanceReef} from '../road/reef.js';
import {openNodePuzzle,completeNodePuzzle} from '../road/puzzle-flow.js';

function setup(navigation={}){
    const state=createBattleState(),tokenState={tokens:30,events:[]},pending=[],calls=[];
    let active=false;
    const noop=()=>{};
    const ui={
        enemyName:{},enemyPortrait:{},playerStatusName:{},fightSkillsDialog:{hidden:true},
        followRecommendationButton:{focus:noop},autoBattleButton:{focus:noop},
        renderBattleHistory:noop,showEnemyProbability:noop,showMenuMessage:noop,
        updateBattleActionButtons:noop,updateStatusBars:noop,enterBattleScreen:noop,
        exitBattleScreen(){calls.push('exit');},closeBattleLossDialog:noop,
        openBattleVictoryDialog:noop,closeBattleVictoryDialog:noop,
        setControlsLocked(s,locked){s.controlsLocked=locked;},
    };
    const flow=createBattleFlow({state,tokenState,ui,
        navigation:{getCurrentRoadBattleBackground:()=>'',saveBattleChoice:noop,
            enterRoad(){calls.push('road');},
            onTutorialFinished(result){calls.push(`tutorial:${result}`);},
            onWolfFinished(result){calls.push(`wolf:${result}`);},...navigation},
        renderer:{setBattleBackground:async()=>{},setBattleEnemy:noop},
        tutorial:{isBattleTutorialActive:()=>active,
            startBattleTutorial(){active=true;calls.push('start-tutorial');},
            stopBattleTutorial(){active=false;},
            advanceBattleTutorial(step,next){next?.();},
            markBattleTutorialComplete(){calls.push('tutorial-complete');}},
        scheduler:{schedule(callback){pending.push(callback);},cancel(){pending.length=0;}}
    });
    return {state,tokenState,flow,calls,pending,isActive:()=>active,
        win(){
            state.enemy.health=1;state.plannedEnemyAction='attack';flow.resolvePlayerSkill(0);
            for(let i=0;pending.length&&i<10;i++)pending.shift()();
            assert.equal(pending.length,0);assert.equal(state.ended,true);
            assert(!calls.includes('exit'));
            flow.confirmBattleVictory();
        }};
}

// This test file runs in its own Node process; no browser or audio is needed.
globalThis.Audio=class { play(){return Promise.resolve();} pause(){} };
globalThis.document={querySelector(){return null;}};

test('mole victory returns to the map and removes tutorial input restrictions',async()=>{
    const h=setup();await h.flow.enterBattle('mole');
    assert.equal(h.state.enemy.maxHealth,MOLE_INITIAL_HEALTH);assert(h.isActive());
    h.win();
    assert.deepEqual(h.calls,['start-tutorial','tutorial-complete','exit','tutorial:victory']);
    assert.equal(h.isActive(),false);
});

test('node 5 explicitly starts wolf even before the session tutorial is complete',async()=>{
    const h=setup();await h.flow.enterBattle('wolf');
    assert.equal(h.state.enemyKind,'wolf');assert.equal(h.state.enemy.maxHealth,ENEMY_INITIAL_HEALTH);
    assert.equal(h.isActive(),false);h.win();
    assert.deepEqual(h.calls,['exit','wolf:victory']);
});

test('opening a new encounter cancels the old return callback and resets the enemy',async()=>{
    const h=setup();await h.flow.enterBattle('mole');
    h.state.enemy.health=1;h.pending.push(()=>h.calls.push('stale-return'));
    await h.flow.enterBattle('wolf');
    assert.equal(h.pending.length,0);assert.equal(h.isActive(),false);
    assert.equal(h.state.enemy.health,ENEMY_INITIAL_HEALTH);
    await h.flow.enterBattle('mole');
    assert.equal(h.state.enemy.health,MOLE_INITIAL_HEALTH);assert(h.isActive());
    h.flow.exitBattle();assert.equal(h.isActive(),false);
});
test('entry, tutorial return, wolf entry and retry never refill or erase the journey wallet',async()=>{
    const h=setup();h.tokenState.tokens=12;h.tokenState.events.push({type:'help',stage:'forest',cost:8});
    await h.flow.enterBattle('mole');assert.equal(h.tokenState.tokens,12);
    h.tokenState.tokens=7;h.tokenState.events.push({type:'help',stage:'battle',cost:5});
    h.flow.exitBattle();await h.flow.enterBattle('wolf');h.flow.resetBattle();
    assert.equal(h.tokenState.tokens,7);assert.equal(h.tokenState.events.length,2);
});

test('tutorial victory resumes at its map position, clears the existing second puzzle and enters the pirate battle',async()=>{
    let road=freshState();road.stage='fork';road.voyageCriterion='safety';
    for(let i=0;i<5;i++){road.fork.lane=1;road.fork.progress=1;choose(road);}
    road.stage='map';road.completed.push('pond');advanceMap(road,1,100);
    const position=road.mapDistance,paths=structuredClone(road.completedPaths);
    const h=setup({onTutorialFinished(result){assert(finishMapTutorial(road,result));}});
    await h.flow.enterBattle(roadBattleKind(road));h.win();
    assert.equal(h.isActive(),false);assert.equal(road.stage,'map');assert.equal(road.mapDistance,position);
    road=restoreState(JSON.stringify(road));
    assert.equal(road.mapDistance,position);assert.deepEqual(road.completedPaths,paths);
    advanceMap(road,1,100);assert.equal(mapEncounter(road).id,'climb');assert(enterReef(road));
    for(let i=0;i<15;i++)moveReefBoat(road,0,0,.05);
    assert(selectReef(road,'channel'));road.stage='map';
    const motion=createExplorationMotion(road);assert(openNodePuzzle(road,3,motion));
    solvePuzzle('climb',0,[],road).forEach(i=>pressClimbStone(road,i));
    assert(completeNodePuzzle(road,3,motion));assert(sailReefChannel(road));
    for(let i=0;i<2000&&road.stage==='reef';i++)advanceReef(road,.05);
    assert.equal(road.stage,'map');advanceMap(road,1,100);
    assert.equal(mapEncounter(road).id,'battle');
    await h.flow.enterBattle(roadBattleKind(road));
    assert.equal(h.state.enemyKind,'wolf');assert.equal(h.isActive(),false);
    assert.equal(h.state.ended,false);assert.equal(h.state.enemy.health,ENEMY_INITIAL_HEALTH);
});
