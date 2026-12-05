// A decorative still frame using the existing harbor cutscene artwork.
import { PAIR_IMAGES, drawSeatedPair } from './pier-pair.js';
const canvas = document.querySelector('.start-backdrop');
const context = canvas?.getContext('2d');
const names = ['01-sky-sea-base', '02-cloud-bank', '03-distant-island', '07-guiding-star', ...PAIR_IMAGES];

if (context) {
    Promise.all(names.map(name => new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve([name, image]);
        image.onerror = () => resolve([name, null]);
        image.src = new URL(`../images/opening/${name}.png`, import.meta.url).href;
    }))).then(loaded => {
        const images = Object.fromEntries(loaded);
        const { '01-sky-sea-base': sea, '02-cloud-bank': clouds, '03-distant-island': island, '07-guiding-star': star } = images;
        context.imageSmoothingEnabled = false;
        if (sea) context.drawImage(sea, 0, 0, 1672, 941);
        if (clouds) {
            context.globalAlpha = .35;
            context.drawImage(clouds, 0, 330, 1672, 310, -170, 95, 1500, 280);
            context.drawImage(clouds, 0, 330, 1672, 310, 440, 250, 1350, 250);
            context.globalAlpha = 1;
        }
        if (island) context.drawImage(island, 65, 215, 2050, 285, 1000, 526, 640, 89);
        // The seated player and Tiny, drawn exactly as in the cutscene.
        if (PAIR_IMAGES.every(name => images[name])) {
            context.save(); context.translate(0, 342); context.scale(1000 / 1672, 600 / 941);
            drawSeatedPair(context, images);
            context.restore();
        } else if (images['15-pier-approved']) context.drawImage(images['15-pier-approved'], 0, 342, 1000, 600);
        if (star) context.drawImage(star, 470, 480, 320, 320, 1340, 254, 38, 38);
        canvas.classList.add('is-ready');
    });
}
