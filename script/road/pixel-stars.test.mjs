import test from 'node:test';
import assert from 'node:assert/strict';
import {STAR_THEMES,STAR_PALETTES,starPixels} from './pixel-stars.js';
import {COMPASS_CHOICES} from './voyage-content.js';

test('every compass star has its own picture, and one compass never repeats a shape',()=>{
    const names=[...new Set(COMPASS_CHOICES.flatMap(q=>q.stars))];
    for(const name of names)assert.ok(STAR_PALETTES[STAR_THEMES[name]],`${name} has no star`);
    // Different names never share a theme, and no two themes share both shape and colours.
    assert.equal(new Set(names.map(n=>STAR_THEMES[n])).size,names.length);
    const looks=names.map(n=>{const p=STAR_PALETTES[STAR_THEMES[n]];return p.shape+'|'+p.colors.join();});
    assert.equal(new Set(looks).size,names.length);
    for(const q of COMPASS_CHOICES){
        const shapes=q.stars.map(n=>STAR_PALETTES[STAR_THEMES[n]].shape);
        assert.equal(new Set(shapes).size,3,`${q.id} repeats a star shape`);
    }
});
test('every star shape rasterises to a visible star with a core',()=>{
    for(const {shape} of Object.values(STAR_PALETTES)){
        const cells=starPixels(shape).flat();
        assert.ok(cells.filter(v=>v>=1).length>=20,shape);assert.ok(cells.includes(4),shape);
    }
});
