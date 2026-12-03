import { beginVoyage, getVoyageCriterion } from '../script/road.js';
import './backdrop.js';
import { playHarborOpening } from './opening.js';

const launch = document.querySelector('#start-launch');
const roadNavigationButton = document.querySelector('#show-road');
const DEFAULT_CRITERION = 'safety';
let starting = false;

function enterVoyage() {
    document.body.classList.add('game-started');
    roadNavigationButton.click();
}

launch.addEventListener('click', async () => {
    if (starting) return;
    starting = true;
    launch.disabled = true;
    try {
        await playHarborOpening();
        if (beginVoyage(DEFAULT_CRITERION)) enterVoyage();
    } finally {
        starting = false;
        launch.disabled = false;
    }
});

document.addEventListener('journey-restarted', () => {
    launch.disabled = false;
    document.body.classList.remove('game-started');
    queueMicrotask(() => launch.focus());
});

// Reloading a journey keeps the original criterion instead of asking again.
if (getVoyageCriterion()) enterVoyage();
