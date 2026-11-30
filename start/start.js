import { beginVoyage, getVoyageCriterion } from '../script/road.js';
import './backdrop.js';
import { playHarborOpening } from './opening.js';

const choices = document.querySelector('.start-choices');
const launch = document.querySelector('#start-launch');
const display = document.querySelector('#start-criterion-display');
const roadNavigationButton = document.querySelector('#show-road');
let starting = false;
let selectedCriterion = null;

function enterVoyage() {
    document.body.classList.add('game-started');
    roadNavigationButton.click();
    document.querySelector('#road-view')?.focus({ preventScroll: true });
}

choices.addEventListener('click', event => {
    const button = event.target.closest('button[data-criterion]');
    if (!button || starting) return;
    selectedCriterion = button.dataset.criterion;
    choices.querySelectorAll('button').forEach(choice => {
        choice.setAttribute('aria-pressed', String(choice === button));
    });
    display.value = button.textContent.trim();
    launch.disabled = false;
});

launch.addEventListener('click', async () => {
    if (!selectedCriterion || starting) return;
    starting = true;
    launch.disabled = true;
    choices.querySelectorAll('button').forEach(choice => { choice.disabled = true; });
    try {
        await playHarborOpening();
        if (beginVoyage(selectedCriterion)) enterVoyage();
    } finally {
        starting = false;
        launch.disabled = !selectedCriterion;
        choices.querySelectorAll('button').forEach(choice => { choice.disabled = false; });
    }
});

document.addEventListener('journey-restarted', () => {
    selectedCriterion = null;
    display.value = '';
    launch.disabled = true;
    choices.querySelectorAll('button').forEach(choice => choice.setAttribute('aria-pressed', 'false'));
    document.body.classList.remove('game-started');
    queueMicrotask(() => choices.querySelector('button').focus());
});

// Reloading a journey keeps the original criterion instead of asking again.
if (getVoyageCriterion()) enterVoyage();
