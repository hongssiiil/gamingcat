// 16-bit style star sprites, rasterised on a tiny grid so every edge is a
// hard pixel. Each sprite is a two-frame strip (rest, twinkle) that CSS steps
// through; no smoothing or blur anywhere.
// A regular n-pointed star (outer radius .5) for the shapes not drawn by hand.
const pointed=(n,inner,turn=-Math.PI/2)=>Array.from({length:n*2},(_,i)=>{const r=i%2?inner:.5,a=turn+i*Math.PI/n;return [.5+Math.cos(a)*r,.5+Math.sin(a)*r];});
const SHAPES={
    four:[[.5,0],[.6,.4],[1,.5],[.6,.6],[.5,1],[.4,.6],[0,.5],[.4,.4]],
    five:[[.5,0],[.62,.36],[1,.37],[.69,.59],[.8,.97],[.5,.75],[.2,.97],[.31,.59],[0,.37],[.38,.36]],
    six:[[.5,0],[.63,.27],[.94,.25],[.76,.5],[.94,.75],[.63,.73],[.5,1],[.37,.73],[.06,.75],[.24,.5],[.06,.25],[.37,.27]],
    eight:[[.5,0],[.6,.3],[.86,.14],[.7,.4],[1,.5],[.7,.6],[.86,.86],[.6,.7],[.5,1],[.4,.7],[.14,.86],[.3,.6],[0,.5],[.3,.4],[.14,.14],[.4,.3]],
    seven:pointed(7,.24),
    // a glint: four long rays with short ones between
    glint:Array.from({length:16},(_,i)=>{const r=[.5,.13,.3,.13][i%4],a=-Math.PI/2+i*Math.PI/8;return [.5+Math.cos(a)*r,.5+Math.sin(a)*r];}),
    // the six-point star turned to lie on its side
    sixturn:pointed(6,.27,0),
    // the four-point star turned 45 degrees
    xstar:pointed(4,.15,-Math.PI/4),
    // a round sun of twelve short rays
    burst:pointed(12,.34),
};
// outline, shade, body, light, core, glow — muted night-sky tones. Every choice
// star has its own shape-and-colour pair; the three on one compass never share a shape.
export const STAR_PALETTES={
    blaze:{shape:'eight',colors:['#2e1408','#93452a','#d1784a','#e8b07a','#f6e2c2'],glow:'#e0905c'},
    hearth:{shape:'five',colors:['#2e2210','#8e6a2e','#cfa75a','#e6cd8e','#f7ecd0'],glow:'#e3c27a'},
    wind:{shape:'four',colors:['#10232e','#3a7590','#6eaec4','#a9d4e0','#eef7fa'],glow:'#8cc6d8'},
    thread:{shape:'glint',colors:['#2c2814','#8a7c44','#c3b273','#e0d4a2','#f7f2dc'],glow:'#d8c98e'},
    tide:{shape:'six',colors:['#11282a','#3d7466','#6ea898','#a8d0c2','#eef7f2'],glow:'#88c2b0'},
    current:{shape:'seven',colors:['#101c34','#35558c','#6585bf','#a4bde0','#eef3fa'],glow:'#7f9fd6'},
    kin:{shape:'five',colors:['#2e161a','#8c4c56','#c48585','#e0b7a8','#f8ebe4'],glow:'#d69a94'},
    sprout:{shape:'six',colors:['#162812','#4c7a3a','#86b26a','#bcd7a0','#f2f8ea'],glow:'#9cc684'},
    ash:{shape:'xstar',colors:['#181a22','#4a4f60','#7a7f93','#adb1c2','#eceef4'],glow:'#9196ab'},
    lantern:{shape:'burst',colors:['#2a1a0a','#86592a','#c08a48','#e2bd84','#f8ead0'],glow:'#d6a464'},
    ember:{shape:'xstar',colors:['#2c0e10','#8a3434','#c4625a','#e29a8a','#f8e2da'],glow:'#d27a6e'},
    moon:{shape:'sixturn',colors:['#22221a','#76745a','#b4b08c','#dcd8b8','#fbf9ec'],glow:'#c8c4a0'},
    shift:{shape:'eight',colors:['#1e1634','#5a4890','#8c7cc2','#c0b4e0','#f5f2fb'],glow:'#a597d6'},
    mist:{shape:'four',colors:['#1a2128','#56636e','#8796a2','#bac5ce','#eef2f5'],glow:'#a2b2be'},
};
// Each compass star name gets a light that matches its mood; shapes and motion
// differ as well as colour, so the stars stay distinct without relying on hue.
// One theme per name, so no two choices ever look alike (해류 타기 is the same
// choice on both the reef and the storm, so it keeps one star).
export const STAR_THEMES={
    개척:'blaze',정착:'hearth',자유:'wind',
    '암초 퍼즐':'thread',우회:'tide','해류 타기':'current',
    동행:'kin',나눔:'sprout',무시:'ash',
    정박:'lantern','돌파 퍼즐':'ember',
    같아:'moon',달라졌어:'shift','아직 모르겠어':'mist',
};
const GRID=15,PAD=2,SIZE=GRID+PAD*2,HALO=7,FULL=SIZE+HALO*2;
function inside(poly,x,y){
    let hit=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [xi,yi]=poly[i],[xj,yj]=poly[j];
        if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;
    }
    return hit;
}
// Returns a SIZE×SIZE array of palette indexes (-1 = empty).
export function starPixels(shape,bright=false){
    const poly=SHAPES[shape]??SHAPES.five,cells=Array.from({length:SIZE},()=>Array(SIZE).fill(-1));
    for(let y=0;y<GRID;y++)for(let x=0;x<GRID;x++)if(inside(poly,(x+.5)/GRID,(y+.5)/GRID))cells[y+PAD][x+PAD]=2;
    const c=Math.floor(SIZE/2);
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
        if(cells[y][x]!==2)continue;
        cells[y][x]=x+y>c*2+3?1:x+y<c*2-1?3:2;
    }
    // Small core; on the bright frame only the core grows by one pixel.
    for(const [dx,dy] of [[0,0],...(bright?[[1,0],[-1,0],[0,1],[0,-1]]:[])])if(cells[c+dy][c+dx]>=0)cells[c+dy][c+dx]=4;
    const out=cells.map(r=>[...r]);
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
        if(cells[y][x]>=0)continue;
        if([[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>cells[y+dy]?.[x+dx]>=0))out[y][x]=0;
    }
    return out;
}
// Stepped rings of light around the star: the sky brightens around it in
// whole pixels instead of a blur. The bright frame widens the rings by one.
export function haloAlpha(dx,dy,bright=false){
    const d=Math.hypot(dx,dy)-(bright?0:1);
    return d<7?.34:d<9.5?.22:d<12?.12:d<14?.05:0;
}
const cache=new Map();
// A data URL of the two-frame strip, or '' where no canvas is available.
export function starSprite(theme){
    if(cache.has(theme))return cache.get(theme);
    const palette=STAR_PALETTES[theme]??STAR_PALETTES.hearth,canvas=document.createElement('canvas');
    const ctx=canvas.getContext?.('2d');if(!ctx)return '';
    canvas.width=FULL*2;canvas.height=FULL;
    const mid=(FULL-1)/2;
    [false,true].forEach((bright,frame)=>{
        const ox=frame*FULL;ctx.fillStyle=palette.glow;
        for(let y=0;y<FULL;y++)for(let x=0;x<FULL;x++){
            const a=haloAlpha(x-mid,y-mid,bright);if(!a)continue;
            ctx.globalAlpha=a;ctx.fillRect(ox+x,y,1,1);
        }
        ctx.globalAlpha=1;
        starPixels(palette.shape,bright).forEach((row,y)=>row.forEach((v,x)=>{
            if(v<0)return;ctx.fillStyle=palette.colors[v];ctx.fillRect(ox+HALO+x,HALO+y,1,1);
        }));
    });
    const url=canvas.toDataURL();cache.set(theme,url);return url;
}
