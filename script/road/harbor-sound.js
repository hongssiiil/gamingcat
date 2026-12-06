// Harbor sound effects, played from the recorded files in /sounds: the wooden
// footstep (on the pier and on the ship alike), the note paper opening, an empty
// crate lid, and the treasure chest unlocking.
// Every sound follows the effects volume and mute, and none of it ever throws.
const FILES={
    step:['harbor-dock-step'],
    'note-open':['harbor-note-open'],
    'crate-empty':['harbor-crate-empty'],
    'chest-unlock':['harbor-chest-unlock'],
};
// Only the first part of the footstep file plays, leaving out the creak at its end.
const STEP_PORTION=.5;
const url=name=>new URL(`../../sounds/${name}.wav`,import.meta.url).href;
import { audioContext } from '../audio-out.js';
let audio;
function context(settings){
    if(!settings||settings.muted||settings.volume<=0)return null;
    // The game's one shared output, woken by the first tap (see audio-out.js).
    audio=audioContext();if(!audio)return null;
    if(audio.state==='suspended')audio.resume().catch(()=>{});
    return audio;
}
// The files are fetched once, up front, so the first step is not late.
const bytes=new Map(),buffers=new Map();
function fetchFile(name){
    if(!bytes.has(name))bytes.set(name,typeof fetch==='function'?fetch(url(name)).then(r=>r.ok?r.arrayBuffer():Promise.reject(new Error(name))):Promise.reject(new Error('no fetch')));
    return bytes.get(name);
}
for(const names of Object.values(FILES))for(const name of names)fetchFile(name).catch(()=>{});
function decoded(ctx,name){
    if(!buffers.has(name))buffers.set(name,fetchFile(name).then(data=>ctx.decodeAudioData(data.slice(0))));
    return buffers.get(name);
}
// portion < 1 plays only the start of the file, with a 25 ms fade so the cut does not click.
function play(name,settings,{rate=1,gain=1,portion=1}={}){
    try{
        const ctx=context(settings);if(!ctx)return;
        decoded(ctx,name).then(buffer=>{
            const source=ctx.createBufferSource(),level=ctx.createGain(),volume=settings.volume*gain;
            source.buffer=buffer;source.playbackRate.value=rate;level.gain.value=volume;
            source.connect(level);level.connect(ctx.destination);
            if(portion<1){
                const length=buffer.duration*portion,now=ctx.currentTime,end=now+length/rate;
                level.gain.setValueAtTime(volume,Math.max(now,end-.025));level.gain.linearRampToValueAtTime(0,end);
                source.start(now,0,length);
            }else source.start();
            source.onended=()=>{source.disconnect();level.disconnect();};
        }).catch(()=>{});
    }catch{/* Sound must never block the game. */}
}
const vary=(value,amount)=>value*(1+(Math.random()*2-1)*amount);
// The same wooden step on the pier and on the ship. Each step varies a little in
// pitch and loudness so the repeats do not sound mechanical.
export function playHarborStep(surface,settings){
    play(FILES.step[0],settings,{rate:vary(1,.07),gain:vary(.8,.12),portion:STEP_PORTION});
}
// name: 'note-open' | 'crate-empty' | 'chest-unlock'. These recordings peak at full
// scale, so they play at .65 — the same loudness as the voyage chart's cues.
export function playHarborSound(name,settings){
    if(FILES[name])play(FILES[name][0],settings,{gain:.65});
}
