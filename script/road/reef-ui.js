import { REEF_CHOICES, SURVEY_MARKS } from './reef.js';

const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function reefPanel(state,{choose,inspect,back}){
    const panel=node('section','road-reef-panel');panel.dataset.phase=state.reef.phase;panel.setAttribute('aria-label','암초 해협 선택');
    const button=(label,fn,cls='')=>{const b=node('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
    if(state.reef.phase==='choice'){
        const actions=node('div','road-reef-choices');
        for(const [id,choice] of Object.entries(REEF_CHOICES))actions.append(button(choice.label,()=>choose(id)));
        panel.append(actions);
    }else{
        const reply=node('p','road-reef-reply',REEF_CHOICES[state.reef.choice].reply);reply.setAttribute('role','status');
        const cat=node('img','');cat.src='./images/character/cat/cat_front.png';cat.alt='티니';reply.prepend(cat);panel.append(reply);
        if(state.reef.phase==='survey'){
            const flow=node('div','road-reef-current');flow.setAttribute('role','img');flow.setAttribute('aria-label','물살은 오른쪽으로 흐른다');
            flow.append(node('span','','≋'),node('span','','→'),node('span','','≋'));panel.append(flow);
            const marks=node('div','road-reef-marks');
            SURVEY_MARKS.forEach((direction,i)=>{
                const mark=button(direction,()=>inspect(i),'road-reef-mark');
                mark.setAttribute('aria-label',`표식 ${i+1}: ${direction}`);mark.disabled=state.reef.inspected.includes(i);marks.append(mark);
            });panel.append(marks);
            const cancel=button('↩',back,'road-reef-back');cancel.setAttribute('aria-label','항로 선택으로 돌아가기');panel.append(cancel);
        }
    }
    return panel;
}
