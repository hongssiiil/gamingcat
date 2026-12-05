import { REEF_CHOICES, reefRecommendation,reefTitle,reefSolvedLine } from './reef.js';
import {surveyNotes,SURVEY_STEPS,NOTE_SYMBOLS,RHYTHM_LEAD_IN,noteTime} from './reef-rhythm.js';

const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function reefPanel(state,{back,note=()=>{}}){
    const panel=node('section','road-reef-panel');panel.dataset.phase=state.reef.phase;panel.setAttribute('aria-label',reefTitle(state)+' 선택');
    const button=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
    if(['zoom','zoomOut'].includes(state.reef.phase)){panel.hidden=true;return panel;}
    const reply=node('div','road-reef-reply');reply.setAttribute('role','status');
    const cat=node('img','');cat.src='./images/character/cat/cat_front.png';cat.alt='티니';
    // Once a way through is chosen and the boat sails on, Tini names what was solved.
    const message=state.reef.phase==='survey'?'해류에 맞춰 방향키를 눌러 흐름을 타자!':state.reef.phase==='choice'?reefRecommendation(state).text
        :state.reef.phase==='sailing'?reefSolvedLine(state):REEF_CHOICES[state.reef.choice].reply;
    const copy=node('div','');copy.append(node('strong','','티니'),node('p','road-reef-line',message));
    reply.append(cat,copy);panel.append(reply);
    if(state.reef.phase!=='choice'){
        if(state.reef.phase==='survey'){
            const track=node('div','road-reef-rhythm');track.setAttribute('role','img');
            track.append(node('span','road-reef-target'));
            surveyNotes(state.reef.rhythm).forEach(direction=>track.append(node('span','road-reef-note',NOTE_SYMBOLS[direction])));
            const feedback=node('div','road-reef-feedback');feedback.setAttribute('role','status');
            panel.append(track,feedback);
            const controls=node('div','road-reef-pad');controls.setAttribute('role','group');controls.setAttribute('aria-label','해류 방향 입력');
            for(const [direction,label] of [['left','왼쪽'],['up','위'],['down','아래'],['right','오른쪽']]){
                const key=button(NOTE_SYMBOLS[direction],event=>{if(event.detail===0)note(direction);},'road-reef-pad-key');
                key.dataset.direction=direction;key.setAttribute('aria-label',label+' 방향 입력');
                key.addEventListener('pointerdown',event=>{
                    if(event.button!==0)return;
                    event.preventDefault();key.setPointerCapture(event.pointerId);key.classList.add('is-pressed');note(direction);
                });
                for(const event of ['pointerup','pointercancel','lostpointercapture'])key.addEventListener(event,()=>key.classList.remove('is-pressed'));
                key.addEventListener('keydown',event=>{if(event.repeat&&['Enter',' '].includes(event.key))event.preventDefault();});
                controls.append(key);
            }
            panel.append(controls);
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
    // Grade and combo for each hit, a nudge after a miss, a cheer on clearing.
    const grade={perfect:'완벽!',great:'좋아!',good:'괜찮아!'}[rhythm.grade]??'완벽!';
    const message=rhythm.status==='clear'?'해류를 탔어! '+rhythm.combo+' 콤보':rhythm.status==='retry'?'놓쳤어! 다시 한 번':rhythm.flash>0?grade+(rhythm.combo>1?' '+rhythm.combo+' 콤보':''):'';
    const feedback=panel.querySelector('.road-reef-feedback');
    if(feedback.textContent!==message)feedback.textContent=message;
    const line=panel.querySelector('.road-reef-line'),said=rhythm.status==='clear'?reefSolvedLine(state):'해류에 맞춰 방향키를 눌러 흐름을 타자!';
    if(line&&line.textContent!==said)line.textContent=said;
    const label=`해류 트랙, ${rhythm.hits} / ${SURVEY_STEPS} 성공, ${rhythm.status==='retry'?'1초 뒤 다시 시작':rhythm.status==='clear'?'물길 발견':NOTE_SYMBOLS[surveyNotes(rhythm)[rhythm.hits]]+' 방향 입력'}`;
    if(track.getAttribute('aria-label')!==label)track.setAttribute('aria-label',label);
}
