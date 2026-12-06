import { playWrong } from './feedback-sound.js';
import { audioContext } from '../audio-out.js';
// Seven notes per round. Each new round draws its own random directions; this
// fixed phrase is only the fallback for saves made before notes were random.
export const SURVEY_NOTES=['up','right','down','left','up','up','right'];
export const SURVEY_STEPS=SURVEY_NOTES.length;
export const NOTE_SYMBOLS={up:'↑',right:'→',down:'↓',left:'←'};
const DIRECTIONS=Object.keys(NOTE_SYMBOLS);
// Random directions with no three of the same in a row and at least three kinds.
export function randomSurveyNotes(random=Math.random){
    for(;;){
        const notes=[];
        while(notes.length<SURVEY_STEPS){
            const next=DIRECTIONS[Math.floor(random()*DIRECTIONS.length)%DIRECTIONS.length];
            if(notes.length>=2&&notes.at(-1)===next&&notes.at(-2)===next)continue;
            notes.push(next);
        }
        if(new Set(notes).size>=3)return notes;
    }
}
const validNotes=notes=>Array.isArray(notes)&&notes.length===SURVEY_STEPS&&notes.every(n=>DIRECTIONS.includes(n));
export const surveyNotes=rhythm=>validNotes(rhythm?.notes)?rhythm.notes:SURVEY_NOTES;
export const RHYTHM_LEAD_IN=2.6;
export const RHYTHM_INTERVAL=.75;
export const RHYTHM_WINDOW=.18;
// Presses this far before the next note are stray taps and are ignored,
// as in most rhythm games; nearer than this, a press must be on time.
export const RHYTHM_EARLY_IGNORE=.4;
// Notes sit on a beat grid (in beats after the first note). Off-beat pickups on
// 1.5 and 3.5 give the phrase a real rhythm instead of an even metronome.
export const SURVEY_BEATS=[0,1,1.5,2,3,3.5,4];
export const noteTime=index=>RHYTHM_LEAD_IN+(SURVEY_BEATS[index]??SURVEY_BEATS.at(-1)+index-SURVEY_BEATS.length+1)*RHYTHM_INTERVAL;
// Timing grades, by distance from the note in seconds.
export const RHYTHM_GRADES=[['perfect',.06],['great',.12],['good',RHYTHM_WINDOW]];
export const createSurveyRhythm=(notes=randomSurveyNotes())=>({elapsed:0,hits:0,reveal:0,status:'playing',wait:0,flash:0,attempt:1,combo:0,grade:null,notes:[...notes]});

function miss(rhythm){rhythm.status='retry';rhythm.wait=1;rhythm.flash=0;rhythm.combo=0;rhythm.grade=null;return 'miss';}
export function pressSurveyNote(rhythm,direction){
    if(!rhythm||rhythm.status!=='playing'||!Object.hasOwn(NOTE_SYMBOLS,direction))return null;
    const delta=rhythm.elapsed-noteTime(rhythm.hits);
    if(delta<-RHYTHM_EARLY_IGNORE-1e-9)return 'early';
    if(direction!==surveyNotes(rhythm)[rhythm.hits]||Math.abs(delta)>RHYTHM_WINDOW+1e-9)return miss(rhythm);
    rhythm.grade=RHYTHM_GRADES.find(([,limit])=>Math.abs(delta)<=limit+1e-9)[0];
    rhythm.hits++;rhythm.combo=(rhythm.combo??0)+1;rhythm.flash=.3;
    if(rhythm.hits===SURVEY_STEPS){rhythm.status='clear';rhythm.wait=.8;}
    return 'hit';
}
export function advanceSurveyRhythm(rhythm,dt){
    if(!rhythm||!Number.isFinite(dt)||dt<=0)return false;
    dt=Math.min(dt,.05);rhythm.flash=Math.max(0,rhythm.flash-dt);
    const target=rhythm.status==='retry'?0:rhythm.hits;
    rhythm.reveal+=(target-rhythm.reveal)*(1-Math.exp(-12*dt));
    if(rhythm.status==='clear'){
        rhythm.wait=Math.max(0,rhythm.wait-dt);
        if(rhythm.wait<1e-9){rhythm.reveal=SURVEY_STEPS;return true;}
    }else if(rhythm.status==='retry'){
        rhythm.wait=Math.max(0,rhythm.wait-dt);
        // A retry replays the same notes, so the pattern can be learned.
        if(rhythm.wait<1e-9){const attempt=rhythm.attempt+1;Object.assign(rhythm,createSurveyRhythm(surveyNotes(rhythm)),{attempt});}
    }else{
        rhythm.elapsed+=dt;
        if(rhythm.elapsed>noteTime(rhythm.hits)+RHYTHM_WINDOW)miss(rhythm);
    }
    return false;
}
export function restoreSurveyRhythm(value){
    if(!value||!['playing','retry','clear'].includes(value.status)||
        !Number.isInteger(value.hits)||value.hits<0||value.hits>SURVEY_STEPS||
        !Number.isFinite(value.elapsed)||value.elapsed<0||value.elapsed>noteTime(SURVEY_STEPS-1)+1||
        !Number.isFinite(value.wait)||value.wait<0||value.wait>1||
        (value.status==='clear')!==(value.hits===SURVEY_STEPS)||
        (value.status==='playing'&&value.elapsed>noteTime(value.hits)+RHYTHM_WINDOW))return createSurveyRhythm();
    return {...value,reveal:Number.isFinite(value.reveal)?Math.max(0,Math.min(SURVEY_STEPS,value.reveal)):value.hits,
        flash:Number.isFinite(value.flash)?Math.max(0,Math.min(.3,value.flash)):0,
        attempt:Number.isInteger(value.attempt)&&value.attempt>0?value.attempt:1,
        combo:Number.isInteger(value.combo)&&value.combo>=0&&value.combo<=value.hits?value.combo:value.hits,
        grade:RHYTHM_GRADES.some(([name])=>name===value.grade)?value.grade:null,
        notes:[...surveyNotes(value)]};
}

