import { endingCredits, constellationTitle, formatPlayTime } from './ending-model.js?v=2';
import { COMPASS_CHOICES } from './road/voyage-content.js';
import { starSprite, STAR_THEMES } from './road/pixel-stars.js';

const SPEED=34,REST=2600;   // pixels per second; milliseconds to wait after the reader scrolls
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text)n.textContent=text;return n;};
// Small pixel pictures, drawn once on their own grid and scaled up by CSS.
function pixelArt(rows,colors,cls){
    const canvas=el('canvas',cls),ctx=canvas.getContext('2d');canvas.width=rows[0].length;canvas.height=rows.length;canvas.setAttribute('aria-hidden','true');
    rows.forEach((row,y)=>[...row].forEach((key,x)=>{if(colors[key]){ctx.fillStyle=colors[key];ctx.fillRect(x,y,1,1);}}));return canvas;
}
const TINI=['.oo....oo.','okko..okko','okpkookpko','okkkkkkkko','okwkkkkwko','okwkkkkwko','okkkkkkkko','.okkkkkko.','..oooooo..'];
const SKULL=['...kkkkkkkk...','..kwwwwwwwwk..','.kwwwwwwwwwwk.','.kwwwwwwwwwwk.','.kwkkwwwwkkwk.','.kwkkkwwkkkwk.','.kwwkwwwwkwwk.','..kwwwkkwwwk..','kk.kwwwwwwk.kk','kwkkwkwwkwkkwk','.kwwkkkkkkwwk.','..kkwwkkwwkk..','.kwwkkwwkkwwk.','kwwk..kk..kwwk','kwk........kwk','.k..........k.'];
const tini=cls=>pixelArt(TINI,{o:'#8396bb',k:'#070b14',w:'#f4f1e2',p:'#d8dbe2'},'credit-tini'+(cls?' '+cls:''));
function tokenArt({left,total}){
    const canvas=el('canvas','credit-tokens'),ctx=canvas.getContext('2d'),cell=9,cols=10;
    canvas.width=cols*cell;canvas.height=Math.ceil(total/cols)*cell;canvas.setAttribute('aria-hidden','true');
    for(let i=0;i<total;i++){
        const x=i%cols*cell,y=Math.floor(i/cols)*cell,lit=i<left;
        [1,3,5,7,5,3,1].forEach((w,row)=>{ctx.fillStyle=lit?(row<3?'#f0dfb2':'#cfa75a'):'#4a6288';const sx=x+1+(7-w)/2;if(lit)ctx.fillRect(sx,y+1+row,w,1);else{ctx.fillRect(sx,y+1+row,1,1);ctx.fillRect(sx+w-1,y+1+row,1,1);}});
    }
    return canvas;
}
function starRow(scene){
    const row=el('div','credit-stars');row.setAttribute('role','img');
    const advice=scene.stars.find(s=>s.tini);
    row.setAttribute('aria-label',`${scene.stars.map(s=>s.name).join(', ')} 중 ${scene.name} 선택${advice?`, 티니의 추천은 ${advice.name}`:''}`);
    // The chosen star stands in the middle, with the ones left behind on either side.
    const others=scene.stars.filter(s=>!s.chosen),middle=scene.stars.filter(s=>s.chosen);
    for(const star of [...others.slice(0,1),...middle,...others.slice(1)]){
        const cell=el('span',star.chosen?'is-chosen':''),icon=el('i');
        icon.style.backgroundImage=`url(${starSprite(STAR_THEMES[star.name])})`;cell.append(icon);
        if(star.tini)cell.append(tini());row.append(cell);
    }
    return row;
}
function sceneBlock(scene){
    const block=el('section','credit-scene');block.append(el('h3','',scene.scene));
    if(scene.type==='battle'){
        block.append(pixelArt(SKULL,{k:'#0a1222',w:'#e8e0cc'},'credit-skull'),el('p','credit-name',scene.name));
        if(scene.actions.length){const list=el('ul','credit-actions');for(const a of scene.actions){const item=el('li');item.append(el('span','',a.name),el('b','',`${a.count}번`));list.append(item);}block.append(list);}
        return block;
    }
    block.append(starRow(scene),el('p','credit-name',scene.name),el('p','credit-line',scene.text));
    if(scene.route)block.append(el('p','credit-route',`지나온 길 · ${scene.route}`));
    return block;
}
function portrait(src,role,name,cls){
    const box=el('div',cls),image=el('img');image.src=src;image.alt='';box.append(image,el('small','',role),el('span','',name));return box;
}
function fill(reel,journey,result,theme,seconds){
    const credits=endingCredits(journey,result,COMPASS_CHOICES),title=el('header','credit-title'),note=el('p','credit-note');
    title.append(el('small','','나의 항해'),el('h2','',constellationTitle(theme)));
    note.append(tini(),el('span','','티니가 추천한 별'));title.append(note);reel.append(title);
    credits.scenes.forEach(s=>reel.append(sceneBlock(s)));
    const {left,spent}=credits.tokens,tokens=el('section','credit-scene');
    tokens.append(el('h3','','토큰'),tokenArt(credits.tokens),el('p','credit-line',left<0?`모두 쓰고 ${-left}개를 더 빌렸어요`:`${spent}개를 쓰고 ${left}개를 남겼어요`));reel.append(tokens);
    if(Number.isFinite(seconds)){const time=el('section','credit-scene');time.append(el('h3','','함께한 시간'),el('p','credit-name',formatPlayTime(seconds)));reel.append(time);}
    const cast=el('section','credit-cast');
    cast.append(portrait('./images/character/player/player_status_icon.png','항해한 사람','나','credit-player'),portrait('./images/character/cat/cat_front.png','함께한 고양이','티니','credit-cat'));reel.append(cast);
    reel.append(el('p','credit-end','Gaming cat'));
}
// Film-style credits: they rise by themselves once and are gone, leaving the night sky.
// The reader can still scroll or pause them on the way.
export function createCredits(root,{reducedMotion}){
    const view=el('div','ending-credits'),reel=el('div','credit-reel');
    view.setAttribute('role','region');view.setAttribute('aria-label','항해 크레딧. 스페이스로 멈추거나 다시 올립니다');view.tabIndex=0;view.hidden=true;view.append(reel);root.append(view);
    let frame=0,position=0,last=0,restUntil=0,paused=false,placed=0,finished=false;
    const rest=()=>{restUntil=performance.now()+REST;};
    view.addEventListener('wheel',rest,{passive:true});view.addEventListener('touchmove',rest,{passive:true});
    view.addEventListener('pointerdown',rest);
    view.addEventListener('scroll',()=>{if(Math.abs(view.scrollTop-placed)>2){position=view.scrollTop;placed=position;rest();}});
    view.addEventListener('keydown',event=>{
        if(event.key===' '){event.preventDefault();paused=!paused;}
        else if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();position=Math.max(0,position+(event.key==='ArrowDown'?40:-40));view.scrollTop=placed=position;rest();}
    });
    function step(now){
        frame=requestAnimationFrame(step);const dt=Math.min(.1,(now-last)/1000);last=now;
        if(paused||document.hidden||now<restUntil||view.dataset.away==='true')return;
        const end=view.scrollHeight-view.clientHeight;
        position+=SPEED*dt;
        if(position>=end){
            if(view.contains(document.activeElement))root.focus({preventScroll:true});
            finished=true;cancelAnimationFrame(frame);view.hidden=true;return;
        }
        view.scrollTop=position;placed=view.scrollTop;
    }
    const start=()=>{
        if(finished||!view.hidden)return;view.hidden=false;paused=false;position=0;placed=0;restUntil=0;
        reel.style.setProperty('--run',reducedMotion.matches?'0px':view.clientHeight+'px');view.scrollTop=0;
        if(!reducedMotion.matches){last=performance.now();frame=requestAnimationFrame(step);}
    };
    return {start,
        show(journey,result,theme,seconds){this.stop();finished=false;reel.replaceChildren();if(journey.compassVoyage&&journey.choices?.length)fill(reel,journey,result,theme,seconds);},
        // "away" while a record or another constellation has the player's attention.
        setAway(away){view.dataset.away=String(away);view.inert=away;},
        place(rect){for(const key of ['left','top','width','height'])view.style[key]=rect[key]+'px';if(!view.hidden&&!reducedMotion.matches)reel.style.setProperty('--run',rect.height+'px');},
        stop(){cancelAnimationFrame(frame);view.hidden=true;},get empty(){return !reel.childElementCount;}};
}
