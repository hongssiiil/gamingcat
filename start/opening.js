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
const images={};
let ready=false,finished=false,lineIndex=-1;
const lines=[
 {
  "speaker": "플레이어",
  "portrait": "player/player_status_icon.png",
  "text": "아버지는 항해를 마치면, 자기가 고른 길이 별자리가 된다고 했어."
 },
 {
  "speaker": "티니",
  "portrait": "cat/cat_front.png",
  "text": "별섬에서는 지나온 항로를 별자리로 볼 수 있대. 아버지도 그곳에 다녀오셨나 봐."
 },
 {
  "speaker": "플레이어",
  "portrait": "player/player_status_icon.png",
  "text": "내 별자리는 어떤 모습일까?"
 },
 {
  "speaker": "티니",
  "portrait": "cat/cat_front.png",
  "text": "아직은 모르지. 어디서 멈추고, 어느 쪽으로 돌아갈지에 따라 달라질 테니까."
 },
 {
  "speaker": "플레이어",
  "portrait": "player/player_status_icon.png",
  "text": "처음 나가는 바다라 항해를 잘 할 수 있을지 모르겠어…"
 },
 {
  "speaker": "티니",
  "portrait": "cat/cat_front.png",
  "text": "내가 함께 갈게. 혼자 나가는 바다는 아니니까."
 },
 {
  "speaker": "플레이어",
  "portrait": "player/player_status_icon.png",
  "text": "바닷길을 잘 아는 네가 있어서 다행이야."
 },
 {
  "speaker": "티니",
  "portrait": "cat/cat_front.png",
  "text": "지난 기록을 좀 알 뿐이야. 바다엔 기록에 없는 일도 생기고, 내가 좋다고 생각한 길이 네 마음에도 들지는 모르지."
 },
 {
  "speaker": "플레이어",
  "portrait": "player/player_status_icon.png",
  "text": "그럼 가면서 같이 생각해보자. 우선 출항하려면 나침반이 필요하겠지?"
 },
 {
  "speaker": "티니",
  "portrait": "cat/cat_front.png",
  "text": "배의 보물상자에 있을 거야. 상자가 잠겨 있으니 주변 쪽지에서 암호를 찾아보자."
 }
];
function showLine(index){
 const current=lines[index];
 lineIndex=index;
 portrait.src=new URL('../images/character/'+current.portrait,import.meta.url).href;
 portrait.alt=current.speaker;
 portraitFrame.dataset.speaker=current.speaker;
 speaker.textContent=current.speaker;
 line.textContent=current.text;
 dialogue.hidden=false;
 next.focus({preventScroll:true});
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
 // Draw the original cat once as part of the still background.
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
 ctx.save();
 ctx.beginPath();path(cape);ctx.clip();ctx.drawImage(images['15-pier-approved'],0,0,1672,941);ctx.restore();
 drawCat();
 ctx.restore();
}
function draw(){
 if(!ready)return;
 ctx.clearRect(0,0,W,H);ctx.save();ctx.imageSmoothingEnabled=false;
 ctx.drawImage(images['01-sky-sea-base'],0,0,W,H);
 sprite('02-cloud-bank',[0,330,1672,310],-170,8,1500,280,.57);
 sprite('02-cloud-bank',[0,330,1672,310],440,210,1350,250,.73);
 sprite('02-cloud-bank',[0,330,1672,310],-190,330,1150,215,.49);
 sprite('07-guiding-star',[470,480,320,320],950,254,38,38,.72);
 sprite('03-distant-island',[65,215,2050,285],900,526,640,89);
 ctx.save();ctx.translate(0,1228);ctx.scale(1,-.63);sprite('03-distant-island',[65,215,2050,285],900,526,640,89,.16);ctx.restore();
 sprite('08-water-glints',[0,320,1672,500],0,625,1700,300,.13);
 drawPair();
 // Lantern stays behind the seated pair, on the open part of the planks.
 glow(455,728,70,28,.18);
 ctx.save();ctx.filter='brightness(.94)';sprite('06-lantern',[225,110,640,1230],439,670,27,52);ctx.restore();
 glow(452,705,43,50,.15);
 ctx.restore();
}

function finish(){
 if(finished)return;
 finished=true;
 clearTimeout(loadTimeout);
 dialog.removeEventListener('keydown',onKey,true);
 dialog.removeEventListener('keyup',onKey,true);
 document.body.classList.remove('opening-pending');
 dialog.close();
 dialog.remove();
 resolve();
}
skip.addEventListener('click',finish);
next.addEventListener('click',advance);
dialog.addEventListener('keydown',onKey,true);
dialog.addEventListener('keyup',onKey,true);
dialog.addEventListener('cancel',event=>{event.preventDefault();finish();});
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
 draw();
 showLine(0);
}).catch(()=>finish());
});
}
