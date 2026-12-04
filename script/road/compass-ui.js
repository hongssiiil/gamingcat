import { typeText } from './typewriter.js';
import { starSprite } from './pixel-stars.js';
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
// Free spin speed of the needle (degrees per second) while no star is picked.
export const COMPASS_SPIN=170;
// Each star name gets a light that matches its mood; shapes and motion differ
// as well as color, so the stars stay distinct without relying on hue alone.
export const STAR_THEMES={
    개척:'blaze',돌파:'blaze',
    정착:'hearth',정박:'hearth',같아:'hearth',
    자유:'wind',출항:'wind',
    통과:'thread',우회:'tide',해류:'current',
    동행:'kin',지원:'sprout',
    달라졌어:'shift','아직 모르겠어':'mist',
};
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
export function createVoyageUI(dialog){
    let cancel=()=>{},advance=()=>{},running=false;
    dialog.addEventListener('cancel',event=>{if(running)event.preventDefault();});
    dialog.addEventListener('keydown',event=>{
        if(!running||![' ','Enter'].includes(event.key)||event.target.closest('.compass-star'))return;
        event.preventDefault();event.stopPropagation();if(!event.repeat&&!event.isComposing)advance();
    });
    function reset(mode){cancel();running=true;dialog.replaceChildren();dialog.dataset.voyage=mode;delete dialog.dataset.intro;}
    function finish(){running=false;cancel();cancel=()=>{};advance=()=>{};dialog.close();delete dialog.dataset.voyage;}
    function show(){if(!dialog.open)dialog.showModal();}
    // A Tiny/player dialogue card with the cutscene's "Space / Enter ▼" prompt.
    function talkCard(lines,onDone,lastLabel='다음',onLine=()=>{}){
        let index=0;
        const {card,copy,speak}=tinyCard(),speaker=node('h2','opening-speaker'),line=node('p','opening-line');copy.setAttribute('aria-live','polite');copy.append(speaker,line);
        const next=node('button','opening-next');next.type='button';next.setAttribute('aria-keyshortcuts','Space Enter');card.append(next);
        const draw=()=>{
            const [who,text]=lines[index];speaker.textContent=who;typeText(line,text);speak(who);
            const named=index===lines.length-1&&lastLabel!=='다음',arrow=node('span','','▼');arrow.setAttribute('aria-hidden','true');
            next.textContent=named?lastLabel+' · Space / Enter ':'Space / Enter ';next.append(arrow);
            next.setAttribute('aria-label',named?lastLabel:'다음 대사');onLine(index);
        };
        const step=()=>{if(index<lines.length-1){index++;draw();}else onDone();};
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
        let selected=null,angle=0,raf,previous=0,locked=false,wasNear=false,hopUntil=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targets=STAR_ANGLES,rec=Number.isInteger(question.recommended)?question.recommended:null;
        const stars=question.stars.map((star,i)=>{
            const theme=STAR_THEMES[star]||'hearth',b=node('button','compass-star');b.type='button';b.setAttribute('aria-pressed','false');b.dataset.theme=theme;
            if(rec===i){
                // Tiny sits on the star she recommends and perks up when the needle swings by.
                const tiny=node('img','compass-tiny');tiny.src='./images/character/cat/cat_front.png';tiny.alt='';tiny.setAttribute('aria-hidden','true');
                const label=node('span','compass-sr','티니 추천');b.append(tiny,label);b.dataset.tiny='idle';
            }
            b.append(starIcon(theme),node('strong','compass-star-name',star),node('span','compass-option',question.options[i]));
            b.onclick=()=>{if(locked)return;selected=i;stars.forEach((s,n)=>s.setAttribute('aria-pressed',String(n===i)));confirm.hidden=false;retry.hidden=false;stop.hidden=true;if(reduced)needle.style.transform=`rotate(${targets[i]}deg)`;};
            b.onkeydown=e=>{if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();stars[(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:2))%3].focus();}};
            orbit.append(b);return b;
        });
        const near=(a,t)=>Math.abs(((t-a)%360+540)%360-180);
        const tick=time=>{
            const dt=Math.min(.05,(time-(previous||time))/1000);previous=time;
            if(selected===null)angle+=dt*COMPASS_SPIN;else angle+=(((targets[selected]-angle)%360+540)%360-180)*Math.min(1,dt*8);
            needle.style.transform=`rotate(${angle}deg)`;
            // Tiny hops once as the needle reaches her star, and finishes the hop.
            if(rec!==null){const on=near(angle,targets[rec])<20;if(on&&!wasNear&&time>=hopUntil)hopUntil=time+320;wasNear=on;stars[rec].dataset.tiny=time<hopUntil?'hop':'idle';}
            raf=requestAnimationFrame(tick);
        };
        if(!reduced)raf=requestAnimationFrame(tick);cancel=()=>cancelAnimationFrame(raf);
        stop.onclick=()=>{if(locked)return;const distances=targets.map(t=>near(angle,t));stars[distances.indexOf(Math.min(...distances))].click();confirm.focus();};
        retry.onclick=()=>{selected=null;stars.forEach(s=>s.setAttribute('aria-pressed','false'));confirm.hidden=true;retry.hidden=true;stop.hidden=false;stop.focus();};
        confirm.onclick=()=>{if(selected===null)return;const value=selected;finish();onSelect(value);};
        const choiceAdvance=()=>{if(selected===null)stop.click();else if(document.activeElement===retry)retry.click();else confirm.click();};
        actions.append(stop,confirm,retry);
        dialog.append(banner,orbit,actions);
        // Tiny's recommendation: her face and the star side by side, the reason below. Needs 확인.
        const begin=()=>{
            delete dialog.dataset.intro;
            if(rec!==null&&question.reason){
                const popup=node('section','compass-advice');popup.setAttribute('role','alertdialog');popup.setAttribute('aria-labelledby','compass-advice-title');
                const head=node('div','compass-advice-head'),face=node('img','compass-advice-face');face.src='./images/character/cat/cat_front.png';face.alt='티니';
                const pick=node('div','compass-advice-pick');pick.dataset.theme=STAR_THEMES[question.stars[rec]]||'hearth';
                const title=node('p','compass-advice-kicker','티니의 추천');title.id='compass-advice-title';
                const name=node('p','compass-advice-name');name.append(starIcon(pick.dataset.theme),node('strong','compass-advice-star',question.stars[rec]));
                pick.append(title,name);head.append(face,pick);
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
