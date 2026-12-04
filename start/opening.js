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
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'아버지는 항해를 마치면, 자기가 고른 길이 별자리가 된다고 했어.'},
 {speaker:'티니', portrait:'cat/cat_front.png', text:'내가 함께한 항해에서도 그랬어. 같은 역경 앞에서 한 사람은 돌아섰고, 다른 사람은 맞서 나아갔지.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'어느 쪽이 맞았어?'},
 {speaker:'티니', portrait:'cat/cat_front.png', text:'사람마다 소중히 여기는 게 달라. 그래서 같은 상황에서도 고른 길이 달랐고, 그 선택들이 모여 각자의 별자리가 됐어.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'내가 무엇을 소중히 여기는지도 별자리에 남겠네.'},
 {speaker:'티니', portrait:'cat/cat_front.png', text:'응. 나는 지난 항해의 기록과 지금 바다를 살펴 길을 권할게. 어떤 길을 택할지는 네가 정해.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'좋아. 이번 항해는 내 선택으로 만들어가자.'},
 {speaker:'티니', portrait:'cat/cat_front.png', text:'그래. 네 항해니까.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'나침반이 없어.'},
 {speaker:'티니', portrait:'cat/cat_front.png', text:'나침반은 배의 보물상자에 있을거야. 상자가 잠겨 있으니, 주변 쪽지에서 암호를 찾아보자.'},
 {speaker:'플레이어', portrait:'player/player_status_icon.png', text:'좋아. 쪽지를 찾아 나침반을 꺼내자.'}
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
