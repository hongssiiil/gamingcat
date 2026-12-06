import { audioContext } from '../audio-out.js';
function icon(kind){
    const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;canvas.className='intro-icon';canvas.setAttribute('aria-hidden','true');
    const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
    const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    if(kind==='paw'){
        for(const [x,y,w,h] of [[10,17,12,8],[7,20,18,4],[5,10,5,6],[11,5,4,7],[18,5,4,7],[24,10,4,6]])r(x,y,w,h,'#513e2c');
    }else if(kind==='compass'){
        for(let i=0;i<7;i++){r(15-i,3+i*2,2+i*2,2,'#80623c');r(15-i,27-i*2,2+i*2,2,'#ad8851');}
        r(3,15,26,2,'#80623c');r(15,1,2,30,'#80623c');r(12,12,8,8,'#c7a870');r(14,14,4,4,'#655136');
    }else if(kind==='heart'){
        const rows=['01100110','11111111','11111111','01111110','00111100','00011000'];
        rows.forEach((row,y)=>[...row].forEach((v,x)=>{if(v==='1')r(4+x*3,7+y*3,3,3,y<2?'#cb7768':'#9e403e');}));
    }else if(kind==='sun'){
        r(10,10,12,12,'#e7b957');r(12,8,8,16,'#f3cf76');r(8,12,16,8,'#f3cf76');
        for(const [x,y,w,h] of [[15,2,2,4],[15,26,2,4],[2,15,4,2],[26,15,4,2],[5,5,3,3],[24,5,3,3],[5,24,3,3],[24,24,3,3]])r(x,y,w,h,'#ba8b35');
    }else if(kind==='ink'){
        r(4,21,13,8,'#3e3428');r(7,18,7,3,'#69513b');r(7,23,3,3,'#a28d63');
        for(let i=0;i<17;i++){r(13+i,24-i,2,2,'#675238');if(i>5)r(14+i,17-i,4,7,'#e9d6a6');}
    }else{
        r(4,13,24,15,'#71624a');r(6,15,20,11,'#bba77a');
        for(const x of [4,13,23]){r(x,8,5,16,'#66583f');r(x,5,2,4,'#66583f');r(x+3,5,2,4,'#66583f');r(x+1,13,2,4,'#dbc391');}
        r(14,21,4,7,'#493c2d');r(15,1,2,5,'#a88542');
    }
    return canvas;
}
const node=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls||'';if(text)e.textContent=text;return e;};
function cat(){const img=node('img','intro-cat');img.src='./images/character/cat/cat_side.png';img.alt='티니';return img;}
let sound;
// settings: the effects volume and mute.
function stampSound(settings={volume:.7,muted:false}){
    if(settings.muted||settings.volume<=0)return;
    try{sound=audioContext();if(!sound)return;sound.resume().catch(()=>{});
        const tone=sound.createOscillator(),gain=sound.createGain(),t=sound.currentTime;tone.type='triangle';tone.frequency.setValueAtTime(180,t);tone.frequency.exponentialRampToValueAtTime(45,t+.12);
        gain.gain.setValueAtTime(.16*settings.volume/.7,t);gain.gain.exponentialRampToValueAtTime(.001,t+.14);tone.connect(gain);gain.connect(sound.destination);tone.start(t);tone.stop(t+.15);
    }catch{/* Sound is optional when browser audio is unavailable. */}
}
export function renderIntroduction(dialog,stage,{advance,criterion,effects=()=>undefined}){
    dialog.dataset.intro='contract';
    const paper=node('article','intro-paper');let busy=false;
    const heading=node('h2','intro-title','출항 일지');heading.id='road-flow-title';
    const watermark=icon('compass');watermark.classList.add('intro-watermark');
    const entries=node('dl','intro-voyage-log');
    for(const [label,value] of [['항해 목표','별섬의 별빛 되살리기'],['항해 기준',criterion]]){
        const row=node('div','intro-log-entry');row.append(node('dt','',label),node('dd','',value));entries.append(row);
    }
    const seal=node('div','intro-seal');seal.setAttribute('aria-hidden','true');seal.append(icon('paw'));
    const actions=node('div','intro-actions'),agree=node('button','intro-primary intro-wax','출항 일지에 동의하기');agree.type='button';
    agree.addEventListener('click',()=>{
        if(busy)return;busy=true;agree.disabled=true;stampSound(effects());paper.classList.add('is-sealing');
        setTimeout(()=>{if(paper.isConnected)advance('fork');},360);
    });
    actions.append(agree);paper.append(watermark,icon('compass'),heading,entries,seal,actions);dialog.append(paper);
}
