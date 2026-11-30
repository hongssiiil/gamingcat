import { beginVoyage, getVoyageCriterion } from '../script/road.js';
import './backdrop.js';
import { playHarborOpening } from './opening.js';

const choices = document.querySelector('.start-choices');
const roadNavigationButton = document.querySelector('#show-road');
let starting = false;

function enterVoyage() {
    document.body.classList.add('game-started');
    roadNavigationButton.click();
    document.querySelector('#road-view')?.focus({ preventScroll: true });
}

choices.addEventListener('click', async event => {
    const button = event.target.closest('button[data-criterion]');
    if (!button || starting) return;
    starting = true;
    choices.querySelectorAll('button').forEach(choice => { choice.disabled = true; });
    try {
        await playHarborOpening();
        if (beginVoyage(button.dataset.criterion)) enterVoyage();
    } finally {
        starting = false;
        choices.querySelectorAll('button').forEach(choice => { choice.disabled = false; });
    }
});

document.addEventListener('journey-restarted', () => {
    document.body.classList.remove('game-started');
    queueMicrotask(() => choices.querySelector('button').focus());
});

// Reloading a journey keeps the original criterion instead of asking again.
if (getVoyageCriterion()) enterVoyage();
