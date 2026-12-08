import { VOYAGE_DIALOGUE, COMPASS_CHOICES } from './road/voyage-content.js';
import { createVoyageUI, compassArt } from './road/compass-ui.js';
import { createHelmPanel } from './road/helm-ui.js';
import { createSailTutorial } from './road/sail-tutorial.js';
import { VOLLEY, BUBBLE_SECONDS } from './road/voyage-scenes.js';
import { GEARS, createHelm, setGear, updateHelm, helmSpeed, courseRevealTarget } from './road/voyage-sailing.js';
import { startCompassVoyage, recordCompassChoice, finishVoyageBattle, bringIslandNear, ISLAND_AHEAD } from './road/compass-voyage.js';
import { HARBOR_SIZE, harborNotes, isHarborContainer, harborTargets, harborCanWalk, nearbyHarborTarget, canUseHarborTarget, restoreHarbor, changeHarborRoom, unlockHarborChest, harborSurface } from './road/harbor-layout.js';
import { playHarborStep, playHarborSound } from './road/harbor-sound.js';
import { playCorrect, playWrong, playComplete } from './road/feedback-sound.js';
import { createHarborScene } from './road/harbor-renderer.js';
import { createHarborTutorial } from './road/harbor-tutorial.js';
import { harborPath, harborApproach, createHarborFollower, followHarborPlayer } from './road/harbor-motion.js';
import { enterReef, selectReef, playReefNote, returnToReef, sailReefChannel, advanceReef, moveReefBoat, reefRecommendation, reefMapPoint, reefReturnCameraX, reefNodeId, reefKind, reefTitle, reefChoiceLabel, objectParticle } from './road/reef.js';
import { reefPanel,updateReefRhythm } from './road/reef-ui.js';
import {playSurveyBeep,syncSurveyBeat,surveyNotes,SURVEY_STEPS,NOTE_SYMBOLS} from './road/reef-rhythm.js';
// The current round's notes, e.g. "↑ → ↓ ← ↑ ↑ →", for the hint text.
const surveyOrder=()=>surveyNotes(state.reef?.rhythm).map(d=>NOTE_SYMBOLS[d]).join(' ');
import { puzzleHelpAnswer } from './road/puzzle-help.js';
import { music } from './music.js';
import { roadMusicTrack } from './music-player.js';
import { roadBattleKind, finishMapTutorial } from './road/map-battle.js';
import { renderIntroduction } from './road/introduction.js';
import { STAGE_STATE, STAGE_SPAN, advanceJourney } from './road/journey.js';
import { NOTES, COSTS, SCENARIOS, VOYAGE_CRITERIA } from './road/content.js';
import { puzzleTiles, resetPuzzleProgress } from './road/puzzle-generator.js';
import { ground, forestIslands, props } from './road/collision.js';
import { pixelIcon } from './road/pixel-icons.js';
import { createForestOcclusion } from './road/occlusion.js';
import { FOREST_SIGN, discoverNote } from './road/forest.js';
import { createForkMotion, updateForkMotion, forkPoint } from './road/fork-motion.js';
import { STORAGE_KEY, freshState, restoreState, setVoyageCriterion, scenario, useHelp, choose, walkFork, puzzleMoves, solvePuzzle, nextCheckpoint, advanceMap, pressPondStone, pressClimbStone } from './road/model.js';
import { explorationRoute, createExplorationMotion, updateExplorationMotion, mapEncounter, sampleExploration } from './road/exploration.js';
import { NODE_PUZZLES, puzzleNodeId, isPuzzleOpen, isCelebrating, openNodePuzzle, cancelNodePuzzle, completeNodePuzzle, restorePuzzleView } from './road/puzzle-flow.js';

import { createInkMap } from './road/ink-map.js';