// ---- Sound: a short count-in, a soft beat under the notes, a melody that
// each hit plays one note of, and small cues for a miss and a clear. All of it
// is synthesised, respects the effects volume and mute, and never blocks the game.
let beatAudio;
function audio(settings){
    if(settings.muted||settings.volume<=0)return null;
    // The game's one shared output, woken by the first tap (see audio-out.js).
    beatAudio=audioContext();if(!beatAudio)return null;
    if(beatAudio.state==='suspended')beatAudio.resume().catch(()=>{});
    return beatAudio;
}
// Scales every level here: 해류 타기 sits a little above the harbor's recorded
// sounds (about 0.2 RMS for a hit at full effects volume, the harbor's about 0.13).
const LOUDNESS=3.3;
function tone(ctx,settings,{freq,to=freq,type='sine',start=0,length=.12,level=.12}){
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime+start;
    oscillator.type=type;oscillator.frequency.setValueAtTime(freq,now);
    if(to!==freq)oscillator.frequency.exponentialRampToValueAtTime(to,now+length*.6);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level*LOUDNESS*settings.volume,now+.008);gain.gain.exponentialRampToValueAtTime(.001,now+length-.01);
    oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+length);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
// C major phrase: hitting all seven notes plays a little rising tune. It sits an
// octave low and holds its pitch (no bend at the end), so the top notes never squeak.
const MELODY=[261.63,293.66,329.63,392,440,523.25,587.33];
export function playSurveyBeep(settings={volume:.5,muted:false},step=0){
    try{
        const ctx=audio(settings);if(!ctx)return;
        const freq=MELODY[Math.max(0,Math.min(MELODY.length-1,step))];
        tone(ctx,settings,{freq,type:'triangle',length:.12,level:.18});
    }catch{/* Audio support must never block a successful note. */}
}
// A miss sounds the same "wrong" buzz as a wrong puzzle cell.
export function playSurveyMiss(settings={volume:.5,muted:false}){playWrong(settings);}
export function playSurveyClear(settings={volume:.5,muted:false}){
    try{
        const ctx=audio(settings);if(!ctx)return;
        [261.63,329.63,392,523.25].forEach((freq,i)=>tone(ctx,settings,{freq,type:'triangle',start:.05+i*.08,length:.3,level:.12}));
    }catch{}
}
// Call every frame while 해류 타기 is on screen. It plays the count-in and the
// beat as the rhythm clock passes each half beat, and the miss/clear cues
// when the round ends. Returns the cue it played, for tests.
const conductors=new WeakMap();
export function syncSurveyBeat(rhythm,settings={volume:.5,muted:false}){
    if(!rhythm)return null;
    let c=conductors.get(rhythm);
    if(!c||c.attempt!==rhythm.attempt){c={attempt:rhythm.attempt,next:-6,status:rhythm.status};conductors.set(rhythm,c);}
    let cue=null;
    if(c.status!==rhythm.status){
        if(rhythm.status==='retry'){cue='miss';playSurveyMiss(settings);}
        else if(rhythm.status==='clear'){cue='clear';playSurveyClear(settings);}
        c.status=rhythm.status;
    }
    if(rhythm.status!=='playing')return cue;
    const lastBeat=SURVEY_BEATS.at(-1)*2;
    while(c.next<=lastBeat&&rhythm.elapsed>=RHYTHM_LEAD_IN+c.next/2*RHYTHM_INTERVAL){
        const half=c.next++;
        // Skip half beats already long past (e.g. after a pause) instead of a burst.
        if(rhythm.elapsed-(RHYTHM_LEAD_IN+half/2*RHYTHM_INTERVAL)>.1)continue;
        try{
            const ctx=audio(settings);if(!ctx)continue;
            // Kept sparse so the melody notes stand out: three soft, low count-in beeps (the
            // last one a little higher), then one quiet low pulse per beat and nothing between beats.
            if(half<0){if(half%2===0){tone(ctx,settings,{freq:half===-2?523.25:392,type:'sine',length:.1,level:.1});cue??='count';}}
            else if(half%2===0){tone(ctx,settings,{freq:110,to:70,length:.12,level:.1});cue??='beat';}
        }catch{}
    }
    return cue;
}
