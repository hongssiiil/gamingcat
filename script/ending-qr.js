import { qrCode } from './qr-code.js';
// Dark navy modules on moonlit cream: the ending's colours, with the contrast and the
// four-module margin that phone cameras need.
// Each module is a whole number of screen pixels, so the code stays crisp at any size.
export function drawQR(canvas,text,room=230){
    const code=qrCode(text),quiet=4,unit=Math.max(3,Math.floor(room/(code.length+quiet*2))),size=(code.length+quiet*2)*unit,ctx=canvas.getContext('2d');
    canvas.width=canvas.height=size;ctx.fillStyle='#f3ead0';ctx.fillRect(0,0,size,size);ctx.fillStyle='#0f1b33';
    code.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect((x+quiet)*unit,(y+quiet)*unit,unit,unit);}));
}
