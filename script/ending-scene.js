import {starAppearance,drawChoiceStar,drawNightDetails,drawStarlight} from './ending-art.js?v=2';
import {drawDiorama} from './ending-diorama.js';
import {BODY_FONT,EMPHASIS_FONT} from './game-fonts.js';

// Where things stand in the night scene, shared by the ending and the saved picture.
const tall=(width,height)=>width/height<.8;
export function sceneRect(width,height,image){
    const ratio=(image?.naturalWidth||1672)/(image?.naturalHeight||941);
    const h=Math.max(height,width/ratio)*(tall(width,height)?1.12:1),w=h*ratio;
    // Portrait framing keeps the girl, telescope and cat together at x≈34%, and sets
    // them low enough to leave open sky between them and the stars.
    return {x:Math.max(width-w,Math.min(0,width/2-w*.34)),y:tall(width,height)?height-h*.9:Math.max(height-h,Math.min(0,height*.8-h*.8)),w,h};
}
export function skyArea(width,height,rect,count=6){
    const top=height<500?140:Math.max(190,height*.27);
    const bottom=Math.max(top+50,Math.min(height*(tall(width,height)?.53:.62),rect.y+rect.h*.60));
    return {top,bottom,w:Math.min(count<5?400:680,width*.78),h:Math.min(count<5?180:300,bottom-top)};
}
export function starLayout(positions,width,height,rect){
    const {top,w,h}=skyArea(width,height,rect,positions.length);
    return positions.map(p=>({x:Math.round(width/2+(p.x-.5)/.76*w),y:Math.round(top+(p.y-.24)/.28*h)}));
}
// Where the credits rise. Upright screens: in the open sky, between the stars and the girl.
// Wide screens: centred low over the ground, from about the cat's height where they pass
// beside it and from under its feet otherwise, a little off the bottom edge.
const CAT_RIGHT=.408,CAT_HEAD=.765,GROUND=.826,CORNER=290;
export function creditsRect(width,height,rect,coords){
    if(tall(width,height)){
        const w=Math.min(width-32,320),top=Math.max(...coords.map(p=>p.y))+46,bottom=rect.y+rect.h*.635;
        return {left:Math.round((width-w)/2),top:Math.round(top),width:w,height:Math.max(120,Math.round(bottom-top))};
    }
    const between=width-CORNER*2,roomy=between>=220,beside=width/2-(rect.x+rect.w*CAT_RIGHT)-6;
    const clear=roomy&&beside>=110,w=roomy?Math.min(320,between,clear?beside*2:between):Math.min(320,width-32);
    const ground=rect.y+rect.h*GROUND,lift=clear?height*.06:Math.max(6,Math.min(height*.06,height-ground-100));
    const bottom=height-(roomy?lift:68),top=Math.min(clear?rect.y+rect.h*CAT_HEAD:ground,bottom-72);
    return {left:Math.round((width-w)/2),top:Math.round(top),width:Math.round(w),height:Math.round(bottom-top)};
}
// The finished sky without any controls, for saving as a picture.
export function drawFinishedSky(ctx,width,height,{background,records,positions,theme,title,tokenUsed}){
    ctx.imageSmoothingEnabled=false;ctx.fillStyle='#091526';ctx.fillRect(0,0,width,height);
    const rect=sceneRect(width,height,background);
    if(background.complete&&background.naturalWidth)drawDiorama(ctx,background,rect,0,true);
    const coords=starLayout(positions,width,height,rect);
    drawNightDetails(ctx,width,height,coords,0,true,theme);
    for(let i=1;i<records.length;i++)drawStarlight(ctx,coords[i-1],coords[i],starAppearance(records[i]).color,1);
    records.forEach((record,i)=>{
        ctx.save();ctx.globalAlpha=record.hasRecord?1:.4;
        drawChoiceStar(ctx,coords[i].x,coords[i].y,record,{index:i});
        ctx.globalAlpha*=.65;ctx.fillStyle=starAppearance(record).color;ctx.font='10px '+BODY_FONT;ctx.textAlign='center';ctx.fillText(String(i+1).padStart(2,'0'),coords[i].x,coords[i].y+34);
        ctx.restore();
    });
    ctx.fillStyle='#ead298';ctx.textAlign='center';ctx.font=`${width<600?18:24}px ${EMPHASIS_FONT}`;ctx.fillText(title,width/2,40,width-32);
    ctx.font='11px '+BODY_FONT;ctx.fillStyle='#b09a70';ctx.fillText('✦ 티니의 추천을 따른 선택',width/2,64,width-32);ctx.fillStyle='#82958e';ctx.fillText('✧ 직접 고른 선택',width/2,82,width-32);
    if(tokenUsed){ctx.font=`12px ${BODY_FONT}`;ctx.fillText('결정적인 순간에 토큰을 사용한 여정',width/2,102,width-24);}
}
