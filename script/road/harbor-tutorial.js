import { typeText } from './typewriter.js';
const steps = [
    { id: 'intro', title: '튜토리얼', text: '주변을 살펴보기 전에 잠깐 설명해줄게!' },
    { id: 'treasure', target: '[data-target="chest"]', title: '보물상자', text: '보물상자는 저기에 있어!', camera: 'chest' },
    { id: 'move-intro', target: '.harbor-player', title: '가고 싶은 바닥을 클릭해봐!', text: '갑판의 바닥을 클릭하면 그곳까지 걸어가.\n나는 너를 따라갈게~ 한 번 해볼까?' },
    { id: 'move', action: true, title: '클릭해서 움직이기', text: '가고 싶은 바닥을 클릭해 봐!', accepts: 'moved' },
    { id: 'move-done', target: '.harbor-player', title: '잘했어!', text: '이렇게 원하는 곳으로 걸어가면 돼!' },
    { id: 'inspect-intro', target: '[data-target="barrel-0"]', title: '클릭해서 확인하기!', text: '상자나 나무통을 클릭하면 그쪽으로 이동하고, 한 번 더 클릭하면 조사할 수 있어!', camera: 'barrel-0' },
    { id: 'inspect', action: true, target: '[data-target="barrel-0"]', title: '나무통을 조사해 봐!', text: '빛나는 나무통을 클릭해서 다가간 뒤, 한 번 더 클릭해 봐.', accepts: 'inspected', camera: 'barrel-0' },
    { id: 'inspect-done', target: '[data-target="barrel-0"]', title: '잘했어!', text: '이렇게 상자와 나무통 안을 확인하면 돼!', camera: 'barrel-0' },
    { id: 'help-intro', target: '.harbor-cat-button', title: '도움이 필요하면 나를 불러!', text: '나를 클릭하거나 오른쪽 아래에 도움을 누르면 나에게 도움을 받을 수 있어!' },
    { id: 'help', action: true, target: '.harbor-cat-button', title: '나를 한 번 불러볼까?', text: '나를 클릭하거나 오른쪽 아래 도움 버튼을 눌러 봐!', accepts: 'chat-opened' },
    { id: 'chat', target: '#road-help-actions', title: '', text: '좋아! 여기서 나한테 원하는 부탁하면 돼~' },
    { id: 'notes', target: '#harbor-notebook', title: '모은 메모는 여기!', text: '메모 모음을 누르면 발견한 쪽지를 다시 읽을 수 있어~' },
    { id: 'tokens', target: '#road-token', title: '토큰은 나의 에너지', text: '나는 에너지가 30밖에 없어~\n토큰을 다 쓰면... 별자리에 변화가 있을지도 몰라' },
    { id: 'outro', title: '', text: '이제 주변을 살펴보자~ 난 항상 옆에 있을게' },
];

