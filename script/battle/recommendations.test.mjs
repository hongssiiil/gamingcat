import { createBattleController } from "./controller.js";
import { consumeBattleToken } from "./token.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createBattleState } from "./state.js";
import {
    getDisplayedEnemyActionProbabilities,
    getTurnRecommendation,
} from "./recommendations.js";

test("recommendations counter the displayed action, including when the display is wrong", () => {
    const state = createBattleState();
    const real = { attack: 60, recover: 0, defend: 20, roar: 20 };
    state.enemyActionProbabilities = real;
    state.currentTurn = {};
    state.player.health = 55;
    for (const tokens of [1, 0, -1, -2, -5]) {
        const shown = getDisplayedEnemyActionProbabilities(state, tokens, () => 0.5);
        const advice = getTurnRecommendation(state, shown);
        if (tokens > 0) {
            assert.deepEqual(shown, real);
            assert.equal(advice.skillIndex, 3);
            assert.match(advice.text, /공격할 확률/);
        } else {
            assert.deepEqual(shown, { attack: 18, recover: 0, defend: 64, roar: 18 });
            assert.equal(advice.skillIndex, 2);
            assert.equal(advice.text, "상대가 이번 턴에 방어할 확률이 가장 높아! 우리는 숨을 고르자!");
        }
    }
});

test("debt predictions have a unique incorrect leader even for ties and forced actions", () => {
    for (const real of [
        { attack: 0, recover: 100, defend: 0, roar: 0 },
        { attack: 0, recover: 0, defend: 0, roar: 100 },
        { attack: 16, recover: 20, defend: 16, roar: 48 },
        { attack: 40, recover: 0, defend: 40, roar: 20 },
    ]) {
        const before = { ...real };
        const alternatives = Object.keys(real).filter(action => real[action] < Math.max(...Object.values(real)));
        const state = createBattleState();
        state.enemyActionProbabilities = real;
        for (const [index, expected] of alternatives.entries()) {
            state.currentTurn = {};
            let draws = 0;
            let atZero;
            for (const tokens of [0, -1, -2, -5, -100]) {
                const shown = getDisplayedEnemyActionProbabilities(state, tokens, () => {
                    draws++;
                    return (index + 0.5) / alternatives.length;
                });
                const highest = Math.max(...Object.values(shown));
                assert.deepEqual(Object.keys(shown).filter(action => shown[action] === highest), [expected]);
                assert.ok(Math.abs(Object.values(shown).reduce((a,b) => a+b, 0) - 100) < 1e-8);
                if (tokens === 0) atZero = shown;
                else assert.deepEqual(shown, atZero);
            }
            assert.equal(draws, 1);
        }
        assert.deepEqual(real, before);
    }
});

test("either paid lookup can take the balance to zero and refresh both help views", () => {
    for (const first of ["probability", "recommendation"]) {
        const state = createBattleState();
        state.enemyActionProbabilities = { attack: 60, recover: 0, defend: 20, roar: 20 };
        state.currentTurn = {};
        const tokenState = {tokens: first === "probability" ? 2 : 3, events: []};
        const noop = () => {};
        const button = { focus: noop };
        const ui = { followRecommendationButton: button, probabilityButton: button,
            showEnemyProbability: noop, showMenuMessage: noop, updateBattleActionButtons: noop };
        const flow = {spendToken: command => consumeBattleToken(tokenState, command,
            { probabilityAlreadyViewed: state.probabilityRevealed }), recordTurnField: noop};
        const controller = createBattleController({state, tokenState, flow, ui});
        const showFirst = first === "probability" ? controller.revealEnemyProbabilities : controller.acceptRecommendation;
        const showSecond = first === "probability" ? controller.acceptRecommendation : controller.revealEnemyProbabilities;
        showFirst();
        assert.equal(tokenState.tokens, 1);
        showSecond();
        assert.equal(tokenState.tokens, 0);
        showFirst();
        assert.equal(tokenState.tokens, 0);
        const predicted = state.currentTurn.misjudgedAction;
        assert.ok(["recover", "defend", "roar"].includes(predicted));
        assert.equal(state.displayedEnemyActionProbabilities[predicted],
            Math.max(...Object.values(state.displayedEnemyActionProbabilities)));
        assert.deepEqual(state.currentRecommendation, getTurnRecommendation(state, state.displayedEnemyActionProbabilities));
    }
});
