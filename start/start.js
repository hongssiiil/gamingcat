import { beginVoyage, getVoyageCriterion } from '../script/road.js';

const choices = document.querySelector('.start-choices');
const roadNavigationButton = document.querySelector('#show-road');

function enterVoyage() {
    // The opening cutscene is temporarily omitted. Its place is after this choice.
    document.body.classList.add('game-started');
    roadNavigationButton.click();
}

choices.addEventListener('click', event => {
    const button = event.target.closest('button[data-criterion]');
    if (button && beginVoyage(button.dataset.criterion)) enterVoyage();
});

document.addEventListener('journey-restarted', () => {
    document.body.classList.remove('game-started');
    queueMicrotask(() => choices.querySelector('button').focus());
});

// Reloading a journey keeps the original criterion instead of asking again.
if (getVoyageCriterion()) enterVoyage();
