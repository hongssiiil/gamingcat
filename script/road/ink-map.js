import { STAGE_STATE, STAGE_SPAN, overviewCamera } from './journey.js';
import { forkPoint,FORK_END_Y } from './fork-motion.js';
import { explorationInk, explorationScale, sampleExploration, mapEncounter } from './exploration.js';
import { voyageHazards } from './voyage-sailing.js';
import { person, islet, strandedShip, port, rock, burst, volleyRocks, starIsle, STORM_BUBBLES } from './voyage-scenes.js';
import { CHECKPOINTS } from './content.js';
import { objectParticle, reefMarkers, reefGeometry, reefMapPoint, sampleReefPath, reefCamera, reefChoiceMarkers, reefRecommendation, reefSurveyPath, reefTitle, reefChoiceLabel, REEF_ROCKS, reefSailingPath, reefSailingProgress, sailingMapRoute } from './reef.js';
import { BODY_FONT, EMPHASIS_FONT, gameFontsReady } from '../game-fonts.js';
import { SURVEY_STEPS } from './reef-rhythm.js';
import { voyageIconRows, PALETTE as VOYAGE_PALETTE, drawVoyageIcon, drawStormIcon } from './voyage-icons.js';
import { chartClearance, paintSeaChart, CHART_TOP, CHART_BOTTOM, CELL } from './sea-chart.js';
await gameFontsReady;
const INK='#29251f';
const ROAD_INK='#36251c';
const ROAD_INK_WIDTH=4;
const SAILING_BLUE='#5C8196';
// Warm pencil grey for the course still ahead, quieter than the blue wake.
const COURSE_GREY='#8E8980';
// How far ahead of the ship (screen px) the grey course fades in.
const COURSE_FADE=56;
const REEF_BANNER_SECONDS=1.2;
const reducedMotion=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const ns=()=>document.createElement('canvas');
const images={};
function load(key,url,crop=false){
    const img=new Image();images[key]={img};img.src=url;
    img.onload=()=>{
        if(!crop)return;
        const probe=ns();probe.width=96;probe.height=96;
        const c=probe.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(img,0,0,96,96);
        const data=c.getImageData(0,0,96,96).data;let x0=96,y0=96,x1=0,y1=0;
        for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(data[(y*96+x)*4+3]>80){x0=Math.min(x,x0);y0=Math.min(y,y0);x1=Math.max(x,x1);y1=Math.max(y,y1);}
        images[key].crop=[x0/96*img.width,y0/96*img.height,(x1-x0+1)/96*img.width,(y1-y0+1)/96*img.height];
    };
}
load('paper','./images/road/Dialogue_UI.png');
load('wolf','./images/battle/wolf.png',true);
load('mole','./images/battle/mole.png',true);
for(const kind of ['player','cat']){
    load(kind,'./images/character/'+kind+'/'+kind+'_side.png',true);
    load(kind+'Walk','./images/character/'+kind+'/'+(kind==='player'?'player-side-walk-frame.png':'cat-side-squash-more.png'),true);
    load(kind+'Back','./images/character/'+kind+'/'+kind+'_back.png',true);
    load(kind+'Front','./images/character/'+kind+'/'+kind+'_front.png',true);
}
export function createInkMap(canvas,{width=800,height=480}={}){
    const W=width,H=height;
    canvas.width=W;canvas.height=H;
    let ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false;
    // Keep copy at native browser resolution while the map stays pixelated.
    canvas.parentElement.querySelector('.road-map-text-layer')?.remove();
    const textLayer=document.createElement('div');textLayer.className='road-map-text-layer';
    textLayer.setAttribute('aria-hidden','true');canvas.after(textLayer);
    const labels=[];let labelIndex=0;
    function renderFrame(draw,args){
        labelIndex=0;
        try{return draw(...args);}finally{for(let i=labelIndex;i<labels.length;i++)labels[i].hidden=true;}
    }
    const background=ns();background.width=W;background.height=H;
    let paperReady=false;
    function line(x0,y0,x1,y1,color=INK,width=1){
        ctx.fillStyle=color;
        const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1);
        for(let i=0;i<=n;i++)ctx.fillRect(Math.round(x0+(x1-x0)*i/n),Math.round(y0+(y1-y0)*i/n),width,width);
    }
    function polygon(points,color){
        ctx.fillStyle=color;
        const min=Math.floor(Math.min(...points.map(p=>p[1]))),max=Math.ceil(Math.max(...points.map(p=>p[1])));
        for(let y=min;y<=max;y++){
            const xs=[];
            for(let i=0,j=points.length-1;i<points.length;j=i++){
                const a=points[i],b=points[j];
                if((a[1]>y)!==(b[1]>y))xs.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
            }
            xs.sort((a,b)=>a-b);for(let i=0;i+1<xs.length;i+=2)ctx.fillRect(Math.round(xs[i]),y,Math.round(xs[i+1]-xs[i]),1);
        }
    }
    function text(value,x,y,size=12,color=INK,weight='normal',align='left'){
        if(value==='북쪽 정박지'){ctx.save();ctx.font=size+'px '+BODY_FONT;ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='top';ctx.fillText(value,x,y);ctx.restore();return;}
        const m=ctx.getTransform(),scale=Math.hypot(m.a,m.b);
        let label=labels[labelIndex++];
        if(!label){label=document.createElement('span');labels.push(label);textLayer.append(label);}
        label.hidden=false;
        if(label.textContent!==String(value))label.textContent=value;
        const family=weight==='bold'&&size>=23?EMPHASIS_FONT:BODY_FONT;
        const style=`left:${(m.a*x+m.c*y+m.e)/W*100}%;top:${(m.b*x+m.d*y+m.f)/H*100}%;font-size:${size*scale/W*100}cqw;color:${color};opacity:${ctx.globalAlpha};font-family:${family};transform:${align==='center'?'translateX(-50%)':align==='right'?'translateX(-100%)':'none'};`;
        if(label.dataset.style!==style){label.style.cssText=style;label.dataset.style=style;}
    }
    function wrap(value,width,size,weight='normal'){
        ctx.font=size+'px '+(weight==='bold'&&size>=23?EMPHASIS_FONT:BODY_FONT);
        const lines=[];let row='';
        for(const word of value.split(' ')){
            const next=row?row+' '+word:word;
            if(row&&ctx.measureText(next).width>width){lines.push(row);row='';}
            if(ctx.measureText(word).width>width){
                for(const ch of word){if(ctx.measureText(row+ch).width>width){lines.push(row);row='';}row+=ch;}
            }else row=row?row+' '+word:word;
        }
        if(row)lines.push(row);return lines;
    }
    // Character and enemy art is drawn at a large source size (over 1000px).
    // Shrinking that straight to ~50px with smoothing off drops whole rows of
    // pixels, so each size is reduced once in halving steps with high-quality
    // smoothing, cached, and then drawn 1:1.
    const spriteCache=new Map();
    function spriteBitmap(key,a,crop,width,height){
        const id=key+'|'+width+'x'+height;
        if(spriteCache.has(id))return spriteCache.get(id);
        let cur=ns();cur.width=Math.max(1,Math.round(crop[2]));cur.height=Math.max(1,Math.round(crop[3]));
        cur.getContext('2d').drawImage(a.img,...crop,0,0,cur.width,cur.height);
        while(cur.width/2>=width&&cur.height/2>=height){
            const next=ns();next.width=Math.round(cur.width/2);next.height=Math.round(cur.height/2);
            const c=next.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(cur,0,0,next.width,next.height);cur=next;
        }
        const out=ns();out.width=width;out.height=height;
        const c=out.getContext('2d');c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';c.drawImage(cur,0,0,width,height);
        if(spriteCache.size>200)spriteCache.clear();
        spriteCache.set(id,out);return out;
    }
    function sprite(key,x,y,height,flip=false){
        const a=images[key];if(!a?.img.complete||!a.img.naturalWidth)return;
        height=Math.max(1,Math.round(height));
        const crop=a.crop||[0,0,a.img.width,a.img.height],width=Math.max(1,Math.round(height*crop[2]/crop[3]));
        ctx.save();ctx.translate(Math.round(x),Math.round(y));if(flip)ctx.scale(-1,1);
        ctx.drawImage(spriteBitmap(key,a,crop,width,height),-Math.round(width/2),-height);ctx.restore();
    }
    function paper(){
        const img=images.paper.img;
        if(img.complete&&img.naturalWidth&&!paperReady){
            const b=background.getContext('2d');b.imageSmoothingEnabled=false;
            const sx=[0,110,img.width-110,img.width],sy=[0,65,img.height-65,img.height];
            const dx=[0,30,W-30,W],dy=[0,28,H-28,H];
            for(let y=0;y<3;y++)for(let x=0;x<3;x++)b.drawImage(img,sx[x],sy[y],sx[x+1]-sx[x],sy[y+1]-sy[y],dx[x],dy[y],dx[x+1]-dx[x],dy[y+1]-dy[y]);
            paperReady=true;
        }
        if(paperReady)ctx.drawImage(background,0,0);else{ctx.fillStyle='#dfc28c';ctx.fillRect(10,10,W-20,H-20);}
        ctx.globalAlpha=.055;ctx.fillStyle='#64462c';
        for(let i=0;i<400;i++){const x=28+(i*139%741),y=25+(i*83%425);ctx.fillRect(x,y,i%3+1,1);}ctx.globalAlpha=1;
    }
    let compassBitmap;
    function compass(cx=96,cy=365){
        if(!compassBitmap){
            compassBitmap=ns();compassBitmap.width=81;compassBitmap.height=95;
            const ink=compassBitmap.getContext('2d');ink.imageSmoothingEnabled=false;ink.fillStyle='#795d38';
            // Rasterize once on the same one-pixel grid as the landscape sketches.
            ink.fillRect(40,18,1,73);ink.fillRect(4,54,73,1);
            for(let y=-28;y<=28;y++)for(let x=-28;x<=28;x++){
                if(Math.abs(x)*28+Math.abs(y)*5<=140||Math.abs(x)*5+Math.abs(y)*28<=140)ink.fillRect(40+x,54+y,1,1);
            }
            const glyph=['10001','11001','10101','10011','10001'];
            glyph.forEach((row,ry)=>[...row].forEach((pixel,rx)=>{if(pixel==='1')ink.fillRect(35+rx*2,2+ry*2,2,2);}));
        }
        // Composite the whole mark once so crossed strokes do not become darker.
        ctx.save();ctx.globalAlpha=.22;ctx.imageSmoothingEnabled=false;
        ctx.drawImage(compassBitmap,Math.round(cx)-40,Math.round(cy)-54);ctx.restore();
    }
    // 16-bit voyage icons (0 돛 · 1 섬 · 2 나침반), centred on x with their
    // base just below y, on whole pixels so they stay crisp at every zoom.
    function stamp(lane,x,y,size=1){
        const rows=voyageIconRows(lane,size);if(!rows.length)return;
        const w=rows[0].length*2;
        ctx.save();ctx.imageSmoothingEnabled=false;
        drawVoyageIcon(ctx,lane,Math.round((x-w/2)/2)*2,Math.round(y/2)*2+6-rows.length*2,2,size);
        ctx.restore();
    }
    function paw(x,y,angle,color=INK){
        ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.rotate(angle);ctx.fillStyle=color;
        ctx.fillRect(-2,-1,5,4);ctx.fillRect(-5,-4,2,3);ctx.fillRect(-2,-6,2,3);ctx.fillRect(1,-6,2,3);ctx.fillRect(4,-4,2,3);ctx.restore();
    }
    const footprintBitmaps=new Map();
    function humanFootprint(x,y,angle){
        const direction=((Math.round(angle/(Math.PI/4))%8)+8)%8;
        if(!footprintBitmaps.has(direction)){
            const bitmap=ns();bitmap.width=11;bitmap.height=11;
            const ink=bitmap.getContext('2d');ink.imageSmoothingEnabled=false;ink.fillStyle=ROAD_INK;
            const a=direction*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
            for(let py=-5;py<=5;py++)for(let px=-5;px<=5;px++){
                const u=Math.round(px*c+py*s),v=Math.round(-px*s+py*c);
                // Separate heel on the left and longer forefoot pointing right.
                if((u>=-3&&u<-1&&v>=-1&&v<2)||(u>=0&&u<4&&v>=-2&&v<2))ink.fillRect(px+5,py+5,1,1);
            }
            footprintBitmaps.set(direction,bitmap);
        }
        ctx.save();ctx.globalAlpha=.85;ctx.imageSmoothingEnabled=false;
        ctx.drawImage(footprintBitmaps.get(direction),Math.round(x)-5,Math.round(y)-5);ctx.restore();
    }
    function route(lane,progress,color,width,dashed=false,startY=270){
        let last=forkPoint(lane,0,startY);
        for(let i=1;i<=Math.ceil(progress*260);i++){
            const p=forkPoint(lane,Math.min(progress,i/260),startY);
            if(!dashed||i%8<4)line(last.x,last.y,p.x,p.y,color,width);
            last=p;
        }
    }
    function overviewDecorations(alpha,withCompass=true){
        const sepia='#795d38';ctx.save();ctx.globalAlpha=alpha*.16;
        // Survey sketches are deliberately much quieter than the travelled ink.
        for(const [x,y,h] of [[88,146,31],[108,155,44],[135,142,35],[155,157,25]]){
            line(x,y-h+4,x,y+8,sepia,2);
            for(let tier=0;tier<3;tier++){
                const top=y-h+tier*h*.22,half=7+tier*4;
                polygon([[x,top],[x-half,top+h*.48],[x+half,top+h*.48]],sepia);
            }
        }
        for(let i=0;i<24;i++){
            const x=72+i*5,y=181+Math.sin(i*.3)*10;
            if(i%3!==2)line(x,y,x+2,y+1,sepia);
        }
        for(let row=0;row<3;row++)for(let wave=0;wave<6;wave++){
            const x=331+wave*19+row*5,y=144+row*11;
            line(x,y,x+5,y+3,sepia);line(x+5,y+3,x+11,y+3,sepia);line(x+11,y+3,x+15,y,sepia);
        }
        for(const [x,y,h] of [[615,169,36],[649,161,53],[685,170,38],[716,163,26]]){
            line(x-h*.6,y,x,y-h,sepia);line(x,y-h,x+h*.7,y,sepia);
            line(x,y-h,x-3,y-20,sepia);line(x-3,y-20,x+5,y-24,sepia);line(x+5,y-24,x+12,y-12,sepia);
            for(let i=0;i<4;i++)line(x+i*4,y-15+i*3,x+i*4+4,y-11+i*3,sepia);
        }
        ctx.restore();
        if(withCompass)compass();
    }
    // A chosen island on the map: just its icon, with nothing sketched around it.
    // A smaller icon is resampled on its pixel grid, so it keeps clean 2px pixels.
    function overviewLandmark(path,x,y,reveal,iconScale=1){
        ctx.save();ctx.translate(Math.round(x/2)*2,Math.round(y/2)*2);
        stamp(path.lane,0,0,iconScale);
        ctx.restore();
    }
    function brushTrail(points,seed,reveal,opacity=1,color=ROAD_INK){
        ctx.globalAlpha=opacity;
        const scale=Math.hypot(ctx.getTransform().a,ctx.getTransform().b)||1;
        const width=ROAD_INK_WIDTH*(W/800)/scale;
        for(let i=1;i<points.length;i++){
            const [ax,ay]=points[i-1],[bx,by]=points[i],length=Math.hypot(bx-ax,by-ay);
            for(let d=0;d<=length;d++){
                const t=length?d/length:0,x=Math.round(ax+(bx-ax)*t),y=Math.round(ay+(by-ay)*t);
                // Position-based pressure and dry edges stay fixed on redraw.
                const pressure=.85+.2*Math.sin(x*.09+y*.06+seed);
                const size=width*pressure;
                ctx.fillStyle=color;ctx.fillRect(Math.round(x-size/2),Math.round(y-size/2),Math.ceil(size),Math.ceil(size));
                if((x*7+y*11+seed)%9===0){
                    ctx.globalAlpha=opacity*.35;
                    ctx.fillRect(Math.round(x-size/2)-1,Math.round(y+size/2),2,1);
                    ctx.globalAlpha=opacity;
                }
            }
        }
        ctx.globalAlpha=1;
    }
    // fade: optional {from, length} along the trail (same units as offset): dots
    // before `from` are hidden and the next `length` fade in, so a trail can dissolve softly.
    function dottedTrail(points,opacity=1,offset=0,width=1,color='#21170f',fade=null){
        ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle=color;
        let distance=offset;
        for(let i=1;i<points.length;i++){
            const [ax,ay]=points[i-1],[bx,by]=points[i],length=Math.hypot(bx-ax,by-ay);
            for(let d=Math.ceil(distance)-distance;d<length;d++){
                if((distance+d)%10>=4)continue;
                if(fade){
                    const k=(distance+d-fade.from)/fade.length;if(k<=0)continue;
                    ctx.globalAlpha=opacity*Math.min(1,k*k*(3-2*k));
                }
                const t=d/(length||1);
                ctx.fillRect(Math.round(ax+(bx-ax)*t),Math.round(ay+(by-ay)*t),width,width);
            }
            distance+=length;
        }
        ctx.restore();
    }
    function drawOverview(j,paths){
        const target=overviewCamera(paths),reveal=Math.min(1,Math.max(0,(1-j.zoom)/(1-target.zoom)));
        const project=([x,y])=>[(x-j.cameraX)*j.zoom,240+(y-240)*j.zoom];
        ctx.save();ctx.beginPath();ctx.rect(27,27,746,426);ctx.clip();
        overviewDecorations(reveal);
        // Project the saved positions, then stamp at screen-pixel density so ink
        // and landmarks retain their texture as the entire scroll zooms out.
        dottedTrail(paths.flatMap(path=>path.points.map(project)),reveal,0,2);
        for(const path of paths){
            const [x,y]=project([path.end.x,path.end.y]);
            overviewLandmark(path,x,y-4,reveal,.9);
        }
        const last=paths.at(-1);
        if(last){
            const [x,y]=project([last.end.x,last.end.y]);
            // Existing sprites remain readable beside the final landmark.
            const px=x+29*reveal,py=y+9*reveal,cx=x-24*(1-reveal)+52*reveal;
            const ph=Math.round(48-8*reveal),ch=Math.round(28-4*reveal);
            let previous=[px+6,py-ph*.35];
            for(let i=1;i<=20;i++){
                const t=i/20,point=[px+6+(cx-4-px-6)*t,py-ph*.35+(ph*.35-ch*.42)*t+Math.sin(t*Math.PI)*7];
                line(...previous,...point,'#6d5437');previous=point;
            }
            sprite('player',px,py,ph);sprite('cat',cx,py,ch);
        }
        ctx.globalAlpha=reveal;
        text('나의 선택으로 완성한 해도',400,65,24,INK,'bold','center');
        line(278,104,522,104,'#aa8958');ctx.fillStyle='#8b6a40';ctx.fillRect(397,102,5,5);
        for(const path of paths){
            const [x,y]=project([path.end.x,path.end.y]);
            for(let yy=Math.round(y)+16;yy<321;yy+=7)line(Math.round(x),yy,Math.round(x),yy+2,'#98774b');
            text(String(path.index+1).padStart(2,'0'),x,327,14,'#80603a','bold','center');
            let size=12,rows=wrap(path.label,112,size);
            while(rows.length>2&&size>9)rows=wrap(path.label,112,--size);
            rows.forEach((row,i)=>text(row,x,350+i*17,size,INK,'normal','center'));
        }
        ctx.globalAlpha=1;
        // A stamped counter, drawn as square pixels instead of a rounded badge.
        ctx.fillStyle='#80603a';ctx.fillRect(675,29,81,27);ctx.fillStyle='#e0c595';ctx.fillRect(677,31,77,23);
        ctx.fillStyle='#b59664';ctx.fillRect(679,33,73,1);ctx.fillRect(679,51,73,1);
        text('05 / 05',715,36,12,'#674b2d','bold','center');
        ctx.restore();
    }
    function warningMarker(x,y,wolf,time){
        y=Math.round(y+Math.sin(time*3)*2);x=Math.round(x);
        ctx.fillStyle='#51402b';ctx.fillRect(x-7,y-4,15,26);
        text('!',x,y-3,21,wolf?'#db684b':'#efc65a','bold','center');
    }
    function dangerBanner(x,y,enemy=false,label='',custom=null){
        const message=custom??(enemy?'!공격을 받았다!':'! '+label+objectParticle(label)+' 만났다 !');
        ctx.save();ctx.font='15px '+BODY_FONT;const width=Math.max(226,Math.ceil(ctx.measureText(message).width)+40);ctx.restore();x=Math.round(Math.max(42,Math.min(W-width-42,x-width/2)));y=Math.round(y);
        ctx.fillStyle='#4c3929';ctx.fillRect(x-2,y-2,width+4,38);ctx.fillStyle='#efdcab';ctx.fillRect(x,y,width,34);
        for(const yy of [y,y+29])for(let xx=0;xx<width;xx+=12){
            ctx.fillStyle='#ac4d33';ctx.fillRect(x+xx,yy,Math.min(12,width-xx),5);
            polygon([[x+xx+2,yy],[x+xx+8,yy],[x+xx+4,yy+5],[x+xx,yy+5]],'#e5b750');
        }
        text(message,x+width/2,y+8,15,'#593f29','bold','center');
    }
    // The ship is a sprite on the same 2px pixel grid as the chart and the
    // voyage icons. It bobs by whole pixels, its pennant flutters between two
    // frames, and stepped wake dashes drift away from the stern.
    // A 2px-pixel ship with a tiny red-hooded player and Tini the black cat on deck.
    const SHIP_W=32,SHIP_H=24;
    const SHIP_ROWS=[
        '...............dRRR',
        '...............dRRRRR',
        '...............dRRR',
        '...............d',
        '........KKKKKKKdKKKKKKKK',
        '.......KwwwwwwwdwwwwwwccK',
        '......KwwwwwwwwdwwwwwwwccK',
        '......KwwwwwwwwdwwwwwwwccK',
        '......KwwwwwwwwdwwwwwwwccK',
        '......KwwwwwwwwdwwwwwwwccK',
        '......KwwwwwwwwdwwwwwwwccK',
        '.......KcccccccdccccccccK',
        '........KKKKKKKdKKKKKKKK',
        '...............d',
        '..........RRR..d',
        '..........RFR..d..C.C',
        '..........rrr..d..CEC',
        '..........rrr.....CCCC',
        '...KKKKKKKKKKKKKKKKKKKKKKKKKK',
        '...KhhhhhhhhhhhhhhhhhhhhhhhhK',
        '....KbbbbbybbbbbybbbbbybbbbK',
        '.....KbbbbbbbbbbbbbbbbbbbbK',
        '......KddddddddddddddddddK',
        '.......KKKKKKKKKKKKKKKKKK',
    ].map(row=>row.padEnd(SHIP_W,'.'));
    const SHIP_FLAG_B=['...............dRRRR','...............dRRR','...............dRRRRR'];
    const SHIP_PALETTE={...VOYAGE_PALETTE,F:'#e6c4a0',C:'#2b2521',E:'#e2c15a'};
    // How hard the ship is moving (0 = at rest, 1 = full sail), measured from
    // its on-screen travel and eased so the splash builds up and settles.
    let shipMotion={x:null,y:null,time:0,k:0};
    function shipSplash(x,y,time){
        const dt=time-shipMotion.time;
        if(shipMotion.x!==null&&dt>0&&dt<.5){
            const speed=Math.hypot(x-shipMotion.x,y-shipMotion.y)/dt;
            const target=Math.min(1,speed/45);
            shipMotion.k+=(target-shipMotion.k)*Math.min(1,dt*(target>shipMotion.k?6:2.5));
        }
        shipMotion={x,y,time,k:shipMotion.k};
        return reducedMotion?0:shipMotion.k;
    }
    function ship(x,y,time=0,angle=0){
        const still=reducedMotion?0:1,bob=Math.round(Math.sin(time*2.4)*still)*2,left=Math.cos(angle)<0;
        const ox=Math.round(x/2)*2-SHIP_W,oy=Math.round(y/2)*2-(SHIP_H-1)*2;
        const k=shipSplash(x,y,time),water=oy+(SHIP_H-1)*2,dir=left?-1:1;
        const stern=left?ox+SHIP_W*2:ox,bow=left?ox+4:ox+SHIP_W*2-4;
        const px=v=>Math.round(v/2)*2;
        // Gentle water: no flicker and no bright white. The wake drifts slowly
        // back from the stern in soft blue-grey dashes, a little longer and wider
        // when sailing; the foam is a calm, slowly drifting line at the hull;
        // and the bow lifts at most two small, slow droplets.
        const trails=3+Math.round(k*2);
        for(let i=0;i<trails;i++){
            const t=((time*(.45+k*.25)+i/trails)%1)*still,len=4+Math.round(t*(4+k*4))*2,back=12+Math.round(t*(12+k*14))*2;
            const spread=Math.round(t*k*2)*2*(i%2?1:-1);
            ctx.globalAlpha=(1-t)*(1-t)*(.4+.2*k);ctx.fillStyle=i%2?'#a9bcb5':'#8fa8a6';
            ctx.fillRect(left?stern+back-len:stern-back,water+(i%2)*2+spread,len,2);
        }
        if(k>.05){
            ctx.fillStyle='#c6d2c8';
            for(let fx=6;fx<SHIP_W*2-6;fx+=2){
                const a=(Math.sin(fx*.35-time*2*dir)+1)/2;
                ctx.globalAlpha=k*(.15+.25*a);ctx.fillRect(px(ox+fx),water+2,2,2);
            }
        }
        const drops=Math.round(k*2);
        for(let i=0;i<drops;i++){
            const t=((time*1.1+i/2)%1),h=Math.sin(t*Math.PI)*(3+k*4);
            ctx.globalAlpha=Math.sin(t*Math.PI)*(.25+.25*k);ctx.fillStyle='#c6d2c8';
            ctx.fillRect(px(bow+dir*(2+t*8)),px(water-2-h),2,2);
        }
        // Ripples around the hull even at rest.
        ctx.globalAlpha=.45*still;ctx.fillStyle='#afc1ad';
        const r=Math.round((Math.sin(time*1.8)+1)*2)*2;
        ctx.fillRect(px(ox+4-r),water+4,6,2);ctx.fillRect(px(ox+SHIP_W*2-10+r),water+4,6,2);
        ctx.globalAlpha=1;
        const flagB=still&&Math.floor(time*4)%2;
        SHIP_ROWS.forEach((row,ry)=>{
            const line=flagB&&ry<3?SHIP_FLAG_B[ry].padEnd(SHIP_W,'.'):row;
            [...line].forEach((key,rx)=>{
                if(key==='.')return;
                ctx.fillStyle=SHIP_PALETTE[key];
                ctx.fillRect(ox+(left?SHIP_W-1-rx:rx)*2,oy+bob+ry*2,2,2);
            });
        });
    }
    function reefRocks(x,y,size=1,scaleY=size){
        ctx.save();ctx.translate(x,y);ctx.scale(size,scaleY);
        for(const [xx,yy,w,h] of REEF_ROCKS){
            line(xx-4,yy+9,xx+w+3,yy+9,'#7c9b9a',2);
            polygon([[xx,yy+5],[xx+3,yy-h],[xx+w-7,yy-h-6],[xx+w,yy-2],[xx+w-5,yy+6]],'#4e6060');
            polygon([[xx+3,yy-h],[xx+w-7,yy-h-6],[xx+w-2,yy-6],[xx+5,yy-9]],'#82908a');
            line(xx+5,yy-h,xx+w-7,yy-h-3,'#bdc2a8',2);
        }
        ctx.restore();
    }
    function sailingLine(points,project,progress=1){
        if(points.length<2||progress<=0)return;
        const lengths=points.slice(1).map((p,i)=>Math.hypot(p[0]-points[i][0],p[1]-points[i][1]));
        let remaining=lengths.reduce((sum,n)=>sum+n,0)*Math.min(1,progress);
        const visible=[project({x:points[0][0],y:points[0][1]})];
        for(let i=0;i<lengths.length;i++){
            const a=points[i],b=points[i+1],t=Math.min(1,remaining/(lengths[i]||1));
            visible.push(project({x:a[0]+(b[0]-a[0])*t,y:a[1]+(b[1]-a[1])*t}));
            remaining-=lengths[i];if(remaining<=0)break;
        }
        // Simplify straight runs, then round only the corners. The last point
        // remains exactly under the ship instead of dropping a separate stamp.
        const clean=[];
        for(const p of visible){
            if(clean.length>1){
                const a=clean.at(-2),b=clean.at(-1),cross=(b[0]-a[0])*(p[1]-b[1])-(b[1]-a[1])*(p[0]-b[0]);
                const dot=(b[0]-a[0])*(p[0]-b[0])+(b[1]-a[1])*(p[1]-b[1]);
                if(Math.abs(cross)<.01&&dot>=0)clean.pop();
            }
            clean.push(p);
        }
        ctx.save();ctx.strokeStyle=SAILING_BLUE;ctx.lineWidth=2.4;ctx.setLineDash([5,7]);ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(...clean[0]);
        for(let i=1;i<clean.length-1;i++){
            const a=clean[i-1],b=clean[i],c=clean[i+1],before=Math.hypot(b[0]-a[0],b[1]-a[1]),after=Math.hypot(c[0]-b[0],c[1]-b[1]);
            const radius=Math.min(10,before/3,after/3);
            if(radius<.001){ctx.lineTo(...b);continue;}
            const entry=b.map((v,k)=>v+(a[k]-v)*radius/before),exit=b.map((v,k)=>v+(c[k]-v)*radius/after);
            ctx.lineTo(...entry);ctx.quadraticCurveTo(...b,...exit);
        }
        ctx.lineTo(...clean.at(-1));ctx.stroke();ctx.restore();
    }
    function drawReef(state,motion){drawExploration(state,motion,true);}
    // The grey course ahead. Its dots sit at fixed places along the route (every 10
    // screen px of route distance, 4 on), counted from the route's start, so the line
    // never restarts its rhythm where two route pieces meet: dots may shift with the
    // camera but never blink. Before `sailed` there is nothing; just after it the dots
    // fade in, so the line dissolves softly ahead of the ship.
    function courseLine(segments,sailed,reveal,scale,project,opacity){
        if(opacity<=0)return;
        ctx.save();ctx.fillStyle=COURSE_GREY;
        for(const segment of segments){
            const lo=Math.max(segment.from,sailed),hi=Math.min(segment.to,reveal);
            if(hi<=lo)continue;
            const span=(segment.to-segment.from)||1,point=d=>{const t=(d-segment.from)/span;return project({x:segment.a.x+(segment.b.x-segment.a.x)*t,y:segment.a.y+(segment.b.y-segment.a.y)*t});};
            const [ax]=point(lo),[bx]=point(hi);
            if(Math.max(ax,bx)<24||Math.min(ax,bx)>W-24)continue;
            for(let i=Math.ceil(lo*scale);i<hi*scale;i++){
                if(i%10>=4)continue;
                const d=i/scale,k=(d-sailed)*scale/COURSE_FADE;
                ctx.globalAlpha=opacity*(k>=1?1:k*k*(3-2*k));
                const [x,y]=point(d);ctx.fillRect(Math.round(x)-1,Math.round(y)-1,2,2);
            }
        }
        ctx.restore();
    }
    // Where the ship really is on the chart: its point on the course plus the helm's sideways offset.
    function voyageShipPoint(state,motion,route){
        const p=reefMapPoint(state,state.mapDistance)||sampleExploration(route,state.mapDistance);
        return {x:p.x,y:p.y+(motion.helm?.lateral??0)};
    }
    // Adds the ship's position to its wake (state.wake: [x, y, course distance]) once it
    // has moved a few units. If the ship jumped ahead (a reef close-up sails it on), the
    // gap is filled along the course so the wake never cuts straight across the chart.
    function recordWake(state,motion,route){
        const wake=state.wake??=[],at=voyageShipPoint(state,motion,route),d=state.mapDistance,last=wake.at(-1);
        if(last&&Math.hypot(at.x-last[0],at.y-last[1])<5)return;
        if(last&&Math.abs(d-last[2])>40){
            const travelled=sailingMapRoute(state),steps=Math.ceil(Math.abs(d-last[2])/12);
            for(let i=1;i<steps;i++){const s=sampleExploration(travelled,last[2]+(d-last[2])*i/steps);wake.push([s.x,s.y,last[2]+(d-last[2])*i/steps]);}
        }
        wake.push([at.x,at.y,d]);
    }
    const WHIRL=['..bbbbb..','.b.....b.','b..ccc..b','b.c...c.b','b.c.w..cb','b.c..cc.b','.b.c....b','..b.ccbb.','...b.....'];
    const WHIRL_COLORS={b:'#3d6f8f',c:'#6ea3bf',w:'#d9ecf2'};
    // ---- Voyage scenes: survivors' islet, rescue port and short animations ----
    function rescueSpots(state,route,project){
        const node=route.nodes[1];if(!node)return null;
        const [nx,ny]=project(node);
        const islet=[nx-8,ny+44],wreck=[nx+36,ny+46];
        const people=[0,1,2].map(i=>[islet[0]-1+i*6,islet[1]-5]);
        const portAt=state.rescuePort?project(state.rescuePort):null;
        const dock=portAt?[0,1,2].map(i=>[portAt[0]-22+i*7,portAt[1]-10]):null;
        return {islet,wreck,people,portAt,dock};
    }
    function voyageBackdrop(state,motion,route,project,shipAt){
        if(!state.completed.includes('tutorial'))return;
        const spots=rescueSpots(state,route,project);if(!spots)return;
        const rescue=state.choices.find(c=>c.compass==='rescue')?.selected,fx=motion.fx,t=motion.time;
        if(spots.portAt)port(ctx,spots.portAt[0],spots.portAt[1]-6);
        islet(ctx,...spots.islet);
        const repairing=fx?.kind==='repair'&&fx.t/fx.duration<.6;
        strandedShip(ctx,...spots.wreck,(state.wreckRepaired||fx?.kind==='repair')&&!repairing);
        const boarding=fx?.kind==='board',gone=rescue===0&&!boarding,pleading=fx?.kind==='plea';
        if(!gone)spots.people.forEach(([x,y],i)=>{
            // While calling for help the survivors hop in place, one after another.
            if(pleading){person(ctx,x,y-(Math.floor(fx.t*6+i*2)%4===0?4:0),i,t);return;}
            if(!boarding){person(ctx,x,y,i,t);return;}
            // Each survivor hops from the islet onto our ship.
            const k=Math.min(1,Math.max(0,(fx.t-i*.35)/1.6));
            const hx=x+(shipAt[0]-x)*k,hy=y+(shipAt[1]-6-y)*k-Math.sin(k*Math.PI)*14;
            ctx.save();ctx.globalAlpha=k>.85?Math.max(0,(1-k)/.15):1;person(ctx,hx,hy,i,t,k>0&&k<1);ctx.restore();
        });
        if(rescue===0&&state.portDropped&&spots.dock)spots.dock.forEach(([x,y],i)=>person(ctx,x,y,i,t));
    }
    function voyageOverlay(state,motion,route,project,shipAt){
        const fx=motion.fx;
        if(!fx)return;
        const spots=rescueSpots(state,route,project),[sx,sy]=shipAt,t=motion.time;
        if(fx.kind==='volley'){
            const node=route.nodes[1],[nx,ny]=project(node),from=[nx+3,ny-30];
            for(const r of volleyRocks(fx.t)){
                if(r.progress!==undefined){
                    const k=r.progress,x=from[0]+(sx-from[0])*k,y=from[1]+(sy-10-from[1])*k-Math.sin(k*Math.PI)*46;
                    rock(ctx,x,y);
                }else if(r.hit<.3){burst(ctx,sx,sy-10,r.hit);if(r.hit<.2)text('쿵!',sx+(r.i%2?14:-14),sy-46-r.hit*40,14,'#8a2a1a','bold','center');}
            }
            return;
        }
        if(fx.kind==='dropoff'&&spots?.dock){
            spots.dock.forEach(([x,y],i)=>{
                const k=Math.min(1,Math.max(0,(fx.t-.3-i*.45)/1.8));if(k<=0)return;
                const hx=sx+(x-sx)*k,hy=sy-6+(y-sy+6)*k-Math.sin(k*Math.PI)*14;
                person(ctx,hx,hy,i,t,k<1);
            });
            if(fx.t<2.2)bubble(sx,sy,'티니','다들 내려도 돼! 조심히 가세요.');
            return;
        }
        if(fx.kind==='repair'&&spots){
            const [wx,wy]=spots.wreck,p=fx.t/fx.duration;
            if(p<.6){
                // Planks fly over from our ship, then the hammer strikes.
                for(let i=0;i<3;i++){const k=Math.min(1,Math.max(0,(fx.t-i*.3)/.8));if(k<=0||k>=1)continue;
                    ctx.fillStyle='#8a6640';ctx.fillRect(Math.round((sx+(wx-sx)*k)/2)*2,Math.round((sy-10+(wy-18-sy+10)*k-Math.sin(k*Math.PI)*20)/2)*2,8,2);}
                if(Math.floor(fx.t*5)%2)burst(ctx,wx+(Math.floor(fx.t*5)%3-1)*8,wy-14,.05);
                text('뚝딱뚝딱!',wx,wy-44-(Math.floor(fx.t*4)%2)*2,13,'#5a3e28','bold','center');
            }else{
                const k=(p-.6)/.4;ctx.save();ctx.globalAlpha=1-k;ctx.fillStyle='#f0e2b8';
                for(let i=0;i<6;i++){const a=i*Math.PI/3+k;ctx.fillRect(Math.round((wx+Math.cos(a)*(14+k*10))/2)*2,Math.round((wy-12+Math.sin(a)*(8+k*6))/2)*2,2,2);}
                ctx.restore();text('고쳤다!',wx,wy-44,13,'#2f5a3a','bold','center');
            }
            return;
        }
        if(fx.kind==='bubbles'){
            for(const line of STORM_BUBBLES)if(fx.t>=line.from&&fx.t<line.to){
                bubble(sx,sy,line.who,line.text);
            }
        }
        if(fx.kind==='plea'&&spots&&fx.t>=PLEA.from&&fx.t<PLEA.to){
            // A single "도와주세요!" popup for the whole islet (not one per person), then it
            // vanishes. It sits below the islet, pointing up, because our ship is moored just above.
            const [ix,iy]=spots.islet;
            shout(ix-6,iy+14,'도와주세요!',Math.min(1,(fx.t-PLEA.from)/.12,(PLEA.to-fx.t)/.12),'up');
        }
    }
    const PLEA={from:.15,to:2.2};
    // A small pixel shout bubble that pops in with a one-step lift. With tail 'up'
    // the bubble hangs below (x,y) and its tail points up at the speaker.
    function shout(x,y,value,k,tail='down'){
        const size=12;ctx.save();ctx.font='bold '+size+'px '+BODY_FONT;
        const w=Math.round((ctx.measureText(value).width+14)/2)*2,h=20,lift=k<1?2:0,up=tail==='up';
        const bx=Math.round(Math.max(34,Math.min(W-34-w,x-w/2))/2)*2,by=Math.round((up?y+6+lift:Math.max(98,y-h)-lift)/2)*2;
        ctx.globalAlpha=Math.max(0,k);
        ctx.fillStyle='#7a2a1a';ctx.fillRect(bx-2,by,w+4,h);ctx.fillRect(bx,by-2,w,h+4);
        ctx.fillStyle='#fff3d2';ctx.fillRect(bx,by,w,h);
        const tx=Math.round(Math.max(bx+6,Math.min(bx+w-10,x-2))/2)*2;
        if(up){ctx.fillStyle='#7a2a1a';ctx.fillRect(tx-2,by-4,8,2);ctx.fillRect(tx,by-6,4,2);ctx.fillStyle='#fff3d2';ctx.fillRect(tx,by-2,4,2);}
        else{ctx.fillStyle='#7a2a1a';ctx.fillRect(tx-2,by+h,8,2);ctx.fillRect(tx,by+h+2,4,2);ctx.fillStyle='#fff3d2';ctx.fillRect(tx,by+h,4,2);}
        text(value,bx+w/2,by+4,size,'#8a2a1a','bold','center');
        ctx.restore();
    }
    // The pirates' ship comes after us, rocking on the swell. Its position is kept
    // in world units by pirate-chase.js; the warning shows once it has noticed us.
    function pirateChase(state,motion,route,project){
        const p=motion.pirate;if(!p?.anchor||state.completed.includes('battle'))return;
        if((motion.courseReveal??0)>=p.anchor.distance-80){const [ax,ay]=project(p.anchor);islet(ctx,ax-30,ay+18);}
        if(!p.ship)return;
        const [x,y]=project(p.ship);
        pirateShip(x,y,motion.time,1.6,p.ship.faceLeft);
        if(p.ship.noticed)warningMarker(x-2,y-70,true,motion.time);
    }
    // The pirates sail their own two-masted galleon: ragged black sails with a
    // skull, crow's nests, a raised stern castle with a lit window, a dark red
    // hull with glowing gun ports and a long bowsprit. Drawn bow-right.
    const pd=n=>'.'.repeat(n),ps=n=>'S'.repeat(n);
    const PIRATE_ROWS=[
        pd(15)+'m'+pd(15)+'mffff',
        pd(15)+'m'+pd(15)+'mfsff',
        pd(15)+'m'+pd(15)+'mffff',
        pd(14)+'nnn'+pd(13)+'nnn',
        pd(15)+'m'+pd(15)+'m',
        pd(9)+'T'+ps(11)+'T'+pd(3)+'T'+ps(11)+'T',
        pd(9)+ps(13)+pd(3)+ps(13),
        pd(9)+ps(13)+pd(3)+'SSSSSsssSSSSS',
        pd(10)+ps(11)+pd(5)+'SSSsSsSsSSS',
        pd(10)+ps(11)+pd(5)+'SSSSsssSSSS',
        pd(10)+ps(11)+pd(5)+'SSSSsSsSSSS',
        pd(10)+ps(11)+pd(5)+ps(11),
        pd(11)+'TSTSSTSST'+pd(7)+'TSTSSTSTS',
        '.kkkkkk'+pd(8)+'m'+pd(15)+'m'+pd(12)+'bb',
        '.khhhhk'+pd(8)+'m'+pd(15)+'m'+pd(10)+'bb',
        '.khcchk'+pd(8)+'m'+pd(15)+'m'+pd(8)+'bb',
        '.khhhhk'+'k'.repeat(32)+'b',
        '.kHHHH'+'h'.repeat(32)+'k',
        '..kH'+'gHHHH'.repeat(6)+'gHHk',
        '..k'+'H'.repeat(33)+'k',
        '...k'+'H'.repeat(31)+'k',
        '....k'+'w'.repeat(29)+'k',
        pd(6)+'k'.repeat(28),
    ];
    const PIRATE_W=Math.max(...PIRATE_ROWS.map(r=>r.length)),PIRATE_H=PIRATE_ROWS.length;
    const PIRATE_PALETTE={k:'#1b1512',m:'#4a3424',n:'#6b4a2e',f:'#241e1b',s:'#e8e0cc',S:'#3b332e',T:'#2a2420',H:'#5a231b',h:'#8a3a26',g:'#d8a43a',c:'#e2b95a',w:'#2b2521',b:'#5a3e28'};
    function pirateShip(x,y,time,wobble=1,faceLeft=true){
        const ox=Math.round(x/2)*2-PIRATE_W,oy=Math.round(y/2)*2-(PIRATE_H-1)*2;
        const sway=Math.sin(time*2.6)*wobble,bob=Math.round(Math.sin(time*3.1))*2;
        const flutter=Math.floor(time*4)%2;
        const put=(rx,ry,color)=>{const col=faceLeft?PIRATE_W-1-rx:rx,tilt=Math.round(sway*(col-PIRATE_W/2)/PIRATE_W*3)*2;ctx.fillStyle=color;ctx.fillRect(ox+col*2,oy+bob+ry*2+tilt,2,2);};
        PIRATE_ROWS.forEach((row,ry)=>[...row].forEach((key,rx)=>{
            if(key==='.')return;
            // The black flag's tip flutters between two frames.
            if(key==='f'&&flutter&&ry===1&&rx===row.length-1)return;
            put(rx,ry,PIRATE_PALETTE[key]);
        }));
        if(flutter)put(PIRATE_ROWS[1].length,1,PIRATE_PALETTE.f);
    }
    // Pixel speech bubble over the ship; text uses the map's text layer.
    function bubble(sx,sy,who,value){
        const size=W<600?13:12,lines=wrap(value,W<600?190:220,size);
        ctx.font=size+'px '+BODY_FONT;
        const inner=Math.max(...lines.map(l=>ctx.measureText(l).width),ctx.measureText(who).width),w=Math.round(inner/2)*2+20,h=22+lines.length*(size+5);
        const x=Math.round(Math.max(34,Math.min(W-34-w,sx-w/2))/2)*2,y=Math.round(Math.max(98,sy-44-h)/2)*2;
        ctx.fillStyle='#2b2113';ctx.fillRect(x-2,y,w+4,h);ctx.fillRect(x,y-2,w,h+4);
        ctx.fillStyle='#f3e6c4';ctx.fillRect(x,y,w,h);ctx.fillStyle='#d8c08a';ctx.fillRect(x,y+h-2,w,2);
        const tx=Math.round(Math.max(x+8,Math.min(x+w-12,sx-3))/2)*2;
        ctx.fillStyle='#2b2113';ctx.fillRect(tx-2,y+h,10,2);ctx.fillRect(tx,y+h+2,6,2);ctx.fillRect(tx+2,y+h+4,2,2);
        ctx.fillStyle='#f3e6c4';ctx.fillRect(tx,y+h,6,2);ctx.fillRect(tx+2,y+h+2,2,2);
        text(who,x+10,y+5,size-1,who==='티니'?'#2f6a7a':'#8a3b25','bold');
        lines.forEach((l,i)=>text(l,x+10,y+20+i*(size+5),size,'#2b2113'));
    }
    // Small obstacles floating on the course: a rock, driftwood and a whirlpool.
    function voyageHazardLayer(state,motion,route,project,reveal){
        for(const hazard of voyageHazards(route)){
            if(hazard.distance>reveal)break;
            const point=sampleExploration(route,hazard.distance),[x,y]=project({x:point.x,y:point.y+hazard.offset});
            if(x< -30||x>W+30)continue;
            const hit=motion.helm.hit.has(hazard.id),bob=Math.round(Math.sin(motion.time*2.2+hazard.id)*1.5);
            ctx.save();ctx.globalAlpha=hit?.35:1;ctx.translate(Math.round(x),Math.round(y)+bob);
            line(-12,6,12,6,'#7c9b9a',2);
            if(hazard.kind==='rock'){
                polygon([[-10,5],[-7,-6],[1,-10],[9,-4],[10,5]],'#4e6060');
                polygon([[-7,-6],[1,-10],[6,-6],[-4,-3]],'#8b968f');
            }else if(hazard.kind==='drift'){
                ctx.rotate(-.25);ctx.fillStyle='#6e4f2f';ctx.fillRect(-12,-3,24,6);
                ctx.fillStyle='#a7804f';ctx.fillRect(-12,-3,24,2);ctx.fillStyle='#4a331d';ctx.fillRect(-4,-3,2,6);ctx.fillRect(5,-3,2,6);
            }else{
                // A pixel whirlpool: one spiral mask turned a quarter at a time.
                const frame=Math.floor(motion.time*6+hazard.id)%4;let mask=WHIRL;
                for(let r=0;r<frame;r++)mask=mask[0].split('').map((_,x)=>mask.map(row=>row[x]).reverse().join(''));
                mask.forEach((row,ry)=>{for(let rx=0;rx<row.length;rx++){const c=WHIRL_COLORS[row[rx]];if(c){ctx.fillStyle=c;ctx.fillRect((rx-4)*2,(ry-4)*2-2,2,2);}}});
            }
            ctx.restore();
        }
    }
    function bluePaw(x,y){
        // One pad and three separate toes in an unrotated 8 × 7 pixel stamp.
        const mask=['   ##   ','## ## ##','##    ##','        ','  ####  ',' ###### ','  ####  '];
        ctx.save();ctx.globalAlpha=.75;ctx.fillStyle='#2B5B84';
        x=Math.round(x)-4;y=Math.round(y)-3;
        for(let row=0;row<mask.length;row++)for(let col=0;col<mask[row].length;col++)if(mask[row][col]==='#'){
            ctx.fillRect(x+col,y+row,1,1);
        }
        ctx.restore();
    }
    function reefWaterPath(boat,marker,project,recommended){
        const [ax,ay]=project(boat),[bx,by]=project(marker),dx=bx-ax,dy=by-ay,length=Math.hypot(dx,dy)||1;
        const points=Array.from({length:49},(_,i)=>{
            const t=i/48,wave=Math.sin(t*Math.PI)*Math.sin(t*Math.PI*2)*Math.min(6,length*.08);
            return [ax+dx*t-dy/length*wave,ay+dy*t+dx/length*wave];
        });
        ctx.save();ctx.globalAlpha=.4;ctx.strokeStyle=SAILING_BLUE;ctx.lineWidth=1.5;ctx.setLineDash([4,6]);ctx.lineCap='round';ctx.lineJoin='round';
        ctx.beginPath();ctx.moveTo(...points[0]);
        for(const p of points.slice(1))ctx.lineTo(...p);
        ctx.stroke();ctx.restore();
        if(recommended){
            const count=length>=120?5:4;
            for(let i=0;i<count;i++){
                const p=sampleReefPath(points,.2+.54*i/(count-1));
                bluePaw(p.x,p.y);
            }
        }
    }
    function reefPin(x,y){
        // A filled, stepped round pin, contained in a 12 × 12 pixel tile.
        const mask=['    oooo    ','  oooooooo  ',' ooohhhhooo ',' ooohffhooo ',' ooohffhooo ',' ooohhhhooo ','  oooooooo  ','   oooooo   ','    oooo    ','     oo     ','     oo     ','            '];
        const colors={o:'#6e5942',h:'#c5ad7d',f:'#f3dfb4'};
        x=Math.round(x)-6;y=Math.round(y)-6;
        for(let row=0;row<mask.length;row++)for(let col=0;col<mask[row].length;col++){
            const color=colors[mask[row][col]];if(!color)continue;
            ctx.fillStyle=color;ctx.fillRect(x+col,y+row,1,1);
        }
    }
    function drawExploration(state,motion,reefMode=false){
        const route=motion.route,scale=explorationScale(W),at=mapEncounter(state);
        const puzzleOpen=state.stage==='pond'||state.stage==='climb',effect=motion.clearEffect;
        let camera=reefMode?reefCamera(state,W,motion.cameraX):{sx:scale,sy:.5,tx:48-motion.cameraX*scale,ty:135};
        // The coconut volley eases the chart in like the reef close-ups: only the
        // camera scales, so the parchment frame and title stay where they are.
        if(!reefMode&&motion.zoom>1&&state.compassVoyage){
            const base=p=>[p.x*camera.sx+camera.tx,p.y*camera.sy+camera.ty],n=route.nodes[1];
            const ship=reefMapPoint(state,state.mapDistance)||sampleExploration(route,state.mapDistance);
            if(n){const [ax,ay]=base(n),[bx,by]=base(ship),fx=(ax+bx)/2,fy=(ay+by)/2-12,z=motion.zoom;
                camera={sx:camera.sx*z,sy:camera.sy*z,tx:fx+z*(camera.tx-fx),ty:fy+z*(camera.ty-fy)};}
        }
        const project=p=>[p.x*camera.sx+camera.tx,p.y*camera.sy+camera.ty];
        const geometry=reefGeometry(state),zoom=reefMode?(state.reef.zoomProgress??1):0;
        ctx.clearRect(0,0,W,H);paper();
        const title=reefMode?'나의 항해도 : '+reefTitle(state):'나의 항해도';
        const instruction=state.compassVoyage||reefMode||state.stage==='pond'?'':puzzleOpen?'장애물을 돌파하는 중':effect?'티니: 길이 이어졌어!':at?'[A][D] 이동 (막힘)':'[A][D] 이동';
        const instructionX=at||puzzleOpen?W*.29:W*.5;
        // Pixel sea-chart backdrop over the whole parchment; it fades out as
        // the map zooms into a reef.
        // The backdrop follows the same camera as the route, so it zooms and
        // pans with the map instead of jumping when a reef hands back to it.
        if(zoom<1)drawSeaChart(state,route,scale,camera,1-zoom,title);
        ctx.save();ctx.beginPath();ctx.rect(28,94,W-56,311);ctx.clip();
        compass();
        ctx.globalAlpha=1;
        const reveal=state.compassVoyage?motion.courseReveal??0:Infinity;
        // The course ahead is a pencilled grey dotted line; the blue wake drawn below
        // is the way already sailed. The grey starts where the ship has reached, so
        // the two meet end to end instead of lying on top of each other.
        const sailed=state.compassVoyage?state.mapFurthest??0:0;
        courseLine(explorationInk(route,state.completed),sailed,reveal,scale,project,.8*(1-zoom));
        if(reefMode&&state.reef.phase!=='zoom'){
            if(state.reef.phase==='choice'&&!state.compassVoyage)for(const marker of reefChoiceMarkers(state,geometry)){
                reefWaterPath(state.reef.guideOrigin??geometry.entry,marker,project,marker.choice===reefRecommendation(state).choice);
            }
            const reveal=state.reef.surveySolved?1:(state.reef.rhythm?.reveal??0)/SURVEY_STEPS;
            if(reveal>0)sailingLine(state.reef.surveyPath??reefSurveyPath(geometry),project,reveal);
            if(['sailing','zoomOut'].includes(state.reef.phase))sailingLine(reefSailingPath(state,geometry),project,reefSailingProgress(state,geometry));
            else if(state.reef.trail?.length>1)sailingLine(state.reef.phase==='survey'?state.reef.trail:[...state.reef.trail,[state.reef.boat.x,state.reef.boat.y]],project);
        }
        // The same muted blue wake joins the overview and the enlarged map.
        if(state.compassVoyage){
            // On the voyage the wake is the ship's own track, steering included, and it
            // ends right under the ship wherever it goes (backing up too).
            if(!reefMode&&motion.helm)recordWake(state,motion,route);
            const wake=(state.wake??[]).map(p=>[p[0],p[1]]);
            if(!reefMode){const at=voyageShipPoint(state,motion,route);wake.push([at.x,at.y]);}
            if(wake.length>1)sailingLine(wake,project);
        }else{
            const travelled=sailingMapRoute(state),head=sampleExploration(travelled,state.mapFurthest);
            sailingLine([...travelled.points.filter(p=>p.distance<state.mapFurthest).map(p=>[p.x,p.y]),[head.x,head.y]],project);
        }
        ctx.globalAlpha=1;
        if(state.compassVoyage&&!state.voyageResult&&!reefMode&&motion.helm)voyageHazardLayer(state,motion,route,project,reveal);
        const drawNode=(node,x,y)=>{
            if(node.index===0){
                reefRocks(x,y,camera.sx,camera.sy);
                if(!reefMode)text('암초 해협',x,y+42,11,'#6b5133','normal','center');
                const first=reefGeometry(state,{nodeId:1});
                const [ax,ay]=project({x:first.anchorage[0],y:first.anchorage[1]});
                ctx.save();ctx.translate(ax,ay);ctx.scale(camera.sx,camera.sy);line(-15,0,15,0,'#6d5740',6);line(-13,-10,-13,10,'#6d5740',3);line(12,-10,12,10,'#6d5740',3);ctx.restore();
                text('북쪽 정박지',ax,ay-25,11,'#6b5133','normal','center');
                return;
            }
            // Landmarks stay visible; only the road ink follows travel progress.
            if(state.compassVoyage&&node.index===4&&state.voyageResult){
                // The island fades into view as the ship sails up to it (road.js sets islandReveal).
                const seen=motion.islandReveal??1;if(seen<=0)return;
                ctx.save();ctx.globalAlpha*=seen;starIsle(ctx,x,y,motion.time);text('별섬',x,y+16,14,'#584528','bold','center');ctx.restore();
            }else{
                ctx.save();
                const landmark=landmarkBitmap(node);
                ctx.drawImage(landmark,Math.round(x)-56,Math.round(y)-107,112,104);ctx.restore();
            }
            if(node.index===2){
                const third=reefGeometry(state,{nodeId:3}),[ax,ay]=project({x:third.anchorage[0],y:third.anchorage[1]});
                ctx.save();ctx.translate(ax,ay);ctx.scale(camera.sx,camera.sy);line(-15,0,15,0,'#6d5740',6);line(-13,-10,-13,10,'#6d5740',3);line(12,-10,12,10,'#6d5740',3);ctx.restore();
                text('북쪽 정박지',ax,ay-25,11,'#6b5133','normal','center');
            }
            const checkpoint=CHECKPOINTS.find(c=>c.at===node.index+1);
            if(!checkpoint||state.completed.includes(checkpoint.id))return;
            if(checkpoint.id==='battle'&&state.compassVoyage)return;
            if(checkpoint.id==='battle'||checkpoint.id==='tutorial'){
                ctx.save();ctx.filter='brightness(.48)';sprite(checkpoint.id==='tutorial'?'mole':'wolf',x+3,y+5,52);ctx.restore();
                warningMarker(x+3,y-92,true,motion.time);
            }else{
                // Storm is drawn above the remaining map artwork below.
            }
        };
        for(const node of route.nodes){
            const [x,y]=project(node);if(x< -80||x>W+80)continue;
            // Obstacles ahead appear only as the course line reaches them.
            const seen=state.compassVoyage?Math.max(0,Math.min(1,(reveal-node.distance+90)/90)):1;
            if(seen<=0)continue;
            ctx.save();ctx.globalAlpha=seen;drawNode(node,x,y);ctx.restore();
        }
        ctx.globalAlpha=1;
        if(effect){
            const node=route.nodes[effect.nodeId-1],[x,y]=project(node),t=Math.min(1,effect.elapsed/.5);
            dottedTrail([[x-28,y],[x-28+56*t,y]],.44);
            ctx.globalAlpha=1-t;
            for(let i=0;i<14;i++){
                const angle=i*2.4,spread=10+t*27;
                ctx.fillStyle=i%3?'#a28c65':'#322b20';
                ctx.fillRect(Math.round(x+Math.cos(angle)*spread),Math.round(y-8+Math.sin(angle)*spread*.4-t*16),i%2+2,2);
            }
            ctx.globalAlpha=1;
        }
        if(reefMode&&state.reef.phase==='choice'&&!state.compassVoyage){
            for(const marker of reefChoiceMarkers(state,geometry)){
                const [x,y]=project(marker);reefPin(x,y);
                text(reefChoiceLabel(state,marker.choice),x,y+10,12,'#493723','normal','center');
            }
        }
        const p=reefMode?(state.reef.phase==='sailing'?sampleReefPath(reefSailingPath(state,geometry),reefSailingProgress(state,geometry)):state.reef.boat??geometry.entry):reefMapPoint(state,state.mapDistance)||sampleExploration(route,state.mapDistance);
        const steering=state.compassVoyage&&!reefMode&&motion.helm?motion.helm:null;
        const [px0,baseY]=project(p),py=baseY+(steering?steering.lateral*camera.sy:0);
        const scenes=state.compassVoyage&&!reefMode;
        if(scenes)voyageBackdrop(state,motion,route,project,[px0,py]);
        // Rocks landing on deck shake the ship by whole pixels.
        const shake=scenes&&motion.fx?.kind==='volley'&&volleyRocks(motion.fx.t).some(r=>r.hit!==undefined&&r.hit<.25)?(Math.floor(motion.time*30)%2?2:-2):0;
        const px=px0+shake;
        // The player's ship stays in front, so it is still seen when the pirates run into it.
        if(scenes)pirateChase(state,motion,route,project);
        ship(px,py,motion.time,reefMode?p.angle??0:motion.direction<0?Math.PI:0);
        if(scenes)voyageOverlay(state,motion,route,project,[px,py]);
        if(!state.completed.includes('climb')){
            const node=route.nodes[2];
            if(node&&(!state.compassVoyage||reveal>=node.distance-90)){
                const [x,y]=project(node);
                ctx.save();ctx.imageSmoothingEnabled=false;
                drawStormIcon(ctx,Math.round(x)-32,Math.max(100,Math.round(y)-112),2);
                warningMarker(x+44,Math.max(110,y-96),false,motion.time);ctx.restore();
            }
        }
        if(steering?.flash>0){
            const rise=(.8-steering.flash)*18;
            ctx.save();ctx.globalAlpha=Math.min(1,steering.flash*2);text('쿵!',px,py-48-rise,16,'#8a2a1a','bold','center');ctx.restore();
        }
        if(at&&!puzzleOpen&&!reefMode){
            // The pirates can catch the ship anywhere on the last leg, so the banner goes over the ship.
            const node=route.nodes[at.at-1],[x,y]=at.id==='battle'&&state.compassVoyage?[px,py]:project(node);dangerBanner(x,Math.max(99,y-145),at.id==='tutorial'||at.id==='battle',at.label,state.compassVoyage&&at.id==='battle'?'!해적선이 쫓아온다!':null);}
        ctx.restore();
        text(title,48,43,W<600?20:26,INK,'bold');
        if(reefMode){
            // Like "!적을 만났다!", briefly announce the obstacle as the map zooms in.
            const key=state.reef.nodeId+':'+(state.reef.trail?.[0]??[]).join(',');
            if(state.reef.phase==='zoom'&&reefBanner.key!==key)reefBanner={key,start:motion.time};
            if(reefBanner.key===key&&['zoom','choice'].includes(state.reef.phase)&&motion.time-reefBanner.start<REEF_BANNER_SECONDS)dangerBanner(W*.68,60,false,reefTitle(state),state.reef.nodeId===3?'폭풍우다!':null);
        }
        if(reefMode&&state.reef.phase!=='zoom'){
            text(state.reef.phase==='choice'&&!state.compassVoyage?'[W][A][S][D] / 방향키로 물길 선택':'',W/2,447,12,'#6b5133','normal','center');
            return;
        }
        if(reefMode)return;
        if(instruction){
            // The controls line sits on a small parchment label over the coast.
            const size=W<600?14:13;ctx.save();ctx.font=size+'px '+BODY_FONT;
            const half=Math.round(ctx.measureText(instruction).width/2)+14,x=Math.round(instructionX);ctx.restore();
            ctx.fillStyle='#6b5a42';ctx.fillRect(x-half-2,422,half*2+4,26);
            ctx.fillStyle='#ead9b0';ctx.fillRect(x-half,424,half*2,22);
            ctx.fillStyle='#d6c294';ctx.fillRect(x-half,444,half*2,2);
            text(instruction,x,429,size,'#6b5133','bold','center');
        }
    }
    let reefBanner={key:null,start:0};
    // The chart strip only depends on the route and the map scale, so it is
    // painted once and scrolled with the map.
    let chartCache=null;
    function seaChart(state,route,sx){
        const key=route.total.toFixed(2)+'|'+route.nodes.length+'|'+sx.toFixed(4);
        if(chartCache?.key===key)return chartCache;
        const rects=[],lines=[{points:route.points.map(p=>[p.x,p.y]),pad:26}];
        for(const node of route.nodes){
            rects.push(node.index===0?[node.x-110,node.x+110,node.y-140,node.y+150]:[node.x-100,node.x+100,node.y-230,node.y+60]);
        }
        for(const nodeId of [1,3]){
            const g=reefGeometry(state,{nodeId});if(!g)continue;
            for(const key of ['north','channel','survey'])lines.push({points:g[key],pad:20});
            rects.push([g.anchorage[0]-60,g.anchorage[0]+60,g.anchorage[1]-70,g.anchorage[1]+30]);
            for(const m of reefMarkers(g))rects.push([m.x-40,m.x+40,m.y-30,m.y+50]);
        }
        const width=Math.ceil(((route.nodes.at(-1)?.x??route.points.at(-1)?.x??0)+500)*sx);
        const bitmap=ns();bitmap.width=width;bitmap.height=CHART_BOTTOM-CHART_TOP;
        const land=paintSeaChart(bitmap.getContext('2d'),chartClearance({rects,lines},{sx,sy:.5,ty:135,width}),width);
        chartCache={key,bitmap,land};return chartCache;
    }
    // A bay edge in screen pixels: full depth across [x0, x1], easing back to
    // the parchment edge over `ramp` pixels on both sides.
    function bayEdge(x,{x0,x1,depth,ramp=44}){
        const d=x<x0?Math.max(0,1-(x0-x)/ramp):x>x1?Math.max(0,1-(x-x1)/ramp):1;
        return Math.round(depth*(.5-.5*Math.cos(Math.PI*d))/CELL)*CELL;
    }
    // Text on the map (title, controls line) sits in bays carved out of the
    // coast, so the land curves around it like on a hand-drawn chart.
    function drawSeaChart(state,route,sx,camera,alpha,title){
        // At map scale the strip is blitted on the 2px grid; while a reef zoom
        // is in progress it is scaled with the camera (world x = strip x / sx).
        const chart=seaChart(state,route,sx),atMap=Math.abs(camera.sx-sx)<1e-6&&Math.abs(camera.sy-.5)<1e-6;
        const left=Math.round(camera.tx/2)*2;
        const titleSize=W<600?20:26;
        // Size the bay for the longest map title so it never changes between the
        // map and a reef close-up (which would make islands pop in or out).
        ctx.save();ctx.font=titleSize+'px '+EMPHASIS_FONT;const titleWidth=Math.max(ctx.measureText(title).width,ctx.measureText('나의 항해도 : 암초 해협').width);
        ctx.restore();
        const bays=[{side:'top',x0:40,x1:48+titleWidth+14,depth:43+titleSize+16-CHART_TOP}];
        ctx.save();ctx.globalAlpha=alpha;
        ctx.beginPath();ctx.rect(28,CHART_TOP,W-56,CHART_BOTTOM-CHART_TOP);ctx.clip();
        ctx.beginPath();ctx.rect(0,0,W,H);
        for(const bay of bays){
            const from=Math.floor((bay.x0-(bay.ramp??44))/CELL)*CELL,to=Math.ceil((bay.x1+(bay.ramp??44))/CELL)*CELL;
            const base=bay.side==='top'?CHART_TOP-1:CHART_BOTTOM+1,sign=bay.side==='top'?1:-1;
            ctx.moveTo(from,base);
            for(let x=from;x<=to;x+=CELL){const e=base+sign*bayEdge(x,bay);ctx.lineTo(x,e);ctx.lineTo(x+CELL,e);}
            ctx.lineTo(to+CELL,base);ctx.closePath();
        }
        ctx.clip('evenodd');
        if(atMap)ctx.drawImage(chart.bitmap,left,CHART_TOP);
        else{
            ctx.imageSmoothingEnabled=false;
            ctx.translate(camera.tx,camera.ty+(CHART_TOP-135)*camera.sy/.5);ctx.scale(camera.sx/sx,camera.sy/.5);
            ctx.drawImage(chart.bitmap,0,0);
        }
        ctx.restore();
        if(!atMap)return;
        // Where the title bay cuts into an island, ink a new shoreline along the cut.
        ctx.save();ctx.globalAlpha=alpha;
        for(const bay of bays){
            const ramp=bay.ramp??44;
            for(let x=Math.floor((bay.x0-ramp)/CELL)*CELL;x<=bay.x1+ramp;x+=CELL){
                const depth=bayEdge(x,bay);if(depth<CELL)continue;
                const e=CHART_TOP+depth;
                for(const [a,b] of chart.land[Math.floor((x-left)/CELL)]??[]){
                    if(a>=e||b<=e+CELL*2)continue;
                    ctx.fillStyle='#6b5a42';ctx.fillRect(x,e,CELL,2);ctx.fillStyle='#d8c597';ctx.fillRect(x,e+2,CELL,2);
                }
            }
        }
        ctx.restore();
    }
    const stampCache=new Map();
    function stampBitmap(lane){
        if(!stampCache.has(lane)){
            const bitmap=ns();bitmap.width=96;bitmap.height=96;
            const main=ctx;
            try{ctx=bitmap.getContext('2d');ctx.imageSmoothingEnabled=false;stamp(lane,48,80);}
            finally{ctx=main;}
            stampCache.set(lane,bitmap);
        }
        return stampCache.get(lane);
    }
    const landmarkCache=new Map();
    function landmarkBitmap(node){
        const key=node.index+':'+node.lane;
        if(!landmarkCache.has(key)){
            const bitmap=ns();bitmap.width=112;bitmap.height=104;
            const main=ctx;
            try{ctx=bitmap.getContext('2d');ctx.imageSmoothingEnabled=false;overviewLandmark(node,56,92,1);}
            finally{ctx=main;}
            landmarkCache.set(key,bitmap);
        }
        return landmarkCache.get(key);
    }
    const renderer={drawExploration,draw(q,f,motion,step,topic,{intro=0,paused=false,journey={phase:'ACTIVE',index:step-1,cameraX:0,zoom:1,elapsed:0},completedPaths=[]}={}){
        const j=journey,phase=j.phase,zoom=j.zoom,originX=j.index*STAGE_SPAN;
        const fade=phase===STAGE_STATE.ARRIVED?Math.max(0,1-j.elapsed/.8):phase===STAGE_STATE.NEXT_FORK?Math.min(1,j.elapsed/.6):phase===STAGE_STATE.ACTIVE?1:0;
        const overview=[STAGE_STATE.ZOOMING,STAGE_STATE.COMPLETE].includes(phase);
        const activePath=[STAGE_STATE.ACTIVE,STAGE_STATE.NEXT_FORK].includes(phase);
        ctx.clearRect(0,0,W,H);paper();
        if(overview){drawOverview(j,completedPaths);return;}
        const img=images.paper.img;
        ctx.save();ctx.beginPath();ctx.rect(27,27,746,426);ctx.clip();
        ctx.translate(Math.round(-j.cameraX*zoom),Math.round(240*(1-zoom)));ctx.scale(zoom,zoom);
        // The center paper and watermark are world objects sliding beneath the viewport rim.
        for(let tile=-1;tile<=6;tile++){
            if(img.complete&&img.naturalWidth)ctx.drawImage(img,110,65,img.width-220,img.height-130,tile*STAGE_SPAN,-1000,STAGE_SPAN,2480);
        }
        ctx.restore();
        // Keep the compass above the parchment, but under paths, characters, and chosen assets.
        ctx.save();ctx.beginPath();ctx.rect(27,27,746,426);ctx.clip();
        compass();
        ctx.restore();
        ctx.save();ctx.beginPath();ctx.rect(27,27,746,426);ctx.clip();
        ctx.translate(Math.round(-j.cameraX*zoom),Math.round(240*(1-zoom)));ctx.scale(zoom,zoom);
        for(const path of completedPaths){
            brushTrail(path.points,path.index,1);
            const arriving=phase===STAGE_STATE.ARRIVED&&path.index===j.index;
            const pop=arriving?1+Math.sin(Math.min(1,j.elapsed/.8)*Math.PI)*.14:1;
            const iconScale=pop;
            // Fade saved landmarks as they slide beneath the question on the left.
            const leftFade=Math.max(0,Math.min(1,(240-(path.end.x-j.cameraX))/140));
            ctx.save();ctx.globalAlpha=1-leftFade*.78;
            ctx.translate(path.end.x,path.end.y-4);ctx.scale(iconScale,iconScale);ctx.drawImage(stampBitmap(path.lane),-48,-80);ctx.restore();
            if(arriving){ctx.globalAlpha=(1-j.elapsed/.8)*.25;ctx.fillStyle=INK;for(let n=0;n<12;n++)ctx.fillRect(path.end.x-32+(n*13%65),path.end.y-10-(n*17%56),3,3);ctx.globalAlpha=1;}
            const old=path.index<j.index;wrap(path.label,old?100:150,old?10:11).forEach((s,i)=>text(s,path.end.x,path.end.y+19+i*15,old?10:11,'#715232','normal','center'));
        }
        ctx.translate(originX,0);ctx.globalAlpha=fade;
        text(topic,48,27,10,'#806340');
        wrap(q.prompt,340,25,'bold').forEach((s,i)=>text(s,48,54+i*33,25,INK,'bold'));
        for(let lane=0;lane<3;lane++)route(lane,1,'#a88d60',1,true,f.startY);
        for(let t=.44;t<.98;t+=.065){
            const p=forkPoint(q.recommended,t,f.startY),next=forkPoint(q.recommended,t+.008,f.startY);
            paw(p.x,p.y+(Math.round(t*100)%2?5:-5),Math.atan2(next.y-p.y,next.x-p.x)+Math.PI/2);
        }
        // Deterministic rough ink follows the actual, saved player positions only.
        ctx.globalAlpha=1;
        const trail=activePath?(f.ink||[]):[];brushTrail(trail,0,1);
        ctx.globalAlpha=fade;
        for(let lane=0;lane<3;lane++){
            if(!activePath&&lane===f.lane)continue;
            const y=FORK_END_Y[lane];stamp(lane,620,y-4);
            wrap((lane+1)+'. '+q.options[lane],164,13,'bold').forEach((s,i)=>text(s,620,y+12+i*18,13,INK,'bold','center'));
        }
        // A single pinned note is part of the parchment, never a separate window.
        ctx.save();ctx.translate(-20,0);
        polygon([[423,37],[596,37],[596,134],[582,149],[423,149]],'#8c7651');
        polygon([[419,33],[592,33],[592,129],[578,145],[419,145]],'#f1e4bb');
        polygon([[578,129],[592,129],[578,145]],'#c1ac7f');
        sprite('catFront',438,60,20);
        text('티니의 추천 · '+(q.recommended+1),465,43,12,INK,'bold');
        const memoSize=wrap(q.reason,146,12).length>5?11:12;
        wrap(q.reason,146,memoSize).forEach((s,i)=>text(s,432,67+i*14,memoSize));
        ctx.fillStyle='#513b2c';ctx.fillRect(501,28,4,12);ctx.fillStyle='#a7794c';ctx.fillRect(498,24,10,7);ctx.fillStyle='#d6ac72';ctx.fillRect(499,24,6,2);
        ctx.restore();ctx.globalAlpha=1;
        const p=motion.player,c=motion.cat,tension=activePath?motion.tension:0;
        const resisting=activePath&&f.isResisting;
        const hand={x:p.x+7,y:p.y-17},neck={x:c.x-4,y:c.y-12};
        const sag=resisting?0:(1-tension)*15;
        let prev=hand;
        for(let i=1;i<=35;i++){
            const t=i/35,u=1-t;
            // Shake only the visible leash, leaving movement and saved ink intact.
            const jitter=resisting?Math.sin(motion.time*35+i)*tension*Math.sin(Math.PI*t)*1.5:0;
            const next={x:u*u*hand.x+2*u*t*(hand.x+neck.x)/2+t*t*neck.x,
                y:u*u*hand.y+2*u*t*((hand.y+neck.y)/2+sag)+t*t*neck.y+jitter};
            line(prev.x,prev.y,next.x,next.y,resisting?'#a44832':'#695239',resisting?2:1);prev=next;
        }
        const walk=Math.floor(motion.time*6)%2===1;
        const actors=[['player',p,48],['cat',c,28]].sort((a,b)=>a[1].y-b[1].y);
        for(const [kind,pos,height] of actors){
            const moving=motion[kind+'Moving'];
            const bob=moving&&walk&&!f.isResisting?1:0;
            const bracing=kind==='cat'&&resisting?Math.sin(motion.time*25)*1.3:0;
            const frame=kind==='cat'&&f.isResisting?(q.recommended===0?'Back':q.recommended===2?'Front':''):(walk&&moving&&!f.isResisting?'Walk':'');
            sprite(kind+frame,pos.x+bracing,pos.y-bob,height,kind==='cat'&&f.isResisting?false:motion[kind+'Flip']);
        }
        ctx.restore();
        text(String(j.index+1).padStart(2,'0')+' / 05',707,29,12,'#795a38','bold','center');
        const message=phase===STAGE_STATE.ARRIVED?'선택한 길에 잉크를 새깁니다.':phase===STAGE_STATE.PANNING?'두루마리를 펼치는 중…':phase===STAGE_STATE.NEXT_FORK?'다음 갈림길이 나타납니다.':phase===STAGE_STATE.ZOOMING?'걸어온 다섯 길을 펼쳐 봅니다.':paused?'잠시 멈춤 · SPACE로 계속':'티니는 추천 길로 이끌어요. 원하는 곳으로 직접 걸어가세요.';
        text(message,400,phase===STAGE_STATE.COMPLETE?404:441,10,'#6f5031','normal','center');
        if(phase!==STAGE_STATE.COMPLETE)text('WASD / 방향키 이동 · SPACE 잠시 멈춤',400,456,9,'#806340','normal','center');
    }};
    return {draw:(...args)=>renderFrame(renderer.draw,args),drawExploration:(...args)=>renderFrame(renderer.drawExploration,args),drawReef:(...args)=>renderFrame(drawReef,args)};
}
