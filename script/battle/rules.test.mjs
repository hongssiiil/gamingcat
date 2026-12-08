import test from "node:test";
import assert from "node:assert/strict";
import { createBattleState } from "./state.js";
import {
    applyEnemyAttackImpact,
    applyPlayerSkill,
    createEnemyAttack,
    getEnemyActionProbabilities,
    skillEffects,
} from "./rules.js";

test("each third of the draw favors one action after reserving recovery", () => {
    const state = createBattleState();
    for (const [stamina, recovery, high, low] of [[20, 20, 48, 16], [99, 20, 48, 16], [100, 0, 60, 20]]) {
        state.enemy.stamina = stamina;
        for (const [index, action] of ["attack", "defend", "roar"].entries()) {
            const expected = { attack: low, recover: recovery, defend: low, roar: low };
            expected[action] = high;
            assert.deepEqual(getEnemyActionProbabilities(state, () => index / 3), expected);
        }
    }
    state.enemy.stamina = 19;
    state.player.health = 1;
    assert.deepEqual(getEnemyActionProbabilities(state), { attack: 0, recover: 100, defend: 0, roar: 0 });
});

test("half player health shifts 15 points to attack only for the final pirate", () => {
    const state = createBattleState();
    state.player.health = 50;
    const favorDefend = () => 0.5;
    assert.deepEqual(getEnemyActionProbabilities(state, favorDefend),
        { attack: 35, recover: 0, defend: 48.75, roar: 16.25 });
    state.enemyKind = "mole";
    assert.deepEqual(getEnemyActionProbabilities(state, favorDefend),
        { attack: 20, recover: 0, defend: 60, roar: 20 });
});

test("heavy swing always hits and no skill advertises an accuracy roll", () => {
    const state = createBattleState();
    state.player.stamina = skillEffects[1].staminaCost;

    const result = applyPlayerSkill(state, 1, 0);

    assert.equal(result.damage, 20);
    assert.equal(state.enemy.health, 100);
    assert.equal("accuracy" in skillEffects[1], false);
    assert.equal("hit" in state.playerAttackAnimation, false);
});

test("enemy attacks always deal damage while defense only halves it", () => {
    const state = createBattleState();
    state.player.defending = true;

    createEnemyAttack(state, 0);
    const message = applyEnemyAttackImpact(state);
    const damage = 100 - state.player.health;

    assert.ok([10, 18].includes(damage));
    assert.match(message, /방어/);
    assert.equal(state.player.defending, false);
    assert.equal("hit" in state.enemyAttackAnimation, false);
});
