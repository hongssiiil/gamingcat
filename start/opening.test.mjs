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
    ['플레이어', '아버지는 항해를 마치면, 자기가 고른 길이 별자리가 된다고 했어.'],
    ['티니', '내가 함께한 항해에서도 그랬어. 같은 역경 앞에서 한 사람은 돌아섰고, 다른 사람은 맞서 나아갔지.'],
    ['플레이어', '어느 쪽이 맞았어?'],
    ['티니', '사람마다 소중히 여기는 게 달라. 그래서 같은 상황에서도 고른 길이 달랐고, 그 선택들이 모여 각자의 별자리가 됐어.'],
    ['플레이어', '내가 무엇을 소중히 여기는지도 별자리에 남겠네.'],
    ['티니', '응. 나는 지난 항해의 기록과 지금 바다를 살펴 길을 권할게. 어떤 길을 택할지는 네가 정해.'],
    ['플레이어', '좋아. 이번 항해는 내 선택으로 만들어가자.'],
    ['티니', '그래. 네 항해니까.'],
    ['플레이어', '나침반이 없어.'],
    ['티니', '나침반은 배의 보물상자에 있을거야. 상자가 잠겨 있으니, 주변 쪽지에서 암호를 찾아보자.'],
    ['플레이어', '좋아. 쪽지를 찾아 나침반을 꺼내자.']
];

test('dialogue waits for input and shows all eleven exact lines with the correct portrait', async () => {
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
