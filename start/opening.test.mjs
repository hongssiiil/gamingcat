import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('./opening.js', import.meta.url), 'utf8')
    .replace('export function', 'function')
    .replaceAll('import.meta.url', JSON.stringify(import.meta.url));

async function opening({ reduced = false, load = 'success' } = {}) {
    const events = new Map(), frames = new Map(), timers = new Map(), images = [];
    let serial = 0;
    const state = { closed: 0, removed: 0, completed: 0, draws: 0 };
    const context = new Proxy({}, { get: (_, key) => {
        if (key === 'createRadialGradient') return () => ({ addColorStop() {} });
        if (key === 'drawImage') return () => state.draws++;
        return () => {};
    }, set: () => true });
    const nodes = Object.fromEntries(['.opening-dialogue', '.opening-portrait', '.opening-portrait-frame', '.opening-speaker', '.opening-line', '.opening-skip', '.opening-next'].map(selector => [selector, {
        hidden: selector === '.opening-dialogue', dataset: {}, textContent: '',
        focus() {}, addEventListener: (name, fn) => events.set(selector + ':' + name, fn)
    }]));
    const dialog = {
        setAttribute() {},
        querySelector: selector => selector === 'canvas' ? { getContext: () => context } : nodes[selector],
        addEventListener: (name, fn) => events.set('dialog:' + name, fn),
        removeEventListener: name => events.delete('dialog:' + name),
        showModal() {}, close() { state.closed++; }, remove() { state.removed++; }
    };
    const document = {
        hidden: false,
        body: { append() {}, classList: { remove() {} } },
        createElement: () => dialog,
        addEventListener: (name, fn) => events.set(name, fn),
        removeEventListener: name => events.delete(name)
    };
    vm.runInNewContext(source + '\nplayHarborOpening().then(onComplete);', {
        onComplete: () => state.completed++,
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
    return { state, document, events, frames, timers, images, nodes,
        frame(now) { const batch = [...frames.values()]; frames.clear(); batch.forEach(fn => fn(now)); },
        key(key, overrides = {}) {
            const event = { key, type: 'keydown', repeat: false, preventDefault() { this.prevented = true; }, stopPropagation() { this.stopped = true; }, ...overrides };
            events.get('dialog:' + event.type)?.(event);
            return event;
        },
        next() { events.get('.opening-next:click')(); }
    };
}

const expected = [
    ["플레이어","아버지는 항해를 마치면, 자기가 고른 길이 별자리가 된다고 했어."],
    ["티니","별섬에서는 지나온 항로를 별자리로 볼 수 있대. 아버지도 그곳에 다녀오셨나 봐."],
    ["플레이어","내 별자리는 어떤 모습일까?"],
    ["티니","아직은 모르지. 어디서 멈추고, 어느 쪽으로 돌아갈지에 따라 달라질 테니까."],
    ["플레이어","처음 나가는 바다라 항해를 잘 할 수 있을지 모르겠어…"],
    ["티니","내가 함께 갈게. 혼자 나가는 바다는 아니니까."],
    ["플레이어","바닷길을 잘 아는 네가 있어서 다행이야."],
    ["티니","지난 기록을 좀 알 뿐이야. 바다엔 기록에 없는 일도 생기고, 내가 좋다고 생각한 길이 네 마음에도 들지는 모르지."],
    ["플레이어","그럼 가면서 같이 생각해보자. 우선 출항하려면 나침반이 필요하겠지?"],
    ["티니","배의 보물상자에 있을 거야. 상자가 잠겨 있으니 주변 쪽지에서 암호를 찾아보자."]
];

test('dialogue waits for input and shows all ten exact lines with the correct portrait', async () => {
    const scene = await opening();
    for (let now = 0; now <= 30000; now += 50) scene.frame(now);
    assert.equal(scene.state.closed, 0, 'reading must never time out');
    for (const [index, [name, text]] of expected.entries()) {
        assert.equal(scene.nodes['.opening-dialogue'].hidden, false);
        assert.equal(scene.nodes['.opening-speaker'].textContent, name);
        assert.equal(scene.nodes['.opening-line'].textContent, text);
        assert.equal(scene.nodes['.opening-portrait'].alt, name);
        assert.equal(scene.nodes['.opening-portrait-frame'].dataset.speaker, name);
        const portrait = scene.nodes['.opening-portrait'].src;
        assert.ok(portrait.endsWith(name === '티니' ? '/cat/cat_front.png' : '/player/player_status_icon.png'));
        assert.ok(fs.existsSync(new URL(portrait)));
        const event = scene.key(index % 2 ? ' ' : 'Enter');
        assert.ok(event.prevented && event.stopped);
    }
    await Promise.resolve();
    assert.equal(scene.state.closed, 1);
    assert.equal(scene.state.removed, 1);
    assert.equal(scene.state.completed, 1);
    assert.equal(scene.frames.size, 0);
    assert.equal(scene.events.has('visibilitychange'), false);
    assert.equal(scene.events.has('dialog:keydown'), false);
    assert.ok(scene.state.draws > 0);
});

test('holding a key, releasing it, or composing text cannot skip extra lines', async () => {
    const scene = await opening({ reduced: true });
    scene.key('Enter', { repeat: true });
    scene.key(' ', { type: 'keyup' });
    scene.key('Enter', { isComposing: true });
    scene.key('Enter', { ctrlKey: true });
    assert.equal(scene.nodes['.opening-line'].textContent, expected[0][1]);
    scene.key(' ');
    assert.equal(scene.nodes['.opening-line'].textContent, expected[1][1]);
    scene.next();
    assert.equal(scene.nodes['.opening-speaker'].textContent, '플레이어');
});

test('skipping while images load cannot restart the opening later', async () => {
    const scene = await opening({ load: 'pending' });
    scene.key('Enter');
    assert.equal(scene.state.closed, 0);
    scene.events.get('.opening-skip:click')();
    scene.images.forEach(image => image.onload());
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(scene.state.closed, 1);
    assert.equal(scene.frames.size, 0);
    assert.equal(scene.timers.size, 0);
});

test('missing and stalled assets finish without blocking game entry', async () => {
    const failed = await opening({ load: 'error' });
    assert.equal(failed.state.closed, 1);
    const stalled = await opening({ load: 'pending' });
    [...stalled.timers.values()][0]();
    assert.equal(stalled.state.closed, 1);
});

test('background is drawn once and dialogue appears immediately without animation', async () => {
    const scene = await opening();
    assert.equal(scene.nodes['.opening-dialogue'].hidden, false);
    assert.equal(scene.nodes['.opening-line'].textContent, expected[0][1]);
    const draws = scene.state.draws;
    assert.ok(draws > 0);
    assert.equal(scene.frames.size, 0);
    scene.document.hidden = true;
    scene.events.get('visibilitychange')?.();
    scene.document.hidden = false;
    scene.events.get('visibilitychange')?.();
    scene.frame(60000);
    assert.equal(scene.nodes['.opening-line'].textContent, expected[0][1]);
    scene.next();
    assert.equal(scene.nodes['.opening-line'].textContent, expected[1][1]);
    assert.equal(scene.state.draws, draws, 'changing dialogue must not redraw or move the background');
    assert.equal(scene.frames.size, 0);
    assert.equal(scene.state.closed, 0);
});

test('reduced motion shows static scenes and touch can complete the dialogue; Escape exits', async () => {
    const scene = await opening({ reduced: true });
    assert.equal(scene.nodes['.opening-line'].textContent, expected[0][1]);
    assert.equal(scene.frames.size, 0);
    for (let index = 0; index < expected.length; index++) scene.next();
    await Promise.resolve();
    assert.equal(scene.state.completed, 1);
    const keyboard = await opening();
    let prevented = false;
    keyboard.events.get('dialog:cancel')({ preventDefault() { prevented = true; } });
    assert.equal(prevented, true);
    assert.equal(keyboard.state.closed, 1);
});
