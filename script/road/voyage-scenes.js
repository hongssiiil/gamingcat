import { starPixels, STAR_PALETTES } from './pixel-stars.js';
// Small pixel-art scenes drawn on the voyage chart: the rescue islet with its
// survivors and wrecked ship, the rescue port, thrown rocks and speech bubbles.
// Every mask is drawn on a 2px grid, like the player's ship.
const P=2;
export function paintMask(ctx,mask,palette,x,y,flip=false){
    const w=mask[0].length;x=Math.round(x/P)*P;y=Math.round(y/P)*P;
    mask.forEach((row,ry)=>{for(let rx=0;rx<row.length;rx++){
        const color=palette[row[rx]];if(!color)continue;
        ctx.fillStyle=color;ctx.fillRect(x+(flip?w-1-rx:rx)*P,y+ry*P,P,P);
    }});
}
const PERSON=[['.hh.','.ss.','aBBa','.BB.','.BB.','.ll.','.l.l'],['.hh.','.ss.','aBBa','.BB.','.BB.','.ll.','l..l']];
const SHIRTS=['#a3483a','#3f6c8a','#c49a3a','#5e8a4a'];
export function person(ctx,x,y,i=0,time=0,walking=false){
    // Feet at (x,y). Idle people sway every so often; walkers step.
    const frame=walking?Math.floor(time*6+i)%2:Math.floor(time*1.5+i*.7)%4===0?1:0;
    paintMask(ctx,PERSON[frame],{h:'#3a2a1e',s:'#e2b088',a:'#e2b088',B:SHIRTS[i%SHIRTS.length],l:'#4a3b2c'},x-4,y-PERSON[0].length*P);
}
const ISLET=['......gg..........','.....gGGg.........','......t...........','......t...........','..ssssssssssss....','.sSSSSSSSSSSSSss..','ssSSSSSSSSSSSSSSs.','.dddddddddddddddd.','..~~~~~~~~~~~~~~..'];
export function islet(ctx,x,y){
    paintMask(ctx,ISLET,{g:'#4f7a3a',G:'#6e9c4c',t:'#6b4a2e',s:'#d8c08a',S:'#e6d2a0',d:'#b89a62','~':'#c6d2c8'},x-ISLET[0].length,y-ISLET.length*P+P*2);
}
const WRECK=['..........m.....','.........mm.....','........m.t.....','.......m..tt....','......m...t.....','..h..m..........','.hhhhhhhhhh.....','..hHHHHHHHhhh...','...hhhhhhhhhhh..','.....wwwwwwww...'];
const FIXED=['.......m........','.......mSS......','.......msSS.....','.......mssSS....','.......mSSS.....','.......m........','.hhhhhhhhhhhhh..','..hHHHHHHHHHh...','...hhhhhhhhh....','....wwwwwwww....'];
const HULL={m:'#5a3e28',t:'#b8ab8a',s:'#f6efdc',S:'#a8946a',h:'#6b4a2e',H:'#8a6640',w:'#6f8f99'};
export function strandedShip(ctx,x,y,repaired=false){
    paintMask(ctx,repaired?FIXED:WRECK,HULL,x-16,y-20);
}
const PORT=['..............rrrrrr..f...','.............rrrrrrrr.fFF.','..............wwwwww..fF..','..............wDwwww..f...','..............wDwwww..f...','pppppppppppppppppppppppppp','.p...p...p...p...p...p..p.'];
export function port(ctx,x,y){
    // Dock planks run left of the hut, where people step ashore.
    paintMask(ctx,PORT,{r:'#8a3b25',w:'#d9c49a',D:'#5a3e28',f:'#5a3e28',F:'#c9a14a',p:'#7a5634'},x-PORT[0].length,y-PORT.length*P);
}
const ROCK=['.gg.','gGgg','gggd','.dd.'];
export function rock(ctx,x,y){paintMask(ctx,ROCK,{g:'#6d6a62',G:'#a39f92',d:'#45433d'},x-4,y-4);}
export function burst(ctx,x,y,t){
    // A stepped ring of debris that grows and fades in three frames.
    const step=Math.min(2,Math.floor(t*10)),r=4+step*4;ctx.save();ctx.globalAlpha=1-step*.3;
    ctx.fillStyle=step<2?'#f0e2b8':'#c6d2c8';
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillRect(Math.round((x+Math.cos(a)*r)/P)*P,Math.round((y+Math.sin(a)*r*.7)/P)*P,P,P);}
    ctx.restore();
}
// Times (seconds) for the pirates' volley of rocks before the encounter talk.
// The chart first zooms in (delay), then the rocks fly.
export const VOLLEY={count:4,gap:.38,flight:.7,delay:1.2,duration:4.2};
export function volleyRocks(t){
    const list=[];t-=VOLLEY.delay;
    for(let i=0;i<VOLLEY.count;i++){
        const local=(t-i*VOLLEY.gap)/VOLLEY.flight;
        if(local<0)continue;
        list.push(local<1?{i,progress:local}:{i,hit:local-1});
    }
    return list;
}
// Speech shown as bubbles over the ship on the way to the storm.
export const STORM_BUBBLES=[
    {who:'플레이어',text:'티니, 아까부터 조용하네. 괜찮아?',from:.2,to:3.6},
    {who:'티니',text:'조금 쉬면 나아질 것 같아. 그런데 배 안으로 물이 들어오고 있어.',from:3.9,to:8.2},
];
export const BUBBLE_SECONDS=8.6;

