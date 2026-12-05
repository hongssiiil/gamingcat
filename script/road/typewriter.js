// Shared dialogue reveal. One click completes the line without advancing it.
const active = new Map();
function complete(element) {
    const entry = active.get(element);
    if (!entry) return;
    cancelAnimationFrame(entry.frame);
    element.textContent = entry.text;
    element.style.minHeight = entry.minHeight;
    active.delete(element);
}
function reveal(event) {
    if (event.type === 'keydown' && (!['Enter', ' '].includes(event.key) || event.isComposing)) return;
    // Clicks in the restart question belong to it, not to the line being typed behind it.
    if (event.target.closest?.('#road-restart-dialog')) return;
    let found = false;
    for (const element of active.keys()) {
        if (element.isConnected && element.getClientRects().length) found = true;
        complete(element);
    }
    if (found) { event.preventDefault(); event.stopImmediatePropagation(); }
}
window.addEventListener('click', reveal, true);
window.addEventListener('keydown', reveal, true);
export function typeText(element, text) {
    complete(element);
    element.textContent = text;
    const entry = {text, minHeight:element.style.minHeight, frame:0};
    active.set(element, entry);
    entry.frame = requestAnimationFrame(start => {
        if (!element.isConnected) { complete(element); return; }
        element.style.minHeight = element.getBoundingClientRect().height + 'px';
        const chars = Array.from(text);
        const tick = now => {
            if (!element.isConnected) { complete(element); return; }
            const count = Math.floor((now-start)/25)+1;
            element.textContent = chars.slice(0,count).join('');
            if (count >= chars.length) complete(element);
            else entry.frame = requestAnimationFrame(tick);
        };
        tick(start);
    });
}
