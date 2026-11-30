import test from 'node:test';
import assert from 'node:assert/strict';
import {SURVEY_NOTES,noteTime,RHYTHM_WINDOW,createSurveyRhythm,advanceSurveyRhythm,pressSurveyNote,restoreSurveyRhythm,playSurveyBeep} from './reef-rhythm.js';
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
        if(failure==='early')assert.equal(pressSurveyNote(r,'up'),'miss');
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
