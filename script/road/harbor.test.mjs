import test from 'node:test';
import assert from 'node:assert/strict';
import { NOTES, PASSWORD } from './content.js';
import { freshState, restoreState } from './model.js';
import { discoverNote } from './forest.js';
import { harborNotes, HARBOR_CRATES, HARBOR_CONTAINERS, isHarborContainer, HARBOR_SIZE, harborCanWalk, harborTargets, nearbyHarborTarget, canUseHarborTarget, changeHarborRoom, unlockHarborChest } from './harbor-layout.js';

test('four clues occupy distinct random crates with two on the dock and two on the ship; reload preserves slots',()=>{
    const state=freshState(),HARBOR_NOTES=harborNotes(state);
    assert.deepEqual(HARBOR_NOTES.map(n=>n.text),NOTES.map(n=>n.text));
    assert.deepEqual(HARBOR_NOTES.map(n=>n.id),['leaf','moon','rain','star']);
    assert.ok(HARBOR_NOTES.every(n=>n.room==='deck'));
    assert.equal(new Set(state.harborNoteCrates).size,4);
    assert.equal(state.harborNoteCrates.filter(i=>i<11).length,2);
    assert.ok(HARBOR_NOTES.some(n=>n.crateId==='barrel-2'));
    assert.equal(HARBOR_NOTES.filter(n=>['crate-11','crate-12'].includes(n.crateId)).length,1);
    assert.deepEqual(harborNotes(restoreState(JSON.stringify(state))),HARBOR_NOTES);
    assert.equal(freshState().harborNoteCrates.length,4);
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
        for(const t of harborTargets(room).filter(t=>!isHarborContainer(t)))assert.ok(found.has(t.id),room+': unreachable '+t.id);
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

test('unread crates need proximity; discovered notes can be reopened from afar',()=>{
    const s=freshState();s.player={x:340,y:483};
    const note=harborNotes(s).find(note=>note.crateId==='barrel-2');
    const crate=HARBOR_CONTAINERS.find(c=>c.id==='barrel-2');
    assert.equal(canUseHarborTarget(s,crate),false);
    s.player={x:1435,y:580};assert.equal(canUseHarborTarget(s,crate),true);
    s.player={x:340,y:483};
    discoverNote(s,note);assert.equal(canUseHarborTarget(s,crate),true);
    assert.equal(canUseHarborTarget(s,{id:'chest'}),false);
});

test('empty barrels persist and old ship clues migrate without losing discovered notes',()=>{
    const s=freshState();s.harborNoteCrates=[0,1,11,12];s.notes=['star'];
    const notes=harborNotes(s);
    assert.equal(notes.find(n=>n.id==='star').crateId,'barrel-2');
    assert.deepEqual(s.notes,['star']);
    s.emptyHarborCrates=['barrel-0'];
    const restored=restoreState(JSON.stringify(s));
    assert.deepEqual(restored.emptyHarborCrates,['barrel-0']);
    restored.player={x:1400,y:700};
    assert.ok(canUseHarborTarget(restored,HARBOR_CONTAINERS.find(c=>c.id==='barrel-0')));
});

test('discovering a note records it immediately and only once',()=>{
    const state=freshState(),[note]=harborNotes(state);
    assert.deepEqual(state.notes,[]);
    discoverNote(state,note);discoverNote(state,note);
    assert.deepEqual(state.notes,[note.id]);
    assert.equal(state.events.filter(e=>e.type==='note').length,1);
    assert.deepEqual(harborNotes(state).find(n=>n.id===note.id),note);
});

test('inspected empty crates persist and can be checked remotely; a new journey clears them',()=>{
    const s=freshState(),notes=harborNotes(s);
    const empty=HARBOR_CRATES.find(c=>!notes.some(n=>n.crateId===c.id));
    s.emptyHarborCrates=[empty.id];
    const restored=restoreState(JSON.stringify(s));
    assert.deepEqual(restored.emptyHarborCrates,[empty.id]);
    restored.player={x:1500,y:700};
    assert.equal(canUseHarborTarget(restored,empty),true);
    assert.deepEqual(freshState().emptyHarborCrates??[],[]);
    s.emptyHarborCrates.push(notes[0].crateId,'invalid-crate');
    assert.deepEqual(restoreState(JSON.stringify(s)).emptyHarborCrates,[empty.id]);
});
