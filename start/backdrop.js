// A decorative still frame using the existing harbor cutscene artwork.
const canvas = document.querySelector('.start-backdrop');
const context = canvas?.getContext('2d');
const names = ['01-sky-sea-base', '02-cloud-bank', '03-distant-island', '15-pier-approved', '07-guiding-star'];

if (context) {
    Promise.all(names.map(name => new Promise(resolve => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => resolve(null);
        image.src = new URL(`../images/opening/${name}.png`, import.meta.url).href;
    }))).then(([sea, clouds, island, pier, star]) => {
        context.imageSmoothingEnabled = false;
        if (sea) context.drawImage(sea, 0, 0, 1672, 941);
        if (clouds) {
            context.globalAlpha = .35;
            context.drawImage(clouds, 0, 330, 1672, 310, -170, 95, 1500, 280);
            context.drawImage(clouds, 0, 330, 1672, 310, 440, 250, 1350, 250);
            context.globalAlpha = 1;
        }
        if (island) context.drawImage(island, 65, 215, 2050, 285, 1000, 526, 640, 89);
        if (pier) context.drawImage(pier, 0, 342, 1000, 600);
        if (star) context.drawImage(star, 470, 480, 320, 320, 1340, 254, 38, 38);
        canvas.classList.add('is-ready');
    });
}
