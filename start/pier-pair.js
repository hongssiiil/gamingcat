// The player and Tiny seated on the pier, as the opening cutscene shows them.
// Shared by the title screen and the cutscene so both use the same cat.
// Draws in the artwork's own 1672×941 space; callers set the transform.
export const PAIR_IMAGES=['04-wooden-pier','15-pier-approved','16-pier-gray-trim','10-cat-original'];
const cape=[[963,490],[951,534],[941,589],[885,595],[885,545],[925,520]];
const replacedCat=[[1043,430],[1064,445],[1084,430],[1108,461],[1110,488],[1136,488],[1146,508],[1133,526],[1130,544],[1104,561],[1055,563],[1031,549],[1027,518],[1034,484],[1034,452]];
function path(ctx,points){ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);ctx.closePath();}
export function drawSeatedPair(ctx,images){
    ctx.drawImage(images['04-wooden-pier'],0,0,1672,941);
    // Preserve the selected seated pose; remove only the illustrated cat and moving cloth.
    ctx.save();ctx.beginPath();ctx.rect(0,0,1672,941);path(ctx,cape);path(ctx,replacedCat);ctx.clip('evenodd');
    ctx.drawImage(images['15-pier-approved'],0,0,1672,941);ctx.restore();
    // Limit the recolor to the two clothing bands, keeping the rest exact.
    ctx.drawImage(images['16-pier-gray-trim'],951,552,28,18,951,552,28,18);
    ctx.drawImage(images['16-pier-gray-trim'],980,528,38,26,980,528,38,26);
    ctx.save();ctx.beginPath();path(ctx,cape);ctx.clip();ctx.drawImage(images['15-pier-approved'],0,0,1672,941);ctx.restore();
    // Tiny: the cutscene's cat, drawn over the spot the illustrated cat was removed from.
    ctx.save();ctx.translate(1012,480);ctx.scale(.0875,.0875);ctx.drawImage(images['10-cat-original'],0,0);ctx.restore();
}
