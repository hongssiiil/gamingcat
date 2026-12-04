// Small original bitmap-style glyphs. Rectangles stay on the pixel grid;
// platform emoji rendering cannot change the game's icon style.
const glyphs = {
    leaf: ['0000000000110000','0000000111110000','0000011111110000','0001111111110000','0011111101110000','0011111011100000','0011110111100000','0001101111000000','0001011110000000','0010111000000000','0100000000000000'],
    moon: ['0000011111000000','0001111100000000','0011111000000000','0111110000000000','0111110000000000','1111110000000000','1111110000000000','0111111000001000','0111111100011000','0011111111110000','0001111111100000','0000011110000000'],
    rain: ['0000001100000000','0000001100000000','0000011110000000','0000111111000000','0001111111100000','0011111111110000','0011111111110000','0011111111110000','0001111111100000','0000111111000000','0000011110000000'],
    star: ['0000001100000000','0000001100000000','0000011110000000','0111111111111000','0011111111110000','0001111111100000','0000111111000000','0001111111100000','0001110011100000','0011100001110000','0011000000110000'],
    paw: ['0001100110000000','0001100110000000','1100000000110000','1100000000110000','0000011000000000','0001111110000000','0011111111000000','0011111111000000','0001100110000000'],
};
const colors = {leaf:'#49633c',moon:'#6e614b',rain:'#557486',star:'#9b733b',paw:'#e0c799'};
export function pixelIcon(name, label = '') {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 16 16');
    svg.setAttribute('shape-rendering','crispEdges');
    svg.setAttribute('class','road-pixel-icon');
    if(label){svg.setAttribute('role','img');svg.setAttribute('aria-label',label);}else svg.setAttribute('aria-hidden','true');
    if(name==='cat-fur'||name==='cat-claw'){
        const rows=name==='cat-fur'?[
            '................','................','......ss........','...ssshhss......',
            '..shlllhhhss....','..sllllllhhhs...','.shllllllhhhhs..','.slllllllhhhhhs.',
            '..slllllllhhhhs.','.shhlllllllhhs..','.shhhllllllls...','..shhhlllllls...',
            '...sshhllhss....','.....sssss......','................','................'
        ]:[
            '................','...........ss...','..........shs...','.........shhs...',
            '........shlhs...','.......shllhs...','......shllhs....','.....shlllhs....',
            '....shlllhs.....','...shlllss......','...shhss........','....ss..........',
            '................','................','................','................'
        ];
        const palette=name==='cat-fur'
            ?{s:'#9299a1',h:'#c5cbd1',l:'#fffefd'}
            :{s:'#665344',h:'#c2ac87',l:'#fff0c9'};
        rows.forEach((row,y)=>Array.from(row).forEach((cell,x)=>{
            if(!palette[cell])return;
            const r=document.createElementNS(svg.namespaceURI,'rect');
            for(const [key,value] of Object.entries({x,y,width:1,height:1,fill:palette[cell]}))r.setAttribute(key,value);
            svg.append(r);
        }));
        return svg;
    }
    if(name==='chart'){
        svg.setAttribute('viewBox','0 0 24 24');
        for(const [fill,d] of [
            ['#33251b','M5 3h13v2h2v14h-2v2H5v-2H3V5h2z'],
            ['#a67d45','M5 5h13v14H5z'],['#ead19a','M7 5h9v14H7z'],
            ['#fff0c4','M7 5h3v14H7zM5 4h12v2H5z'],
            ['#c6a66b','M14 6h2v12h-2zM5 18h12v2H5z'],
            ['#715131','M4 6h2v11H4zM17 6h2v11h-2zM5 17h12v1H5z'],
            ['#913f37','M6 10h11v3H6zM10 13h2v4h-2zM12 13h2v3h-2z'],
            ['#d08b61','M6 10h11v1H6z'],['#e3ba62','M10 10h4v4h-4z'],
            ['#78502e','M11 11h2v2h-2z'],['#fff0c4','M19 2h1v1h1v1h-1v1h-1V4h-1V3h1z']
        ]){
            const path=document.createElementNS(svg.namespaceURI,'path');
            path.setAttribute('fill',fill);path.setAttribute('d',d);svg.append(path);
        }
        return svg;
    }
    for(const [y,row] of (glyphs[name] || glyphs.star).entries()) for(const [x,pixel] of [...row].entries()) if(pixel==='1') {
        const r=document.createElementNS(svg.namespaceURI,'rect');
        r.setAttribute('x',x);r.setAttribute('y',y+2);r.setAttribute('width',1);r.setAttribute('height',1);r.setAttribute('fill',colors[name]||colors.star);svg.append(r);
    }
    return svg;
}
