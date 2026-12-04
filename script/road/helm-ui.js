import { GEARS } from './voyage-sailing.js';
const node=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text)n.textContent=text;return n;};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const capture=(el,id)=>{try{el.setPointerCapture(id);}catch{/* pointer already gone */}};
const snap=v=>Math.abs(v)<.35?0:Math.sign(v);

// A ship's control box in wood and brass: a three-notch speed lever and an
// arcade joystick. The ship moves only while the stick is pushed — right is
// ahead, left is astern, up/down turns the wheel — and the stick springs
// back to the middle (and the ship stops) when released.
export function createHelmPanel({onGear,onStick}){
    const panel=node('div','voyage-helm');panel.setAttribute('role','group');panel.setAttribute('aria-label','항해 조종대');

    const lever=node('div','helm-lever');lever.tabIndex=0;lever.setAttribute('role','slider');
    lever.setAttribute('aria-label','속도 레버');lever.setAttribute('aria-valuemin','1');lever.setAttribute('aria-valuemax',String(GEARS.length-1));
    const slot=node('div','helm-slot'),knob=node('span','helm-lever-knob');slot.append(knob);
    const notches=node('div','helm-notches');
    for(let g=GEARS.length-1;g>=1;g--){
        const b=node('button','helm-notch',GEARS[g].label);b.type='button';b.tabIndex=-1;b.dataset.gear=g;
        b.addEventListener('click',()=>onGear(g));notches.append(b);
    }
    lever.append(slot,notches);
    const gearFromPointer=event=>{const r=slot.getBoundingClientRect();return 1+Math.round(clamp(1-(event.clientY-r.top)/r.height,0,1)*(GEARS.length-2));};
    slot.addEventListener('pointerdown',event=>{event.preventDefault();if(panel.dataset.ready!=='true')return;capture(slot,event.pointerId);onGear(gearFromPointer(event));});
    slot.addEventListener('pointermove',event=>{if(slot.hasPointerCapture?.(event.pointerId))onGear(gearFromPointer(event));});
    lever.addEventListener('keydown',event=>{
        const current=Number(panel.dataset.gear)||2;
        const next={ArrowUp:current+1,ArrowRight:current+1,ArrowDown:current-1,ArrowLeft:current-1,Home:1,End:GEARS.length-1}[event.key];
        if(next===undefined)return;event.preventDefault();event.stopPropagation();onGear(clamp(next,1,GEARS.length-1));
    });

    const stick=node('div','helm-stick');stick.tabIndex=0;stick.setAttribute('role','button');
    stick.setAttribute('aria-label','조이스틱: 오른쪽으로 밀면 나아가고, 왼쪽은 뒤로, 위아래는 키 돌리기. 손을 떼면 멈춥니다. 방향키나 WASD로도 움직입니다.');
    const ball=node('span','helm-stick-ball');
    stick.append(node('span','helm-stick-base',''),node('span','helm-stick-gate',''),node('span','helm-stick-shaft',''),ball);
    const held={x:0,y:0};
    const fromPointer=event=>{const r=stick.getBoundingClientRect(),reach=r.width*.28;return {x:snap((event.clientX-(r.left+r.width/2))/reach),y:snap((event.clientY-(r.top+r.height/2))/reach)};};
    const release=()=>{delete stick.dataset.grab;held.x=held.y=0;onStick(0,0);};
    stick.addEventListener('pointerdown',event=>{event.preventDefault();if(panel.dataset.ready!=='true')return;capture(stick,event.pointerId);stick.dataset.grab='true';const v=fromPointer(event);onStick(v.x,v.y);});
    stick.addEventListener('pointermove',event=>{if(stick.dataset.grab==='true'){const v=fromPointer(event);onStick(v.x,v.y);}});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,release);
    const KEYS={ArrowRight:['x',1],ArrowLeft:['x',-1],ArrowUp:['y',-1],ArrowDown:['y',1],d:['x',1],a:['x',-1],w:['y',-1],s:['y',1]};
    stick.addEventListener('keydown',event=>{const k=KEYS[event.key.length===1?event.key.toLowerCase():event.key];if(!k)return;event.preventDefault();event.stopPropagation();held[k[0]]=k[1];onStick(held.x,held.y);});
    stick.addEventListener('keyup',event=>{const k=KEYS[event.key.length===1?event.key.toLowerCase():event.key];if(!k)return;event.stopPropagation();held[k[0]]=0;onStick(held.x,held.y);});
    stick.addEventListener('blur',release);

    panel.append(lever,stick);
    let last='';
    return {
        element:panel,
        release,
        sync(helm,ready){
            panel.dataset.gear=helm.gear;panel.dataset.ready=String(ready);
            lever.setAttribute('aria-valuenow',String(helm.gear));lever.setAttribute('aria-valuetext',GEARS[helm.gear].label);
            lever.setAttribute('aria-disabled',String(!ready));stick.setAttribute('aria-disabled',String(!ready));
            knob.dataset.gear=helm.gear;
            notches.querySelectorAll('.helm-notch').forEach(b=>{b.setAttribute('aria-current',String(Number(b.dataset.gear)===helm.gear));b.disabled=!ready;});
        },
        // The ball snaps to one of eight directions, like a real arcade stick.
        setStick(x,y){
            const key=Math.sign(x)+','+Math.sign(y);if(key===last)return;last=key;
            ball.style.setProperty('--sx',Math.sign(x)*12+'px');ball.style.setProperty('--sy',Math.sign(y)*12+'px');
            stick.dataset.dir=key;
        },
    };
}
