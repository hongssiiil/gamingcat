import { enterBattle, exitBattle, resetBattleForJourney } from "./battle.js?v=74";
import { enterRoad, exitRoad, getEndingJourney, getRoadBattleKind, returnFromVoyageBattle } from "./road.js";
import { createEnding } from './ending.js?v=5';
import { music, initMusicControls } from './music.js';
import { watchScreenTransitions } from './pixel-transition.js';
document.addEventListener('journey-restarted',resetBattleForJourney);
// A fresh page is a fresh journey: the battle module reads the tutorial flag
// before road.js clears it, so clear the battle's copy too.
resetBattleForJourney();
// "처음으로" on the constellation reloads the page: a fresh page is a fresh journey.
const ending=createEnding({onRestart(){location.reload();}});
// Road, battle and the constellation hand over through a pixel transition.
watchScreenTransitions(['Road','Battle','Ending']);
initMusicControls();
document.querySelector('#battle-loss-abandon').addEventListener('click',event=>{
    if(!getEndingJourney().compassVoyage)return;
    event.preventDefault();event.stopImmediatePropagation();
    // The battle's own handler is skipped here, so close its modal loss dialog too;
    // left open, it keeps blocking clicks on the voyage dialogue that follows.
    document.querySelector('#battle-loss-dialog')?.close();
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
