// A small QR encoder (byte mode, error correction M, versions 1-6), enough for the
// ending's share link. Returns rows of booleans; true is a dark module.
const ECC=[0,10,16,26,18,24,16];      // error-correction codewords per block
const BLOCKS=[0,1,1,1,2,2,4];
const TOTAL=[0,26,44,70,100,134,172]; // all codewords
export const QR_MAX_BYTES=TOTAL[6]-ECC[6]*BLOCKS[6]-2;

const EXP=[],LOG=[];
for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d;}
const multiply=(a,b)=>a&&b?EXP[(LOG[a]+LOG[b])%255]:0;
export function errorCorrection(data,degree){
    let generator=[1];
    for(let i=0;i<degree;i++){
        const next=Array(generator.length+1).fill(0);
        generator.forEach((c,j)=>{next[j]^=c;next[j+1]^=multiply(c,EXP[i]);});
        generator=next;
    }
    const rest=[...data,...Array(degree).fill(0)];
    for(let i=0;i<data.length;i++){const lead=rest[i];if(lead)generator.forEach((c,j)=>{rest[i+j]^=multiply(c,lead);});}
    return rest.slice(data.length);
}
function codewords(bytes,version){
    const capacity=TOTAL[version]-ECC[version]*BLOCKS[version],bits=[];
    const put=(value,length)=>{for(let i=length-1;i>=0;i--)bits.push(value>>i&1);};
    put(4,4);put(bytes.length,8);for(const b of bytes)put(b,8);
    put(0,Math.min(4,capacity*8-bits.length));while(bits.length%8)bits.push(0);
    const data=[];for(let i=0;i<bits.length;i+=8)data.push(parseInt(bits.slice(i,i+8).join(''),2));
    for(let pad=0xec;data.length<capacity;pad^=0xec^0x11)data.push(pad);
    // Versions 1-6 at level M always split into equal blocks.
    const size=capacity/BLOCKS[version],blocks=Array.from({length:BLOCKS[version]},(_,i)=>data.slice(i*size,(i+1)*size));
    const ecc=blocks.map(b=>errorCorrection(b,ECC[version])),out=[];
    for(let i=0;i<size;i++)for(const b of blocks)out.push(b[i]);
    for(let i=0;i<ECC[version];i++)for(const b of ecc)out.push(b[i]);
    return out;
}
const MASKS=[(x,y)=>(x+y)%2===0,(x,y)=>y%2===0,(x,y)=>x%3===0,(x,y)=>(x+y)%3===0,
    (x,y)=>(Math.floor(y/2)+Math.floor(x/3))%2===0,(x,y)=>x*y%2+x*y%3===0,(x,y)=>(x*y%2+x*y%3)%2===0,(x,y)=>((x+y)%2+x*y%3)%2===0];
function penalty(grid){
    const size=grid.length;let score=0,dark=0;
    for(const at of [(a,b)=>grid[a][b],(a,b)=>grid[b][a]])for(let a=0;a<size;a++){
        let run=0,last=null,line='';
        for(let b=0;b<size;b++){const v=at(a,b);line+=v?1:0;if(v===last){run++;if(run===5)score+=3;else if(run>5)score++;}else{last=v;run=1;}}
        for(let i=0;i+11<=size;i++){const part=line.slice(i,i+11);if(part==='10111010000'||part==='00001011101')score+=40;}
    }
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
        if(grid[y][x])dark++;
        if(x&&y&&grid[y][x]===grid[y-1][x]&&grid[y][x]===grid[y][x-1]&&grid[y][x]===grid[y-1][x-1])score+=3;
    }
    return score+10*Math.floor(Math.abs(dark*20-size*size*10)/(size*size));
}
export function qrCode(text,forcedMask=null){
    const bytes=[...new TextEncoder().encode(text)];
    let version=1;while(version<=6&&TOTAL[version]-ECC[version]*BLOCKS[version]-2<bytes.length)version++;
    if(version>6)throw RangeError('QR text is too long');
    const size=17+version*4,grid=Array.from({length:size},()=>Array(size).fill(false)),fixed=Array.from({length:size},()=>Array(size).fill(false));
    const set=(x,y,dark)=>{if(x<0||y<0||x>=size||y>=size)return;grid[y][x]=dark;fixed[y][x]=true;};
    for(let i=0;i<size;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
    for(const [cx,cy] of [[3,3],[size-4,3],[3,size-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
        const ring=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,ring!==2&&ring!==4);
    }
    if(version>1){const c=size-7;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(c+dx,c+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);}
    const format=mask=>{
        let rest=mask;for(let i=0;i<10;i++)rest=rest<<1^(rest>>9)*0x537;   // level M is 00
        const bits=(mask<<10|rest)^0x5412,bit=i=>(bits>>i&1)===1;
        for(let i=0;i<6;i++)set(8,i,bit(i));
        set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
        for(let i=9;i<15;i++)set(14-i,8,bit(i));
        for(let i=0;i<8;i++)set(size-1-i,8,bit(i));
        for(let i=8;i<15;i++)set(8,size-15+i,bit(i));
        set(8,size-8,true);
    };
    format(0);
    const stream=codewords(bytes,version);let index=0;
    for(let right=size-1;right>0;right-=2){
        if(right===6)right=5;
        for(let step=0;step<size;step++)for(let side=0;side<2;side++){
            const x=right-side,y=(right+1&2)===0?size-1-step:step;
            if(fixed[y][x]||index>=stream.length*8)continue;
            grid[y][x]=(stream[index>>3]>>7-(index&7)&1)===1;index++;
        }
    }
    const flip=mask=>{for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(!fixed[y][x]&&MASKS[mask](x,y))grid[y][x]=!grid[y][x];};
    let best=forcedMask??0,lowest=Infinity;
    if(forcedMask===null)for(let mask=0;mask<8;mask++){flip(mask);format(mask);const score=penalty(grid);if(score<lowest){lowest=score;best=mask;}flip(mask);}
    flip(best);format(best);return grid;
}
