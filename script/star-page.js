import { decodeConstellation } from './ending-share.js';
import { constellationTitle, starPositions } from './ending-model.js?v=2';
import { drawFinishedSky } from './ending-scene.js?v=3';
import { gameFontsReady } from './game-fonts.js';

const WIDTH=540,HEIGHT=720,SCALE=2;   // saved as 1080 x 1440
const $=s=>document.querySelector(s),picture=$('[data-picture]'),note=$('[data-note]'),save=$('[data-save]');
let file=null,address='';
async function open(){
    const data=decodeConstellation(location.hash.slice(1));
    save.disabled=true;save.hidden=!data;picture.hidden=true;$('[data-tip]').hidden=true;
    if(!data){$('[data-title]').textContent='별자리를 찾지 못했어요';note.textContent='게임의 마지막 화면에서 QR 코드를 다시 비춰 주세요.';return;}
    const title=constellationTitle(data.theme);$('[data-title]').textContent=title;note.textContent='별자리를 그리고 있어요';
    try{
        const background=new Image();background.src='./images/ending/night-sky.png';
        await background.decode();await gameFontsReady;await document.fonts.ready;
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');canvas.width=WIDTH*SCALE;canvas.height=HEIGHT*SCALE;ctx.scale(SCALE,SCALE);
        drawFinishedSky(ctx,WIDTH,HEIGHT,{...data,background,title,positions:starPositions(data.voyage,data.seed,data.records.length).slice(0,data.records.length)});
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob)throw Error('PNG');
        file=new File([blob],'내-별자리.png',{type:'image/png'});
        URL.revokeObjectURL(address);address=URL.createObjectURL(file);picture.src=address;picture.alt=`밤하늘에 뜬 ${title}`;
        picture.hidden=false;save.disabled=false;$('[data-tip]').hidden=!matchMedia('(pointer: coarse)').matches;note.textContent='항해의 끝에서 만난 나만의 별자리';
    }catch{note.textContent='별자리를 그리지 못했어요. 새로고침해 주세요.';}
}
save.onclick=async()=>{
    if(!file)return;
    // On phones the share sheet can put the picture straight into the photo album.
    if(matchMedia('(pointer: coarse)').matches&&navigator.canShare?.({files:[file]})){
        try{await navigator.share({files:[file]});return;}catch(error){if(error.name==='AbortError')return;}
    }
    const link=document.createElement('a');link.href=address;link.download=file.name;link.click();note.textContent='별자리를 저장했어요';
};
addEventListener('hashchange',open);
open();