// Tutorial events come from completed game actions, never from clicking Next.
export function createHarborTutorial({ root, focusCamera, onStep, onStop, onComplete }) {
    let layer, card, marker, index = 0, running = false, inertElements = [];
    const current = () => steps[index];
    const make = (tag, className, text) => {
        const node = document.createElement(tag); node.className = className;
        if (text) node.textContent = text;
        return node;
    };
    function restoreInput() {
        for (const [element, wasInert] of inertElements) element.inert = wasInert;
        inertElements = [];
    }
    function stop(complete = false) {
        if (!running) return;
        running = false; layer.remove(); restoreInput();
        document.removeEventListener('click', interceptClick, true);
        document.removeEventListener('pointerdown', interceptClick, true);
        document.removeEventListener('keydown', interceptKey, true);
        window.removeEventListener('resize', position);
        focusCamera(null); onStop();
        if (complete) onComplete();
    }
    function advance() {
        if (index === steps.length - 1) stop(true);
        else { index++; render(); }
    }
    function position() {
        if (!running) return;
        const step = current(), rect = root.querySelector(step.target ?? '.harbor-player')?.getBoundingClientRect();
        const width = window.innerWidth, height = window.innerHeight, cardHeight = card.offsetHeight;
        marker.hidden = !step.target;
        if (rect && step.target) {
            const left = Math.max(8, rect.left-8), top = Math.max(8, rect.top-8);
            const right = Math.min(width-8, rect.right+8), bottom = Math.min(height-8, rect.bottom+8);
            Object.assign(marker.style, { left: `${left}px`, top: `${top}px`, width: `${Math.max(24,right-left)}px`, height: `${Math.max(24,bottom-top)}px` });
            const below = bottom+20;
            const cardTop = below+cardHeight < height-16 ? below : Math.max(16,top-cardHeight-20);
            card.style.top = `${Math.min(cardTop,Math.max(16,height-cardHeight-16))}px`;
        } else card.style.top = '90px';
        if (step.id === 'help') card.style.top = '90px';
        if (['intro','outro'].includes(step.id)) card.style.top = `${Math.max(16,(height-cardHeight)/2)}px`;
    }
    function render() {
        const step = current(); restoreInput(); onStep(step.id);
        focusCamera(step.camera ?? null);
        layer.classList.toggle('is-practice', Boolean(step.action));
        layer.dataset.step = step.id;
        layer.setAttribute('aria-modal', String(!step.action));
        card.hidden = false;
        if (!step.action) {
            inertElements = [...root.children].filter(element => element !== layer).map(element => [element,element.inert]);
            for (const [element] of inertElements) element.inert = true;
        }
        card.replaceChildren();
        const portrait = make('img','harbor-guide-portrait');
        portrait.src = './images/character/cat/cat_front.png'; portrait.alt = '티니';
        const copy = make('div','harbor-guide-copy');
        copy.append(make('div','harbor-guide-label','티니'));
        const title = make('h2','',step.title || '티니'); title.id = 'harbor-guide-title';
        title.hidden = !step.title;
        const text = make('p','',step.text); text.id = 'harbor-guide-text';
        copy.append(title,text); card.append(portrait,copy); typeText(text,step.text);
        if (!step.action) {
            const controls = make('div','harbor-guide-controls');
            if (step.id === 'intro') {
                const skip = make('button','harbor-guide-skip','건너뛰기');
                skip.type = 'button'; skip.onclick = () => stop(true); controls.append(skip);
            }
            const forward = make('button','harbor-guide-next',index === steps.length-1 ? '끝내기' : '다음');
            forward.type = 'button'; forward.onclick = advance;
            controls.append(forward); card.append(controls);
            forward.focus({preventScroll:true});
        } else root.querySelector('#road-view').focus({preventScroll:true});
        position();
    }
    function allowedTarget(target) {
        if (!current().action) return false;
        if (current().id === 'move') return Boolean(target.closest('.harbor-world')) && !target.closest('button');
        if (current().id === 'inspect') return Boolean(target.closest('[data-target="barrel-0"]'));
        if (current().id === 'chat') return Boolean(target.closest('#road-chat-close'));
        return Boolean(target.closest('.harbor-cat-button, #road-help'));
    }
    function interceptClick(event) {
        // The sound controls and the restart question stay usable during the tutorial.
        if (event.target.closest?.('#music-controls, #road-restart-dialog')) return;
        // Informational pages can advance from the backdrop without passing
        // the same click through to the newly revealed game controls.
        if (!current().action) {
            if (event.type !== 'click' || event.target.closest?.('.harbor-guide-controls button')) return;
            event.preventDefault(); event.stopImmediatePropagation(); advance(); return;
        }
        if (current().id === 'chat' && !event.target.closest?.('#road-chat-panel')) {
            if (event.type === 'click') { event.preventDefault(); event.stopImmediatePropagation(); advance(); }
            return;
        }
        if (layer.contains(event.target) || allowedTarget(event.target)) return;
        event.preventDefault(); event.stopImmediatePropagation();
    }
    function interceptKey(event) {
        if (event.target.closest?.('#music-controls, #road-restart-dialog')) return;
        event.stopImmediatePropagation();
        if (event.key === 'Tab') {
            event.preventDefault();
            const selector = current().id === 'chat' ? '#road-chat-close' : current().id === 'inspect' ? '[data-target="barrel-0"]' : current().id === 'help' ? '.harbor-cat-button, #road-help' : '.harbor-guide button';
            const buttons = [...root.querySelectorAll(selector)];
            if (!buttons.length) return;
            const at = buttons.indexOf(document.activeElement);
            buttons[(at+(event.shiftKey?-1:1)+buttons.length)%buttons.length].focus({preventScroll:true});
        } else if (event.key === 'Escape' && current().id === 'chat') {
            event.preventDefault(); advance();
        } else if (event.key === 'Enter' || event.code === 'Space') {
            event.preventDefault();
            if (!event.repeat && document.activeElement.matches('button') && (layer.contains(document.activeElement) || allowedTarget(document.activeElement))) document.activeElement.click();
        } else event.preventDefault();
    }
    return {
        get active() { return running; },
        get phase() { return running ? current().id : null; },
        get allowsMovement() { return running && ['move','inspect','help'].includes(current().id); },
        notify(event) { if (running && current().accepts === event) advance(); },
        update: position,
        start() {
            if (running) return;
            running = true; index = 0;
            layer = make('div','harbor-guide'); layer.setAttribute('role','dialog');
            layer.setAttribute('aria-labelledby','harbor-guide-title'); layer.setAttribute('aria-describedby','harbor-guide-text');
            marker = make('div','harbor-guide-marker'); marker.setAttribute('aria-hidden','true');
            card = make('section','harbor-guide-card'); card.setAttribute('aria-live','polite');
            layer.append(marker,card); root.append(layer);
            document.addEventListener('click',interceptClick,true);
            document.addEventListener('pointerdown',interceptClick,true);
            document.addEventListener('keydown',interceptKey,true);
            window.addEventListener('resize',position); render();
        },
        stop,
    };
}
