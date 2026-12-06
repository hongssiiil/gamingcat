export const MUSIC_TRACKS=Object.freeze({
    intro:'./sounds/intro-deepwood.mp3',
    map:'./sounds/map-forest.mp3',
    mole:'./sounds/Forest%20Final%20Boss%20tutorial.mp3',
    wolf:'./sounds/Forest%20Final%20Boss.mp3',
    ending:'./sounds/ending-constellation.mp3',
});
// Where the volume sliders start on every page load.
export const START_VOLUME=Object.freeze({music:.3,effects:.4});
export const roadMusicTrack=stage=>['map','reef','pond','climb','battleReady'].includes(stage)?'map':'intro';
export function musicEnvelope(time,duration){
    const fadeIn=Math.min(1,Math.max(0,time)/1.5);
    const fadeOut=Number.isFinite(duration)&&duration>0?Math.min(1,Math.max(0,duration-time)/2):1;
    return Math.min(fadeIn,fadeOut);
}
export function createMusicPlayer({createAudio,storage,schedule=fn=>setInterval(fn,50),cancel=id=>clearInterval(id)}){
    // volume: background music. effects: sound effects (steps, chests, compass, battle hits…).
    // muted silences both. Every page load (first visit or refresh) starts from the same
    // levels, unmuted; changes last until the page is left or reloaded, so nothing is saved.
    const tracks=new Map(),pending=new Set();let current=null,timer=null,volume=START_VOLUME.music,effects=START_VOLUME.effects,muted=false;
    const level=value=>Math.max(0,Math.min(1,value));
    // An older version kept the settings in storage; clear them so they are not mistaken for current.
    try{storage?.removeItem?.('gamingCatMusic');}catch{}
    function tick(){
        const audio=tracks.get(current);if(!audio)return;
        const loudness=muted?0:volume*musicEnvelope(audio.currentTime,audio.duration);
        // A track routed through Web Audio is set by its gain node (the only volume
        // iPhone/iPad honour); otherwise by the element itself.
        if(audio.outputGain){audio.muted=false;audio.volume=1;audio.outputGain.gain.value=loudness;}
        else{audio.muted=muted;audio.volume=volume*musicEnvelope(audio.currentTime,audio.duration);}
    }
    function resume(){
        const audio=tracks.get(current);if(!audio||!audio.paused||pending.has(audio))return;
        tick();pending.add(audio);
        Promise.resolve(audio.play()).catch(()=>{}).finally(()=>{
            pending.delete(audio);
            // A slow play request must not restart a track after a screen change.
            if(tracks.get(current)!==audio)audio.pause();
        });
    }
    function play(name){
        if(!Object.hasOwn(MUSIC_TRACKS,name))return;
        if(current!==name){tracks.get(current)?.pause();current=name;}
        if(!tracks.has(name)){
            const audio=createAudio(MUSIC_TRACKS[name]);audio.loop=true;audio.preload='auto';
            audio.addEventListener('timeupdate',tick);tracks.set(name,audio);
        }
        if(timer===null)timer=schedule(tick);
        tick();resume();
    }
    function stop(name){
        if(name&&name!==current)return;
        tracks.get(current)?.pause();current=null;
        if(timer!==null){cancel(timer);timer=null;}
    }
    return {play,stop,resume,tick,
        reset(){stop();for(const audio of tracks.values())audio.currentTime=0;},
        setVolume(value){if(!Number.isFinite(value))return;volume=level(value);tick();},
        setEffectsVolume(value){if(!Number.isFinite(value))return;effects=level(value);},
        setMuted(value){muted=Boolean(value);tick();},
        // settings: the music channel. effectSettings: what every sound effect plays at.
        get settings(){return {volume,muted};},get effectSettings(){return {volume:effects,muted};},get current(){return current;},
    };
}