const $ = selector => document.querySelector(selector);
const root = $('#Road'), view = $('#road-view'), modal = $('#road-modal'), body = $('#road-modal-body');
const flowDialog = $('#road-flow-dialog');
const voyageUI=createVoyageUI(flowDialog,{soundSettings:()=>music.effectSettings});
let helm=createHelm(), reefChoiceQueued=false;
let helmPanel=null,stick={x:0,y:0},voyageFx=null,sailFrom=null;
const sailTutorial=createSailTutorial({root:document.querySelector('#Road'),onDone:()=>{state.sailTutorialDone=true;sailFrom=null;save();}});
// Short map scenes (rocks thrown, people boarding, repairs, speech bubbles).
// A blocking scene holds the ship still until it ends.
function startFx(kind,duration,{blocking=true,onDone}={}){voyageFx={kind,t:0,duration,blocking,onDone};stick={x:0,y:0};helmPanel?.release();}
function rescueChoice(){return state.choices.find(c=>c.compass==='rescue')?.selected;}
function portDistance(){
    const p=state.rescuePort;if(!p)return null;let best=null;
    for(const q of explorationRoute(state.completedPaths).points){const d=Math.hypot(q.x-p.x,q.y-p.y);if(!best||d<best.d)best={d,distance:q.distance};}
    return best.distance;
}
let stormTalkWait=0, pendingIslandDialogue=null, islandTalkDone=false, islandStop=null, arrivalPause=0, landedFor=0, landingThrust=null;
// After the battle-result talk the ship glides ISLAND_GLIDE and stops ISLAND_AHEAD
// before the island, which fades in over ISLAND_FADE seconds. ISLAND_PAUSE is the
// still moment before the next line, and before the ending once it lands.
const ISLAND_GLIDE=300,ISLAND_FADE=1.4,ISLAND_PAUSE=.8,ISLAND_RUNWAY=2400,ISLAND_LANDING=160;
// Coming to rest like a ship, not a switch: it starts braking ISLAND_BRAKE × (gear speed)²
// before the stop, so a faster ship brakes earlier, slows at an even rate (speed ∝ √distance),
// and drifts the last ISLAND_TAIL units in a soft glide.
const ISLAND_BRAKE=220,ISLAND_TAIL=16;
function approachThrust(left,gear){
    const zone=ISLAND_BRAKE*GEARS[gear].speed**2;
    if(left>=zone)return 1;
    return left<=.5?0:Math.min(Math.sqrt(left/zone),left/ISLAND_TAIL);
}
function voyageTriggers(dt){
    if(voyageFx||!state.completed.includes('tutorial'))return;
    const rescue=rescueChoice();if(rescue===undefined)return;
    if(rescue===0&&!state.portDropped){
        const at=portDistance();
        if(at!==null&&state.mapDistance>=at-10){state.mapDistance=Math.min(state.mapDistance,at);startFx('dropoff',3.4,{onDone:()=>{state.portDropped=true;save();}});}
        return;
    }
    // A little while after the rescue, the talk starts by itself — sailing or not.
    if(!state.stormTalkSeen&&!state.completed.includes('climb')){
        stormTalkWait+=dt;
        if(stormTalkWait>=2.2)startStormTalk();
    }
    // Passing the pirates' islet sets their ship after us.
    const anchor=pirateAnchor();
    if(anchor&&!state.pirateChasing&&state.completed.includes('climb')&&state.mapDistance>=anchor.distance-60){state.pirateChasing=true;save();}
}
function startStormTalk(){state.stormTalkSeen=true;stormTalkWait=0;startFx('bubbles',BUBBLE_SECONDS,{blocking:false});}
// The pirate ship waits by a small islet part way to the last leg, north of the course.
function pirateAnchor(){
    const route=explorationRoute(state.completedPaths),a=route.nodes[3],b=route.nodes[4];
    if(!a||!b||state.completed.includes('battle'))return null;
    const distance=a.distance+(b.distance-a.distance)*.3,p=sampleExploration(route,distance);
    return {distance,x:p.x+40,y:Math.max(40,p.y-95)};
}
function movePirate(dt){
    const anchor=pirateAnchor();if(!anchor||!mapMotion){if(mapMotion)mapMotion.pirate=null;return;}
    const p=mapMotion.pirate??={x:anchor.x,y:anchor.y};
    p.anchor=anchor;p.chasing=Boolean(state.pirateChasing);
    if(!p.chasing){p.x=anchor.x;p.y=anchor.y;return;}
    // Trail behind us, then pull alongside when the last encounter is reached.
    const ship=sampleExploration(mapMotion.route,state.mapDistance),close=voyageFx?.kind==='chase'||state.chaseSeen;
    const tx=ship.x+(close?-120:-210),ty=ship.y+helm.lateral+(close?-6:-30),k=1-Math.exp(-(close?2.2:.8)*dt);
    p.x+=(tx-p.x)*k;p.y+=(ty-p.y)*k;
}
function syncHelm(){if(helmPanel?.element.isConnected)helmPanel.sync(helm,state.choices.length>0);}
function shiftGear(gear){if(!state.choices.length)return;setGear(helm,gear);syncHelm();sailTutorial.notify('gear');}
function talk(lines,done,label='다음',art=false){keys.clear();closeHelp(false);voyageUI.dialogue(lines,()=>{save();done();},label,art);if(state.voyageResult){flowDialog.close();flowDialog.show();}}
function compassChoice(id,done,options){
    const q=COMPASS_CHOICES.find(q=>q.id===id);
    voyageUI.choose(q,index=>{if(!recordCompassChoice(state,id,index))return;save();talk([['티니',q.replies[index]]],()=>done(index));},options);
}
function depart(){
    startCompassVoyage(state);save();render();
    // The chart opens with the compass already in the middle and its stars out,
    // so "정말 나타났네" is said while looking at them.
    keys.clear();compassChoice('first',()=>{save();render();if(!state.sailTutorialDone)sailTutorial.start();},{intro:VOYAGE_DIALOGUE.first});
}
function choosePassage(){
    if(!state.compassVoyage||state.stage!=='reef'||state.reef.phase!=='choice'||voyageUI.active)return;
    const id=reefNodeId(state)===3?'storm':'reef';
    const select=()=>compassChoice(id,index=>commitReefChoice((id==='storm'?['north','channel','survey']:['channel','north','survey'])[index]));
    if(state.reef.storySeen)select();else{state.reef.storySeen=true;talk(VOYAGE_DIALOGUE[id],select);}
}
function afterStorm(){
    if(!state.compassVoyage||reefNodeId(state)!==3||state.stormRested)return;
    state.stormRested=true;state.voyageVisits.push('폭풍 뒤 항구');
    talk(VOYAGE_DIALOGUE.rest,()=>{save();render();},'다시 출항하기');
}
function approachBattle(kind){
    const launch=()=>{if(kind==='pirate')state.stage='battleReady';save();$('#show-battle').click();};
    if(!state.compassVoyage||state[kind+'Introduced']){launch();return;}
    state[kind+'Introduced']=true;talk(VOYAGE_DIALOGUE[kind],launch,'전투 시작');
}
export function returnFromVoyageBattle(result){
    if(!finishVoyageBattle(state,result))return false;
    enterRoad();
    const recall={개척:'떠날 때는 네가 어디까지 해낼 수 있는지 알고 싶다고 했지.',정착:'떠날 때는 오래 머물고 싶은 네 자리를 찾고 싶다고 했지.',자유:'떠날 때는 앞으로 갈 길을 스스로 정하고 싶다고 했지.'};
    state.islandSighted=false;islandTalkDone=false;islandStop=null;arrivalPause=0;landedFor=0;
    const reflect=()=>talk([...VOYAGE_DIALOGUE.reflection,['티니',recall[state.firstStar]],['티니','지금도 같은 마음이야?']],()=>compassChoice('reflection',()=>talk(VOYAGE_DIALOGUE.farewell,()=>{
        state.sailingToIsland=true;helm.thrust=0;helm.lateral=0;keys.clear();stick={x:0,y:0};save();render();
    },'별섬으로 항해')));
    talk(VOYAGE_DIALOGUE[result],()=>{
        if(state.islandSighted)reflect();else{pendingIslandDialogue=reflect;islandTalkDone=true;}
    });
    return true;
}
const forestPopupStages = new Set(['routeMissing', 'contract', 'stopped', 'topic']);
const hasForestScene = () => ['forest','fork','summary','map','reef','pond','climb'].includes(state.stage) || forestPopupStages.has(state.stage);
const chatPanel = $('#road-chat-panel'), chatLog = $('#road-chat-log');
let chatOpen = false;
let puzzleSolving=false;
let helpStage, puzzleMistakes = 0, helpSuggested = false;
function hideHelpNudge(){
    $('#road-help-nudge').hidden=true;
    $('#road-help-nudge').textContent='';
    $('#road-help').classList.remove('needs-help');
}
function recordPuzzleMistake(){
    puzzleMistakes++;
    if(puzzleMistakes<3||helpSuggested||chatOpen)return;
    helpSuggested=true;
    $('#road-help-nudge').hidden=false;
    $('#road-help-nudge').textContent='도움이 필요해?';
    $('#road-help').classList.add('needs-help');
}
let forkTransition = 0;
let forkMotion, inkMap, forkIntroElapsed=0, forkPaused=false;
let mapRenderer,mapMotion,mapResizeObserver;
let state;
try {
    sessionStorage.removeItem(STORAGE_KEY);
    sessionStorage.removeItem('gamingCatBattleTutorialSeen');
} catch { /* Continue with a fresh in-memory journey. */ }
state = freshState();
restoreHarbor(state);
export const journeyChoiceHistory = [];
const keys = new Set();
let lastTime = 0, saveElapsed = 0, animationTime = 0, lastFacing = 'front', statusTimer, returnFocus, tokenChangeTimer;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const active = () => document.body.classList.contains('game-started') && root.classList.contains('screen-active') && !document.hidden;
const el = (tag, className, text) => { const e = document.createElement(tag); if (className) e.className = className; if (text != null) e.textContent = text; return e; };
const button = (text, action, className = '') => { const b = el('button', className, text); b.type = 'button'; b.addEventListener('click', action); return b; };
const paragraph = text => el('p', '', text);
function save() {
    journeyChoiceHistory.splice(0, journeyChoiceHistory.length, ...state.choices);
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* Continue in memory. */ }
}
// ms: how long the message stays on screen.
function announce(text, ms = 5000) {
    $('#road-status').textContent = text;
    clearTimeout(statusTimer); statusTimer = setTimeout(() => { $('#road-status').textContent = ''; }, ms);
}
// The puzzle's wrong-order note is brief, and a correct cell clears it at once.
const WRONG_ORDER='순서가 맞지 않아';
function clearWrongOrder(){if($('#road-status').textContent===WRONG_ORDER){clearTimeout(statusTimer);$('#road-status').textContent='';}}
function changeStage(stage) { state.stage = stage; keys.clear(); save(); render(); if (!flowDialog.open) (view.querySelector('.road-puzzle-popup [tabindex="0"]') || view).focus({ preventScroll: true }); }
function updateResources() {
    const label = `토큰 ${state.tokens}`;
    $('#road-token').textContent = label;
    $('#road-help-token').textContent = label;
}
function openModal(title) {
    closeHelp(false);
    delete modal.dataset.layout;
    $('#road-modal-title').classList.remove('road-sr-only');
    keys.clear(); if (!modal.open) returnFocus = document.activeElement;
    $('#road-modal-title').textContent = title; body.replaceChildren();
    if (!modal.open) modal.showModal(); updateForestPrompt(); return body;
}
function closeModal() { modal.close(); }
function showHarborNote(note){
    harborRoute=[];
    const noteBody=openModal('쪽지');modal.dataset.layout='note';
    const icon=pixelIcon(note.id,note.name);icon.classList.add('road-note-record-icon');
    noteBody.append(icon,paragraph(note.text));
    playHarborSound('note-open',music.effectSettings);
}
modal.addEventListener('close', () => {
    keys.clear(); updateForestPrompt();
    if (!active()) return;
    const fallback = flowDialog.open ? flowDialog.querySelector('button') : view;
    const target = returnFocus?.isConnected && (!flowDialog.open || flowDialog.contains(returnFocus)) ? returnFocus : fallback;
    target?.focus({ preventScroll: true });
});
flowDialog.addEventListener('cancel', event => event.preventDefault());
$('#road-modal-close').addEventListener('click', closeModal);
modal.addEventListener('keydown',event=>{
    if(modal.dataset.layout!=='chest-open'||![' ','Enter'].includes(event.key)||event.isComposing)return;
    event.preventDefault();event.stopPropagation();
    if(!event.repeat)body.querySelector('.road-chest-continue')?.click();
});
function setHeader(title, instruction, progress = '') {
    $('#road-title').textContent = title; $('#road-instructions').textContent = instruction; $('#road-progress').textContent = progress;
}
function actor(kind, className = '') {
    const img = el('img', `road-sprite ${className}`);
    img.alt = kind === 'player' ? '플레이어' : 'AI 고양이 티니';
    img.src = `./images/character/${kind}/${kind}_front.png`; img.draggable = false; return img;
}
function animateActor(image, kind, dx, dy) {
    if (!image) return;
    const moving = Math.hypot(dx, dy) > 0;
    const direction = moving ? (Math.abs(dx) > Math.abs(dy) ? 'side' : dy < 0 ? 'back' : 'front') : image.dataset.facing || 'front';
    if(moving)image.dataset.facing=direction;
    if (moving && kind === 'player') lastFacing = direction;
    const frame = Math.floor(animationTime / 0.175) % 4;
    let name = `${kind}_${direction}.png`;
    if (kind === 'player' && moving && frame % 2) name = direction === 'side' ? 'player-side-walk-frame.png' : direction === 'back' ? `player_back_${frame === 1 ? 'left' : 'right'}.png` : frame === 1 ? 'player-front-walk-frame.png' : 'player-front-walk-frame-right-forward.png';
    if (kind === 'cat' && moving && frame % 2) name = direction === 'side' ? 'cat-side-squash-more.png' : direction === 'back' ? 'cat-back-squash-more.png' : 'cat-front-squash-more.png';
    const path = `./images/character/${kind}/${name}`;
    if (image.getAttribute('src') !== path) image.src = path;
    if(moving)image.style.setProperty('--flip', dx < 0 && direction === 'side' ? -1 : 1);
}
const showForestCollisionDebug = new URLSearchParams(location.search).get('collisionDebug')==='1';
let forestOcclusion;
function renderForestCollisionDebug(){
    const svg=svgEl('svg',{class:'road-collision-debug',viewBox:'0 0 1023 769','aria-hidden':'true','pointer-events':'none'});
    const defs=svgEl('defs'),mask=svgEl('mask',{id:'road-collision-blocked-mask',maskUnits:'userSpaceOnUse',x:0,y:0,width:1023,height:769});
    mask.append(svgEl('rect',{width:1023,height:769,fill:'white'}));
    for(const area of [ground]){
        const points=area.map(([x,y])=>`${x},${y}`).join(' ');
        mask.append(svgEl('polygon',{points,fill:'black'}));
    }
    defs.append(mask);svg.append(defs);
    svg.append(svgEl('rect',{width:1023,height:769,class:'road-collision-blocked-wash',mask:'url(#road-collision-blocked-mask)'}));
    for(const area of [ground]){
        const points=area.map(([x,y])=>`${x},${y}`).join(' ');
        svg.append(svgEl('polygon',{points,class:'road-collision-walkable'}));
    }
    for(const island of forestIslands){
        const points=island.map(([x,y])=>`${x},${y}`).join(' ');
        svg.append(svgEl('polygon',{points,class:'road-collision-island'}));
    }
    for(const {box:[x,y,width,height]} of props)svg.append(svgEl('rect',{x,y,width,height,class:'road-collision-prop'}));
    svg.append(svgEl('ellipse',{id:'road-debug-feet',rx:7,ry:4,fill:'#fff',stroke:'#137de8','stroke-width':2}));
    return svg;
}
let harborRenderer;
let harborStride=null,harborRoute=[],harborFollower,harborFollowerRoom,harborToastTimer,harborCameraFocus,tutorialWalkStart,tutorialInspectClicked=false;
const harborTutorial=createHarborTutorial({root,
    focusCamera(target){harborCameraFocus=target?harborTargets(state.harborRoom).find(item=>item.id===target):null;positionHarbor();},
    onStep(phase){keys.clear();harborRoute=[];tutorialWalkStart=null;if(phase==='inspect')tutorialInspectClicked=false;if(phase==='help'){clearTimeout(harborToastTimer);view.querySelector('.harbor-toast')?.remove();}if(phase!=='chat')closeHelp(false);},
    onStop(){keys.clear();harborRoute=[];tutorialWalkStart=null;closeHelp(false);view.inert=false;$('#road-controls').inert=false;},
    onComplete(){state.harborTutorialDone=true;keys.clear();save();view.focus({preventScroll:true});}
});
function harborToast(message,position='center'){
    clearTimeout(harborToastTimer);
    view.querySelector('.harbor-toast')?.remove();
    const toast=el('div','harbor-toast',message);toast.dataset.position=position;toast.setAttribute('role','status');
    view.append(toast);harborToastTimer=setTimeout(()=>toast.remove(),2200);
}
function renderHarbor(){
    const hiddenNotes=harborNotes(state);save();
    state.emptyHarborCrates??=[];
    harborRoute=[];
    if(!harborFollower||harborFollowerRoom!==state.harborRoom||(!state.tinySearch&&Math.hypot(harborFollower.x-state.player.x,harborFollower.y-state.player.y)>300)){
        harborFollower=createHarborFollower(state.player);harborFollowerRoom=state.harborRoom;
        if(state.tinySearch&&state.tinySearch.room===state.harborRoom)Object.assign(harborFollower,{x:state.tinySearch.x,y:state.tinySearch.y});
    }
    setHeader(state.harborRoom==='cabin'?'선실':'밤의 항구','');
    const viewport=el('div','road-forest-viewport harbor-viewport'),world=el('div','harbor-world');
    const [width,height]=HARBOR_SIZE[state.harborRoom];
    world.style.width=width+'px';world.style.height=height+'px';
    world.dataset.room=state.harborRoom;
    viewport.append(world);view.append(viewport);
    harborRenderer=createHarborScene(world,state,()=>{
        announce('항구 그림을 불러오지 못했어요. 다시 불러오기를 눌러 주세요.');
        view.append(button('그림 다시 불러오기',render,'harbor-retry'));
    });
    for(const target of harborTargets(state.harborRoom)){
        const foundNote=hiddenNotes.find(note=>note.crateId===target.id&&state.notes.includes(note.id));
        const knownEmpty=state.emptyHarborCrates.includes(target.id);
        const hotspot=button('',()=>{
            if(!active()||state.stage!=='forest'||modal.open||flowDialog.open||chatOpen)return;
            if(harborTutorial.phase==='inspect'&&target.id==='barrel-0'&&!tutorialInspectClicked){
                const approach=harborApproach(state.player,target,state.harborRoom);
                if(!approach)return;
                tutorialInspectClicked=true;
                harborRoute=harborPath(state.player,approach,state.harborRoom);
                harborToast('가까이 도착하면 한 번 더 클릭해 봐!','bottom');return;
            }
            if(foundNote){showHarborNote(foundNote);return;}
            if(harborTutorial.phase==='inspect'&&harborRoute.length){harborToast('가까이 도착하면 한 번 더 클릭해 봐!','bottom');return;}
            if(knownEmpty&&harborTutorial.phase!=='inspect'){harborRoute=[];keys.clear();harborToast('아무것도 없다.');return;}
            if(canUseHarborTarget(state,target)){harborRoute=[];interactForest(target);return;}
            harborToast('더 가까이 가자.','bottom');
            keys.clear();
            const approach=harborApproach(state.player,target,state.harborRoom);
            harborRoute=approach?harborPath(state.player,approach,state.harborRoom):[];
            view.focus({preventScroll:true});
        },'harbor-target');
        hotspot.style.left=target.x+'px';hotspot.style.top=target.y+'px';
        if(target.interactionBox){const [x,y,w,h]=target.interactionBox;Object.assign(hotspot.style,{left:(x+w/2)+'px',top:(y+h/2)+'px',width:w+'px',height:h+'px'});}
        hotspot.dataset.target=target.id;hotspot.setAttribute('aria-label',target.site+' 조사');
        if(isHarborContainer(target)||target.id==='chest'||target.easterEgg)hotspot.classList.add('is-searchable');
        if(knownEmpty){
            hotspot.classList.add('is-empty');
            hotspot.setAttribute('aria-label',target.site+' · 비었음');
        }
        if(foundNote){
            // A found note sits in plain view with its symbol; click it to reread.
            const [x,y,w,h]=foundNote.paper;
            hotspot.classList.add('is-found');hotspot.setAttribute('aria-label',foundNote.name+' 쪽지 다시 읽기');
            const symbol=pixelIcon(foundNote.id);symbol.classList.add('harbor-note-symbol');
            Object.assign(symbol.style,{left:(x+w/2)+'px',top:(y+h/2)+'px',zIndex:String(foundNote.foundDepth+1)});
            world.append(symbol);
        }
        world.append(hotspot);
    }
    const player=actor('player','harbor-player');world.append(player,actor('cat','harbor-cat'));
    const catButton=button('',()=>{if(active()&&!modal.open&&!flowDialog.open)showHelp();},'harbor-cat-button');
    catButton.setAttribute('aria-label','티니와 대화하기');catButton.setAttribute('aria-controls','road-chat-panel');world.append(catButton);
    world.addEventListener('click',event=>{
        if(!active()||state.stage!=='forest'||modal.open||flowDialog.open||chatOpen||event.target.closest('button'))return;
        const rect=world.getBoundingClientRect();
        const destination={x:(event.clientX-rect.left)*width/rect.width,y:(event.clientY-rect.top)*height/rect.height};
        harborRoute=harborPath(state.player,destination,state.harborRoom);
        if(harborTutorial.phase==='move'&&harborRoute.length)tutorialWalkStart={...state.player};
        view.focus({preventScroll:true});
    });
    const prompt=button('',interact,'road-interaction-prompt');prompt.id='road-forest-prompt';prompt.hidden=true;
    prompt.append(el('span','road-prompt-caption','조사'));world.append(prompt);
    {
        const notebook=button('',showNotebook,'road-notebook harbor-notebook');
        notebook.id='harbor-notebook';
        notebook.classList.toggle('is-complete',state.notes.length===NOTES.length);
        notebook.setAttribute('aria-label','모은 쪽지 '+state.notes.length+'/4'+(state.notes.length===NOTES.length?' · 모두 모았어요':'')+' · 다시 읽기');
        const paper=el('img');paper.src='./images/harbor/deck/10-clue-paper.png';paper.alt='';
        const count=el('span','harbor-note-count',state.notes.length+'/4');
        notebook.append(paper,count);view.append(notebook);
    }
    positionHarbor();
}
function positionHarbor(dx=0,dy=0){
    const world=view.querySelector('.harbor-world');if(!world)return;
    const viewport=world.parentElement,[w,h]=HARBOR_SIZE[state.harborRoom];
    // Older browsers without overflow:clip may still scroll it on focus; undo that.
    if(viewport.scrollLeft||viewport.scrollTop){viewport.scrollLeft=0;viewport.scrollTop=0;}
    // Restore the broad outdoor view; use a gentler zoom inside the tall cabin.
    const deckScale=Math.max(viewport.clientWidth/1672,viewport.clientHeight/941);
    const scale=(state.harborRoom==='cabin'
        ?Math.min(deckScale,viewport.clientWidth/1000*.9,viewport.clientHeight/1200)
        :deckScale)*1.2;
    // Crop the narrow water gutter outside the dock's left edge.
    const leftEdge=state.harborRoom==='deck'?-24*scale:0;
    const camera=harborCameraFocus??state.player;
    const tx=w*scale<=viewport.clientWidth?(viewport.clientWidth-w*scale)/2:clamp(viewport.clientWidth/2-camera.x*scale,viewport.clientWidth-w*scale,leftEdge);
    const ty=h*scale<=viewport.clientHeight?(viewport.clientHeight-h*scale)/2:clamp(viewport.clientHeight/2-camera.y*scale,viewport.clientHeight-h*scale,0);
    world.style.transform='translate('+tx+'px,'+ty+'px) scale('+scale+')';
    world.style.setProperty('--harbor-ui-scale',Math.max(1,1/scale));
    const player=world.querySelector('.harbor-player');
    // Compensate for room zoom, with a 15% character increase inside the cabin.
    const characterScale=deckScale*1.2/scale*(state.harborRoom==='cabin'?1.15:1);
    player.style.width=(80*characterScale)+'px';player.style.height=(106*characterScale)+'px';
    player.style.left=state.player.x+'px';player.style.top=state.player.y+'px';player.style.zIndex=Math.round(state.player.y);
    const cat=world.querySelector('.harbor-cat');
    if(cat&&harborFollower){
        Object.assign(cat.style,{width:60*characterScale+'px',height:66*characterScale+'px',left:harborFollower.x+'px',top:harborFollower.y+'px',zIndex:String(Math.round(harborFollower.y))});
        const catButton=world.querySelector('.harbor-cat-button');
        if(catButton)Object.assign(catButton.style,{width:60*characterScale+'px',height:66*characterScale+'px',left:harborFollower.x+'px',top:harborFollower.y+'px',zIndex:String(Math.round(harborFollower.y)+1)});
        animateActor(cat,'cat',harborFollower.dx,harborFollower.dy);
    }
    animateActor(player,'player',dx,dy);harborRenderer?.update(animationTime);updateForestPrompt();
}
function renderForest() {
    setHeader('이름 없는 숲', 'WASD 이동 · E 상호작용');
    const viewport = el('div','road-forest-viewport'), world = el('div','road-forest-world');
    const bg = el('img','road-forest-image'); bg.src = './images/backgrounds/road_white.png'; bg.alt = '갈림길이 있는 어두운 숲'; bg.draggable = false; world.append(bg);
    forestOcclusion=createForestOcclusion();world.append(forestOcclusion.element);
    if(state.stage==='forest'&&showForestCollisionDebug){
        world.append(renderForestCollisionDebug());
        const legend=el('div','road-collision-legend');
        for(const [kind,label] of [['walkable','이동 가능 영역'],['blocked','이동 불가 영역'],['island','숲 장애물'],['prop','오브젝트 발밑 충돌']]){
            const item=el('span',`road-collision-legend-item ${kind}`);item.append(el('i'),el('span','',label));legend.append(item);
        }
        view.append(legend);
    }
    for (const note of NOTES.filter(note => state.notes.includes(note.id))) {
        const b = button('', () => interactForest(note), 'road-note'); b.append(pixelIcon(note.id)); b.setAttribute('aria-label',`${note.name} 쪽지${state.notes.includes(note.id) ? ' · 읽음' : ''}`);
        b.classList.toggle('is-read',state.notes.includes(note.id)); b.style.left = `${note.x}px`; b.style.top = `${note.y}px`; world.append(b);
    }
    const sign = button('',()=>interactForest(FOREST_SIGN),'road-sign-object'), image = el('img');
    image.src = './images/road/sign-transparent-outline-fixed.png'; image.alt = '잠긴 표지판'; sign.append(image); sign.style.left='550px'; sign.style.top='470px';
    const prompt=button('',interact,'road-interaction-prompt');
    prompt.id='road-forest-prompt';prompt.hidden=true;
    prompt.append(el('kbd','','E'),el('span','road-prompt-caption','조사'));
    world.append(sign,actor('player','road-forest-player'),prompt); viewport.append(world); view.append(viewport);
    if (state.notes.length) view.append(button(`쪽지 모음 ${state.notes.length}/4`,showNotebook,'road-notebook'));
    positionForest();
}
function positionForest(dx=0,dy=0) {
    if(view.querySelector(".harbor-world")){positionHarbor(dx,dy);return;}
    const world = view.querySelector('.road-forest-world'), viewport = view.querySelector('.road-forest-viewport'); if (!world) return;
    // Cover the screen with the forest instead of reserving letterbox bars.
    // The camera still follows the player, so cropped trails remain reachable.
    const scale = Math.max(viewport.clientWidth/1023,viewport.clientHeight/769,1.25);
    const tx = clamp(viewport.clientWidth/2-state.player.x*scale,Math.min(0,viewport.clientWidth-1023*scale),Math.max(0,(viewport.clientWidth-1023*scale)/2));
    const ty = clamp(viewport.clientHeight/2-state.player.y*scale,Math.min(0,viewport.clientHeight-769*scale),0);
    world.style.transform=`translate(${tx}px,${ty}px) scale(${scale})`;
    const player = world.querySelector('.road-forest-player'); player.style.left=`${state.player.x}px`; player.style.top=`${state.player.y}px`; animateActor(player,'player',dx,dy);
    forestOcclusion?.update(state.player.y);
    world.querySelector('.road-sign-object').style.zIndex=state.player.y<483?'4':'2';
    const feet=world.querySelector('#road-debug-feet');
    if(feet){feet.setAttribute('cx',state.player.x);feet.setAttribute('cy',state.player.y);}
    updateForestPrompt();
}
function updateForestPrompt(){
    const prompt=$('#road-forest-prompt');if(!prompt)return;
    const target=state.stage==='forest'&&!modal.open&&!chatOpen?nearbyHarborTarget(state.player,state.harborRoom):null;
    prompt.hidden=!target;
    view.querySelectorAll('.harbor-target').forEach(b=>{b.tabIndex=target?.id===b.dataset.target||b.classList.contains('is-found')||b.classList.contains('is-empty')?0:-1;});
    if(!target)return;
    prompt.style.left=`${target.x}px`;prompt.style.top=`${target.interactionBox?target.interactionBox[1]-12:target.y-38}px`;
    const discovered=harborNotes(state).some(note=>note.crateId===target.id&&state.notes.includes(note.id));
    const label=target.id==='chest'?(state.chestOpened?'열린 보물상자':'자물쇠 확인'):target.id==='cabin-entry'?'선실로 내려가기':target.id==='cabin-exit'?'갑판으로 올라가기':discovered?'쪽지 다시 읽기':'조사';
    prompt.querySelector('.road-prompt-caption').textContent=label;
    prompt.setAttribute('aria-label',label);
}
function showNotebook() { if(state.notesInferred&&state.notes.length===4){showInferredNotes();return;}const b=openModal('주운 쪽지'); if(!state.notes.length)b.append(paragraph('아직 모은 쪽지가 없어. 부두와 배의 상자, 나무통을 조사해 보자!'));for(const note of NOTES.filter(n=>state.notes.includes(n.id))) {const icon=pixelIcon(note.id,note.name);icon.classList.add('road-note-record-icon');b.append(icon,paragraph(note.text));} }
function interactForest(target) {
    if (!active()||modal.open||chatOpen)return;
    if (!canUseHarborTarget(state,target)) { harborToast('더 가까이 가자.','bottom'); return; }
    if(target.easterEgg){
        harborRoute=[];
        if(!state.events.some(e=>e.type==='cabin-easter-egg'&&e.id===target.id)){
            state.events.push({type:'cabin-easter-egg',id:target.id});save();render();
        }
        const noteBody=openModal('쪽지');modal.dataset.layout='note';
        const note=target.easterEgg;
        if(note.icon){const icon=pixelIcon(note.icon,note.name);icon.classList.add('road-note-record-icon');noteBody.append(icon);}
        const copy=paragraph(note.text);copy.style.whiteSpace='pre-line';noteBody.append(copy);
        return;
    }
    if(isHarborContainer(target)){
        harborRoute=[];
        const note=harborNotes(state).find(item=>item.crateId===target.id);
        if(!note){
            state.emptyHarborCrates??=[];
            // An empty crate or barrel: the lid sound, only the first time it is opened.
            if(!state.emptyHarborCrates.includes(target.id)){playHarborSound('crate-empty',music.effectSettings);state.emptyHarborCrates.push(target.id);save();render();}
            harborToast('아무것도 없다.');harborTutorial.notify('inspected');return;
        }
        if(discoverNote(state,note)){save();render();}
        showHarborNote(note);return;
    }
    if(target.id==='cabin-entry'||target.id==='cabin-exit'){if(state.tinySearch){harborToast('티니가 돌아올 때까지 기다려 줘.');return;}changeHarborRoom(state);keys.clear();save();render();view.focus({preventScroll:true});return;}
    if(target.id==='chest'){if(state.chestOpened)showOpenedChest();else showPassword();return;}
    const discovered=discoverNote(state,target);
    if (discovered) { save(); render(); }
    const noteBody=openModal('');modal.dataset.layout='note';
    const icon=pixelIcon(target.id,target.name);icon.classList.add('road-note-record-icon');
    noteBody.append(icon,paragraph(target.text));
    updateForestPrompt();
}
function showOpenedChest(){
    harborTutorial.stop();
    // The same parchment window as the chest lock: title, the compass, and a button.
    const b=openModal('보물상자가 열렸다!');modal.dataset.layout='chest-open';
    const item=el('figure','road-chest-item road-chest-compass');item.append(compassArt());
    b.append(item,button('나침반 꺼내기',()=>{closeModal();talk(VOYAGE_DIALOGUE.discovery,depart,'출항하기',true);},'road-chest-continue'));
    b.querySelector('.road-chest-continue').focus();
}
function showPassword() {
    const b=openModal('보물상자의 자물쇠');
    modal.dataset.layout='sign';
    // Keep the chest title visible; the inscription preserves the original clue order.
    const inscription=el('p','road-sign-inscription');
    inscription.append(el('span','','자신의 선택에 따라 잎은 떨어지고 달은 뜨고'),el('span','','비는 내리고 별은 빛난다.'));b.append(inscription);
    const form=el('form','road-sign-form'),label=el('p','road-sign-label','네 자리 암호'),slots=el('div','road-password-slots'),feedback=el('p','road-sign-feedback');
    label.id='road-password-label';slots.setAttribute('role','group');slots.setAttribute('aria-labelledby',label.id);
    feedback.id='road-password-feedback';feedback.setAttribute('role','status');
    let rejecting=false;
    const inputs=Array.from({length:4},(_,i)=>{
        const input=el('input');input.type='text';input.inputMode='numeric';input.maxLength=1;input.autocomplete='off';input.placeholder='_';
        input.setAttribute('aria-label',`암호 ${i+1}번째 숫자`);input.setAttribute('aria-describedby',feedback.id);
        input.addEventListener('focus',()=>input.select());
        input.addEventListener('input',()=>{
            input.value=input.value.replace(/[^0-9]/g,'').slice(-1);
            if(input.value&&i<3)inputs[i+1].focus();
        });
        input.addEventListener('paste',event=>{
            event.preventDefault();const digits=event.clipboardData.getData('text').replace(/[^0-9]/g,'').slice(0,4-i);
            if(!digits)return;[...digits].forEach((digit,n)=>inputs[i+n].value=digit);inputs[Math.min(3,i+digits.length)].focus();
        });
        input.addEventListener('keydown',event=>{
            if(event.key==='Backspace'){event.preventDefault();if(input.value)input.value='';else if(i){inputs[i-1].value='';inputs[i-1].focus();}}
            if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();inputs[clamp(i+(event.key==='ArrowLeft'?-1:1),0,3)].focus();}
        });slots.append(input);return input;
    });
    const submit=button('자물쇠 열기',()=>{},'road-sign-submit');submit.type='submit';
    form.append(label,slots,submit,feedback);
    form.addEventListener('submit',event=>{
        event.preventDefault();if(rejecting)return;
        if(inputs.some(input=>!input.value)){feedback.textContent='네 자리 숫자를 모두 새겨 주세요.';inputs.find(input=>!input.value).focus();return;}
        if(unlockHarborChest(state,inputs.map(input=>input.value).join(''))){playHarborSound('chest-unlock',music.effectSettings);closeModal();save();render();showOpenedChest();return;}
        rejecting=true;feedback.textContent='자물쇠가 열리지 않습니다. 다시 시도해 주세요.';slots.classList.add('is-wrong');submit.disabled=true;
        inputs.forEach(input=>{input.disabled=true;input.setAttribute('aria-invalid','true');});
        setTimeout(()=>{slots.classList.remove('is-wrong');inputs.forEach(input=>{input.value='';input.disabled=false;input.removeAttribute('aria-invalid');});submit.disabled=false;rejecting=false;if(modal.open&&slots.isConnected)inputs[0].focus();},550);
    });
    b.append(form);inputs[0].focus();
}
function renderCard(kicker,title,text,actions) {
    const card=el('article','road-card'), heading=el('h2','',title);
    const isPopup=forestPopupStages.has(state.stage);
    if(isPopup)heading.id='road-flow-title';
    if(kicker)card.append(el('span','road-eyebrow',kicker));
    card.append(heading,paragraph(text));
    const row=el('div','road-actions'); for(const [label,fn] of actions)row.append(button(label,fn));card.append(row);
    (isPopup?flowDialog:view).append(card);return card;
}
function intro(stage){renderIntroduction(flowDialog,stage,{effects:()=>music.effectSettings,advance:changeStage,criterion:VOYAGE_CRITERIA[state.voyageCriterion]?.log||'—'});}
const NS='http://www.w3.org/2000/svg';
function svgEl(tag,attrs={},text){const n=document.createElementNS(NS,tag);Object.entries(attrs).forEach(([k,v])=>n.setAttribute(k,v));if(text!=null)n.textContent=text;return n;}
function forkScenario(){return SCENARIOS[state.topic][state.inkJourney.index];}
function syncForkControls(){
    const j=state.inkJourney,q=forkScenario(),sheet=view.querySelector('.road-ink-map');if(!sheet)return;
    sheet.dataset.stageState=j.phase;
    sheet.dataset.cameraX=j.cameraX.toFixed(2);sheet.dataset.zoom=j.zoom.toFixed(3);
    sheet.querySelector('h2').textContent=j.phase===STAGE_STATE.COMPLETE?'나의 선택으로 완성한 해도':q.prompt;
    sheet.querySelector('.road-ink-description').textContent=j.phase===STAGE_STATE.COMPLETE?'완성된 선택 기록: '+state.choices.map((c,i)=>(i+1)+'. '+c.label).join(', '):'WASD 또는 방향키로 자유롭게 걸어 랜드마크에 도착하세요. 티니의 추천: '+q.options[q.recommended]+'. '+q.reason;
    sheet.querySelector('.road-ink-pause').hidden=j.phase===STAGE_STATE.COMPLETE;
    sheet.querySelector('.road-ink-finish').hidden=j.phase!==STAGE_STATE.COMPLETE;
}
function renderFork(){
    const j=state.inkJourney,q=forkScenario();
    setHeader(q.prompt,'',String(Math.min(5,state.choices.length+1))+' / 05');
    forkMotion=createForkMotion(j.arrivedFork??state.fork);forkIntroElapsed=j.index>0?4:0;forkPaused=false;
    if(j.arrivalActors){forkMotion.player={...j.arrivalActors.player};forkMotion.cat={...j.arrivalActors.cat};}
    const viewport=el('div','road-ink-viewport'),sheet=el('section','road-ink-map');
    sheet.setAttribute('aria-label','잉크로 그리는 선택 지도');
    const title=el('h2','road-sr-only',q.prompt),desc=el('p','road-sr-only road-ink-description',
        'WASD 또는 방향키로 이동합니다. 티니는 추천 길로 당깁니다. Space: 일시정지. 추천: '+q.options[q.recommended]+'. '+q.reason);
    const canvas=el('canvas','road-ink-canvas');canvas.setAttribute('aria-hidden','true');
    const pause=button('Ⅱ 잠시 멈춤',()=>{forkPaused=!forkPaused;pause.textContent=forkPaused?'▶ 계속 걷기':'Ⅱ 잠시 멈춤';pause.setAttribute('aria-pressed',String(forkPaused));},'road-ink-pause');
    pause.setAttribute('aria-pressed','false');
    const finish=button('항해 시작하기',()=>changeStage('map'),'road-ink-finish');finish.hidden=true;
    sheet.append(canvas,title,desc,pause,finish);
    viewport.append(sheet);view.append(viewport);inkMap=createInkMap(canvas);syncForkControls();drawFork();
}
function drawFork(dt=0){
    const j=state.inkJourney,q=forkScenario();if(!q||!forkMotion)return;
    const frozen=[STAGE_STATE.ARRIVED,STAGE_STATE.PANNING,STAGE_STATE.ZOOMING,STAGE_STATE.COMPLETE].includes(j.phase);
    const f=frozen?j.arrivedFork:state.fork;
    if(!frozen)updateForkMotion(forkMotion,f,q.recommended,dt);
    inkMap.draw(q,f,forkMotion,j.index+1,state.interest||state.topic,{intro:Math.max(0,4-forkIntroElapsed),paused:forkPaused,journey:j,completedPaths:state.completedPaths});
    const sheet=view.querySelector('.road-ink-map');sheet.dataset.cameraX=j.cameraX.toFixed(2);sheet.dataset.zoom=j.zoom.toFixed(3);
}
function renderMap(summary=false){
    if(summary){depart();return;}
    setHeader(state.stage==='reef'?'나의 항해도 : '+reefTitle(state):'나의 항해도','','');
    const viewport=el('div','road-explore-viewport'),sheet=el('section','road-ink-map road-explore-map');
    sheet.setAttribute('aria-label','나의 항해도');
    sheet.append(el('h2','road-sr-only',state.stage==='reef'?'나의 항해도 : '+reefTitle(state):'나의 항해도'));
    const description=el('p','road-sr-only road-explore-description');
    description.setAttribute('aria-live','polite');sheet.append(description);
    const canvas=el('canvas','road-ink-canvas');canvas.setAttribute('aria-hidden','true');sheet.append(canvas);
    const action=button('',interact,'road-explore-action');action.hidden=true;sheet.append(action);
    for(const [direction,label] of [['left','A'],['right','D']]){
        const control=button('',()=>{},'road-explore-move');
        control.dataset.direction=direction;control.setAttribute('aria-label',direction==='left'?'이전 항로로 이동':'다음 항로로 이동');
        control.textContent=label;
        control.addEventListener('pointerdown',event=>{
            event.preventDefault();if(state.stage!=='map'||modal.open||chatOpen)return;
            keys.clear();keys.add(direction);control.setPointerCapture(event.pointerId);
        });
        for(const event of ['pointerup','pointercancel','lostpointercapture'])control.addEventListener(event,()=>keys.delete(direction));
        control.addEventListener('keydown',event=>{if([' ','Enter'].includes(event.key)){event.preventDefault();keys.add(direction);}});
        control.addEventListener('keyup',()=>keys.delete(direction));sheet.append(control);
    }
    if(state.compassVoyage){
        sheet.dataset.voyage='true';
        stick={x:0,y:0};
        helmPanel=createHelmPanel({
            onGear:gear=>{if(gear!==helm.gear)shiftGear(gear);},
            onStick:(x,y)=>{stick=state.choices.length&&!voyageFx?.blocking?{x,y}:{x:0,y:0};},
        });
        sheet.append(helmPanel.element);
    }
    viewport.append(sheet);view.append(viewport);
    const resize=()=>{
        const width=Math.min(800,Math.max(480,Math.round(viewport.clientWidth)));
        if(mapRenderer&&canvas.width===width)return;
        sheet.style.aspectRatio=width+'/480';
        mapRenderer=createInkMap(canvas,{width});
        if(!mapMotion||mapMotion.route!==explorationRoute(state.completedPaths)||mapMotion.width!==width){
            mapMotion=createExplorationMotion(state,width);restorePuzzleView(state,mapMotion);
        }
        delete sheet.dataset.status;
        drawMap();
    };
    resize();mapResizeObserver=new ResizeObserver(resize);mapResizeObserver.observe(viewport);syncHelm();
}
// While the coconut pirates throw rocks the chart eases in on the ship and the
// pirates (in ink-map's camera, like the reef close-ups). It stays close through
// the battle and the captives' rescue choice, and eases back out only once that
// choice (and its boarding/repair scene) is over.
let pirateZoomK=null;
function pirateSceneHeld(){
    if(!state.compassVoyage||!state.volleySeen)return false;
    return rescueChoice()===undefined||['board','repair'].includes(voyageFx?.kind);
}
function volleyZoom(dt=0){
    const fx=voyageFx?.kind==='volley'?voyageFx:null;
    if(fx)pirateZoomK=Math.max(pirateZoomK??0,Math.min(1,fx.t/1.1));
    else{
        const target=pirateSceneHeld()?1:0;
        if(pirateZoomK===null)pirateZoomK=target;
        else pirateZoomK=target>pirateZoomK?Math.min(target,pirateZoomK+dt/1.1):Math.max(target,pirateZoomK-dt/.9);
    }
    const k=pirateZoomK,e=k*k*(3-2*k);
    return 1+.6*e;
}
function drawMap(dt=0){
    if(!mapRenderer||!mapMotion)return;
    updateExplorationMotion(mapMotion,state,dt,reefMapPoint(state,state.mapDistance));
    if(state.compassVoyage){
        // The course line is drawn ahead only after a star is chosen, then grows to the next obstacle.
        const target=courseRevealTarget(state);
        mapMotion.courseReveal??=Math.min(target,state.mapFurthest);
        mapMotion.courseReveal=Math.min(target,Math.max(mapMotion.courseReveal,mapMotion.courseReveal+320*dt));
        mapMotion.helm=helm;mapMotion.fx=voyageFx;mapMotion.zoom=volleyZoom(dt);movePirate(dt);
    }
    if(state.stage==='reef'){
        mapRenderer.drawReef(state,mapMotion);
        const sheet=view.querySelector('.road-explore-map');if(!sheet)return;
        sheet.dataset.reefPhase=state.reef.phase;
        root.dataset.reefPhase=state.reef.phase;
        sheet.dataset.reefZoom=(state.reef.zoomProgress??1).toFixed(3);
        sheet.dataset.recommendation=reefRecommendation(state).choice;
        sheet.querySelector('.road-explore-action').hidden=true;
        sheet.querySelectorAll('.road-explore-move').forEach(b=>b.disabled=true);
        if(sheet.querySelector('.road-reef-panel')?.dataset.phase!==state.reef.phase)renderReefPanel();
        updateReefRhythm(sheet.querySelector('.road-reef-panel'),state);
        return;
    }
    if(state.stage===reefKind(state)&&state.reef?.phase==='channel')mapRenderer.drawReef(state,mapMotion);
    else mapRenderer.drawExploration(state,mapMotion);
    const at=mapEncounter(state),sheet=view.querySelector('.road-explore-map');if(!sheet)return;
    const puzzleOpen=isPuzzleOpen(state),celebrating=isCelebrating(mapMotion);
    sheet.dataset.cameraX=mapMotion.cameraX.toFixed(2);sheet.dataset.distance=state.mapDistance.toFixed(2);
    sheet.dataset.blocked=at?.id??'';sheet.dataset.furthest=state.mapFurthest.toFixed(2);
    sheet.dataset.isBlocked=String(Boolean(at)||celebrating);sheet.dataset.puzzleOpen=String(puzzleOpen);
    sheet.dataset.clearedNodes=state.completed.map(puzzleNodeId).filter(Boolean).join(',');
    sheet.dataset.clearEffect=mapMotion.clearEffect?.nodeId??'';
    const action=sheet.querySelector('.road-explore-action'),status=puzzleOpen?'puzzle:'+state.stage:celebrating?'clearing':at?.id??'walking';
    if(sheet.dataset.status!==status){
        sheet.dataset.status=status;action.hidden=!at||puzzleOpen||celebrating||state.compassVoyage;action.disabled=action.hidden;action.dataset.encounter=at?.id??'';
        sheet.querySelectorAll('.road-explore-move').forEach(b=>{b.disabled=puzzleOpen||celebrating;});
        if(at&&!puzzleOpen){
            const label=at.id==='battle'?'해적과의 전투 [E]':at.id==='tutorial'?'코코넛 해적과 전투 [E]':at.label+' 돌파 [E]';
            action.textContent=label;
        }
        sheet.querySelector('.road-explore-description').textContent=state.compassVoyage&&!at&&!puzzleOpen&&!celebrating?'항해하기를 눌러 출항하고, W/S 또는 위아래 방향키로 키를 돌려 떠다니는 장애물을 피하세요.':puzzleOpen?'오른쪽 퍼즐 패널에서 장애물을 돌파하는 중입니다. 지도 이동은 잠시 멈춥니다.':celebrating?'돌이 사라지고 잉크 길이 이어졌습니다.':at?(at.id==='battle'||at.id==='tutorial'?(at.id==='battle'&&state.compassVoyage?'해적선이 쫓아온다! ':'!공격을 받았다! ')+at.label:'! '+at.label+objectParticle(at.label)+' 만났다 !')+'. A/D 또는 좌우 방향키로 이동 (막힘). E로 '+(at.id==='battle'?'해적과의 전투.':at.id==='tutorial'?'코코넛 해적과 전투.':at.label+' 돌파.'):'A/D 또는 좌우 방향키로 직접 그린 잉크 길을 탐험하세요.';
    }
}
function renderReefPanel(){
    const sheet=view.querySelector('.road-explore-map');if(!sheet)return;
    if(state.compassVoyage&&state.reef.phase==='choice'){
        sheet.querySelector('.road-reef-panel')?.remove();
        if(!reefChoiceQueued&&!voyageUI.active){reefChoiceQueued=true;queueMicrotask(()=>{reefChoiceQueued=false;choosePassage();});}
        return;
    }
    sheet.querySelector('.road-explore-description').textContent=state.reef.phase==='choice'?'WASD 또는 방향키로 배를 움직여 '+['north','channel',...(state.reef.surveySolved?[]:['survey'])].map(choice=>reefChoiceLabel(state,choice)).join(', ')+' 핀에 도착하면 선택됩니다. 티니: '+reefRecommendation(state).text:state.reef.phase==='survey'?'노트가 왼쪽 판정 링에 들어오면 방향키 또는 WASD를 누르세요. '+surveyOrder()+' 순서로 '+SURVEY_STEPS+'번 성공하면 물길을 발견합니다.':state.reef.phase==='zoom'?reefTitle(state)+objectParticle(reefTitle(state))+' 확대하는 중입니다.':'';
    sheet.querySelector('.road-reef-panel')?.remove();
    sheet.append(reefPanel(state,{
        back:()=>{returnToReef(state);save();renderReefPanel();drawMap();},
        note:direction=>{
            if(!active()||modal.open||flowDialog.open||chatOpen||state.stage!=='reef'||state.reef.phase!=='survey')return;
            pressSurvey(direction);
            save();drawMap();
        },
    }));
}
function commitReefChoice(choice){
    if(!selectReef(state,choice))return;
    keys.clear();save();
    announce(reefChoiceLabel(state,choice)+' 항로를 선택했습니다.');
    if(choice==='channel'&&!state.reef.surveySolved){state.stage='map';openPuzzle(reefNodeId(state));}
    else{renderReefPanel();drawMap();}
}
function openReef(){if(!enterReef(state))return;keys.clear();save();render();}
function openPuzzle(nodeId){
    if(!openNodePuzzle(state,nodeId,mapMotion))return;
    view.querySelector('.road-reef-panel')?.remove();
    const sheet=view.querySelector('.road-explore-map');if(sheet)delete sheet.dataset.reefPhase;
    keys.clear();root.dataset.stage=state.stage;helpStage=state.stage;puzzleMistakes=0;helpSuggested=false;hideHelpNudge();save();
    renderPuzzle({nodeId});view.querySelector('.road-puzzle-dock [tabindex="0"]')?.focus({preventScroll:true});
}
function closePuzzlePanel(){
    view.querySelector('.road-puzzle-dock')?.remove();
    const sheet=view.querySelector('.road-explore-map');if(sheet)delete sheet.dataset.puzzleNode;
    root.dataset.stage=state.stage;keys.clear();helpStage=state.stage;puzzleMistakes=0;helpSuggested=false;hideHelpNudge();drawMap();save();
}
function cancelPuzzle(){
    const reefPuzzle=state.reef?.phase==='channel'&&state.stage===reefKind(state);
    if(!cancelNodePuzzle(state))return;
    if(reefPuzzle){state.reef??={phase:'choice',choice:null,progress:0,inspected:[],surveySolved:false};returnToReef(state);save();render();return;}
    closePuzzlePanel();view.querySelector('.road-explore-action')?.focus({preventScroll:true});
}
function onPuzzleSuccess(nodeId){
    if(!completeNodePuzzle(state,nodeId,mapMotion))return false;
    if(state.reef?.phase==='channel'&&nodeId===reefNodeId(state)){sailReefChannel(state);delete mapMotion.clearEffect;keys.clear();save();render();return true;}
    closePuzzlePanel();view.focus({preventScroll:true});announce('돌이 사라지고 길이 이어졌습니다. 티니와 다시 걸어 보세요.');return true;
}
function renderPuzzle({nodeId}){
    const kind=NODE_PUZZLES[nodeId];if(!kind)return;
    const tiles=puzzleTiles(state,kind);
    if(!view.querySelector('.road-explore-map'))renderMap();
    const map=view.querySelector('.road-explore-map');
    map.querySelector('.road-puzzle-dock')?.remove();map.dataset.puzzleNode=nodeId;
    drawMap();
    const title=kind==='pond'?'암초 퍼즐':'폭풍우 퍼즐';
    setHeader(title,'');
    const popup=el('section','road-puzzle-popup road-puzzle-dock');popup.dataset.nodeId=nodeId;
    popup.setAttribute('role','dialog');popup.setAttribute('aria-modal','false');popup.setAttribute('aria-labelledby','road-puzzle-title');
    popup.append(el('p','road-puzzle-kicker','장애물 돌파 · '+String(nodeId).padStart(2,'0')));
    const top=el('header','road-puzzle-titlebar'),heading=el('h2','',title);heading.id='road-puzzle-title';
    const close=button('×',cancelPuzzle);close.setAttribute('aria-label','퍼즐 닫기');top.append(heading,close);popup.append(top);
    const wrap=el('div',`road-puzzle-wrap ${kind}`),board=el('div','road-puzzle-board');board.setAttribute('role','group');board.setAttribute('aria-label',kind==='pond'?'암초 퍼즐 판':'폭풍우 퍼즐 판');
    for(let i=0;i<16;i++){const current=state.puzzle[kind]===i,b=button('',()=>selectStone(kind,i),'road-stone');b.dataset.cell=i;b.tabIndex=current?0:-1;b.classList.toggle('is-current',current);
        if(kind==='pond'){
            const [dir,n]=tiles[i],paws=el('span','road-paw-cluster');paws.dataset.count=n;
            for(let paw=0;paw<n;paw++){const icon=pixelIcon('paw');icon.style.transform=`rotate(${{'↑':0,'→':90,'↓':180,'←':270}[dir]}deg)`;paws.append(icon);}
            if(!n)paws.append(pixelIcon('star'));
            b.append(paws);b.classList.toggle('is-lit',state.pondTrail.includes(i));b.setAttribute('aria-pressed',String(state.pondTrail.includes(i)));
        }else{b.append(el('span','road-stone-code',String(tiles[i]).padStart(2,'0')));b.classList.toggle('is-lit',state.climbTrail.includes(i));b.setAttribute('aria-pressed',String(state.climbTrail.includes(i)));}
        if(i===0)b.classList.add('is-start');
        if(i===0||(kind==='pond'&&i===15))b.append(el('small',i===0?'road-stone-start':'',i===0?'시작':'도착'));if(current)b.append(el('span','road-current-marker','●'));
        b.setAttribute('aria-label',`${Math.floor(i/4)+1}행 ${i%4+1}열, ${kind==='pond'?tiles[i].join(' '):String(tiles[i]).padStart(2,'0')}${current?', 현재 위치':''}${kind==='pond'&&i===15?', 도착':''}`);board.append(b);
    }
    board.addEventListener('keydown',e=>{const dirs={ArrowLeft:-1,ArrowRight:1,ArrowUp:-4,ArrowDown:4};if(!(e.key in dirs))return;e.preventDefault();e.stopPropagation();const from=Number(e.target.dataset.cell);if(!Number.isInteger(from))return;board.querySelector(`[data-cell="${clamp(from+dirs[e.key],0,15)}"]`)?.focus();});
    const actions=el('div','road-actions');actions.append(el('span','road-puzzle-progress',`${(kind==='pond'?state.pondTrail:state.climbTrail).length} / 16`),button('다시',()=>{resetPuzzleProgress(state,kind);save();renderPuzzle({nodeId});view.querySelector('[data-cell="0"]')?.focus({preventScroll:true});}));
    wrap.append(board,actions);popup.append(wrap);map.append(popup);
    if(puzzleSolving)wrap.querySelectorAll('button').forEach(button=>{button.disabled=true;});
}
async function playPuzzleSolution(){
    if(puzzleSolving)return;
    const currentState=state,kind=state.stage,nodeId=puzzleNodeId(kind),tiles=puzzleTiles(state,kind);
    const trail=kind==='pond'?state.pondTrail:state.climbTrail;
    let path=solvePuzzle(kind,state.puzzle[kind],trail,state);
    if(!path.length){resetPuzzleProgress(state,kind);path=solvePuzzle(kind,0,[],state);}
    else if(trail.length)path=path.slice(1);
    closeHelp(false);puzzleSolving=true;keys.clear();
    const valid=()=>state===currentState&&state.stage===kind&&puzzleTiles(state,kind)===tiles&&active();
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    try{
        renderPuzzle({nodeId});
        for(const cell of path){
            await pause(400);
            if(!valid())return;
            selectStone(kind,cell,true);
        }
        await pause(650);
        if(valid())onPuzzleSuccess(nodeId);
    }finally{
        puzzleSolving=false;
        if(isPuzzleOpen(state)&&active())renderPuzzle({nodeId:puzzleNodeId(state.stage)});
    }
}
// 해류 타기: a hit plays its melody note. A miss (wrong key or a note let past)
// plays the "wrong" sound from syncSurveyBeat when the round resets.
function pressSurvey(direction){
    if(playReefNote(state,direction)==='hit')playSurveyBeep(music.effectSettings,state.reef.rhythm.hits-1);
}
function selectStone(kind,index,automatic=false){
    if(puzzleSolving&&!automatic)return;
    {
        const result=kind==='pond'?pressPondStone(state,index):pressClimbStone(state,index);
        // Right and wrong cells sound different; Tiny's automatic solve stays quiet.
        if(!automatic){
            if(result==='wrong'||result==='backtrack')playWrong(music.effectSettings);
            else if(result==='complete')playComplete(music.effectSettings);
            else if(result==='correct')playCorrect(music.effectSettings,(kind==='pond'?state.pondTrail:state.climbTrail).length-1);
        }
        if(result==='wrong'||result==='backtrack')recordPuzzleMistake();
        if(result==='wrong'){const target=view.querySelector(`[data-cell="${index}"]`);target?.classList.add('is-wrong');setTimeout(()=>target?.classList.remove('is-wrong'),350);announce(WRONG_ORDER,1200);return;}
        if(result==='backtrack'){save();renderPuzzle({nodeId:puzzleNodeId(kind)});view.querySelector(`[data-cell="${state.puzzle[kind]}"]`)?.focus({preventScroll:true});announce(WRONG_ORDER,1200);return;}
        clearWrongOrder();
    }
    puzzleMistakes=0;hideHelpNudge();
    state.puzzle[kind]=index;
    if(automatic){save();renderPuzzle({nodeId:puzzleNodeId(kind)});return;}
    if(!onPuzzleSuccess(puzzleNodeId(kind))){save();renderPuzzle({nodeId:puzzleNodeId(kind)});view.querySelector(`[data-cell="${index}"]`)?.focus({preventScroll:true});}
}
function interact(){
    if(!active()||modal.open||flowDialog.open||chatOpen)return;
    if(state.stage==='forest'){const target=nearbyHarborTarget(state.player,state.harborRoom);if(target)interactForest(target);else announce('부두와 배 위의 상자를 클릭해서 조사해 보자.');}
    else if(state.stage==='map'){
        const at=mapEncounter(state);
        if(!at){announce('잉크 길을 따라 다음 구역으로 이동하세요.');return;}
        if(at.id==='tutorial')approachBattle('tutorial');
        else if(at.id==='battle')approachBattle('pirate');
        else if(['pond','climb'].includes(at.id))openReef();else openPuzzle(at.at);
    }
}
function helpAnswer(command){
    const stage=state.stage;
    if(stage==='forest'){
        if(command==='hint'){
            const hints=[
                '쪽지는 상자와 나무통 안에 숨겨져 있어. 가까이 가서 조사해 봐!',
                '보물상자에 새겨진 단어들 순서가 중요해!',
                '쪽지에서 실제로 선택한 길을 나타내는 숫자를 찾아보자!',
                '부두 상자에 2개, 배 위 상자와 나무통에 1개씩 숨겨져 있어! 가까이 가서 조사해 봐.',
            ];
            const previousHints=state.chat.filter(item=>item.command==='hint'&&item.stage==='forest').length;
            return hints[Math.min(previousHints,hints.length-1)];
        }
        return {plan:'부두와 배 위의 상자를 클릭해 가까이 간 뒤, 다시 클릭해서 조사해 봐. 발견한 쪽지는 바로 모을 수 있어. 네 쪽지에서 실제로 선택한 숫자를 보물상자의 상징 순서로 놓으면 돼',solve:'잎은 3, 달은 1, 비는 4, 별은 2야. 보물상자의 암호는 3142야.'}[command];
    }
    if(stage==='pond'||stage==='climb')return puzzleHelpAnswer(state,command);
    if(stage==='fork'){const q=forkScenario();return{hint:'추천의 이유와 내가 중요하게 생각하는 것을 나란히 놓아 보세요.',plan:'WASD 또는 방향키로 원하는 곳으로 걸어가세요. 저는 추천 길로 계속 당겨요. 대각선으로 움직이거나 되돌아가며 방향을 조절할 수 있어요. 랜드마크에 도착하면 선택이 기록돼요.',solve:`저는 ‘${q.options[q.recommended]}’을 추천해요. ${q.reason} 이 상황에 하나의 정답이 있는 것은 아니에요.`}[command];}
    if(stage==='reef')return state.reef.phase==='survey'
        ?{hint:'노트가 왼쪽 링에 들어올 때 눌러 봐!',plan:'노트가 왼쪽 링에 딱 들어올 때 같은 방향 버튼이나 방향키를 눌러 봐. '+SURVEY_STEPS+'번 맞히면 물길이 열려! 놓치면 처음부터 다시야.',solve:surveyOrder()+' 순서야. '+SURVEY_STEPS+'박자를 따라가면 숨겨진 물길이 연결돼.'}[command]
        :{hint:'가고 싶은 별을 골라 봐!',plan:'나침반 바늘을 가고 싶은 별에 멈추면 돼. 멈추기를 꾹 누르면 천천히 멈춰!',solve:'우회하거나, 암초 사이를 통과하거나, 주변부터 살펴볼 수 있어.'}[command];
    if(stage==='map')return{hint:'다음 장애물은 지도에 표시돼 있어!',plan:'조이스틱을 오른쪽으로 밀면 앞으로 가. 위아래로 밀면 방향을 틀고, 레버를 올리면 빨라져. 키보드는 WASD나 방향키를 써도 돼!',solve:`다음 구역은 ${nextCheckpoint(state).label}입니다. 항로를 따라가 보세요.`}[command];
    return '도움이 필요한 항구, 갈림길, 지도, 퍼즐에서 다시 불러 주세요.';
}
const helpLabels={hint:'작은 힌트를 줘!',locate:'암호 1개 위치 알려줘!',plan:'계획 세워줘!',solve:'답을 알려줘!',infer:'힌트 추론해줘!'};
function renderHelpActions(){
    const actions=$('#road-help-actions');actions.replaceChildren();
    for(const command of ['hint','locate','plan','solve','infer']){
        if(command==='infer'&&(state.stage!=='forest'||state.notes.length!==4))continue;
        const b=button('',()=>selectHelp(command),'road-help-choice');
        b.dataset.command=command;
        b.setAttribute('aria-label',`${helpLabels[command]} ${COSTS[command]}토큰`);
        const icon=el('span','road-choice-icon',{hint:'✦',locate:'⌖',plan:'≡',solve:'?',infer:'◎'}[command]);icon.setAttribute('aria-hidden','true');
        b.append(icon,el('span','road-choice-label',helpLabels[command]),el('span','road-choice-cost',`${COSTS[command]} 토큰`));
        b.disabled=Boolean(state.tinySearch)||!['forest','fork','map','reef','pond','climb'].includes(state.stage)||
            (command==='locate'&&(state.stage!=='forest'||state.harborRoom!=='deck'||state.notes.length===4));
        actions.append(b);
    }
    if(state.tinySearch)actions.append(paragraph('티니가 쪽지를 조사하고 돌아오는 중이야.'));
    else if(state.stage==='forest'&&state.harborRoom==='cabin')actions.append(paragraph('쪽지 위치 부탁은 부두와 갑판에서 할 수 있어.'));
}
function selectHelp(command){
    if(!chatOpen||!active()||state.tinySearch)return;
    let mission;
    if(command==='locate'){
        if(state.stage!=='forest'||state.harborRoom!=='deck')return;
        for(const note of harborNotes(state).filter(n=>!state.notes.includes(n.id))){
            const point=harborApproach(harborFollower,note,state.harborRoom);
            const route=point?harborPath(harborFollower,point,state.harborRoom):[];
            if(route.length){mission={noteId:note.id,room:state.harborRoom,x:harborFollower.x,y:harborFollower.y,route,phase:'outbound'};break;}
        }
        if(!mission){appendChatMessage('tiny','지금 조사할 쪽지까지 가는 길을 찾지 못했어.');return;}
    }
    if(command==='infer'&&(state.stage!=='forest'||state.notes.length!==4))return;
    const answer=command==='locate'?'아직 찾지 않은 쪽지를 내가 조사하고 올게!':command==='infer'?'실제로 선택한 길의 숫자에 동그라미를 쳤어. 잎, 달, 비, 별 순서로 읽어 봐.':helpAnswer(command);
    useHelp(state,command,answer);state.chat.at(-1).message=helpLabels[command];
    if(mission)state.tinySearch=mission;
    if(command==='infer')state.notesInferred=true;
    appendChatExchange(state.chat.at(-1));save();updateResources();renderHelpActions();
    chatLog.scrollTop=chatLog.scrollHeight;
    if(mission){closeHelp(false);harborToast('티니가 쪽지를 찾으러 가고 있어.');}
    else if(command==='infer'){closeHelp(false);showInferredNotes();}
    else if(command==='solve'&&['pond','climb'].includes(state.stage))void playPuzzleSolution();
}
function showInferredNotes(){
    const b=openModal('쪽지 속 숫자');modal.dataset.layout='note';
    const phrases={leaf:['세 번째','3'],moon:['첫','1'],rain:['네 번째','4'],star:['두 번째','2']};
    for(const note of NOTES){
        const row=el('article','road-inferred-note'),p=paragraph(''),[phrase,digit]=phrases[note.id],at=note.text.indexOf(phrase);
        row.append(el('h3','',note.name));
        p.append(document.createTextNode(note.text.slice(0,at)),el('mark','road-clue-circle',phrase),document.createTextNode(note.text.slice(at+phrase.length)));
        row.append(p,el('span','road-clue-digit',digit));b.append(row);
    }
}
function advanceTinySearch(dt){
    const job=state.tinySearch;if(!job||job.room!==state.harborRoom)return;
    const before={x:harborFollower.x,y:harborFollower.y};let remaining=210*dt;
    while(remaining>0&&job.route.length){
        const p=job.route[0],d=Math.hypot(p.x-harborFollower.x,p.y-harborFollower.y),step=Math.min(d,remaining);
        if(d){harborFollower.x+=(p.x-harborFollower.x)*step/d;harborFollower.y+=(p.y-harborFollower.y)*step/d;}
        remaining-=step;if(step>=d)job.route.shift();
    }
    job.x=harborFollower.x;job.y=harborFollower.y;harborFollower.dx=job.x-before.x;harborFollower.dy=job.y-before.y;
    if(job.route.length)return;
    if(job.phase==='outbound'){
        const note=harborNotes(state).find(n=>n.id===job.noteId);
        job.phase='return';job.route=harborPath(harborFollower,state.player,state.harborRoom);
        if(note){discoverNote(state,note);save();render();showHarborNote(note);}
    }else if(Math.hypot(job.x-state.player.x,job.y-state.player.y)>50){
        job.route=harborPath(harborFollower,state.player,state.harborRoom);
    }else{
        harborFollower.trail=[{x:job.x,y:job.y},{...state.player}];delete state.tinySearch;save();
    }
}
function showHelp(){
    if(puzzleSolving||state.completed.includes('battle')||state.voyageResult)return;
    if(chatOpen){closeHelp();return;}
    puzzleMistakes=0;hideHelpNudge();
    keys.clear(); harborRoute=[]; chatOpen=true; chatPanel.hidden=false;
    updateForestPrompt();
    root.classList.add('road-chat-open');
    $('#road-help').setAttribute('aria-expanded','true');
    view.inert=true; $('#road-controls').inert=true;
    chatLog.setAttribute('aria-live','off'); chatLog.replaceChildren();
    appendChatMessage('tiny','무엇을 도와줄까? 아래에서 골라 줘.');
    for(const item of state.chat) appendChatExchange(item);
    chatLog.setAttribute('aria-live','polite');chatCursor=-1;
    chatLog.scrollTop=chatLog.scrollHeight;renderHelpActions();$('#road-help-actions button')?.focus({preventScroll:true});
    harborTutorial.notify('chat-opened');
}
function closeHelp(focus=true){
    if(!chatOpen)return;
    chatOpen=false; chatPanel.hidden=true; keys.clear();
    root.classList.remove('road-chat-open');
    $('#road-help').setAttribute('aria-expanded','false');
    view.inert=false; $('#road-controls').inert=false;
    if(focus&&active())$('#road-help').focus({preventScroll:true});
    save();
    harborTutorial.notify('chat-closed');
}
function appendChatMessage(who,message,cost){
    const row=el('article',`road-message road-message-${who}`);
    row.append(el('span','road-message-author',who==='player'?'나':'티니'),paragraph(message));
    if(cost)row.append(el('small','road-message-cost',`${cost} 토큰 사용`));
    chatLog.append(row);
}
function appendChatExchange(item){
    appendChatMessage('player',item.message??`/${item.command}`);
    appendChatMessage('tiny',item.answer,COSTS[item.command]);
}
// ↑/↓ step through earlier messages one at a time; stepping past the newest
// message returns to the bottom of the log.
let chatCursor=-1;
function browseChat(step){
    const rows=[...chatLog.querySelectorAll('.road-message')];if(!rows.length)return false;
    rows[chatCursor]?.classList.remove('is-browsing');rows[chatCursor]?.removeAttribute('aria-current');
    const next=(chatCursor<0?rows.length:chatCursor)+step;
    if(next>=rows.length){chatCursor=-1;chatLog.scrollTop=chatLog.scrollHeight;return true;}
    chatCursor=Math.max(0,next);
    const row=rows[chatCursor];row.classList.add('is-browsing');row.setAttribute('aria-current','true');
    row.scrollIntoView({block:'nearest'});
    return true;
}
function chatArrowKey(event,inInput){
    if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const step=event.key==='ArrowUp'?-1:event.key==='ArrowDown'?1:0;if(!step)return;
    // Inside the text box, arrows only browse when they would not move the caret.
    if(browseChat(step))event.preventDefault();
}
chatLog.tabIndex=0;
chatLog.addEventListener('keydown',event=>chatArrowKey(event,false));
// Clicking anywhere outside the chat window closes it (the help button toggles it itself).
document.addEventListener('pointerdown',event=>{
    if(harborTutorial.active||!chatOpen||!active()||chatPanel.contains(event.target)||$('#road-help').contains(event.target))return;
    closeHelp(false);
});
$('#road-chat-close').addEventListener('click',()=>closeHelp());
$('#road-help').addEventListener('click',showHelp);
// "다시 시작" has to work over a dialogue, the compass choice or a tutorial. Those
// use modal dialogs or a click guard, so a press on the button is caught by its
// position before they see it, and the question opens in its own top-level dialog.
const restartDialog=document.createElement('dialog');
restartDialog.id='road-restart-dialog';restartDialog.className='road-restart-dialog';restartDialog.setAttribute('aria-labelledby','road-restart-title');
restartDialog.innerHTML='<h2 id="road-restart-title">새로운 여정</h2><p>지금까지의 Road 진행과 기록을 지우고 항구에서 다시 시작할까요?</p><div class="road-restart-actions"><button type="button" data-restart-confirm>처음부터 시작</button><button type="button" data-restart-cancel>계속하기</button></div>';
document.body.append(restartDialog);
function openRestart(){if(restartDialog.open)return;keys.clear();restartDialog.showModal();restartDialog.querySelector('[data-restart-cancel]').focus();}
restartDialog.querySelector('[data-restart-cancel]').addEventListener('click',()=>restartDialog.close());
restartDialog.querySelector('[data-restart-confirm]').addEventListener('click',()=>{
    restartDialog.close();
    if(modal.open)closeModal();if(flowDialog.open)flowDialog.close();closeHelp(false);
    resetJourneyState();save();render();
});
window.addEventListener('pointerdown',event=>{
    const restart=$('#road-restart');
    if(restartDialog.open||!root.classList.contains('screen-active')||!restart.getClientRects().length)return;
    const r=restart.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)return;
    event.preventDefault();event.stopImmediatePropagation();openRestart();
    // The click that follows this press must not reach the dialogue or tutorial behind.
    // If no click comes (a cancelled touch), stop waiting so a later click is not lost.
    const swallow=click=>{click.preventDefault();click.stopImmediatePropagation();};
    window.addEventListener('click',swallow,{capture:true,once:true});
    setTimeout(()=>window.removeEventListener('click',swallow,{capture:true}),700);
},true);
// Keyboard activation (Enter/Space) still arrives as a click with no pointer.
$('#road-restart').addEventListener('click',event=>{if(event.detail===0)openRestart();});
$('#road-interact').addEventListener('click',interact);
function render(){
    if(root.classList.contains('screen-active'))music.play(roadMusicTrack(state.stage));
    mapResizeObserver?.disconnect();mapResizeObserver=null;mapRenderer=null;
    if(helpStage!==state.stage){helpStage=state.stage;puzzleMistakes=0;helpSuggested=false;hideHelpNudge();}
    root.dataset.stage=state.stage;
    const helpUnavailable=state.completed.includes('battle')||Boolean(state.voyageResult);
    $('#road-help').hidden=helpUnavailable;
    if(helpUnavailable&&chatOpen)closeHelp(false);
    const forestScene=hasForestScene(), forestPopup=forestPopupStages.has(state.stage);
    root.classList.toggle('road-forest-scene',forestScene);
    if(!forestPopup&&flowDialog.open)flowDialog.close();
    flowDialog.replaceChildren();
    view.replaceChildren();view.scrollTop=0;view.className=`road-view road-stage-${forestScene?'forest':state.stage}`;updateResources();$('#road-controls').hidden=!['forest','fork','map','reef'].includes(state.stage);
    harborRenderer=null;
    if(forestScene)renderHarbor();
    if(forestPopup)intro('contract');
    else if(state.stage==='fork')renderFork();else if(state.stage==='summary')renderMap(true);else if(state.stage==='map'||state.stage==='reef')renderMap();else if(isPuzzleOpen(state))renderPuzzle({nodeId:puzzleNodeId(state.stage)});
    else if(state.stage==='battleReady'){setHeader('길 위의 낯선 그림자','');renderCard('!적을 만났다!','해적과 마주쳤다.','티니가 당신 곁에 멈춰 섭니다.',[['해적과의 전투',()=>$('#show-battle').click()],['지도로 돌아가기',()=>changeStage('map')]]);}
    if(forestPopup&&active()){
        closeHelp(false);
        if(!flowDialog.open)flowDialog.showModal();
        flowDialog.querySelector('button')?.focus({preventScroll:true});
    }
}
const keyMap={w:'up',a:'left',s:'down',d:'right',arrowup:'up',arrowleft:'left',arrowdown:'down',arrowright:'right'};
window.addEventListener('keydown',e=>{
    if(!active())return;
    if(chatOpen){if(e.key==='Escape'&&!e.isComposing){e.preventDefault();closeHelp();}return;}
    if(modal.open||(flowDialog.open&&!state.sailingToIsland)||e.target.matches('input,textarea,select'))return;
    if(e.code==='Space'&&!e.repeat&&!e.target.closest('button,[contenteditable="true"]')){
        e.preventDefault();showHelp();return;
    }

    if(isPuzzleOpen(state)&&e.key==='Escape'){e.preventDefault();cancelPuzzle();return;}
    if(state.stage==='reef'&&state.reef?.phase==='survey'){
        const direction=keyMap[e.key.toLowerCase()];if(!direction)return;
        e.preventDefault();if(e.repeat)return;
        pressSurvey(direction);
        save();drawMap();return;
    }

    if(state.stage==='fork'&&['Escape',' '].includes(e.key)&&!e.target.closest('button')){
        e.preventDefault();if(!e.repeat)view.querySelector('.road-ink-pause')?.click();return;
    }
    if(state.stage==='fork'&&state.inkJourney.phase!==STAGE_STATE.ACTIVE)return;
    if(state.stage==='map'&&state.compassVoyage&&!isPuzzleOpen(state)){
        if(['1','2','3'].includes(e.key)){e.preventDefault();if(!e.repeat)shiftGear(Number(e.key));return;}
    }
    const key=e.key.toLowerCase();if(key==='e'){e.preventDefault();if(!e.repeat)interact();return;}const dir=keyMap[key];if(!dir||!['forest','fork','map','reef'].includes(state.stage))return;e.preventDefault();
    keys.add(dir);
});
window.addEventListener('keyup',e=>keys.delete(keyMap[e.key.toLowerCase()]));
for(const b of root.querySelectorAll('[data-move]')){
    const pressDirection=()=>{
        const dir=b.dataset.move;
        if(state.stage==='reef'&&state.reef?.phase==='survey'){
            pressSurvey(dir);
            save();drawMap();
        }else keys.add(dir);
    };
    b.addEventListener('pointerdown',e=>{e.preventDefault();if(!active()||modal.open||chatOpen)return;pressDirection();b.setPointerCapture(e.pointerId);});
    for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(b.dataset.move));
    b.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)pressDirection();}});b.addEventListener('keyup',()=>keys.delete(b.dataset.move));
}
function clearInput(){keys.clear();harborRoute=[];save();}
window.addEventListener('blur',clearInput);window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',clearInput);window.addEventListener('resize',()=>{if(hasForestScene())positionForest();});
function frame(time){
    const dt=Math.min((time-(lastTime||time))/1000,0.05);lastTime=time;
    if(active()&&!modal.open&&!restartDialog.open&&(!flowDialog.open||state.voyageResult)&&!chatOpen&&(!harborTutorial.active||harborTutorial.allowsMovement)){
        animationTime+=dt;saveElapsed+=dt;const dx=Number(keys.has('right'))-Number(keys.has('left')),dy=Number(keys.has('down'))-Number(keys.has('up'));
        if(state.stage==='forest'){
            const before={...state.player},speed=state.harborRoom==='cabin'?250:210;
            if(dx||dy){
                harborRoute=[];
                const length=Math.hypot(dx,dy),x=state.player.x+dx/length*speed*dt,y=state.player.y+dy/length*speed*dt;
                if(harborCanWalk(x,state.player.y,state.harborRoom))state.player.x=x;
                if(harborCanWalk(state.player.x,y,state.harborRoom))state.player.y=y;
            }else if(harborRoute.length){
                let remaining=speed*dt;
                while(remaining>0&&harborRoute.length){
                    const target=harborRoute[0],distance=Math.hypot(target.x-state.player.x,target.y-state.player.y),step=Math.min(distance,remaining);
                    if(distance){state.player.x+=(target.x-state.player.x)*step/distance;state.player.y+=(target.y-state.player.y)*step/distance;}
                    remaining-=step;
                    if(step>=distance)harborRoute.shift();
                }
            }
            const mx=state.player.x-before.x,my=state.player.y-before.y;
            // One footstep per stride, in time with the walking frames (a stride every 0.35s).
            if(mx||my){
                const stride=Math.floor(animationTime/.35);
                if(stride!==harborStride){harborStride=stride;playHarborStep(harborSurface(state.player.x,state.harborRoom),music.effectSettings);}
            }else harborStride=null;
            if(state.tinySearch)advanceTinySearch(dt);
            else if(harborFollower)followHarborPlayer(harborFollower,state.player,mx,my,dt);
            positionForest(mx,my);
            if(harborTutorial.phase==='move'&&tutorialWalkStart&&!harborRoute.length&&Math.hypot(state.player.x-tutorialWalkStart.x,state.player.y-tutorialWalkStart.y)>=8)harborTutorial.notify('moved');
        }
        else if(state.stage==='fork'){
            const j=state.inkJourney;
            if(!forkPaused){
                if(j.phase===STAGE_STATE.ACTIVE){
                    const input=dx!==0||dy!==0;
                    forkIntroElapsed=input?4:forkIntroElapsed+dt;state.fork.seconds+=dt;
                    if(forkIntroElapsed>=4)walkFork(state,dx,dy,dt);
                    drawFork(forkIntroElapsed>=4?dt:0);
                    if(state.fork.progress>=1){
                        const end=forkPoint(state.fork.lane,1,state.fork.startY);
                        forkMotion.player={...end};forkMotion.playerMoving=false;forkMotion.catMoving=false;forkMotion.tension=0;
                        choose(state,{continuous:true});
                        state.inkJourney.arrivalActors={player:{...forkMotion.player},cat:{...forkMotion.cat}};
                        keys.clear();syncForkControls();save();announce('선택한 랜드마크에 도착했습니다.');
                    }
                }else if(j.phase!==STAGE_STATE.COMPLETE){
                    keys.clear();
                    if(j.phase===STAGE_STATE.ARRIVED){
                        // Let Tiny settle beside the player; keep both in world position while panning.
                        const rate=1-Math.exp(-8*dt);
                        forkMotion.cat.x+=(forkMotion.player.x-24-forkMotion.cat.x)*rate;
                        forkMotion.cat.y+=(forkMotion.player.y-forkMotion.cat.y)*rate;
                        j.arrivalActors={player:{...forkMotion.player},cat:{...forkMotion.cat}};
                    }
                    if(advanceJourney(j,dt,state.completedPaths)){
                        if(j.phase===STAGE_STATE.NEXT_FORK){
                            forkMotion.player.x-=STAGE_SPAN;forkMotion.cat.x-=STAGE_SPAN;
                            state.fork.ink=[[80,state.fork.startY]];forkIntroElapsed=4;
                            forkMotion.tension=0;
                        }
                        syncForkControls();save();
                        if(j.phase===STAGE_STATE.ACTIVE)announce('다음 갈림길입니다. 방향키로 원하는 길을 걸으세요.');
                    }
                    drawFork(0);
                }else drawFork(0);
            }else drawFork(0);
        }
        else if(state.stage==='map'){
            if(state.compassVoyage){
                if(voyageFx){voyageFx.t+=dt;if(voyageFx.t>=voyageFx.duration){const done=voyageFx;voyageFx=null;done.onDone?.();}}
                const blocked=Boolean(voyageFx?.blocking)||!state.choices.length||Boolean(state.voyageResult&&!state.sailingToIsland);
                const autoSail=Boolean(state.voyageResult&&!state.islandSighted&&!state.sailingToIsland);
                // After the battle the ship sails on by itself for as long as the result
                // talk lasts (the course keeps stretching ahead, the island out of sight).
                // When the talk closes, the island is set just ahead and fades into view
                // while the ship sails on about a second and eases to a stop before it.
                if(autoSail&&islandStop===null){
                    const total=explorationRoute(state.completedPaths).total;
                    if(islandTalkDone){
                        bringIslandNear(state,ISLAND_AHEAD+ISLAND_GLIDE);
                        islandStop=explorationRoute(state.completedPaths).total-ISLAND_AHEAD;
                    }else if(state.mapDistance>total-ISLAND_RUNWAY/2)bringIslandNear(state,ISLAND_RUNWAY);
                    // Swap the route in place so the camera and wake carry on without a redraw jump.
                    if(mapMotion)mapMotion.route=explorationRoute(state.completedPaths);
                }
                if(mapMotion&&state.voyageResult)mapMotion.islandReveal=autoSail&&islandStop===null?0:Math.min(1,(mapMotion.islandReveal??1)+dt/ISLAND_FADE);
                // The last stretch to the island after the farewell eases to a stop too.
                const arrive=state.sailingToIsland?explorationRoute(state.completedPaths).total-ISLAND_LANDING:null;
                const left=islandStop!==null?islandStop-state.mapDistance:arrive!==null?arrive-state.mapDistance:Infinity;
                if(autoSail){helm.gear=1;helm.lateral=0;}
                const ease=approachThrust(left,helm.gear);
                const landing=arrive!==null&&ease<1;
                const steerX=blocked?0:dx||stick.x;let jx=autoSail?ease:steerX;
                // Landing: the player sails in; the brake only ever caps their speed. Once
                // they push forward inside the zone the ship carries on by itself, never
                // faster than it was going, and glides to a stop even if they let go.
                if(!landing)landingThrust=null;
                else if(landingThrust!==null)jx=landingThrust=Math.min(landingThrust,ease);
                else if(steerX>0)jx=landingThrust=Math.min(steerX,ease);
                const jy=autoSail||landing?0:blocked?0:dy||stick.y;
                helm.thrust=jx;helmPanel?.setStick(jx,jy);
                const hit=updateHelm(helm,state,jy,dt),speed=helmSpeed(helm);
                if(!isCelebrating(mapMotion)&&speed)advanceMap(state,Math.sign(speed),dt*Math.abs(speed),mapMotion?.width??800);
                if(autoSail&&islandStop!==null&&state.mapDistance>=islandStop-.5){
                    state.mapDistance=islandStop;state.mapFurthest=Math.min(state.mapFurthest,islandStop);
                    islandStop=null;islandTalkDone=false;arrivalPause=ISLAND_PAUSE;
                    state.islandSighted=true;helm.thrust=0;helmPanel?.release();
                }
                // A short still moment with the island in view before anyone speaks.
                if(state.islandSighted&&pendingIslandDialogue&&(arrivalPause-=dt)<=0){
                    const next=pendingIslandDialogue;pendingIslandDialogue=null;
                    if(mapMotion)mapMotion.courseReveal=explorationRoute(state.completedPaths).total;
                    drawMap(dt);next();
                }
                if(arrive!==null&&state.mapDistance>=arrive-.5){
                    state.mapDistance=arrive;helm.thrust=0;helmPanel?.release();
                    if((landedFor+=dt)>=ISLAND_PAUSE){landedFor=0;state.sailingToIsland=false;save();document.dispatchEvent(new CustomEvent('voyage-arrived',{detail:{result:state.voyageResult}}));}
                }
                voyageTriggers(dt);
                if(sailTutorial.active){
                    sailFrom??=state.mapDistance;
                    if(state.mapDistance-sailFrom>40)sailTutorial.notify('moved');
                    if(Math.abs(helm.lateral)>18)sailTutorial.notify('steered');
                    sailTutorial.update();
                }
            }else if(!isCelebrating(mapMotion))advanceMap(state,dx,dt,mapMotion?.width??800);
            const encounter=mapEncounter(state);
            if(encounter&&state.compassVoyage){sailTutorial.stop();helm.lateral=0;helm.thrust=0;if(stick.x||stick.y)helmPanel?.release();}
            if(['pond','climb'].includes(encounter?.id)){ if(encounter.id==='climb'){voyageFx=null;state.stormTalkSeen=true;stormTalkWait=0;} openReef(); }
            else if(state.compassVoyage&&encounter&&!voyageUI.active){
                // The coconut pirates open fire before anyone speaks.
                if(encounter.id==='tutorial'&&!state.volleySeen){if(!voyageFx)startFx('volley',VOLLEY.duration,{onDone:()=>{state.volleySeen=true;save();}});drawMap(dt);}
                // The pirate ship gives chase, rocking on the swell, before anyone speaks.
                else if(encounter.id==='battle'&&!state.chaseSeen){if(!voyageFx)startFx('chase',2.2,{onDone:()=>{state.chaseSeen=true;save();}});drawMap(dt);}
                else if(!voyageFx)interact();else drawMap(dt);
            }
            else drawMap(dt);
        }
        else if(state.stage==='reef'){
            const previous=state.reef.phase;
            const choice=moveReefBoat(state,state.compassVoyage?0:dx,state.compassVoyage?0:dy,dt,mapMotion?.width??800);
            if(previous==='zoom'&&state.reef.phase==='choice'){keys.clear();save();}
            if(choice)commitReefChoice(choice);
            else if(advanceReef(state,document.hidden&&state.reef.phase==='survey'?0:dt,mapMotion?.width??800)){
                keys.clear();if(mapMotion)mapMotion.cameraX=reefReturnCameraX(state,mapMotion.width);save();render();afterStorm();
            }else drawMap(dt);
            // Count-in, beat and miss/clear cues follow the 해류 타기 clock.
            if(state.stage==='reef'&&state.reef?.phase==='survey'&&!document.hidden)syncSurveyBeat(state.reef.rhythm,music.effectSettings);
        }
        else if(isPuzzleOpen(state))drawMap(dt);
        if(saveElapsed>0.5){saveElapsed=0;save();}
    }if(active()&&harborTutorial.active)harborTutorial.update();requestAnimationFrame(frame);
}
export function enterRoad(){state.startedAt??=Date.now();root.classList.replace('screen','screen-active');keys.clear();render();if(!flowDialog.open)view.focus({preventScroll:true});if(state.stage==='forest'&&state.harborRoom==='deck'&&!state.harborTutorialDone){harborRoute=[];harborTutorial.start();}}
export function exitRoad(){harborTutorial.stop();sailTutorial.stop();closeHelp(false);root.classList.replace('screen-active','screen');keys.clear();if(modal.open)closeModal();if(flowDialog.open)flowDialog.close();save();}
export function getCurrentRoadBattleBackground(kind=roadBattleKind(state)){
    return kind==='mole'?'./images/battle/battle_bg_sand_night.png':'./images/battle/battle_bg_deck_night.png';
}
export function getRoadBattleKind(){return roadBattleKind(state);}
// Live access keeps battle on the same wallet even after a journey is restarted.
export const journeyTokens={get tokens(){return state.tokens;},set tokens(value){state.tokens=value;},get events(){return state.events;}};
export function saveJourneyTokens(){save();updateResources();}
export function returnFromTutorial(result){
    const completed=finishMapTutorial(state,result);save();enterRoad();
    if(!completed||!state.compassVoyage)return;
    // The captives on the islet call out first, then the rescue talk begins.
    startFx('plea',2.4,{onDone:()=>talk(VOYAGE_DIALOGUE.rescue,()=>compassChoice('rescue',index=>{
        mapMotion=null;save();render();
        // Survivors climb aboard, or their ship is patched up with our materials.
        if(index===0)startFx('board',2.6);
        else if(index===1)startFx('repair',3.4,{onDone:()=>{state.wreckRepaired=true;save();}});
    }))});
}
export function getEndingJourney(){return {choices:state.choices,events:state.events,battles:state.battleHistory||[],notes:state.notes,completed:state.completed,pondTrail:state.pondTrail,climbTrail:state.climbTrail,tokens:state.tokens,compassVoyage:state.compassVoyage,startedAt:state.startedAt};}
export function saveBattleChoice(turn){state.battleHistory??=[];if(!state.battleHistory.includes(turn))state.battleHistory.push(turn);save();}
export function restartJourney(){resetJourneyState();save();enterRoad();}
export function getVoyageCriterion(){return state.voyageCriterion;}
export function beginVoyage(criterion){
    if(!setVoyageCriterion(state,criterion))return false;
    save();return true;
}
save();render();requestAnimationFrame(frame);

function resetJourneyState(){voyageUI.stop();sailTutorial.stop();helm=createHelm();voyageFx=null;pirateZoomK=null;stormTalkWait=0;pendingIslandDialogue=null;islandTalkDone=false;islandStop=null;arrivalPause=0;landedFor=0;stick={x:0,y:0};harborTutorial.stop();music.reset();state=freshState();document.dispatchEvent(new Event('journey-restarted'));}
