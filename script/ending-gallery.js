import { VOYAGE_CONSTELLATIONS } from './ending-model.js?v=2';
import { WATERMARKS, glyph, drawChoiceStar, drawStarlight } from './ending-art.js?v=2';

// Stars traced over each voyage picture, in the picture's own grid cells.
const BOAT=[[13.5,1],[23,13.5],[5,14.5],[28,16.5],[21,19.5],[5,19.5],[1,16.5]];
const BOAT_LINES=[[0,1],[0,2],[2,1],[6,3],[3,4],[4,5],[5,6]];
export const FIGURES=Object.freeze({
    loneSail:{points:BOAT,lines:BOAT_LINES,bright:[0,3]},
    twinSail:{points:[...BOAT,[42,4.5],[47.5,13.5],[36,13.5],[50,16.5],[46.5,19.5],[36.5,19.5],[32.5,16.5]],lines:[...BOAT_LINES,...BOAT_LINES.map(([a,b])=>[a+7,b+7])],bright:[0,7]},
    lanternCat:{points:[[11.5,1],[18.5,1],[16.5,8],[9.5,9],[3.5,10],[3.5,13.5],[10.5,15.5],[25.5,14],[29,9]],lines:[[4,5],[4,3],[3,0],[0,1],[1,2],[2,7],[7,8],[3,6],[6,7]],bright:[5]},
    cradleCat:{points:[[4,.5],[9,.5],[17,4.5],[23,9],[21,13.5],[8,14.5],[3.5,9],[1,4],[12,8.5]],lines:[[7,0],[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7]],bright:[8]},
});
const TRACE=220,GLOW={hasRecord:true,accepted:true},PLAIN={hasRecord:true,accepted:null};
// Another voyage's constellation across the open sky: its picture, then its lines one by one.
export function drawFigure(ctx,theme,area,time,still=false){
    const art=WATERMARKS[theme],figure=FIGURES[theme];if(!art||!figure)return;
    const cols=art[0].length,rows=art.length,unit=Math.max(3,Math.min(11,Math.floor(Math.min(area.w/cols,(area.bottom-area.top)/rows))));
    const cx=Math.round(area.x),cy=Math.round((area.top+area.bottom)/2),at=([x,y])=>({x:Math.round(cx+(x-cols/2)*unit),y:Math.round(cy+(y-rows/2)*unit)});
    const rise=still?1:Math.min(1,time/500),soft=Math.max(1,Math.round(unit/4));
    ctx.save();
    ctx.globalAlpha=.035*rise;for(const [dx,dy] of [[-soft,0],[soft,0],[0,-soft],[0,soft]])glyph(ctx,art,cx+dx,cy+dy,unit,'#9aabdc');
    ctx.globalAlpha=.13*rise;glyph(ctx,art,cx,cy,unit,'#a9b9e2');ctx.restore();
    const points=figure.points.map(at),reached=new Map();
    figure.lines.forEach(([a,b],i)=>{
        const progress=still?1:Math.max(0,Math.min(1,(time-350-i*TRACE)/TRACE));
        drawStarlight(ctx,points[a],points[b],'#b09a70',progress);
        reached.set(a,Math.max(reached.get(a)??0,progress>0?1:0));reached.set(b,Math.max(reached.get(b)??0,progress));
    });
    points.forEach((p,i)=>drawChoiceStar(ctx,p.x,p.y,figure.bright.includes(i)?GLOW:PLAIN,{time:still?0:time,index:i,formation:reached.get(i)??(still?1:Math.min(1,time/900))}));
}
// A little night card: the picture with its stars, small enough to sit in a list.
function thumbnail(theme){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),art=WATERMARKS[theme],figure=FIGURES[theme];
    const unit=art[0].length>40?1:2,scale=unit,w=72,h=48;canvas.width=w;canvas.height=h;canvas.setAttribute('aria-hidden','true');
    const sky=ctx.createLinearGradient(0,0,0,h);[['0','#0b1730'],['.5','#0f2444'],['1','#19406b']].forEach(([s,c])=>sky.addColorStop(Number(s),c));
    ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#8fa3c4';for(const [x,y] of [[5,8],[64,5],[58,40],[9,38],[34,3],[67,24],[3,23]]){ctx.globalAlpha=.5;ctx.fillRect(x,y,1,1);}
    ctx.globalAlpha=.5;glyph(ctx,art,w/2,h/2,unit,'#7f95c4');
    ctx.globalAlpha=1;
    const ox=Math.round(w/2-art[0].length*unit/2),oy=Math.round(h/2-art.length*unit/2);
    figure.points.forEach(([x,y],i)=>{
        const px=Math.round(ox+x*scale),py=Math.round(oy+y*scale);ctx.fillStyle='#f0dfb2';
        if(figure.bright.includes(i)){ctx.fillRect(px-2,py,5,1);ctx.fillRect(px,py-2,1,5);}else ctx.fillRect(px,py,unit,unit);
    });
    return canvas;
}
// "다른 별자리 보기": a button beside the save button that opens a small list above it. onVisit(null) is the player's own sky.
export function createGallery(root,{onVisit}){
    const box=document.createElement('div'),toggle=document.createElement('button'),list=document.createElement('ul');
    box.className='ending-gallery';box.hidden=true;list.id='ending-gallery-list';list.hidden=true;
    toggle.type='button';toggle.className='ending-small-button ending-gallery-toggle';toggle.setAttribute('aria-controls',list.id);
    box.append(toggle,list);root.querySelector('[data-share]').after(box);
    let own=null,current=null;
    const cards=VOYAGE_CONSTELLATIONS.map(c=>{
        const item=document.createElement('li'),card=document.createElement('button'),copy=document.createElement('span'),name=document.createElement('strong'),mine=document.createElement('small');
        card.type='button';name.textContent=c.name;mine.textContent='내 별자리';copy.append(name,mine);card.append(thumbnail(c.theme),copy);
        card.onclick=()=>visit(c.theme===own?null:c.theme);item.append(card);list.append(item);return {card,mine,theme:c.theme};
    });
    const home=document.createElement('li'),back=document.createElement('button');
    back.type='button';back.className='ending-return';back.textContent='내 별자리로 돌아가기';back.onclick=()=>{visit(null);close();toggle.focus({preventScroll:true});};
    home.append(back);list.append(home);
    function refresh(){
        const open=!list.hidden;toggle.setAttribute('aria-expanded',String(open));
        toggle.textContent=open?'별자리 목록 닫기':'다른 별자리 보기';
        for(const {card,mine,theme} of cards){mine.hidden=theme!==own;card.setAttribute('aria-pressed',String(theme===(current??own)));}
    }
    function visit(theme){if(theme===current)return;current=theme;refresh();onVisit(VOYAGE_CONSTELLATIONS.find(c=>c.theme===theme)??null);}
    function close(){list.hidden=true;refresh();}
    toggle.onclick=()=>{list.hidden=!list.hidden;refresh();};
    return {visit,close,get open(){return !list.hidden;},get visiting(){return current;},focus(){toggle.focus({preventScroll:true});},
        reset(theme,available){own=theme;current=null;box.hidden=!available;close();}};
}
