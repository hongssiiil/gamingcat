import { starAppearance, WATERMARKS } from './ending-art.js?v=2';

// The whole constellation travels inside the link, after '#', so no server ever
// receives or keeps it: star kinds, the star pattern's seed and the picture name.
const VERSION='1';
// Only ever append here: links already saved by players refer to these positions.
export const SHARE_THEMES=Object.freeze(['loneSail','twinSail','lanternCat','cradleCat','cat','compass','traveler']);
const KINDS={followed:'f',direct:'d',memory:'m',empty:'e',escape:'x'};
const RECORDS={f:{hasRecord:true,accepted:true},d:{hasRecord:true,accepted:false},m:{hasRecord:true,accepted:null},e:{hasRecord:false},x:{hasRecord:true,black:true}};
// Where phones can open the constellation when the game runs on a developer's own machine.
export const PUBLIC_GAME_URL='https://hongssiiil.github.io/gamingcat/';

export function encodeConstellation({theme,records,seed,tokenUsed}){
    const index=SHARE_THEMES.indexOf(theme);if(index<0||!records.length)throw Error('nothing to share');
    const stars=records.map(r=>{const k=KINDS[starAppearance(r).kind];return r.tokenUsed?k.toUpperCase():k;}).join('');
    return [VERSION,index,stars,(seed>>>0).toString(36),tokenUsed?1:0].join('.');
}
export function decodeConstellation(code){
    const match=/^1\.(\d)\.([fdmexFDMEX]{1,9})\.([0-9a-z]{1,7})\.([01])$/.exec(String(code));
    const theme=match&&SHARE_THEMES[match[1]],seed=match&&parseInt(match[3],36);
    if(!theme||!WATERMARKS[theme]||seed>0xffffffff)return null;
    const records=[...match[2]].map(k=>({...RECORDS[k.toLowerCase()],tokenUsed:k!==k.toLowerCase()}));
    // The older nine-scene endings use a fixed star layout; the voyage ones use the seed.
    return {theme,records,seed,voyage:Number(match[1])<4,tokenUsed:match[4]==='1'};
}
const privateHost=host=>!host||host==='localhost'||/\.(localhost|local|test)$/.test(host)||/^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(host)||host==='[::1]';
export function constellationLink(data,page=globalThis.location){
    const base=page&&/^https?:$/.test(page.protocol)&&!privateHost(page.hostname)?page.href:PUBLIC_GAME_URL;
    const url=new URL('star.html',base);url.hash=encodeConstellation(data);return url.href;
}
