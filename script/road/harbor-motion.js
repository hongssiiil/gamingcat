import { harborCanWalk, HARBOR_SIZE } from './harbor-layout.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function clearHarborSegment(a,b,room){
    const steps=Math.ceil(distance(a,b)/4);
    for(let i=0;i<=steps;i++){
        const t=steps?i/steps:0;
        if(!harborCanWalk(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t,room))return false;
    }
    return true;
}
export function harborApproach(player,target,room){
    const [x,y,w,h]=target.interactionBox||[target.x,target.y,0,0],candidates=[];
    for(let offset=20;offset<=52;offset+=8)for(let i=0;i<=10;i++){
        const t=i/10;
        for(const p of [{x:x+t*w,y:y-offset},{x:x+t*w,y:y+h+offset},{x:x-offset,y:y+t*h},{x:x+w+offset,y:y+t*h}])
            if(harborCanWalk(p.x,p.y,room))candidates.push(p);
    }
    return candidates.sort((a,b)=>distance(player,a)-distance(player,b))[0]||null;
}

// Route through floor cells, checking every edge so corners cannot cut props.
export function harborPath(start,end,room){
    if(!harborCanWalk(end.x,end.y,room))return [];
    if(clearHarborSegment(start,end,room))return [{...end}];
    const step=16,[width,height]=HARBOR_SIZE[room],cols=Math.ceil(width/step),rows=Math.ceil(height/step);
    const point=id=>({x:id%cols*step,y:Math.floor(id/cols)*step});
    const valid=new Map();
    const walk=id=>{
        if(!valid.has(id)){const p=point(id);valid.set(id,harborCanWalk(p.x,p.y,room));}
        return valid.get(id);
    };
    function anchor(p){
        const candidates=[];
        for(let y=Math.round(p.y/step)-2;y<=Math.round(p.y/step)+2;y++)for(let x=Math.round(p.x/step)-2;x<=Math.round(p.x/step)+2;x++){
            if(x<0||y<0||x>=cols||y>=rows)continue;
            const id=y*cols+x;
            if(walk(id)&&clearHarborSegment(p,point(id),room))candidates.push(id);
        }
        return candidates.sort((a,b)=>distance(p,point(a))-distance(p,point(b)))[0];
    }
    const from=anchor(start),to=anchor(end);
    if(from===undefined||to===undefined)return [];
    const queue=[from],parents=new Map([[from,null]]);
    for(let i=0;i<queue.length&&!parents.has(to);i++){
        const id=queue[i],p=point(id);
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
            const x=id%cols+dx,y=Math.floor(id/cols)+dy,next=y*cols+x;
            if(x<0||y<0||x>=cols||y>=rows||parents.has(next)||!walk(next))continue;
            if(!clearHarborSegment(p,point(next),room))continue;
            parents.set(next,id);queue.push(next);
        }
    }
    if(!parents.has(to))return [];
    const path=[{...end}];
    for(let id=to;id!==null;id=parents.get(id))path.unshift(point(id));
    const result=[];let current=start,index=0;
    while(index<path.length){
        let far=index;
        while(far+1<path.length&&clearHarborSegment(current,path[far+1],room))far++;
        result.push(path[far]);current=path[far];index=far+1;
    }
    return result;
}

export function createHarborFollower(player){
    return {x:player.x,y:player.y,trail:[{...player}],dx:0,dy:0};
}
export function followHarborPlayer(cat,player,dx,dy,dt){
    const before={x:cat.x,y:cat.y};
    cat.dx=cat.dy=0;
    if(Math.hypot(dx,dy)<.001)return;
    // On a reversal, wait for the player to pass instead of leading the way.
    if(distance(cat,player)<18)cat.trail=[{x:cat.x,y:cat.y}];
    cat.trail.push({...player});
    if((cat.x-player.x)*dx+(cat.y-player.y)*dy>0)return;
    let length=0;
    for(let i=1;i<cat.trail.length;i++)length+=distance(cat.trail[i-1],cat.trail[i]);
    let budget=Math.min(Math.max(0,length-48),280*dt);
    while(budget>0&&cat.trail.length>1){
        const next=cat.trail[1],d=distance(cat,next),move=Math.min(d,budget);
        if(d>0){cat.x+=(next.x-cat.x)*move/d;cat.y+=(next.y-cat.y)*move/d;}
        budget-=move;
        if(move>=d)cat.trail.shift();
        else cat.trail[0]={x:cat.x,y:cat.y};
    }
    cat.dx=cat.x-before.x;cat.dy=cat.y-before.y;
}
