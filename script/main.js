import { enterBattle, exitBattle, resetBattleForJourney } from "./battle.js?v=68";
import { enterRoad, exitRoad, getEndingJourney, restartJourney, getRoadBattleKind, returnFromVoyageBattle } from "./road.js";
import { createEnding } from './ending.js?v=5';
import { music, initMusicControls } from './music.js';
import { watchScreenTransitions } from './pixel-transition.js';
document.addEventListener('journey-restarted',resetBattleForJourney);
// A fresh page is a fresh journey: the battle module reads the tutorial flag
// before road.js clears it, so clear the battle's copy too.
resetBattleForJourney();
const ending=createEnding({onRestart(){restartJourney();}});
// Road, battle and the constellation hand over through a pixel transition.
watchScreenTransitions(['Road','Battle','Ending']);
initMusicControls();
document.querySelector('#battle-loss-abandon').addEventListener('click',event=>{
    if(!getEndingJourney().compassVoyage)return;
    event.preventDefault();event.stopImmediatePropagation();
    exitBattle();returnFromVoyageBattle('defeat');
},true);
document.addEventListener('journey-ended',({detail})=>{
    const result=detail.result;
    if(!['victory','escape','defeat'].includes(result))return;
    exitBattle();
    if(returnFromVoyageBattle(result))return;
    exitRoad();ending.show(getEndingJourney(),result);music.play('ending');
});
document.addEventListener('voyage-arrived',({detail})=>{exitRoad();exitBattle();ending.show(getEndingJourney(),detail.result);music.play('ending');});

document.querySelector("#show-road").addEventListener("click", () => {
    ending.hide();
    exitBattle();
    enterRoad();
});

document.querySelector("#show-battle").addEventListener("click", () => {
    ending.hide();
    exitRoad();
    enterBattle(getRoadBattleKind());
});

document.querySelector("#show-ending")?.addEventListener("click", () => {
    exitRoad();
    exitBattle();
    ending.show(getEndingJourney());
    music.play('ending');
});
