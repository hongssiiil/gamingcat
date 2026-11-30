export const SURVEY_NOTES=['up','right','down','right','up'];
export const NOTE_SYMBOLS={up:'↑',right:'→',down:'↓',left:'←'};
export const RHYTHM_LEAD_IN=2.6;
export const RHYTHM_INTERVAL=.75;
export const RHYTHM_WINDOW=.18;
export const noteTime=index=>RHYTHM_LEAD_IN+index*RHYTHM_INTERVAL;
export const createSurveyRhythm=()=>({elapsed:0,hits:0,reveal:0,status:'playing',wait:0,flash:0,attempt:1});

function miss(rhythm){rhythm.status='retry';rhythm.wait=1;rhythm.flash=0;return 'miss';}
export function pressSurveyNote(rhythm,direction){
    if(!rhythm||rhythm.status!=='playing'||!Object.hasOwn(NOTE_SYMBOLS,direction))return null;
    if(direction!==SURVEY_NOTES[rhythm.hits]||Math.abs(rhythm.elapsed-noteTime(rhythm.hits))>RHYTHM_WINDOW+1e-9)return miss(rhythm);
    rhythm.hits++;rhythm.flash=.3;
    if(rhythm.hits===SURVEY_NOTES.length){rhythm.status='clear';rhythm.wait=.8;}
    return 'hit';
}
export function advanceSurveyRhythm(rhythm,dt){
    if(!rhythm||!Number.isFinite(dt)||dt<=0)return false;
    dt=Math.min(dt,.05);rhythm.flash=Math.max(0,rhythm.flash-dt);
    const target=rhythm.status==='retry'?0:rhythm.hits;
    rhythm.reveal+=(target-rhythm.reveal)*(1-Math.exp(-12*dt));
    if(rhythm.status==='clear'){
        rhythm.wait=Math.max(0,rhythm.wait-dt);
        if(rhythm.wait<1e-9){rhythm.reveal=5;return true;}
    }else if(rhythm.status==='retry'){
        rhythm.wait=Math.max(0,rhythm.wait-dt);
        if(rhythm.wait<1e-9){const attempt=rhythm.attempt+1;Object.assign(rhythm,createSurveyRhythm(),{attempt});}
    }else{
        rhythm.elapsed+=dt;
        if(rhythm.elapsed>noteTime(rhythm.hits)+RHYTHM_WINDOW)miss(rhythm);
    }
    return false;
}
export function restoreSurveyRhythm(value){
    if(!value||!['playing','retry','clear'].includes(value.status)||
        !Number.isInteger(value.hits)||value.hits<0||value.hits>5||
        !Number.isFinite(value.elapsed)||value.elapsed<0||value.elapsed>7||
        !Number.isFinite(value.wait)||value.wait<0||value.wait>1||
        (value.status==='clear')!==(value.hits===5)||
        (value.status==='playing'&&value.elapsed>noteTime(value.hits)+RHYTHM_WINDOW))return createSurveyRhythm();
    return {...value,reveal:Number.isFinite(value.reveal)?Math.max(0,Math.min(5,value.reveal)):value.hits,
        flash:Number.isFinite(value.flash)?Math.max(0,Math.min(.3,value.flash)):0,
        attempt:Number.isInteger(value.attempt)&&value.attempt>0?value.attempt:1};
}

let beatAudio;
export function playSurveyBeep(settings={volume:.5,muted:false}){
    if(settings.muted||settings.volume<=0)return;
    try{
        const AudioContext=globalThis.AudioContext??globalThis.webkitAudioContext;if(!AudioContext)return;
        beatAudio??=new AudioContext();
        if(beatAudio.state==='suspended')beatAudio.resume().catch(()=>{});
        const oscillator=beatAudio.createOscillator(),gain=beatAudio.createGain(),now=beatAudio.currentTime;
        oscillator.type='sine';oscillator.frequency.setValueAtTime(660,now);oscillator.frequency.exponentialRampToValueAtTime(880,now+.07);
        gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.12*settings.volume,now+.008);gain.gain.exponentialRampToValueAtTime(.001,now+.11);
        oscillator.connect(gain);gain.connect(beatAudio.destination);oscillator.start(now);oscillator.stop(now+.12);
        oscillator.onended=()=>{oscillator.disconnect();gain.disconnect();};
    }catch{/* Audio support must never block a successful note. */}
}