// The star island: a sandy isle with a stone spire that holds a pixel star,
// and stepped rings of light around it.
export function starIsle(ctx,x,y,time=0){
    x=Math.round(x/P)*P;y=Math.round(y/P)*P;
    const pulse=Math.floor(time*1.2)%2;
    // light rings around the star
    const sx=x,sy=y-74;
    ctx.save();ctx.fillStyle='#f3d98a';
    for(const [r,a] of [[30+pulse*2,.12],[22,.2],[15,.3]]){
        ctx.globalAlpha=a;
        for(let yy=-r;yy<=r;yy+=P)for(let xx=-r;xx<=r;xx+=P)if(xx*xx+yy*yy<=r*r)ctx.fillRect(sx+xx,sy+yy,P,P);
    }
    ctx.restore();
    // isle: stepped sand and grass
    const rows=[[-22,22,'#cfb57e'],[-30,30,'#e0c992'],[-34,34,'#e0c992'],[-30,30,'#bfa06a'],[-24,24,'#9fbdbe']];
    rows.forEach(([a,b,c],i)=>{ctx.fillStyle=c;ctx.fillRect(x+a,y-10+i*P*2,b-a,P*2);});
    ctx.fillStyle='#6e9c4c';ctx.fillRect(x-26,y-12,10,P);ctx.fillRect(x+14,y-12,12,P);
    // stone spire
    for(let i=0;i<22;i++){const w=i<4?14:i<12?10:6;ctx.fillStyle=i%5===0?'#5f6470':'#7d8290';ctx.fillRect(x-w/2,y-12-i*P,w,P);}
    ctx.fillStyle='#4a4e58';ctx.fillRect(x+2,y-56,2,40);
    // the star on top
    const pal=STAR_PALETTES.hearth,cells=starPixels(pal.shape,Boolean(pulse));
    cells.forEach((row,ry)=>row.forEach((v,rx)=>{if(v<0)return;ctx.fillStyle=pal.colors[v];ctx.fillRect(sx-cells.length+rx*P,sy-cells.length+ry*P,P,P);}));
    // little stars twinkling over the water
    ctx.fillStyle='#fff3c4';
    for(const [dx,dy,k] of [[-44,-40,0],[40,-58,1],[50,-20,0],[-52,-8,1]])if(Math.floor(time*1.5+k)%2)ctx.fillRect(x+dx,y+dy,P,P);
}
