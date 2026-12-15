import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattleController } from './controller.js';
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
        updateBattleActionButtons:noop,updateStatusBars:noop,enterBattleScreen:noop,flashRoarStaminaFeedback:noop,
        exitBattleScreen(){calls.push('exit');},closeBattleLossDialog:noop,
        openBattleVictoryDialog:noop,closeBattleVictoryDialog:noop,openBattleLossDialog:noop,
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
    return {state,tokenState,flow,ui,calls,pending,isActive:()=>active,
        win(){
            state.enemy.health=1;state.plannedEnemyAction='attack';flow.resolvePlayerSkill(0);
            for(let i=0;pending.length&&i<10;i++)pending.shift()();
            assert.equal(pending.length,0);assert.equal(state.ended,true);
            assert(!calls.includes('exit'));
            // While the tutorial is active it swallows every click, the confirm button's too.
            assert.equal(active,false,'the tutorial lets go before the result dialog');
            flow.confirmBattleVictory();
        }};
}

// This test file runs in its own Node process; no browser or audio is needed.
globalThis.Audio=class { play(){return Promise.resolve();} pause(){} };
globalThis.document={querySelector(){return null;}};

test('mole victory returns to the map and removes tutorial input restrictions',async()=>{
    const h=setup();await h.flow.enterBattle('mole');
    assert.equal(h.state.enemy.maxHealth,MOLE_INITIAL_HEALTH);assert(h.isActive());
    assert.equal(h.state.plannedEnemyAction, 'roar');
    assert.equal(h.state.enemyActionProbabilities.roar, 100);
    h.win();
    assert.deepEqual(h.calls,['start-tutorial','tutorial-complete','exit','tutorial:victory']);
    assert.equal(h.isActive(),false);
});

test('a battle decided in the middle of the tutorial gives back its tokens and frees the dialog',async()=>{
    const won=setup();await won.flow.enterBattle('mole');
    won.flow.spendToken('probability');won.flow.spendToken('autoTurn');assert(won.tokenState.tokens<30);
    won.win();assert.equal(won.tokenState.tokens,30);assert.deepEqual(won.calls.slice(-2),['exit','tutorial:victory']);

    const lost=setup();await lost.flow.enterBattle('mole');
    lost.flow.spendToken('probability');lost.state.player.health=1;lost.state.player.defending=false;
    lost.state.enemy.health=lost.state.enemy.maxHealth=500;lost.state.plannedEnemyAction='attack';lost.flow.resolvePlayerSkill(0);
    for(let i=0;lost.pending.length&&!lost.state.ended&&i<20;i++)lost.pending.shift()();
    assert.equal(lost.state.ended,true);assert.equal(lost.isActive(),false);assert.equal(lost.tokenState.tokens,30);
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

test('auto battle records and executes the recommendation for the balance after payment', async () => {
    for (const initialTokens of [3, 2, 1, -2]) {
        const h = setup();
        await h.flow.enterBattle('wolf');
        h.tokenState.tokens = initialTokens;
        h.state.enemyActionProbabilities = { attack: 20, recover: 0, defend: 20, roar: 60 };
        h.state.plannedEnemyAction = 'attack';
        h.flow.toggleAutoBattle();
        h.pending.shift()();
        const balance = initialTokens - 2;
        assert.equal(h.tokenState.tokens, balance);
        assert.equal(h.state.currentTurn.recommendation, h.state.currentRecommendation.text);
        const predicted = balance <= 0 ? h.state.currentTurn.misjudgedAction : 'roar';
        if (balance <= 0) assert.ok(['attack', 'recover', 'defend'].includes(predicted));
        assert.equal(h.state.currentTurn.playerChoice, predicted === 'attack' ? '방어하기' : '힘껏 휘두르기');
    }
});
test('probability lookup, manual advice and auto battle share the turn prediction', async () => {
    const h = setup();
    await h.flow.enterBattle('wolf');
    h.tokenState.tokens = 1;
    h.ui.probabilityButton = { focus() {} };
    const controller = createBattleController(h);
    controller.revealEnemyProbabilities();
    const predicted = h.state.currentTurn.misjudgedAction;
    const first = h.state.displayedEnemyActionProbabilities;
    assert.ok(first[predicted] === Math.max(...Object.values(first)));
    controller.acceptRecommendation();
    const advice = h.state.currentRecommendation;
    assert.deepEqual(h.state.displayedEnemyActionProbabilities, first);
    h.flow.toggleAutoBattle();
    h.pending.shift()();
    assert.deepEqual(h.state.displayedEnemyActionProbabilities, first);
    assert.equal(h.state.currentTurn.misjudgedAction, predicted);
    assert.equal(h.state.currentTurn.recommendation, advice.text);
    assert.equal(h.state.currentRecommendation.skillIndex, advice.skillIndex);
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
