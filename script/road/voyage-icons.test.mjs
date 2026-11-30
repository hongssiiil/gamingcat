import test from 'node:test';
import assert from 'node:assert/strict';
import { VOYAGE_ICONS, STORM_ICON, PALETTE } from './voyage-icons.js';

test('voyage and storm icons are 32-pixel-wide grids using only palette colours',()=>{
    assert.equal(VOYAGE_ICONS.length,3);
    for(const rows of [...VOYAGE_ICONS,STORM_ICON]){
        assert.ok(rows.length<=32);
        for(const row of rows){
            assert.equal(row.length,32);
            for(const key of row)assert.ok(key==='.'||PALETTE[key],'unknown colour '+key);
        }
    }
});

test('a 90% icon is resampled on its pixel grid, keeping whole pixels and colours',async()=>{
    const {voyageIconRows}=await import('./voyage-icons.js');
    for(let lane=0;lane<3;lane++){
        const full=voyageIconRows(lane),small=voyageIconRows(lane,.9);
        assert.equal(small.length,Math.round(full.length*.9));
        for(const row of small){assert.equal(row.length,Math.round(32*.9));for(const key of row)assert.ok(key==='.'||PALETTE[key]);}
        assert.strictEqual(voyageIconRows(lane,.9),small,'resampled rows are cached');
    }
});
