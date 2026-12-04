// A short sailing lesson after the first star, in the same card style as the
// harbor tutorial. Steps advance from what the player actually does.
const STEPS=[
    {id:'move',target:'.helm-stick',title:'배를 움직여 보자',text:'조이스틱을 오른쪽으로 밀면 앞으로 가.',accepts:'moved'},
    {id:'steer',target:'.helm-stick',title:'장애물 피하기',text:'위아래로 밀면 방향을 틀 수 있어.',accepts:'steered'},
    {id:'speed',target:'.helm-lever',title:'속도 조절',text:'레버를 올리면 빨라져.',accepts:'gear',next:'끝내기'},
];
export function createSailTutorial({root,onDone}){
    let layer,card,marker,index=0,running=false;
    const make=(tag,className,text)=>{const n=document.createElement(tag);n.className=className;if(text)n.textContent=text;return n;};
    const step=()=>STEPS[index];
    function stop(){if(!running)return;running=false;layer.remove();window.removeEventListener('resize',position);onDone();}
    function advance(){if(index===STEPS.length-1)stop();else{index++;render();}}
    function position(){
        if(!running)return;
        const rect=root.querySelector(step().target)?.getBoundingClientRect();
        marker.hidden=!rect;if(!rect)return;
        Object.assign(marker.style,{left:`${rect.left-8}px`,top:`${rect.top-8}px`,width:`${rect.width+16}px`,height:`${rect.height+16}px`});
        card.style.top=`${Math.max(16,rect.top-card.offsetHeight-48)}px`;
    }
    function render(){
        const s=step();card.replaceChildren();
        const portrait=make('img','harbor-guide-portrait');portrait.src='./images/character/cat/cat_front.png';portrait.alt='티니';
        const copy=make('div','harbor-guide-copy'),title=make('h2','',s.title),text=make('p','',s.text);
        title.id='sail-guide-title';text.id='sail-guide-text';copy.append(title,text);card.append(portrait,copy);
        const controls=make('div','harbor-guide-controls');
        if(index===0){const skip=make('button','harbor-guide-skip','건너뛰기');skip.type='button';skip.onclick=stop;controls.append(skip);}
        if(s.next){const done=make('button','harbor-guide-next',s.next);done.type='button';done.onclick=advance;controls.append(done);}
        if(controls.children.length)card.append(controls);
        position();
    }
    return {
        get active(){return running;},
        notify(event){if(running&&step().accepts===event)advance();},
        update:position,
        start(){
            if(running)return;running=true;index=0;
            // Practice mode: the chart and helm stay usable; only the card takes clicks.
            layer=make('div','harbor-guide is-practice is-sail');layer.setAttribute('role','dialog');
            layer.setAttribute('aria-labelledby','sail-guide-title');layer.setAttribute('aria-describedby','sail-guide-text');
            marker=make('div','harbor-guide-marker');marker.setAttribute('aria-hidden','true');
            card=make('section','harbor-guide-card');card.setAttribute('aria-live','polite');
            layer.append(marker,card);root.append(layer);window.addEventListener('resize',position);render();
        },
        stop,
    };
}
