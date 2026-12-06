// Compass choice sounds: a ratchet click while braking, a soft chime as the
// needle passes a star, and a short rising chord when it settles on one.
// Everything is synthesised, follows the effects volume and mute, and never throws.
import { audioContext } from '../audio-out.js';
let audio;
function context(settings){
    if(!settings||settings.muted||settings.volume<=0)return null;
    // The game's one shared output, woken by the first tap (see audio-out.js).
    audio=audioContext();if(!audio)return null;
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return audio;
}
// Scales every level here: the settle chord sits a little above the harbor's recorded
// sounds (about 0.19 RMS at full effects volume, the harbor's about 0.13); passing a
// star and the brake tick stay a step quieter because they repeat.
const LOUDNESS=7.2;
// Soft sine tones with a gentle attack, so nothing clicks or rings sharply.
function tone(ctx,settings,{freq,to=freq,type='sine',start=0,length=.06,level=.05,attack=.01}){
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime+start;
    oscillator.type=type;oscillator.frequency.setValueAtTime(freq,now);
    if(to!==freq)oscillator.frequency.exponentialRampToValueAtTime(to,now+length*.7);
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(level*LOUDNESS*settings.volume,now+attack);gain.gain.exponentialRampToValueAtTime(.0005,now+length);
    oscillator.connect(gain);gain.connect(ctx.destination);oscillator.start(now);oscillator.stop(now+length+.03);
    oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
}
// One low, calm note per star position (left, top, right): G4, A4, C5.
const STAR_NOTES=[392,440,523.25];
export function playCompassSound(kind,settings,index=0){
    try{
        const ctx=context(settings);if(!ctx)return;
        const note=STAR_NOTES[index]??STAR_NOTES[0];
        // Braking: a faint, low wooden tick.
        if(kind==='notch')tone(ctx,settings,{freq:620,to:520,length:.035,level:.02,attack:.003});
        // Passing a star: a quiet bell-like note.
        else if(kind==='pass')tone(ctx,settings,{freq:note,length:.22,level:.05,attack:.012});
        // Settling on a star: a slow, soft chord on its note (root, third, fifth).
        else if(kind==='lock')[1,1.25,1.5].forEach((ratio,n)=>tone(ctx,settings,{freq:note*ratio,start:n*.07,length:.7-n*.08,level:.045,attack:.03}));
    }catch{/* Sound must never block a choice. */}
}
