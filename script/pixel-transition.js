// A plain screen transition: the old screen fades to black, holds a beat, and
// the new screen fades back in. The fade moves in a few even steps, which
// keeps a quiet retro feel without any tiles or patterns.
const IN_MS=300,HOLD_MS=80,OUT_MS=340,STEPS=6;
export function watchScreenTransitions(ids){
    const screens=ids.map(id=>document.getElementById(id)).filter(Boolean);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const cover=document.createElement('div');cover.className='pixel-transition';cover.setAttribute('aria-hidden','true');
    if('popover' in cover)cover.popover='manual';
    document.body.append(cover);cover.hidden=true;
    let running=false;
    const stepped=v=>Math.round(Math.max(0,Math.min(1,v))*STEPS)/STEPS;
    function play(leaving){
        if(running)return;running=true;
        cover.hidden=false;cover.style.opacity='0';if(cover.showPopover&&!cover.matches(':popover-open'))cover.showPopover();
        leaving.forEach(el=>el.classList.add('screen-leaving'));document.body.dataset.screenTransition='in';
        const scale=reduced.matches?.4:1,inMs=IN_MS*scale,holdMs=HOLD_MS*scale,outMs=OUT_MS*scale,start=performance.now();
        const handOver=()=>{if(document.body.dataset.screenTransition==='in'){leaving.forEach(el=>el.classList.remove('screen-leaving'));document.body.dataset.screenTransition='out';}};
        const step=now=>{
            const t=now-start;
            if(t<inMs)cover.style.opacity=String(stepped(t/inMs));
            else if(t<inMs+holdMs){cover.style.opacity='1';handOver();}
            else{
                handOver();
                const q=(t-inMs-holdMs)/outMs;
                if(q>=1){
                    if(cover.hidePopover&&cover.matches(':popover-open'))cover.hidePopover();
                    cover.hidden=true;delete document.body.dataset.screenTransition;running=false;return;
                }
                cover.style.opacity=String(stepped(1-q));
            }
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }
    // The next screen may switch on a moment later (battle loads first), so
    // start as soon as one screen leaves; it stays visible until covered.
    const observer=new MutationObserver(records=>{
        const leaving=new Set();
        for(const r of records){
            const was=(r.oldValue||'').split(/\s+/).includes('screen-active'),now=r.target.classList.contains('screen-active');
            if(was&&!now)leaving.add(r.target);
        }
        if(leaving.size)play([...leaving]);
    });
    for(const el of screens)observer.observe(el,{attributes:true,attributeFilter:['class'],attributeOldValue:true});
}
