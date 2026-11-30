import test from 'node:test';
import assert from 'node:assert/strict';
import {SURVEY_NOTES,noteTime,RHYTHM_WINDOW,RHYTHM_EARLY_IGNORE,createSurveyRhythm,advanceSurveyRhythm,pressSurveyNote,restoreSurveyRhythm,playSurveyBeep,syncSurveyBeat} from './reef-rhythm.js';
function tick(rhythm,seconds,step=1/60){let cleared=false;while(seconds>1e-9){const dt=Math.min(step,seconds);cleared=advanceSurveyRhythm(rhythm,dt)||cleared;seconds-=dt;}return cleared;}
test('five timed notes reveal five sections and clear only after 0.8 seconds',()=>{
    assert.deepEqual(SURVEY_NOTES,['up','right','down','right','up']);
    for(const fps of [30,60,144]){
        const r=createSurveyRhythm();
        SURVEY_NOTES.forEach((key,i)=>{
            tick(r,noteTime(i)-r.elapsed,1/fps);assert.equal(pressSurveyNote(r,key),'hit');assert.equal(r.hits,i+1);
        });
        assert.equal(r.status,'clear');assert.equal(pressSurveyNote(r,'left'),null);
        assert.equal(tick(r,.79,1/fps),false);assert.equal(tick(r,.01,1/fps),true);assert.equal(r.reveal,5);
    }
});
test('early input, wrong directions and missed notes restart after one second without a game over',()=>{
    for(const failure of ['early','wrong','late']){
        const r=createSurveyRhythm();
        if(failure==='early'){r.elapsed=noteTime(0)-RHYTHM_WINDOW-.05;assert.equal(pressSurveyNote(r,'up'),'miss');r.elapsed=0;}
        if(failure==='wrong'){tick(r,noteTime(0));assert.equal(pressSurveyNote(r,'left'),'miss');}
        if(failure==='late')tick(r,noteTime(0)+RHYTHM_WINDOW+.001);
        assert.equal(r.status,'retry');assert.equal(pressSurveyNote(r,'up'),null);
        tick(r,.99);assert.equal(r.status,'retry');tick(r,.01);assert.equal(r.status,'playing');
        assert.equal(r.hits,0);assert.equal(r.elapsed,0);assert.equal(r.attempt,2);
    }
});
test('timing window edges, saved progress and malformed rhythm saves are handled safely',()=>{
    for(const delta of [-RHYTHM_WINDOW,RHYTHM_WINDOW]){
        const r=createSurveyRhythm();r.elapsed=noteTime(0)+delta;assert.equal(pressSurveyNote(r,'up'),'hit');
        const copy=restoreSurveyRhythm(JSON.parse(JSON.stringify(r)));assert.deepEqual(copy,r);
        tick(copy,noteTime(1)-copy.elapsed);assert.equal(pressSurveyNote(copy,'right'),'hit');
    }
    for(const bad of [null,{}, {status:'clear',hits:0,elapsed:0,wait:0}, {status:'playing',hits:99,elapsed:0,wait:0}])assert.deepEqual(restoreSurveyRhythm(bad),createSurveyRhythm());
});
test('success beep uses a short oscillator envelope and respects mute',()=>{
    const original=globalThis.AudioContext,calls=[];
    globalThis.AudioContext=class {
        constructor(){this.state='running';this.currentTime=5;this.destination={};}
        createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(t){calls.push(['start',t]);},stop(t){calls.push(['stop',t]);}};}
        createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
    };
    try{
        playSurveyBeep({muted:true,volume:.5});assert.equal(calls.length,0);
        playSurveyBeep({muted:false,volume:.5});assert.deepEqual(calls,[['start',5],['stop',5.12]]);
    }finally{globalThis.AudioContext=original;}
});

test('stray taps well before a note are ignored; the beat has a syncopated pickup',()=>{
    const r=createSurveyRhythm();
    assert.equal(pressSurveyNote(r,'up'),'early');assert.equal(r.status,'playing');assert.equal(r.hits,0);
    r.elapsed=noteTime(0)-RHYTHM_EARLY_IGNORE-.01;assert.equal(pressSurveyNote(r,'left'),'early');assert.equal(r.status,'playing');
    // Notes 4 and 5 are half a beat apart, the others a full beat.
    const gaps=SURVEY_NOTES.slice(1).map((_,i)=>+(noteTime(i+1)-noteTime(i)).toFixed(3));
    assert.deepEqual(gaps,[.75,.75,.375,.375]);
    assert.ok(noteTime(4)<7);
});
test('hits are graded by timing and build a combo that a miss resets',()=>{
    const r=createSurveyRhythm();
    r.elapsed=noteTime(0)+.02;pressSurveyNote(r,'up');assert.equal(r.grade,'perfect');assert.equal(r.combo,1);
    r.elapsed=noteTime(1)-.1;pressSurveyNote(r,'right');assert.equal(r.grade,'great');assert.equal(r.combo,2);
    r.elapsed=noteTime(2)+.16;pressSurveyNote(r,'down');assert.equal(r.grade,'good');assert.equal(r.combo,3);
    r.elapsed=noteTime(3);assert.equal(pressSurveyNote(r,'up'),'miss');assert.equal(r.combo,0);assert.equal(r.grade,null);
    const saved=createSurveyRhythm();saved.elapsed=noteTime(0);pressSurveyNote(saved,'up');
    assert.deepEqual(restoreSurveyRhythm(JSON.parse(JSON.stringify(saved))),saved);
});
test('the conductor counts in, keeps the beat, and cues a miss and a clear once each',()=>{
    const original=globalThis.AudioContext;let tones=0;
    globalThis.AudioContext=class {
        constructor(){this.state='running';this.currentTime=0;this.destination={};}
        createOscillator(){tones++;return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(){},stop(){}};}
        createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}};}
    };
    try{
        const r=createSurveyRhythm(),settings={volume:.5,muted:false},cues=[];
        for(let t=0;t<noteTime(0)+.05;t+=1/60){r.elapsed=t;const cue=syncSurveyBeat(r,settings);if(cue)cues.push(cue);}
        assert.deepEqual(cues.filter(c=>c==='count').length,3);assert.ok(cues.includes('beat'));
        r.status='retry';assert.equal(syncSurveyBeat(r,settings),'miss');assert.equal(syncSurveyBeat(r,settings),null);
        const muted=createSurveyRhythm(),before=tones;muted.elapsed=noteTime(0);syncSurveyBeat(muted,{volume:.5,muted:true});
        assert.equal(tones,before);
    }finally{globalThis.AudioContext=original;}
});
