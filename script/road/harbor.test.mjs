import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTES, PASSWORD } from './content.js';
import { freshState, restoreState } from './model.js';
import { discoverNote } from './forest.js';
import { HARBOR_NOTES, HARBOR_SIZE, harborCanWalk, harborTargets, nearbyHarborTarget, canUseHarborTarget, changeHarborRoom, unlockHarborChest, harborObstacles } from './harbor-layout.js';

test('all four original clue texts and password are retained with 2/1/1 placement',()=>{
    assert.deepEqual(HARBOR_NOTES.map(n=>n.text),NOTES.map(n=>n.text));
    assert.deepEqual(HARBOR_NOTES.map(n=>n.id),['leaf','moon','rain','star']);
    assert.deepEqual(HARBOR_NOTES.map(n=>n.room),['deck','deck','deck','cabin']);
    assert.equal(PASSWORD,'3142');
});

test('walkable routes connect spawn, all notes, chest, and both stair landings',()=>{
    for(const [room,start] of [['deck',[340,483]],['cabin',[500,570]]]){
        const [w,h]=HARBOR_SIZE[room],queue=[start],seen=new Set([start.join(',')]),found=new Set();
        assert.ok(harborCanWalk(...start,room));
        for(let i=0;i<queue.length;i++){
            const [x,y]=queue[i],target=nearbyHarborTarget({x,y},room);if(target)found.add(target.id);
            for(const [dx,dy] of [[8,0],[-8,0],[0,8],[0,-8]]){
                const nx=x+dx,ny=y+dy,key=nx+','+ny;
                if(nx<0||ny<0||nx>w||ny>h||seen.has(key))continue;
                seen.add(key);
                if(harborCanWalk(nx,ny,room)&&harborCanWalk(x+dx/2,y+dy/2,room))queue.push([nx,ny]);
            }
        }
        for(const t of harborTargets(room))assert.ok(found.has(t.id),room+': unreachable '+t.id);
    }
});

test('water, cargo and furniture block walking',()=>{
    for(const [x,y,room] of [[900,200,'deck'],[90,260,'deck'],[1350,710,'deck'],[220,680,'cabin'],[660,760,'cabin']])assert.equal(harborCanWalk(x,y,room),false);
});

test('room changes keep collected notes; restoring a cabin save keeps the location',()=>{
    const s=freshState();discoverNote(s,NOTES[0]);changeHarborRoom(s);
    assert.equal(s.harborRoom,'cabin');assert.ok(harborCanWalk(s.player.x,s.player.y,s.harborRoom));
    s.player={x:500,y:1250};
    const restored=restoreState(JSON.stringify(s));
    assert.equal(restored.harborRoom,'cabin');assert.deepEqual(restored.player,s.player);assert.deepEqual(restored.notes,['leaf']);
    changeHarborRoom(restored);assert.ok(harborCanWalk(restored.player.x,restored.player.y,'deck'));
});

test('old forest saves migrate without losing notes, tokens or events',()=>{
    const s=freshState();delete s.harborVersion;delete s.harborRoom;
    s.tokens=19;s.notes=['rain'];s.events=[{type:'note',id:'rain'}];s.player={x:945,y:455};
    const restored=restoreState(JSON.stringify(s));
    assert.equal(restored.harborRoom,'deck');assert.equal(restored.tokens,19);assert.deepEqual(restored.notes,['rain']);
    assert.ok(harborCanWalk(restored.player.x,restored.player.y));
});

test('wrong password leaves chest closed; success persists and only records once',()=>{
    const s=freshState();assert.equal(unlockHarborChest(s,'0000'),false);assert.equal(s.chestOpened,false);
    assert.equal(unlockHarborChest(s,'3142'),true);unlockHarborChest(s,'3142');
    assert.equal(s.events.filter(e=>e.type==='password-solved').length,1);
    assert.equal(restoreState(JSON.stringify(s)).chestOpened,true);
    assert.equal(freshState().chestOpened,false);
});

test('chest is interactive from every accessible side, including the upper deck approach',()=>{
    for(const player of [{x:1352,y:660},{x:1270,y:725},{x:1435,y:725},{x:1352,y:803}]){
        assert.ok(harborCanWalk(player.x,player.y,'deck'));
        assert.equal(nearbyHarborTarget(player,'deck')?.id,'chest');
    }
    assert.notEqual(nearbyHarborTarget({x:1200,y:520},'deck')?.id,'chest');
});

test('found notes can be reread from afar; unread notes and the chest still need a visit',()=>{
    const s=freshState(),[leaf,moon]=HARBOR_NOTES;s.harborRoom='deck';s.player={x:1352,y:600};
    assert.equal(canUseHarborTarget(s,leaf),false);
    s.player={x:leaf.x,y:leaf.y};assert.equal(canUseHarborTarget(s,leaf),true);
    discoverNote(s,leaf);s.player={x:1352,y:600};
    assert.equal(canUseHarborTarget(s,leaf),true);
    assert.equal(canUseHarborTarget(s,moon),false);
    assert.equal(canUseHarborTarget(s,{id:'chest'}),false);
});

test('unread notes peek out from behind a prop; found notes are drawn in front of it',()=>{
    for(const note of HARBOR_NOTES){
        const [x,y,w,h]=note.paper;
        const covers=harborObstacles(note.room).filter(([a,b,bw,bh])=>x<a+bw&&x+w>a&&y<b+bh&&y+h>b);
        assert.ok(covers.length,note.id+' paper is not tucked behind anything');
        assert.ok(covers.every(([a,b,bw,bh])=>!(x>=a&&x+w<=a+bw&&y>=b&&y+h<=b+bh)),note.id+' paper is fully hidden');
        assert.ok(note.foundDepth>note.depth+1,note.id+' found paper stays behind its prop');
    }
});
