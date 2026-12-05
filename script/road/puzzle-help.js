// Same voice as the harbor note hints: one short nudge per ask, a little more each time.
const hints={
    pond:[
        '발바닥 그림을 잘 봐!',
        '발바닥이 향하는 쪽으로 가!',
        '발바닥 개수만큼 가면 돼!',
        '16칸을 한 번씩 다 밟고 별에 도착해야 해!',
    ],
    climb:[
        '암초 퍼즐이랑 비슷해!',
        '두 숫자는 서로 다른 방향이야!',
        '앞 숫자는 좌우, 뒤 숫자는 위아래야!',
        '이번엔 마지막 칸이 구석이 아닐 수도 있어!',
    ],
};
const plans={
    pond:'시작 칸부터 눌러 봐. 발바닥이 향하는 쪽으로 발바닥 개수만큼 떨어진 칸이 다음 칸이야. 16칸을 한 번씩 다 지나 별에 도착하면 돼!',
    climb:'시작 칸부터 눌러 봐. 앞 숫자만큼 좌우로, 뒤 숫자만큼 위아래로 함께 옮긴 칸이 다음 칸이야. 0이면 그쪽으로는 안 움직여. 16칸을 한 번씩 다 밝히면 돼!',
};
export function puzzleHelpAnswer(state,command){
    if(command==='hint'){
        const count=state.chat.filter(item=>item.stage===state.stage&&item.command==='hint').length;
        return hints[state.stage][Math.min(count,3)];
    }
    return command==='plan'?plans[state.stage]:state.stage==='pond'?'물길을 따라 배를 움직여 볼게!':'정답 순서대로 발판을 밝혀줄게!';
}
