// One shared Web Audio output for everything the game plays (music, effects, battle).
// Phones only let audio start inside a tap, so unlockAudio() is called on every tap
// and key press; and iPhone/iPad ignore an <audio> element's volume, so music and
// battle sounds are routed through a gain node whose level can always be set.
let context;
export function audioContext(){
    const AudioContext=globalThis.AudioContext??globalThis.webkitAudioContext;if(!AudioContext)return null;
    try{context??=new AudioContext();}catch{return null;}
    return context;
}
// Call from a tap / key press handler: creates or wakes the shared output.
export function unlockAudio(){
    const ctx=audioContext();
    if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
}
// Sends an <audio> element through a gain node on the shared output and returns the
// node (set .gain.value for its loudness), or null where Web Audio is unavailable.
export function routeElement(audio){
    try{
        const ctx=audioContext();if(!ctx)return null;
        const source=ctx.createMediaElementSource(audio),gain=ctx.createGain();
        source.connect(gain);gain.connect(ctx.destination);
        return gain;
    }catch{return null;}
}
