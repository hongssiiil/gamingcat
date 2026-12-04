const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
export function compassArt(){
    const art=node('div','voyage-compass');art.setAttribute('aria-hidden','true');
    for(const part of ['base','needle','cap_glass']){const image=node('img','compass-'+part);image.src=`./images/compass/compass_${part}.png`;image.alt='';art.append(image);}
    return art;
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
    function dialogue(lines,onComplete,lastLabel='다음',art=false){
        reset('dialogue');let index=0;
        if(art)dialog.append(compassArt());
        const card=node('section','opening-dialogue voyage-dialogue');
        const frame=node('div','opening-portrait-frame'),portrait=node('img','opening-portrait');frame.append(portrait);
        const copy=node('div','opening-dialogue-copy'),speaker=node('h2','opening-speaker'),line=node('p','opening-line');speaker.id='road-flow-title';copy.setAttribute('aria-live','polite');copy.append(speaker,line);
        const next=node('button','opening-next');next.type='button';card.append(frame,copy,next);dialog.append(card);
        const draw=()=>{const [who,text]=lines[index];speaker.textContent=who;line.textContent=text;frame.dataset.speaker=who;portrait.alt=who;portrait.src='./images/character/'+(who==='플레이어'?'player/player_status_icon.png':'cat/cat_front.png');next.textContent=index===lines.length-1?lastLabel:'다음';};
        advance=()=>{if(index<lines.length-1){index++;draw();}else{finish();onComplete();}};next.onclick=advance;draw();show();next.focus();
    }
    function choose(question,onSelect){
        reset('compass');
        const heading=node('h2','compass-question',question.prompt);heading.id='road-flow-title';
        const orbit=node('div','compass-orbit'),art=compassArt(),needle=art.querySelector('.compass-needle');orbit.append(art);
        const detail=node('p','compass-detail','');detail.setAttribute('aria-live','polite');
        const actions=node('div','compass-actions');
        const stop=node('button','compass-confirm','멈추기'),retry=node('button','compass-retry','다시 고르기');stop.type=retry.type='button';retry.hidden=true;
        const confirm=node('button','compass-confirm','이 항로로');confirm.type='button';confirm.hidden=true;
        let selected=null,angle=0,raf,previous=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
        const targets=[-55,55,180];
        const stars=question.stars.map((star,i)=>{
            const b=node('button','compass-star');b.type='button';b.setAttribute('aria-pressed','false');
            b.append(node('span','compass-star-icon','✦'),node('strong','',star),node('span','compass-option',question.options[i]));
            if(question.recommended===i){const mark=node('small','compass-recommended');mark.setAttribute('aria-label','티니 추천');mark.append(node('span','compass-paw',''),node('span','','티니 추천'));b.append(mark);}
            b.onclick=()=>{selected=i;stars.forEach((s,n)=>s.setAttribute('aria-pressed',String(n===i)));detail.textContent=question.options[i];confirm.hidden=false;retry.hidden=false;stop.hidden=true;if(reduced)needle.style.transform=`rotate(${targets[i]}deg)`;};
            b.onkeydown=e=>{if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();stars[(i+(['ArrowRight','ArrowDown'].includes(e.key)?1:2))%3].focus();}};
            orbit.append(b);return b;
        });
        const tick=time=>{const dt=Math.min(.05,(time-(previous||time))/1000);previous=time;if(selected===null)angle+=dt*45;else angle+=(((targets[selected]-angle)%360+540)%360-180)*Math.min(1,dt*8);needle.style.transform=`rotate(${angle}deg)`;raf=requestAnimationFrame(tick);};
        if(!reduced)raf=requestAnimationFrame(tick);cancel=()=>cancelAnimationFrame(raf);
        stop.onclick=()=>{const distances=targets.map(t=>Math.abs(((t-angle)%360+540)%360-180));stars[distances.indexOf(Math.min(...distances))].click();confirm.focus();};
        retry.onclick=()=>{selected=null;stars.forEach(s=>s.setAttribute('aria-pressed','false'));detail.textContent='';confirm.hidden=true;retry.hidden=true;stop.hidden=false;stop.focus();};
        confirm.onclick=()=>{if(selected===null)return;const value=selected;finish();onSelect(value);};advance=()=>{if(selected===null)stop.click();else if(document.activeElement===retry)retry.click();else confirm.click();};
        dialog.append(heading,orbit,detail);
        if(question.reason){const rec=node('p','compass-reason',`티니 · ${question.reason}`);dialog.append(rec);}
        actions.append(stop,confirm,retry);dialog.append(actions);show();stop.focus();
    }
    return {dialogue,choose,stop:finish,get active(){return running;}};
}
