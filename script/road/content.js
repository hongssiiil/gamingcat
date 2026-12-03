export const NOTES = [
    { id: 'leaf', symbol: '🍃', name: '잎', x: 277, y: 645, site: '남쪽 수풀', text: '두 번째 갈림길에서 오른쪽으로 가라 했지만, 나는 한 길 더 지나 세 번째에서 꺾었다.' },
    { id: 'moon', symbol: '☾', name: '달', x: 322, y: 274, site: '북쪽 바위 틈', text: '달이 보이기 시작한 첫 갈림길에서 왼쪽으로 틀었더니 숲이 조금 옅어졌다.' },
    { id: 'rain', symbol: '☂', name: '비', x: 945, y: 455, site: '동쪽 바위 뒤', text: '세 갈래는 전부 막혀 있었다. 네 번째 길에서야 물소리가 들렸다.' },
    { id: 'star', symbol: '☆', name: '별', x: 382, y: 588, site: '이끼 낀 돌 뒤', text: '별빛이 나무 사이로 보였던 길은 두 번째뿐이었다. 그쪽으로 계속 걸었다.' },
];
export const PASSWORD = '3142';
export const COSTS = { hint: 1, locate: 1, plan: 3, solve: 8, infer: 4 };
export const VOYAGE_CRITERIA = {
    safety: { label: '안전하게', log: '안전' },
    speed: { label: '빠르게', log: '빠른 도착' },
    discovery: { label: '새롭게', log: '새로운 발견' },
};
export const TOPICS = ['항해'];
const question = (prompt, options, recommended, reason) => ({ prompt, options, recommended, reason });
export const SCENARIOS = {
    '항해': [
        question('해도에 무엇을 먼저 표시할까?', ['배가 안전하게 쉴 수 있는 항구', '아직 기록되지 않은 섬', '별섬으로 가는 가장 짧은 길'], 0, '항구가 있으면 예상 밖의 일을 만났을 때 선택지가 생겨.'),
        question('어떤 정보를 믿고 표시할까?', ['오래된 항해일지의 서쪽 항로를 그린다', '별자리가 가리키는 동쪽 항로를 그린다', '두 정보를 확인할 수 있는 지점을 지도에 표시한다'], 2, '항해일지와 별자리 중 하나만 고르기엔 아직 근거가 부족해.'),
        question('지도에 누구의 흔적을 남길까?', ['배들이 자주 다닌 넓은 항로', '섬 주민이 알려준 좁은 물길', '두 길이 만나는 곳을 표시한다'], 1, '이곳을 실제로 다니는 사람들의 지식은 중요한 단서야.'),
        question('목적지까지 어떤 항로를 그릴까?', ['항구를 거치는 북쪽 길', '암초를 피해 가는 가운데 길', '미지의 남쪽 바다를 지나는 길'], 0, '북쪽 길은 멀지만 중간에 쉴 곳이 있어. 돌아갈 곳이 있는 항로부터 그리는 게 안전해 보여.'),
        question('아직 모르는 바다는 어떻게 그릴까?', ['탐험할 수 있도록 빈 바다를 남긴다', '티니의 예상 경로를 따라 미리 그려 둔다', '항해 중 발견한 곳만 나중에 기록한다'], 0, '아직 가보지 않은 곳을 확실한 길처럼 그리면 위험할 수 있어. 빈 곳은 남겨 두고, 우리가 발견한 만큼 채워 가자.'),
    ],
};
// Each pond stone supplies its own direction and distance. The first route
// traverses every row; the solver in model.js is also used by HELP.
export const POND = [
    ['→', 2], ['→', 2], ['↓', 1], ['↓', 1],
    ['↓', 1], ['↑', 1], ['←', 1], ['←', 3],
    ['→', 2], ['↓', 1], ['→', 1], ['←', 2],
    ['→', 2], ['←', 1], ['→', 1], ['☆', 0],
];
export const CLIMB = [12, 13, 22, 13, 32, 21, 12, 10, 21, 22, 11, 12, 12, 11, 22, 23];
export const CHECKPOINTS = [
    { at: 1, id: 'pond', label: '암초 해협', message: '암초 앞에서 배가 멈췄다.' },
    { at: 2, id: 'tutorial', label: '코코넛 해적', message: '코코넛 해적과 전투 연습' },
    { at: 3, id: 'climb', label: '폭풍우', message: '항로 앞에 폭풍우가 몰려온다.' },
    { at: 5, id: 'battle', label: '해적', message: '해적과의 전투' },
];
