import { typeText } from './typewriter.js';
import { starSprite, STAR_THEMES } from './pixel-stars.js';
import { playCompassSound } from './compass-sound.js';
export { STAR_THEMES };
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
// Free spin speed of the needle (degrees per second) while no star is picked.
export const COMPASS_SPIN=170;
// Holding 멈추기 brakes the needle: friction per second, stronger as it passes a
// star, and the needle snaps to the nearest star once it is this slow.
const BRAKE=1.6,STAR_DRAG=2.2,SNAP_SPEED=28;
// The needle swings onto its star on a spring, overshooting a little before it settles.
const SPRING=140,DAMPING=8;
// Picking Tiny's own star makes her hop this many times, this much faster, before she sits.
const JOY_HOPS=3,JOY_RATE=2.2;
// Stars fan out above the compass so the dialogue card below stays clear.
export const STAR_ANGLES=[-60,0,60];
export function compassArt(){
    const art=node('div','voyage-compass');art.setAttribute('aria-hidden','true');
    for(const part of ['base','needle','cap_glass']){const image=node('img','compass-'+part);image.src=`./images/compass/compass_${part}.png`;image.alt='';art.append(image);}
    return art;
}
function tinyCard(){
    const card=node('section','opening-dialogue voyage-dialogue');
    const frame=node('div','opening-portrait-frame'),portrait=node('img','opening-portrait');frame.append(portrait);
    const copy=node('div','opening-dialogue-copy');card.append(frame,copy);
    const speak=who=>{frame.dataset.speaker=who;portrait.alt=who;portrait.src='./images/character/'+(who==='플레이어'?'player/player_status_icon.png':'cat/cat_front.png');};
    return {card,copy,speak};
}
export function createVoyageUI(dialog,{soundSettings=()=>null}={}){
    const sound=(kind,index)=>playCompassSound(kind,soundSettings(),index);
    // Phones only vibrate after a real tap; skip it otherwise so the browser logs no warning.
    const buzz=ms=>{try{if(globalThis.navigator?.userActivation?.hasBeenActive)navigator.vibrate?.(ms);}catch{}};
    let cancel=()=>{},advance=()=>{},running=false;
    dialog.addEventListener('cancel',event=>{if(running)event.preventDefault();});
    dialog.addEventListener('keydown',event=>{
        if(!running||![' ','Enter'].includes(event.key)||event.target.closest('.compass-star'))return;
        event.preventDefault();event.stopPropagation();if(!event.repeat&&!event.isComposing)advance();
    });
    // While a dialogue card is up, a click anywhere on the screen moves to the next
    // line, like the opening. Buttons, other dialogs and the chat keep their own clicks.
    // On the voyage chart the card is non-modal, so this listens on the whole document.
    let talkStep=null,talkSince=0;
    document.addEventListener?.('click',event=>{
        if(!talkStep||!dialog.open||event.timeStamp<talkSince)return;
        const target=event.target;
        if(!(target instanceof Element)||target.closest('button,a,input,select,textarea,label,#music-controls,#road-chat-panel'))return;
        const owner=target.closest('dialog');if(owner&&owner!==dialog)return;
        talkStep();
    });
    function reset(mode){cancel();running=true;talkStep=null;dialog.replaceChildren();dialog.dataset.voyage=mode;delete dialog.dataset.intro;}
    function finish(){running=false;talkStep=null;cancel();cancel=()=>{};advance=()=>{};dialog.close();delete dialog.dataset.voyage;}
    function show(){if(!dialog.open)dialog.showModal();}
    // A Tiny/player dialogue card with the cutscene's "확인 [Enter] ▼" prompt.
    function talkCard(lines,onDone,lastLabel='다음',onLine=()=>{}){
        let index=0;
        const {card,copy,speak}=tinyCard(),speaker=node('h2','opening-speaker'),line=node('p','opening-line');copy.setAttribute('aria-live','polite');copy.append(speaker,line);
        const next=node('button','opening-next');next.type='button';next.setAttribute('aria-keyshortcuts','Space Enter');card.append(next);
        const draw=()=>{
            const [who,text]=lines[index];speaker.textContent=who;typeText(line,text);speak(who);
            const named=index===lines.length-1&&lastLabel!=='다음',arrow=node('span','','▼');arrow.setAttribute('aria-hidden','true');
            next.textContent=(named?lastLabel:'확인')+' [Enter] ';next.append(arrow);
            next.setAttribute('aria-label',named?lastLabel:'다음 대사');onLine(index);
        };
        const step=()=>{if(index<lines.length-1){index++;draw();}else{talkStep=null;onDone();}};
        // Clicks that were already in flight when the card opened do not skip its first line.
        talkStep=step;talkSince=performance.now();
        next.onclick=()=>advance();draw();
        return {card,speaker,next,step};
    }
    // art: true shows the spinning compass above the card.
    function dialogue(lines,onComplete,lastLabel='다음',art=false){
        reset('dialogue');
        const talk=talkCard(lines,()=>{finish();onComplete();},lastLabel);talk.speaker.id='road-flow-title';
        if(art)dialog.append(compassArt());
        dialog.append(talk.card);advance=talk.step;show();talk.next.focus();
    }
    function starIcon(theme){
        const icon=node('span','compass-star-icon','');const url=starSprite(theme);
        if(url)icon.style.backgroundImage=`url(${url})`;
        return icon;
    }
    // intro: dialogue lines played under the compass (stars already up)
    // before the question and the controls appear.
    function choose(question,onSelect,{intro=null}={}){
        reset('compass');
        const banner=node('header','compass-banner'),heading=node('h2','compass-question',question.prompt);heading.id='road-flow-title';banner.append(heading);
        const orbit=node('div','compass-orbit'),art=compassArt(),needle=art.querySelector('.compass-needle');orbit.append(art);
        const actions=node('div','compass-actions');
        const stop=node('button','compass-confirm','멈추기'),retry=node('button','compass-retry','다시 고르기');stop.type=retry.type='button';retry.hidden=true;
        const confirm=node('button','compass-confirm','이 항로로');confirm.type='button';confirm.hidden=true;
        let selected=null,angle=0,speed=COMPASS_SPIN,velocity=0,braking=false,settled=true,notch=0,flashes=0,lastPassSound=0;
        let raf,previous=0,locked=false,cheer=()=>{},calm=()=>{};const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targets=STAR_ANGLES,rec=Number.isInteger(question.recommended)?question.recommended:null,passing=targets.map(()=>false);
        const stars=question.stars.map((star,i)=>{
            const theme=STAR_THEMES[star]||'hearth',b=node('button','compass-star');b.type='button';b.setAttribute('aria-pressed','false');b.dataset.theme=theme;
            if(rec===i){
                // Tiny keeps hopping on the star she recommends (compass.css moves her) until a star is picked; then she lands and sits.
                // If it is her star she is delighted first: a few quick hops.
                const tiny=node('img','compass-tiny');tiny.src='./images/character/cat/cat_front.png';tiny.alt='';tiny.setAttribute('aria-hidden','true');
                const label=node('span','compass-sr','티니 추천');b.append(tiny,label);orbit.dataset.tiny='on';
                const hop=()=>tiny.getAnimations?.()[0];let joy=0;
                tiny.onanimationiteration=()=>{if(selected!==null&&(selected!==rec||--joy<=0))orbit.dataset.tiny='rest';};
                // A hop already in the air is finished first, so she never snaps back to the star.
                cheer=()=>{orbit.dataset.tiny='on';const a=hop();if(a){joy=JOY_HOPS+(a.effect.getComputedTiming().progress<.14?0:1);a.playbackRate=JOY_RATE;}};
                calm=()=>{orbit.dataset.tiny='on';const a=hop();if(a)a.playbackRate=1;};
            }
            b.append(starIcon(theme),node('strong','compass-star-name',star),node('span','compass-option',question.options[i]));
            b.onclick=()=>{
                if(locked)return;
                if(selected===null)velocity=speed;
                braking=false;selected=i;settled=false;if(i===rec)cheer();
                stars.forEach((s,n)=>s.setAttribute('aria-pressed',String(n===i)));confirm.hidden=false;retry.hidden=false;stop.hidden=true;
                if(reduced){needle.style.transform=`rotate(${targets[i]}deg)`;settle(i);}
            };
            b.onkeydown=e=>{if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();stars[(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:2))%3].focus();}};
            orbit.append(b);return b;
        });
        const turn=(a,t)=>((t-a)%360+540)%360-180,near=(a,t)=>Math.abs(turn(a,t));
        // Restart a one-shot CSS flash by flipping between two identical animations.
        const flash=(element,kind)=>{element.dataset.flash=kind+(++flashes%2);};
        function nearest(){const distances=targets.map(t=>near(angle,t));return distances.indexOf(Math.min(...distances));}
        function stopHere(){if(locked||selected!==null)return;stars[nearest()].click();confirm.focus();}
        // The needle has come to rest on star i: the star flares, the compass jolts, a chord plays.
        function settle(i){
            settled=true;flash(stars[i],'lock');flash(orbit,'shake');
            sound('lock',i);buzz(18);
        }
        const tick=time=>{
            const dt=Math.min(.05,(time-(previous||time))/1000);previous=time;
            if(selected===null){
                if(braking){
                    speed*=Math.exp(-dt*(BRAKE+(Math.min(...targets.map(t=>near(angle,t)))<14?STAR_DRAG:0)));
                    const step=Math.floor(angle/30);if(step!==notch){notch=step;sound('notch');buzz(4);}
                    if(speed<SNAP_SPEED)stopHere();
                }else speed+=(COMPASS_SPIN-speed)*Math.min(1,dt*2.5);
                if(selected===null)angle+=speed*dt;
            }else{
                velocity+=(turn(angle,targets[selected])*SPRING-velocity*DAMPING)*dt;angle+=velocity*dt;
                if(!settled&&near(angle,targets[selected])<.6&&Math.abs(velocity)<6)settle(selected);
            }
            needle.style.transform=`rotate(${angle}deg)`;
            // Each star brightens as the needle sweeps past it; it chimes while braking or settling.
            targets.forEach((t,i)=>{
                const on=near(angle,t)<7;
                if(on&&!passing[i]){flash(stars[i],'pass');if((braking||selected!==null)&&time-lastPassSound>90){lastPassSound=time;sound('pass',i);}}
                passing[i]=on;
            });
            raf=requestAnimationFrame(tick);
        };
        if(!reduced)raf=requestAnimationFrame(tick);cancel=()=>cancelAnimationFrame(raf);
        // Press and hold 멈추기 to slow the needle yourself; letting go stops it on the nearest star.
        // A plain click or Enter/Space still stops it at once.
        stop.addEventListener('pointerdown',event=>{
            if(locked||selected!==null||reduced||event.button!==0)return;
            braking=true;notch=Math.floor(angle/30);try{stop.setPointerCapture?.(event.pointerId);}catch{/* Release still ends the hold. */}
        });
        const release=()=>{if(!braking)return;braking=false;stopHere();};
        for(const type of ['pointerup','pointercancel','lostpointercapture'])stop.addEventListener(type,release);
        stop.onclick=stopHere;
        retry.onclick=()=>{selected=null;calm();speed=0;braking=false;stars.forEach(s=>s.setAttribute('aria-pressed','false'));confirm.hidden=true;retry.hidden=true;stop.hidden=false;stop.focus();};
        confirm.onclick=()=>{if(selected===null)return;const value=selected;finish();onSelect(value);};
        const choiceAdvance=()=>{if(selected===null)stop.click();else if(document.activeElement===retry)retry.click();else confirm.click();};
        actions.append(stop,confirm,retry);
        dialog.append(banner,orbit,actions);
        // Tiny's recommendation: her face and the star side by side, the reason below. Needs 확인.
        const begin=()=>{
            delete dialog.dataset.intro;
            if(rec!==null&&question.reason){
                // No visible "티니의 추천" label: Tini's face and the star say it; screen readers still hear it.
                const popup=node('section','compass-advice');popup.setAttribute('role','alertdialog');popup.setAttribute('aria-label','티니의 추천: '+question.stars[rec]);
                const head=node('div','compass-advice-head'),face=node('img','compass-advice-face');face.src='./images/character/cat/cat_front.png';face.alt='티니';
                const pick=node('div','compass-advice-pick');pick.dataset.theme=STAR_THEMES[question.stars[rec]]||'hearth';
                const name=node('p','compass-advice-name');name.append(starIcon(pick.dataset.theme),node('strong','compass-advice-star',question.stars[rec]));
                pick.append(name);head.append(face,pick);
                const ok=node('button','compass-advice-ok','확인');ok.type='button';
                popup.append(head,node('p','compass-advice-reason',question.reason),ok);
                dialog.append(popup);locked=true;dialog.dataset.advice='open';
                const dismiss=()=>{if(!locked)return;locked=false;popup.hidden=true;delete dialog.dataset.advice;advance=choiceAdvance;stop.focus();};
                ok.onclick=dismiss;advance=dismiss;show();ok.focus();return;
            }
            advance=choiceAdvance;show();stop.focus();
        };
        if(intro?.length){
            // The stars are already out while the first lines are spoken.
            // Words on the stars appear together with the question.
            locked=true;dialog.dataset.intro='quiet';
            const talk=talkCard(intro,()=>{talk.card.hidden=true;locked=false;begin();});
            dialog.append(talk.card);advance=talk.step;show();talk.next.focus();return;
        }
        begin();
    }
    return {dialogue,choose,stop:finish,get active(){return running;}};
}
