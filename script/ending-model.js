// Adapt existing records without inventing recommendations or narrative events.
export function endingRecords({choices=[],battles=[]}={},result){
    let previousHelp=0;
    const road=choices.map((choice,index)=>{
        const known=Number.isInteger(choice.recommended)&&Number.isInteger(choice.selected)&&typeof choice.options?.[choice.recommended]==='string';
        const tokenUsed=Number.isFinite(choice.helpCount)?choice.helpCount>previousHelp:null;
        previousHelp=choice.helpCount??previousHelp;
        return {scene:choice.compass?'나침반 · '+choice.title:'갈림길',action:choice.label,recommendation:known?choice.options[choice.recommended]:null,
            accepted:known?choice.selected===choice.recommended:null,tokenUsed,detail:choice.prompt||'',recordedAt:choice.recordedAt??index};
    });
    const combat=battles.filter(turn=>turn.playerChoice).map(turn=>({scene:'해적 전투',action:turn.playerChoice,
        recommendation:turn.recommendation||null,accepted:typeof turn.accepted==='boolean'?turn.accepted:null,
        tokenUsed:turn.tokenUsed??null,detail:turn.outcome||'',result:turn.result,recordedAt:turn.recordedAt??Number.MAX_SAFE_INTEGER}));
    const records=[...road,...combat].sort((a,b)=>a.recordedAt-b.recordedAt);
    // A successful escape is the terminal choice, not an additional invented event.
    if(result==='escape'){
        const index=records.findLastIndex(record=>record.result==='escape');
        if(index>=0)records.push(...records.splice(index,1));
    }
    return records.map((record,index)=>({...record,black:result==='escape'&&index===records.length-1&&record.result==='escape'}));
}
export function constellationName(records){
    return LEGACY_NAMES[constellationTheme(records)];
}
const LEGACY_NAMES=Object.freeze({cat:'함께 걷는 검은고양이자리',compass:'자신의 길을 낸 나침반자리',traveler:'숲을 건넌 여행자자리'});
export function constellationTitle(theme){return VOYAGE_CONSTELLATIONS.find(c=>c.theme===theme)?.name??LEGACY_NAMES[theme]??'';}
// The voyage constellation is named by the tokens left at the end. Each step
// down leans a little more on Tini, told as an image rather than a score:
// a lone sail, two sails side by side, a cat lighting the way, then a cat
// carrying the traveller along.
export const VOYAGE_CONSTELLATIONS=Object.freeze([
    {min:20,name:'외돛자리',theme:'loneSail',story:'돛 하나를 올리고 밤바다를 건넌 별자리',when:'토큰을 20개 이상 남긴 여정에서 떠올라요'},
    {min:10,name:'쌍돛자리',theme:'twinSail',story:'두 돛이 나란히 물결을 나눈 별자리',when:'토큰을 10~19개 남긴 여정에서 떠올라요'},
    {min:0,name:'등불고양이자리',theme:'lanternCat',story:'고양이가 등불을 들어 뱃길을 비춘 별자리',when:'토큰을 0~9개 남긴 여정에서 떠올라요'},
    {min:-Infinity,name:'고양이품자리',theme:'cradleCat',story:'고양이가 여행자를 품고 건너온 별자리',when:'토큰을 빌려 쓴 여정에서 떠올라요'},
]);
const voyageConstellation=(tokens=30)=>{
    const left=Number.isFinite(tokens)?tokens:30;
    return VOYAGE_CONSTELLATIONS.find(c=>left>=c.min);
};
export function voyageConstellationName(tokens=30){return voyageConstellation(tokens).name;}
// The faint pixel picture drawn behind the voyage constellation.
export function voyageConstellationTheme(tokens=30){return voyageConstellation(tokens).theme;}
export const STARTING_TOKENS=30;
// Ending stats: tokens spent, how many recommended choices followed Tini, and play time.
export function journeyStats(journey={},records=[],now=Date.now()){
    const tokens=Number.isFinite(journey.tokens)?journey.tokens:STARTING_TOKENS;
    const known=records.filter(r=>typeof r.accepted==='boolean');
    const seconds=Number.isFinite(journey.startedAt)?Math.max(0,Math.round((now-journey.startedAt)/1000)):null;
    return {spent:Math.max(0,STARTING_TOKENS-tokens),followed:known.filter(r=>r.accepted).length,total:known.length,seconds};
}
export function formatPlayTime(seconds){
    if(!Number.isFinite(seconds))return '-';
    const m=Math.floor(seconds/60),s=seconds%60;
    return m?`${m}분 ${s}초`:`${s}초`;
}
export function constellationTheme(records){
    const accepted=records.filter(r=>r.accepted===true).length,rejected=records.filter(r=>r.accepted===false).length;
    return accepted>rejected?'cat':rejected>accepted?'compass':'traveler';
}
// Fixed scene order and an open, non-crossing constellation; no action adds nodes.
export const SCENE_NAMES=Object.freeze(['암호 찾기','갈림길 1','갈림길 2','갈림길 3','갈림길 4','갈림길 5','퍼즐 1','퍼즐 2','해적 전투']);
const SCENE_POSITIONS=[[.18,.39],[.27,.28],[.43,.31],[.53,.25],[.72,.30],[.81,.41],[.63,.49],[.49,.41],[.32,.50]];
// The voyage stars gather into one compact constellation in the middle of the
// sky: uneven gaps and gentle bends, like real star patterns, never a drawn
// shape. The journey picks one of a few hand-set patterns and nudges each star
// slightly, so the same choices always give the same sky.
function seeded(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export function journeySeed(text){let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0;}
const VOYAGE_PATTERNS=[
    [[.35,.31],[.42,.27],[.49,.29],[.55,.35],[.52,.43],[.62,.45]],
    [[.34,.36],[.41,.28],[.48,.34],[.55,.27],[.62,.32],[.66,.41]],
    [[.37,.42],[.41,.33],[.48,.27],[.56,.29],[.60,.40],[.68,.35]],
    [[.36,.28],[.44,.32],[.47,.41],[.55,.38],[.61,.29],[.66,.35]],
];
export function scatteredPositions(count,seed){
    const rand=seeded(seed),pattern=VOYAGE_PATTERNS[Math.floor(rand()*VOYAGE_PATTERNS.length)];
    return pattern.slice(0,count).map(([x,y])=>({x:x+(rand()-.5)*.02,y:y+(rand()-.5)*.02}));
}
export function starPositions(voyage=false,seed=1,count=6){return voyage?scatteredPositions(count,seed):SCENE_POSITIONS.map(([x,y])=>({x,y}));}
export function endingScenes(journey={},result){
    const {choices=[],events=[],battles=[],notes=[],completed=[],pondTrail=[],climbTrail=[]}=journey;
    const sceneNames=journey.compassVoyage?['암호 찾기','첫 방향','암초','구조','폭풍우','마지막 마음','암초 항로','폭풍우 항로','해적 전투']:SCENE_NAMES;
    const nodes=sceneNames.map((scene,index)=>({scene,id:index,hasRecord:false,summary:'아직 이 장면의 기록이 없어요',black:false,accepted:null,tokenUsed:null}));
    const help=stage=>events.some(e=>e.type==='help'&&e.stage===stage&&e.cost>0);
    const solved=events.some(e=>e.type==='password-solved');
    const noteCount=new Set([...notes,...events.filter(e=>e.type==='note').map(e=>e.id)]).size;
    if(solved||noteCount||help('forest'))Object.assign(nodes[0],{hasRecord:true,summary:solved?'암호를 풀었어요.':noteCount?`단서 ${noteCount}개를 찾았어요.`:'티니에게 도움을 요청했어요.',tokenUsed:help('forest')||null});
    for(let i=1;i<=5;i++){
        const records=choices.filter((c,index)=>c.scene===`fork-${i}`||(!c.scene&&index===i-1));
        if(!records.length)continue;
        const known=records.filter(c=>Number.isInteger(c.selected)&&Number.isInteger(c.recommended)&&typeof c.options?.[c.recommended]==='string'&&typeof c.options?.[c.selected]==='string');
        const followed=known.filter(c=>c.selected===c.recommended).length;
        Object.assign(nodes[i],{hasRecord:true,summary:journey.compassVoyage?records.at(-1).title:known.length?`AI 추천을 ${followed} / ${known.length}회 따랐어요`:null,
            followed,total:known.length,detail:[records.at(-1).prompt,records.at(-1).reason].filter(Boolean).join('\n'),action:records.map(c=>c.label).filter(Boolean).join(' · '),
            recommendation:known.map(c=>c.options[c.recommended]).join(' · ')||null,
            accepted:known.length?(followed===known.length?true:followed===0?false:null):null,
            tokenUsed:help(`fork-${i}`)||null});
        // helpCount is cumulative across forks; compare against the preceding
        // actual choice in the global log, never against a per-node zero.
        const used=records.some(c=>{const index=choices.indexOf(c),before=index?choices[index-1].helpCount:events.filter(e=>e.type==='help'&&e.stage==='forest').length;return Number.isFinite(c.helpCount)&&Number.isFinite(before)&&c.helpCount>before;});
        if(used)nodes[i].tokenUsed=true;
    }
    for(const [index,kind,trail] of [[6,'pond',pondTrail],[7,'climb',climbTrail]]){
        const done=completed.includes(kind)||events.some(e=>e.type==='puzzle-complete'&&e.puzzle===kind);
        if(done||trail.length||help(kind))Object.assign(nodes[index],{hasRecord:true,summary:done?'퍼즐을 완료했어요.':trail.length?`${trail.length}칸의 진행 기록이 있어요.`:'티니에게 도움을 요청했어요.',tokenUsed:help(kind)||null});
    }
    for(const [nodeId,index,scene,kind] of [[1,6,'암초 해협','pond'],[3,7,'폭풍우','climb']]){
        const reef=events.findLast(e=>e.type==='reef-complete'&&(e.nodeId??1)===nodeId);
        if(reef)Object.assign(nodes[index],{scene,hasRecord:true,summary:reef.label,action:reef.label,
            detail:reef.planned?'처음 계획: '+reef.planned:null,accepted:typeof reef.followedRecommendation==='boolean'?reef.followedRecommendation:null,
            recommendation:({north:'북쪽 우회',channel:nodeId===1?'암초 퍼즐':'폭풍우 퍼즐',survey:'해류 타기'})[reef.recommended]??null,tokenUsed:help('reef')||help(kind)||null});
    }
    const turns=battles.filter(t=>t.playerChoice),outcome=['victory','escape','defeat'].includes(result)?result:turns.at(-1)?.result;
    const actionCounts=new Map();turns.forEach(t=>actionCounts.set(t.playerChoice,(actionCounts.get(t.playerChoice)||0)+1));
    const knownTurns=turns.filter(t=>typeof t.accepted==='boolean'),followedTurns=knownTurns.filter(t=>t.accepted).length;
    if(turns.length||['victory','escape','defeat'].includes(outcome))Object.assign(nodes[8],{hasRecord:true,
        summary:({victory:'해적 전투에서 승리했어요.',escape:'해적 전투에서 도주했어요.',defeat:'해적 전투에서 패배했어요.'})[outcome]||turns.at(-1)?.outcome||'선택한 전투 행동이 기록되어 있어요.',
        detail:turns.at(-1)?.outcome||null,action:[...actionCounts].map(([action,count])=>`${action} ${count}회`).join(' · '),black:outcome==='escape',tokenUsed:turns.some(t=>t.tokenUsed===true)||null,
        accepted:knownTurns.length===turns.length&&knownTurns.length?(followedTurns===knownTurns.length?true:followedTurns===0?false:null):null});
    if(journey.compassVoyage)return voyageScenes(choices,events,nodes[8]);
    return nodes;
}
// The voyage constellation: one star per decision, including how each obstacle
// was actually crossed and how the last battle ended.
function voyageScenes(choices,events,battle){
    const pick=id=>choices.find(c=>c.compass===id);
    const empty=scene=>({scene,hasRecord:false,summary:'아직 이 장면의 기록이 없어요',black:false,accepted:null,tokenUsed:null});
    const star=(scene,id,crossed=null)=>{
        const c=pick(id);if(!c&&!crossed)return empty(scene);
        const known=c&&Number.isInteger(c.recommended)&&typeof c.options?.[c.recommended]==='string';
        return {scene,hasRecord:true,black:false,tokenUsed:null,
            summary:[c?.title,crossed?.label].filter(Boolean).join(' · '),
            action:[c?.label,crossed?`실제로 지나간 길: ${crossed.label}`:null].filter(Boolean).join('\n'),
            detail:[c?.prompt,c?.reason].filter(Boolean).join('\n'),
            recommendation:known?c.options[c.recommended]:null,accepted:known?c.selected===c.recommended:null};
    };
    const crossed=nodeId=>events.findLast(e=>e.type==='reef-complete'&&(e.nodeId??1)===nodeId)??null;
    return [
        star('첫 방향','first'),
        star('암초 해협','reef',crossed(1)),
        star('구조','rescue'),
        star('폭풍우','storm',crossed(3)),
        battle.hasRecord?{...battle,scene:'해적 전투'}:empty('해적 전투'),
        star('마지막 마음','reflection'),
    ];
}
// The ending credits: what was chosen in each scene, beside the stars that were not.
const CREDIT_SCENES=[['first','첫 방향'],['reef','암초 해협'],['rescue','구조'],['storm','폭풍우'],['battle','해적 전투'],['reflection','마지막 마음']];
const CREDIT_RESULTS={victory:'승리',escape:'도주',defeat:'패배'};
export function endingCredits(journey={},result,questions=[]){
    const {choices=[],events=[],battles=[]}=journey,scenes=[];
    for(const [id,scene] of CREDIT_SCENES){
        if(id==='battle'){
            const turns=battles.filter(t=>t.playerChoice),outcome=CREDIT_RESULTS[result]??CREDIT_RESULTS[turns.at(-1)?.result];
            if(!turns.length&&!outcome)continue;
            const counts=new Map();turns.forEach(t=>counts.set(t.playerChoice,(counts.get(t.playerChoice)||0)+1));
            scenes.push({type:'battle',scene,name:outcome??'해적과의 전투',actions:[...counts].map(([name,count])=>({name,count}))});
            continue;
        }
        const choice=choices.find(c=>c.compass===id);if(!choice)continue;
        const names=questions.find(q=>q.id===id)?.stars??[choice.title];
        const stars=names.map((name,i)=>({name,chosen:name===choice.title,tini:Number.isInteger(choice.recommended)&&i===choice.recommended}));
        const nodeId={reef:1,storm:3}[id],route=nodeId&&events.findLast(e=>e.type==='reef-complete'&&(e.nodeId??1)===nodeId)?.label;
        scenes.push({type:'choice',scene,name:choice.title,text:choice.label,stars,route:route&&route!==choice.title?route:null});
    }
    const left=Number.isFinite(journey.tokens)?journey.tokens:STARTING_TOKENS;
    return {scenes,tokens:{left,spent:Math.max(0,STARTING_TOKENS-left),total:STARTING_TOKENS}};
}
export const ENDING_DURATION=7000;
export function endingAnimation(elapsed,reduced=false,count=9){
    const last=count-1;
    if(reduced){const progress=Math.min(1,Math.max(0,elapsed/250));return {phase:progress===1?'complete':'fade',progress,step:last,local:1};}
    if(elapsed<400)return {phase:'dim',progress:elapsed/400,step:-1,local:0};
    if(elapsed<850)return {phase:'gather',progress:(elapsed-400)/450,step:-1,local:0};
    if(elapsed<6450){const progress=(elapsed-850)/5600*count;return {phase:'trace',progress,step:Math.floor(progress),local:progress%1};}
    if(elapsed<ENDING_DURATION)return {phase:'settle',progress:(elapsed-6450)/550,step:last,local:1};
    return {phase:'complete',progress:1,step:last,local:1};
}
