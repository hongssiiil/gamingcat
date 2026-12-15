import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeConstellation,decodeConstellation,constellationLink,SHARE_THEMES,PUBLIC_GAME_URL} from './ending-share.js';
import {endingCredits,endingScenes,starPositions,journeySeed,VOYAGE_CONSTELLATIONS,constellationTitle} from './ending-model.js';
import {starAppearance,WATERMARKS} from './ending-art.js';
import {QR_MAX_BYTES} from './qr-code.js';
import {COMPASS_CHOICES} from './road/voyage-content.js';
import {STAR_THEMES} from './road/pixel-stars.js';
globalThis.document??={fonts:{load:()=>Promise.resolve()}};
const {FIGURES}=await import('./ending-gallery.js');
const {sceneRect,starLayout,creditsRect}=await import('./ending-scene.js');

const pick=[0,1,2,1,1];
const choices=COMPASS_CHOICES.map((q,i)=>({scene:'fork-'+(i+1),compass:q.id,title:q.stars[pick[i]],prompt:q.prompt,options:q.options,recommended:q.recommended,selected:pick[i],label:q.options[pick[i]]}));
const journey={compassVoyage:true,tokens:18,choices,events:[{type:'reef-complete',nodeId:1,label:'북쪽 우회'},{type:'reef-complete',nodeId:3,label:'돌파 퍼즐'}],
    battles:[{playerChoice:'일반 공격',tokenUsed:true},{playerChoice:'방어'},{playerChoice:'일반 공격'}]};

test('a shared link redraws the same stars, picture and layout, and always fits in the QR code',()=>{
    const seed=journeySeed('a'),records=endingScenes(journey,'escape');
    const link=constellationLink({theme:'twinSail',records,seed,tokenUsed:true},{protocol:'http:',hostname:'127.0.0.1',href:'http://127.0.0.1:5500/index.html'});
    assert.ok(link.startsWith(PUBLIC_GAME_URL+'star.html#'));
    const back=decodeConstellation(new URL(link).hash.slice(1));
    assert.equal(back.theme,'twinSail');assert.equal(back.voyage,true);assert.equal(back.tokenUsed,true);
    assert.deepEqual(back.records.map(r=>starAppearance(r).kind),records.map(r=>starAppearance(r).kind));
    assert.deepEqual(back.records.map(r=>Boolean(r.tokenUsed)),records.map(r=>Boolean(r.tokenUsed)));
    assert.deepEqual(starPositions(true,back.seed,6),starPositions(true,seed,6));
    for(const theme of SHARE_THEMES){
        assert.ok(constellationTitle(theme));
        const longest=PUBLIC_GAME_URL+'star.html#'+encodeConstellation({theme,records:Array(9).fill({hasRecord:true}),seed:0xffffffff,tokenUsed:true});
        assert.ok(longest.length<=QR_MAX_BYTES);
    }
});
test('a published game links to its own address and the link carries no written answers',()=>{
    const link=constellationLink({theme:'loneSail',records:endingScenes(journey,'victory'),seed:7,tokenUsed:false},{protocol:'https:',hostname:'example.org',href:'https://example.org/game/index.html?x=1#y'});
    assert.match(link,/^https:\/\/example\.org\/game\/star\.html#1\.0\.[a-zA-Z]{6}\.7\.0$/);
});
test('broken or hostile links are refused',()=>{
    for(const code of ['','1.9.fdm.1.0','1.0..1.0','2.0.fdm.1.0','1.0.fdm.zzzzzzz.0','1.0.fdmfdmfdmf.1.0','1.0.<b>.1.0','1.0.fdm.1.0.extra'])assert.equal(decodeConstellation(code),null,code);
});
test('credits list every scene in order with the chosen star, the others and the advice',()=>{
    const {scenes,tokens}=endingCredits(journey,'victory',COMPASS_CHOICES);
    assert.deepEqual(scenes.map(s=>s.scene),['첫 방향','암초 해협','구조','폭풍우','해적 전투','마지막 마음']);
    assert.deepEqual(scenes.filter(s=>s.stars).map(s=>s.stars.findIndex(x=>x.chosen)),pick);
    for(const s of scenes.filter(s=>s.stars)){assert.equal(s.stars.length,3);assert.equal(s.stars.filter(x=>x.chosen).length,1);for(const x of s.stars)assert.ok(STAR_THEMES[x.name]);}
    assert.equal(scenes[0].stars.some(x=>x.tini),false);assert.equal(scenes[2].stars[0].tini,true);
    assert.equal(scenes[1].route,'북쪽 우회');assert.equal(scenes[3].route,null);
    assert.equal(scenes[4].name,'승리');assert.deepEqual(scenes[4].actions,[{name:'일반 공격',count:2},{name:'방어',count:1}]);
    assert.deepEqual(tokens,{left:18,spent:12,total:30});
});
test('credits never invent scenes that were not played',()=>{
    assert.deepEqual(endingCredits().scenes,[]);
    assert.deepEqual(endingCredits({choices:choices.slice(0,2)},undefined,COMPASS_CHOICES).scenes.map(s=>s.scene),['첫 방향','암초 해협']);
});
test('every voyage constellation can be visited: its stars sit on its picture and join into one figure',()=>{
    for(const {theme,story,when} of VOYAGE_CONSTELLATIONS){
        const {points,lines,bright}=FIGURES[theme],art=WATERMARKS[theme];assert.ok(story&&when);
        for(const [x,y] of points){assert.ok(x>=0&&x<=art[0].length);assert.ok(y>=0&&y<=art.length);}
        for(const pair of lines)for(const i of pair)assert.ok(points[i]);for(const i of bright)assert.ok(points[i]);
    }
});
test('credits stay centred and clear of the stars, the characters and the buttons',()=>{
    for(const [w,h] of [[1920,1080],[1366,768],[1280,720],[1024,768],[800,684],[812,375],[768,1024],[375,812],[360,740]])for(let seed=1;seed<9;seed++){
        const rect=sceneRect(w,h),coords=starLayout(starPositions(true,seed,6),w,h,rect),box=creditsRect(w,h,rect,coords);
        const size=`${w}x${h}`;
        assert.ok(box.left>=0&&box.left+box.width<=w&&box.top+box.height<=h,size);
        assert.ok(box.top>Math.max(...coords.map(p=>p.y)),size);assert.ok(box.height>=60,size);
        assert.ok(Math.abs(box.left+box.width/2-w/2)<=1,size);
        if(w/h<.8){assert.ok(box.top+box.height<=rect.y+rect.h*.66,size);continue;}   // above the girl's head
        const beside=box.left>rect.x+rect.w*.408&&box.top>=rect.y+rect.h*.76,under=box.top>=rect.y+rect.h*.79;
        assert.ok(beside||under,size);
        assert.ok(box.left>=285||box.top+box.height<=h-62,size);   // the corner buttons
    }
});
