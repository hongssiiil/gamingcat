// The opening uses the approved harbor artwork, without the preview page UI.
export function playHarborOpening() {
return new Promise(resolve => {
const W=1672,H=941;
const names=["01-sky-sea-base","02-cloud-bank","03-distant-island","04-wooden-pier","06-lantern","07-guiding-star","08-water-glints","10-cat-original","15-pier-approved","16-pier-gray-trim"];
const dialog=document.createElement('dialog');
dialog.id='harbor-opening';
dialog.setAttribute('aria-label','별섬으로 향하는 여정의 시작');
dialog.innerHTML=`<div class="opening-scene"><canvas width="1672" height="941" role="img" aria-label="밤바다의 부두에 앉은 소녀와 고양이, 별섬을 가리키는 별"></canvas></div>
<section class="opening-dialogue" aria-label="컷씬 대화" hidden>
 <div class="opening-portrait-frame"><img class="opening-portrait" alt=""></div>
 <div class="opening-dialogue-copy" aria-live="polite" aria-atomic="true"><h2 class="opening-speaker"></h2><p class="opening-line"></p></div>
 <button type="button" class="opening-next" aria-label="다음 대사" aria-keyshortcuts="Space Enter">Space / Enter <span aria-hidden="true">▼</span></button>
</section>
<button type="button" class="opening-skip" autofocus>건너뛰기</button>`;
document.body.append(dialog);
const canvas=dialog.querySelector('canvas');
const ctx=canvas.getContext('2d');
const skip=dialog.querySelector('.opening-skip');
const dialogue=dialog.querySelector('.opening-dialogue');
const portrait=dialog.querySelector('.opening-portrait');
const portraitFrame=dialog.querySelector('.opening-portrait-frame');
const speaker=dialog.querySelector('.opening-speaker');
const line=dialog.querySelector('.opening-line');
const next=dialog.querySelector('.opening-next');
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
const images={};
let time=0,last=null,elapsed=0,ready=false,raf=0,finished=false,lineIndex=-1;
const cameras={start:{x:0,y:-2164.3,s:3.3},pair:{x:-466,y:-895,s:2.1},star:{x:-1392.7,y:-157.4,s:2.3}};
let cameraFrom=cameras.start,cameraTo=cameras.pair;
const lines=[
 {speaker:'티니', portrait:'cat/cat_front.png', camera:'star', text:'저 별이 별섬의 위치를 알려주고 있어.'},
 {speaker:'티니', portrait:'cat/cat_front.png', camera:'star', text:'옛날엔 누군가 정해둔 별자리만 따라가면 안전했지만, 그 빛은 이제 사라졌어. 정해진 길은 더 이상 없다는 뜻이야.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', camera:'pair', text:'정해진 길이 없어도 괜찮아. 내가 직접 별을 이어서 별섬까지 갈 거야.'},
 {speaker:'티니', portrait:'cat/cat_front.png', camera:'pair', text:'네 결정이라면 나도 함께할게. 난 대략적인 방향만 확인할 뿐, 항해하는 건 네 몫이니까.'},
 {speaker:'티니', portrait:'cat/cat_front.png', camera:'pair', text:'출항하기 전에 먼저 배 안을 둘러보자. 네 선택을 도울 단서가 남아 있을지도 몰라.'}
];
function smooth(t){t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
function mix(a,b,t){const q=smooth(t);return{x:a.x+(b.x-a.x)*q,y:a.y+(b.y-a.y)*q,s:a.s+(b.s-a.s)*q}}
function cameraAt(){
 return reduce?cameraTo:mix(cameraFrom,cameraTo,elapsed/(lineIndex<0?2800:2200));
}
function showLine(index){
 cameraFrom=cameraAt();
 const current=lines[index];
 cameraTo=cameras[current.camera];
 elapsed=0;
 lineIndex=index;
 portrait.src=new URL('../images/character/'+current.portrait,import.meta.url).href;
 portrait.alt=current.speaker;
 portraitFrame.dataset.speaker=current.speaker;
 speaker.textContent=current.speaker;
 line.textContent=current.text;
 dialogue.hidden=false;
 next.focus({preventScroll:true});
 draw();
}
function advance(){
 if(!ready||finished)return;
 if(lineIndex===lines.length-1){finish();return;}
 showLine(lineIndex+1);
}
function onKey(event){
 if(event.key!==' '&&event.key!=='Enter')return;
 if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
 event.preventDefault();
 event.stopPropagation();
 if(event.type==='keydown'&&!event.repeat)advance();
}
function sprite(name,crop,x,y,w,h,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(images[name],...crop,x,y,w,h);ctx.restore()}
function glow(x,y,rx,ry,alpha){ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);const g=ctx.createRadialGradient(0,0,1,0,0,rx);g.addColorStop(0,'rgba(255,185,74,'+alpha+')');g.addColorStop(1,'rgba(255,185,74,0)');ctx.fillStyle=g;ctx.fillRect(-rx,-rx,rx*2,rx*2);ctx.restore()}
const cape=[[963,490],[951,534],[941,589],[885,595],[885,545],[925,520]];
const replacedCat=[[1043,430],[1064,445],[1084,430],[1108,461],[1110,488],[1136,488],[1146,508],[1133,526],[1130,544],[1104,561],[1055,563],[1031,549],[1027,518],[1034,484],[1034,452]];
function path(points){ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath()}
function drawCat(){
 ctx.save();ctx.translate(1012,480);ctx.scale(.0875,.0875);
 // Original image, unaltered: only its existing left-hand tail pivots in a small arc.
 ctx.save();ctx.translate(440,720);ctx.rotate(reduce?0:Math.sin(time/1700)*.08+Math.sin(time/3100)*.018);ctx.translate(-440,-720);
 ctx.drawImage(images['10-cat-original'],0,400,460,440,0,400,460,440);ctx.restore();
 ctx.beginPath();ctx.rect(0,0,1544,1019);ctx.rect(0,400,440,440);ctx.clip('evenodd');
 ctx.drawImage(images['10-cat-original'],0,0);ctx.restore();
}
function drawPair(){
 ctx.save();ctx.translate(0,342);ctx.scale(1000/1672,600/941);
 ctx.drawImage(images['04-wooden-pier'],0,0,1672,941);
 // Preserve the user's selected seated pose; remove only the illustrated cat and moving cloth.
 ctx.save();ctx.beginPath();ctx.rect(0,0,1672,941);path(cape);path(replacedCat);ctx.clip('evenodd');
 ctx.drawImage(images['15-pier-approved'],0,0,1672,941);ctx.restore();
 // Limit the generated recolor to the two clothing bands, keeping the rest exact.
 ctx.drawImage(images['16-pier-gray-trim'],951,552,28,18,951,552,28,18);
 ctx.drawImage(images['16-pier-gray-trim'],980,528,38,26,980,528,38,26);
 ctx.save();ctx.translate(962,492);ctx.rotate(reduce?0:Math.sin(time/1900)*.018+Math.sin(time/3300)*.007);ctx.translate(-962,-492);
 ctx.beginPath();path(cape);ctx.clip();ctx.drawImage(images['15-pier-approved'],0,0,1672,941);ctx.restore();
 drawCat();
 ctx.restore();
}
function draw(){
 if(!ready)return;
 ctx.clearRect(0,0,W,H);ctx.save();ctx.imageSmoothingEnabled=false;
 const camera=cameraAt();ctx.translate(camera.x,camera.y);ctx.scale(camera.s,camera.s);
 ctx.drawImage(images['01-sky-sea-base'],0,0,W,H);
 sprite('02-cloud-bank',[0,330,1672,310],-170+Math.sin(time/28000)*85,8,1500,280,.57);
 sprite('02-cloud-bank',[0,330,1672,310],440-Math.sin(time/37000)*55,210,1350,250,.73);
 sprite('02-cloud-bank',[0,330,1672,310],-190+Math.sin(time/19000)*35,330,1150,215,.49);
 sprite('07-guiding-star',[470,480,320,320],950,254,38,38,.72+.28*Math.sin(time/900)**2);
 sprite('03-distant-island',[65,215,2050,285],900,526,640,89);
 ctx.save();ctx.translate(0,1228);ctx.scale(1,-.63);sprite('03-distant-island',[65,215,2050,285],900,526,640,89,.16);ctx.restore();
 sprite('08-water-glints',[0,320,1672,500],Math.sin(time/2200)*8,625,1700,300,.13+.13*Math.sin(time/1700)**2);
 drawPair();
 // Lantern stays behind the seated pair, on the open part of the planks.
 const flicker=.94+.06*Math.sin(time/180)*Math.sin(time/370);
 glow(455,728,70,28,.18);
 ctx.save();ctx.filter='brightness('+flicker+')';sprite('06-lantern',[225,110,640,1230],439,670,27,52);ctx.restore();
 glow(452,705,43,50,.15+.035*Math.sin(time/230)**2);
 ctx.restore();
}

function finish(){
 if(finished)return;
 finished=true;
 clearTimeout(loadTimeout);
 cancelAnimationFrame(raf);
 document.removeEventListener('visibilitychange',onVisibility);
 dialog.removeEventListener('keydown',onKey,true);
 dialog.removeEventListener('keyup',onKey,true);
 document.body.classList.remove('opening-pending');
 dialog.close();
 dialog.remove();
 resolve();
}
function paint(now){
 raf=0;
 if(finished||document.hidden){last=null;return;}
 const dt=last===null?0:Math.min(100,now-last);
 last=now;
 elapsed+=dt;
 if(!reduce)time+=dt;
 if(lineIndex<0&&elapsed>=2800)showLine(0);
 draw();
 if(!reduce)raf=requestAnimationFrame(paint);
}
function onVisibility(){
 cancelAnimationFrame(raf);
 last=null;
 if(!document.hidden&&ready&&!finished&&!reduce)raf=requestAnimationFrame(paint);
}
skip.addEventListener('click',finish);
next.addEventListener('click',advance);
dialog.addEventListener('keydown',onKey,true);
dialog.addEventListener('keyup',onKey,true);
dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});
document.addEventListener('visibilitychange',onVisibility);
dialog.showModal();
document.body.classList.remove('opening-pending');
const loadTimeout=setTimeout(finish,12000);
if(!ctx)finish();
else Promise.all(names.map(name=>new Promise((resolve,reject)=>{
 const image=new Image();
 image.onload=()=>{images[name]=image;resolve();};
 image.onerror=()=>reject(new Error('Opening image could not load: '+name));
 image.src=new URL('../images/opening/'+name+'.png',import.meta.url).href;
}))).then(()=>{
 clearTimeout(loadTimeout);
 if(finished)return;
 ready=true;
 if(reduce)showLine(0);
 else {draw();raf=requestAnimationFrame(paint);}
}).catch(()=>finish());
});
}
