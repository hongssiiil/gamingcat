import test from 'node:test';
import assert from 'node:assert/strict';
import {qrCode,errorCorrection,QR_MAX_BYTES} from './qr-code.js';

test('error correction matches the published HELLO WORLD 1-M example',()=>{
    assert.deepEqual(errorCorrection([32,91,11,120,209,114,220,77,67,64,236,17,236,17,236,17],10),[196,35,39,119,235,215,231,226,93,23]);
});
test('the code grows with its text, keeps the three finders and refuses text that cannot fit',()=>{
    for(const [length,size] of [[1,21],[14,21],[15,25],[62,33],[84,37],[106,41]]){
        const code=qrCode('a'.repeat(length));assert.equal(code.length,size);
        for(const [x,y] of [[0,0],[size-7,0],[0,size-7]])for(let i=0;i<7;i++){assert.equal(code[y][x+i],true);assert.equal(code[y+i][x],true);assert.equal(code[y+3][x+3],true);}
    }
    assert.equal(QR_MAX_BYTES,106);assert.throws(()=>qrCode('a'.repeat(107)),RangeError);
});
