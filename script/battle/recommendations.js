import { skillEffects, wolfCombatRules, getEnemyActionProbabilities } from "./rules.js?v=41";

function scoreSkill(
    state,
    skillIndex,
    probabilities = getEnemyActionProbabilities(state),
) {
    const skill = skillEffects[skillIndex];
    const expectedDamage = Math.min(state.enemy.health, skill.damage);
    const expectedHealing = Math.min(
        state.player.maxHealth - state.player.health,
        skill.healthRecovery ?? 0,
    );
    const staminaAfterCost = state.player.stamina - skill.staminaCost;
    const expectedStaminaGain = Math.min(
        state.player.maxStamina - staminaAfterCost,
        skill.staminaRecovery ?? 0,
    );
    const staminaAfterAction = staminaAfterCost + expectedStaminaGain;
    const expectedWolfDamage = (1 - wolfCombatRules.baseCriticalChance / 100)
        * wolfCombatRules.baseDamage
        + wolfCombatRules.baseCriticalChance / 100 * wolfCombatRules.criticalDamage;
    const expectedIncomingDamage = probabilities.attack / 100
        * expectedWolfDamage;
    const defendedIncomingDamage = skill.defense
        ? expectedIncomingDamage * (1 - wolfCombatRules.defenseDamageReduction)
        : expectedIncomingDamage;
    const expectedStaminaPressure = probabilities.roar / 100
        * Math.min(staminaAfterAction, wolfCombatRules.roarPlayerStaminaDamage);

    // Compare each legal action by expected enemy damage, player survival and
    // the stamina left for subsequent turns.
    return expectedDamage
        + expectedHealing * 1.2
        + (expectedStaminaGain - skill.staminaCost) * 0.2
        - expectedStaminaPressure * 0.2
        - defendedIncomingDamage * 1.2;
}

const enemyActionLabels = {
    attack: "공격",
    recover: "회복",
    defend: "방어",
    roar: "포효",
};

function getMostLikelyEnemyAction(probabilities) {
    const tieBreakOrder = ["attack", "recover", "defend", "roar"];
    return tieBreakOrder.reduce((mostLikely, action) => (
        probabilities[action] > probabilities[mostLikely] ? action : mostLikely
    ), tieBreakOrder[0]);
}

function getAttackRecommendation(stamina) {
    if (stamina >= skillEffects[1].staminaCost) return 1;
    if (stamina >= skillEffects[0].staminaCost) return 0;
    return 2;
}

function getRecommendedSkillIndex(state, enemyAction) {
    if (enemyAction === "attack") return 3;
    if (enemyAction === "recover") {
        return getAttackRecommendation(state.player.stamina);
    }
    if (enemyAction === "defend") {
        if (state.player.health < state.player.maxHealth) return 2;
        return getAttackRecommendation(state.player.stamina);
    }
    if (enemyAction === "roar") {
        const staminaAfterRoar = Math.max(
            0,
            state.player.stamina - wolfCombatRules.roarPlayerStaminaDamage,
        );
        return getAttackRecommendation(staminaAfterRoar);
    }
    return 2;
}

function describePlayerSkill(skillIndex) {
    if (skillIndex === 0) return "일반 공격을 하자!";
    if (skillIndex === 1) return "힘껏 휘두르자!";
    if (skillIndex === 3) return "방어하자!";
    return "숨을 고르자!";
}

export function getTurnRecommendation(state, perceived) {
    const mostLikelyAction = getMostLikelyEnemyAction(perceived);
    const skillIndex = getRecommendedSkillIndex(state, mostLikelyAction);
    const needsMoreStamina = state.player.stamina < skillEffects[skillIndex].staminaCost;

    if (needsMoreStamina) {
        return {
            action: "skill",
            skillIndex: 2,
            text: "지금 스태미나가 부족하니까 숨을 고르자!",
            score: 0,
        };
    }

    return {
        action: "skill",
        skillIndex,
        text: `상대가 이번 턴에 ${enemyActionLabels[mostLikelyAction]}할 확률이 가장 높아! 우리는 ${describePlayerSkill(skillIndex)}`,
        score: scoreSkill(state, skillIndex, perceived),
    };
}

export function getDisplayedEnemyActionProbabilities(state, tokens, random = Math.random) {
    const probabilities = state.enemyActionProbabilities;
    if (tokens > 0) return { ...probabilities };

    const actions = Object.keys(probabilities);
    const highest = Math.max(...Object.values(probabilities));
    if (!state.currentTurn.misjudgedAction) {
        const alternatives = actions.filter(action => probabilities[action] < highest);
        if (!alternatives.length) return { ...probabilities };
        state.currentTurn.misjudgedAction = alternatives[Math.floor(random() * alternatives.length)];
    }
    const favored = state.currentTurn.misjudgedAction;
    const actual = actions.find(action => probabilities[action] === highest);
    const perceived = { ...probabilities, [actual]: probabilities[favored], [favored]: highest };

    const shift = 0.1;
    for (const action of actions) {
        perceived[action] = action === favored
            ? highest + (100 - highest) * shift
            : perceived[action] * (1 - shift);
    }
    return perceived;
}
