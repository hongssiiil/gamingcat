import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoyageUI} from './compass-ui.js';
import {COMPASS_CHOICES} from './voyage-content.js';

class Element {
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attributes={};this.listeners={};this.hidden=false;}
 append(...children){for(const c of children){c.parent=this;this.children.push(c);}}
 replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 querySelector(s){return this.all().find(e=>e.className?.split(' ').includes(s.slice(1)));}
 all(){return this.children.flatMap(e=>[e,...e.all()]);}
 closest(s){return this.className?.split(' ').includes(s.slice(1))?this:this.parent?.closest(s);}
 focus(){document.activeElement=this;}
 click(){if(!this.disabled)this.onclick?.();}
 showModal(){this.open=true;}
 close(){this.open=false;}
}
function setup(reduced=false){
 globalThis.document={createElement:tag=>new Element(tag)};
 globalThis.matchMedia=()=>({matches:reduced});
 let frame,cancelled=0;globalThis.requestAnimationFrame=fn=>{frame=fn;return 1;};globalThis.cancelAnimationFrame=()=>{cancelled++;};
 const dialog=new Element('dialog'),ui=createVoyageUI(dialog),records=[];
 return {dialog,ui,records,tick:time=>frame?.(time),cancelled:()=>cancelled,button:label=>dialog.all().find(e=>e.tag==='button'&&e.textContent===label)};
}
test('stop and retry do not record; direct selection replaces timing before confirmation',()=>{
 const t=setup();t.ui.choose(COMPASS_CHOICES[0],i=>t.records.push(i));t.tick(1000);t.tick(1050);
 t.button('멈추기').click();assert.equal(t.records.length,0);assert.equal(t.button('이 항로로').hidden,false);
 t.button('다시 고르기').click();assert.equal(t.records.length,0);assert.equal(t.button('이 항로로').hidden,true);
 const stars=t.dialog.all().filter(e=>e.className==='compass-star');stars[2].click();stars[0].click();
 assert.equal(t.records.length,0);t.button('이 항로로').click();assert.deepEqual(t.records,[0]);assert.equal(t.dialog.open,false);assert.ok(t.cancelled()>0);
});
test('reduced motion permits direct choices and reflection has no recommended star',()=>{
 const t=setup(true);t.ui.choose(COMPASS_CHOICES[4],i=>t.records.push(i));
 assert.equal(t.dialog.querySelector('.compass-recommended'),undefined);
 const stars=t.dialog.all().filter(e=>e.className==='compass-star');stars[2].click();
 assert.equal(t.dialog.querySelector('.compass-needle').style.transform,'rotate(60deg)');
 t.button('이 항로로').click();assert.deepEqual(t.records,[2]);
});
test('keyboard repeat cannot stop and confirm on one held key',()=>{
 const t=setup();t.ui.choose(COMPASS_CHOICES[1],i=>t.records.push(i));
 const event={key:'Enter',target:t.button('멈추기'),preventDefault(){},stopPropagation(){},repeat:false};
 // The first key only closes Tiny's recommendation popup.
 assert.equal(t.dialog.querySelector('.compass-advice').hidden,false);
 t.dialog.listeners.keydown({...event,target:t.button('확인')});assert.equal(t.dialog.querySelector('.compass-advice').hidden,true);assert.deepEqual(t.records,[]);
 t.dialog.listeners.keydown(event);assert.deepEqual(t.records,[]);
 t.dialog.listeners.keydown({...event,repeat:true});assert.deepEqual(t.records,[]);
 t.dialog.listeners.keydown({...event,target:t.button('이 항로로')});assert.equal(t.records.length,1);
});
