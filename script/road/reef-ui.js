import { REEF_CHOICES, reefRecommendation,reefTitle } from './reef.js';
import {SURVEY_NOTES,NOTE_SYMBOLS,RHYTHM_LEAD_IN,noteTime} from './reef-rhythm.js';

const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function reefPanel(state,{back}){
    const panel=node('section','road-reef-panel');panel.dataset.phase=state.reef.phase;panel.setAttribute('aria-label',reefTitle(state)+' 선택');
    const button=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
    if(['zoom','zoomOut'].includes(state.reef.phase)){panel.hidden=true;return panel;}
    const reply=node('div','road-reef-reply');reply.setAttribute('role','status');
    const cat=node('img','');cat.src='./images/character/cat/cat_front.png';cat.alt='티니';
    const message=state.reef.phase==='survey'?'물살에 맞춰 방향키를 눌러 흐름을 따라가자!':state.reef.phase==='choice'?reefRecommendation(state).text:REEF_CHOICES[state.reef.choice].reply;
    const copy=node('div','');copy.append(node('strong','','티니'),node('p','',message));
    reply.append(cat,copy);panel.append(reply);
    if(state.reef.phase!=='choice'){
        if(state.reef.phase==='survey'){
            const track=node('div','road-reef-rhythm');track.setAttribute('role','img');
            track.append(node('span','road-reef-target'));
            SURVEY_NOTES.forEach(direction=>track.append(node('span','road-reef-note',NOTE_SYMBOLS[direction])));
            const feedback=node('div','road-reef-feedback');feedback.setAttribute('role','status');
            panel.append(track,feedback);
            const cancel=button('↩',back,'road-reef-back');cancel.setAttribute('aria-label','항로 선택으로 돌아가기');panel.append(cancel);
        }
    }
    return panel;
}
export function updateReefRhythm(panel,state){
    const rhythm=state.reef?.rhythm;if(!panel||state.reef.phase!=='survey'||!rhythm)return;
    const track=panel.querySelector('.road-reef-rhythm');if(!track)return;
    track.dataset.status=rhythm.status;track.dataset.flash=String(rhythm.flash>0);
    track.style.setProperty('--retry-opacity',rhythm.status==='retry'?String(Math.max(0,rhythm.wait-.25)):'1');
    track.querySelectorAll('.road-reef-note').forEach((note,i)=>{
        note.style.left=(8+(noteTime(i)-rhythm.elapsed)/RHYTHM_LEAD_IN*84)+'%';
        note.dataset.hit=String(i<rhythm.hits);
    });
    const feedback=panel.querySelector('.road-reef-feedback'),message=rhythm.flash>0||rhythm.status==='clear'?'완벽!':'';
    if(feedback.textContent!==message)feedback.textContent=message;
    const label=`해류 트랙, ${rhythm.hits} / 5 성공, ${rhythm.status==='retry'?'1초 뒤 다시 시작':rhythm.status==='clear'?'물길 발견':NOTE_SYMBOLS[SURVEY_NOTES[rhythm.hits]]+' 방향 입력'}`;
    if(track.getAttribute('aria-label')!==label)track.setAttribute('aria-label',label);
}
