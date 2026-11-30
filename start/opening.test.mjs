import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./opening.js', import.meta.url), 'utf8')
    .replaceAll('import.meta.url', JSON.stringify(import.meta.url));

async function opening({ reduced = false, load = 'success' } = {}) {
    const events = new Map(), frames = new Map(), timers = new Map(), images = [];
    let serial = 0;
    const state = { closed: 0, removed: 0, focused: false, draws: 0 };
    const context = new Proxy({}, { get: (_, key) => {
        if (key === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (key === 'drawImage') return () => state.draws++;
        return () => {};
    }, set: () => true });
    const button = { addEventListener: (name, fn) => events.set('button:' + name, fn) };
    const dialog = {
        querySelector: selector => selector === 'canvas' ? { getContext: () => context } : button,
        addEventListener: (name, fn) => events.set('dialog:' + name, fn),
        showModal() {}, close() { state.closed++; }, remove() { state.removed++; }
    };
    const document = {
        hidden: false,
        body: { classList: { remove() {} } },
        querySelector: selector => selector === '#harbor-opening' ? dialog : { focus() { state.focused = true; } },
        addEventListener: (name, fn) => events.set(name, fn),
        removeEventListener: name => events.delete(name)
    };
    vm.runInNewContext(source, {
        document, URL, matchMedia: () => ({ matches: reduced }),
        Image: class {
            set src(value) {
                assert.ok(fs.existsSync(new URL(value)), value);
                images.push(this);
                if (load === 'success') queueMicrotask(() => this.onload());
                if (load === 'error') queueMicrotask(() => this.onerror());
            }
        },
        requestAnimationFrame: fn => { frames.set(++serial, fn); return serial; },
        cancelAnimationFrame: id => frames.delete(id),
        setTimeout: fn => { timers.set(++serial, fn); return serial; },
        clearTimeout: id => timers.delete(id)
    });
    await new Promise(resolve => setImmediate(resolve));
    return { state, document, events, frames, timers, images,
        frame(now) { const batch = [...frames.values()]; frames.clear(); batch.forEach(fn => fn(now)); } };
}

test('opening finishes into the start form and stops rendering', async () => {
    const scene = await opening();
    for (let now = 0; now <= 13500; now += 50) scene.frame(now);
    assert.equal(scene.state.closed, 1);
    assert.equal(scene.state.removed, 1);
    assert.equal(scene.state.focused, true);
    assert.equal(scene.frames.size, 0);
    assert.equal(scene.events.has('visibilitychange'), false);
    assert.ok(scene.state.draws > 0);
});

test('skipping while images load cannot restart the opening later', async () => {
    const scene = await opening({ load: 'pending' });
    scene.events.get('button:click')();
    scene.images.forEach(image => image.onload());
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(scene.state.closed, 1);
    assert.equal(scene.frames.size, 0);
    assert.equal(scene.timers.size, 0);
});

test('missing and stalled assets release the start screen', async () => {
    const failed = await opening({ load: 'error' });
    assert.equal(failed.state.closed, 1);
    const stalled = await opening({ load: 'pending' });
    [...stalled.timers.values()][0]();
    assert.equal(stalled.state.closed, 1);
});

test('hidden tabs pause the sequence without advancing on return', async () => {
    const scene = await opening();
    scene.frame(0);
    scene.document.hidden = true;
    scene.events.get('visibilitychange')();
    assert.equal(scene.frames.size, 0);
    scene.document.hidden = false;
    scene.events.get('visibilitychange')();
    scene.frame(60000);
    assert.equal(scene.state.closed, 0);
    for (let now = 60050; now <= 73500; now += 50) scene.frame(now);
    assert.equal(scene.state.closed, 1);
});

test('reduced motion completes a shorter still sequence; Escape also exits', async () => {
    const scene = await opening({ reduced: true });
    for (let now = 0; now <= 5900; now += 50) scene.frame(now);
    assert.equal(scene.state.closed, 1);
    const keyboard = await opening();
    let prevented = false;
    keyboard.events.get('dialog:cancel')({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(keyboard.state.closed, 1);
});
