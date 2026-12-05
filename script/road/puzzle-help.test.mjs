import test from 'node:test';
import assert from 'node:assert/strict';
import {freshState,sendRoadMessage} from './model.js';
import {puzzleHelpAnswer} from './puzzle-help.js';

test('each puzzle advances its own hints; other commands do not advance them',()=>{
    const state=freshState();
    const send=message=>sendRoadMessage(state,message,command=>puzzleHelpAnswer(state,command));
    for(const kind of ['pond','climb']){
        state.stage=kind;
        const first=send('/hint').answer;
        assert(first.startsWith(kind==='pond'?'발바닥 그림을':'암초 퍼즐이랑'));
        assert(send('/plan').answer.startsWith('시작 칸부터'));
        const second=send('/hint').answer;
        assert(second.startsWith(kind==='pond'?'발바닥이 향하는':'두 숫자는'));
        const third=send('/hint').answer;
        assert(third.startsWith(kind==='pond'?'발바닥 개수만큼':'앞 숫자는 좌우'));
        const fourth=send('/hint').answer;
        assert.equal(send('/hint').answer,fourth);
        const tokens=state.tokens;
        assert.equal(send('/solve').answer,kind==='pond'?'물길을 따라 배를 움직여 볼게!':'정답 순서대로 발판을 밝혀줄게!');
        assert.equal(state.tokens,tokens-8);
    }
});
