// Right / wrong feedback shared by 해류 타기 and the reef and storm puzzles, so a
// mistake always sounds the same. Synthesised, follows the effects volume and
// mute, and never throws.
import { audioContext } from '../audio-out.js';
let audio;
function context(settings){
    if(!settings||settings.muted||settings.volume<=0)return null;
    // The game's one shared output, woken by the first tap (see audio-out.js).
    audio=audioContext();if(!audio)return null;
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return audio;
}
// Scales every level here: the puzzle cues sit a little above the harbor's recorded
// sounds (about 0.2 RMS at full effects volume, the harbor's about 0.13).
const LOUDNESS=3.6;
function tone(ctx,settings,{freq,to=freq,type='triangle',start=0,length=.1,level=.1,attack=.008}){
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime+start;
    oscillator.type=type;oscillator.frequency.setValueAtTime(freq,now);
    if(to!==freq)oscillator.frequency.exponentialRampToValueAtTime(to,now+length*.7);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level*LOUDNESS*settings.volume,now+attack);
    gain.gain.exponentialRampToValueAtTime(.0005,now+length);
    oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+length+.02);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
const run=(settings,play)=>{try{const ctx=context(settings);if(ctx)play(ctx);}catch{/* Sound must never block play. */}};
// C major scale over one octave; the 16 cells of a puzzle climb one note every two cells.
const STEPS=[261.63,293.66,329.63,349.23,392,440,493.88,523.25];
// A correct puzzle cell: a soft, round note whose pitch rises calmly with the step (0–15).
export function playCorrect(settings,step=0){
    run(settings,ctx=>{
        const freq=STEPS[Math.max(0,Math.min(STEPS.length-1,Math.floor(step/2)))];
        tone(ctx,settings,{freq,type:'sine',length:.28,level:.14,attack:.012});
    });
}
// Wrong: two soft low notes stepping down, "dun-dun" (triangle, not a harsh buzz).
export function playWrong(settings){
    run(settings,ctx=>{
        tone(ctx,settings,{freq:233.08,to:220,length:.14,level:.15,attack:.012});
        tone(ctx,settings,{freq:174.61,to:164.81,start:.14,length:.24,level:.15,attack:.012});
    });
}
// The whole board solved: a slow, soft rising chord.
export function playComplete(settings){
    run(settings,ctx=>[261.63,329.63,392,523.25].forEach((freq,i)=>tone(ctx,settings,{freq,type:'sine',start:i*.11,length:.8-i*.1,level:.09,attack:.03})));
}
