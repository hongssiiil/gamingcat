import { DECK_ASSETS, CABIN_ASSETS } from './harbor-assets.js';
import { HARBOR_SIZE, harborNotes, CRATES, BARRELS, LAMPS, FURNITURE, CABIN_EASTER_EGGS } from './harbor-layout.js';

const images=new Map();
function load(room,asset){
    const key=room+'/'+asset.file;
    if(!images.has(key))images.set(key,new Promise((resolve,reject)=>{
        const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>{images.delete(key);reject(new Error(key));};
        image.src=new URL('../../images/harbor/'+key,import.meta.url).href;
    }));
    return images.get(key);
}
export function createHarborScene(world,state,onError){
    const room=state.harborRoom,[width,height]=HARBOR_SIZE[room],assets=room==='cabin'?CABIN_ASSETS:DECK_ASSETS;
    let water=null,ready=false;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    function canvas(x,y,w,h,z){
        const layer=document.createElement('canvas');layer.width=w;layer.height=h;
        layer.setAttribute('aria-hidden','true');layer.className='harbor-art';
        Object.assign(layer.style,{left:x+'px',top:y+'px',zIndex:String(z)});world.append(layer);return layer;
    }
    Promise.all(assets.map(a=>load(room,a))).then(loaded=>{
        if(!world.isConnected)return;
        const bg=canvas(0,0,width,height,0),ctx=bg.getContext('2d');ctx.imageSmoothingEnabled=false;
        const stamp=(c,index,x,y,w,h,full=false)=>{
            const a=assets[index],b=a.bounds,sx=Math.max(0,b[0]-8),sy=Math.max(0,b[1]-8);
            c.imageSmoothingEnabled=false;
            if(full)c.drawImage(loaded[index],x,y,w,h);
            else c.drawImage(loaded[index],sx,sy,Math.min(a.width-sx,b[2]-b[0]+20),Math.min(a.height-sy,b[3]-b[1]+20),x,y,w,h);
        };
        const prop=(i,x,y,w,h,z=y+h,full=false)=>stamp(canvas(x,y,w,h,z).getContext('2d'),i,0,0,w,h,full);
        const container=(asset,id,x,y,w,h)=>{
            const art=canvas(x,y,w,h,y+h);
            stamp(art.getContext('2d'),asset,0,0,w,h);
            art.classList.add('harbor-container-art');
            art.classList.toggle('is-empty',state.emptyHarborCrates?.includes(id));
            const target=world.querySelector(`[data-target="${id}"]`);
            if(!target)return;
            const highlight=()=>art.classList.toggle('is-highlighted',target.matches(':hover,:focus-visible'));
            for(const event of ['pointerenter','pointerleave','focus','blur'])target.addEventListener(event,highlight);
            highlight();
        };
        const glow=(x,y,r)=>{const c=canvas(x-r,y-r,r*2,r*2,1).getContext('2d'),g=c.createRadialGradient(r,r,0,r,r,r);g.addColorStop(0,'#ff9a423f');g.addColorStop(1,'#ff9a4200');c.fillStyle=g;c.fillRect(0,0,r*2,r*2);};
        if(room==='deck'){
            const sea=document.createElement('canvas');sea.width=width+20;sea.height=height+20;sea.getContext('2d').drawImage(loaded[0],0,0,sea.width,sea.height);
            water=t=>{for(let y=0;y<height;y+=6){const dx=Math.round(Math.sin(y*.022+t*.85)*2+Math.sin(y*.008-t*.48)*2),dy=Math.round(Math.sin(t*.65+y*.006)*1.5);ctx.drawImage(sea,10+dx,y+10+dy,width,Math.min(6,height-y),0,y,width,Math.min(6,height-y));}};
            prop(1,15,155,700,625,1);prop(2,1155,20,395,900,1);prop(3,660,436,555,98,2);
            CRATES.forEach(([x,y,w=92,h=99],i)=>container(4,'crate-'+i,x,y,w,h));
            BARRELS.forEach(([x,y],i)=>container(5,'barrel-'+i,x,y,45,67));
            LAMPS.forEach(([x,y])=>{glow(x+14,y+58,100);prop(6,x,y,60,80);});
            prop(12,1242,190,220,136);prop(10,1250,224,204,277);
            prop(state.chestOpened?8:7,1252,613,200,200,776,true);
        }else{
            ctx.fillStyle='#000';ctx.fillRect(0,0,width,height);stamp(ctx,0,60,10,880,1760,true);
            FURNITURE.forEach(([i,x,y,w,h])=>prop(i,x,y,w,h,i===7?839:y+h));
            glow(746,701,185);
            for(const note of CABIN_EASTER_EGGS){
                if(note.id==='cabin-desk-note'||state.events.some(e=>e.type==='cabin-easter-egg'&&e.id===note.id))
                    prop(12,...note.paper,note.foundDepth);
            }
        }
        for(const note of harborNotes(state).filter(n=>n.room===room&&state.notes.includes(n.id))){
            // Draw nothing until the player confirms the discovered note.
            prop(room==='deck'?9:12,...note.paper,note.foundDepth);
        }
        ready=true;water?.(0);
    }).catch(()=>{if(world.isConnected)onError();});
    let last=-1;
    return {update(seconds){if(!ready||!water||reduced||seconds-last<1/30)return;last=seconds;water(seconds);}};
}
