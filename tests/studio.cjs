'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const W=require('../docs/world.js'),S=require('../docs/studio-model.js');
const find=(d,type='house',operation='add',id)=>{const w=S.base(d.preset,d.extent);for(let y=1;y<w.height-1;y++)for(let x=1;x<w.width-1;x++)try{return S.place(d,operation,{x,y,type,id});}catch(_){}throw Error('No valid cell in test');};
const signatures=Object.fromEntries(Object.entries(W.presets).map(([k,d])=>[k,W.compile(d).signature]));
for(const preset of Object.keys(W.presets))for(const extent of W.EXTENTS){
 const d=S.initial(preset,extent),w=W.compile(W.selection(preset,extent));
 assert.deepEqual(S.view(d).site(),w.site());assert.equal(S.view(d).extent,extent);assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(d))),d);
 const empty=S.clear(d);assert.equal(empty.buildings.length,0);assert.equal(S.view(empty).site().filter(x=>x===2).length,w.site().filter(x=>x===2).length+d.buildings.reduce((n,b)=>n+b.w*b.d,0));
}
console.log('PASS all 12 preset/extent draft copies, shared terrain, empty sites and manifest round trips');
let d=S.initial('expanded',32),original=JSON.stringify(d),result=find(d,'house');assert.equal(JSON.stringify(d),original);d=result.draft;const id=result.selected;let b=d.buildings.find(q=>q.id===id);
assert.equal(d.buildings.length,7);assert.equal(b.type,'house');
const changed=S.replace(d,id,{name:'My house',height:2.75,type:'apartment'});assert.equal(changed.buildings.find(q=>q.id===id).height,2.75);
const rotated=S.rotate(changed,id);assert.equal(rotated.buildings.find(q=>q.id===id).orientation,90);
const duplicated=find(rotated,'house','duplicate',id);assert.equal(duplicated.draft.buildings.length,8);assert.notEqual(duplicated.selected,id);assert.equal(duplicated.draft.buildings.find(q=>q.id===duplicated.selected).height,2.75);
const moved=find(duplicated.draft,'house','move',id);assert.equal(moved.draft.buildings.length,8);assert.equal(moved.selected,id);assert.equal(S.remove(moved.draft,id).buildings.length,7);
const asymmetric=find(S.clear(d),'fire').draft;const q=asymmetric.buildings[0];const turn=S.rotate(asymmetric,q.id).buildings[0];assert.equal(turn.w,q.d);assert.equal(turn.d,q.w);assert.equal(turn.orientation,90);
console.log('PASS add, edit type and dimensions, quarter-turn footprint, duplicate, move and remove with stable identity');
const h=S.history(d);assert(!h.canUndo);h.commit(changed);assert(h.canUndo);assert.equal(h.current.buildings.find(q=>q.id===id).name,'My house');assert(h.undo());assert.deepEqual(h.current,d);assert(h.redo());assert.deepEqual(h.current,changed);h.undo();h.commit(rotated);assert(!h.canRedo);
const before=h.current;assert.throws(()=>h.commit({...before,buildings:[...before.buildings,before.buildings[0]]}),/unique/);assert.deepEqual(h.current,before);const copy=h.current;copy.buildings=[];assert.notDeepEqual(h.current,copy);
console.log('PASS transactional edit history, undo/redo, redo invalidation and defensive copies');
const w=S.base(d.preset,d.extent),bad=(patch,pattern)=>assert.throws(()=>S.replace(d,id,patch),pattern);
bad({x:0},/boundary/);bad({w:0},/Width and depth/);bad({height:6.25},/Height/);bad({height:NaN},/Height/);bad({orientation:45},/quarter turn/);bad({name:' '},/name/);bad({type:'__proto__'},/Unknown/);bad({id:'new'},/identity/);
const other=d.buildings[0];bad({x:other.x,y:other.y,w:1,d:1},/overlap/);
const river=w.xy(Array.from({length:w.area},(_,i)=>i).find(k=>{const [x,y]=w.xy(k);return y>0&&y<w.height-1&&w.water(x,y);}));bad({x:river[0],y:river[1],w:1,d:1},/river/);
const reserved=S.reserved(w),freePath=[...reserved.paths].find(k=>!w.water(...w.xy(k)));const [px,py]=w.xy(freePath);bad({x:px,y:py,w:1,d:1},/path|bridge/);
const baseCopy=S.clear(d);const site=[...reserved.services].find(k=>!reserved.paths.has(k));if(site!==undefined){const [x,y]=w.xy(site);assert.throws(()=>S.place(baseCopy,'add',{x,y,type:'house'}),/activity court|path|river/);}
assert.throws(()=>S.normalize({...d,version:3}),/supported/);assert.throws(()=>S.normalize({...d,preset:'toString'}),/Unknown/);assert.throws(()=>S.normalize({...d,extent:100}),/Unknown/);
assert.deepEqual(signatures,Object.fromEntries(Object.entries(W.presets).map(([k,v])=>[k,W.compile(v).signature])));
console.log('PASS rejected invalid or conflicting edits; baseline manifests unchanged');
// M0.12b: migrate version 1, retain complete geometry and validate whole compositions.
const legacy=JSON.parse(JSON.stringify(d));legacy.version=1;delete legacy.templates;for(const b of legacy.buildings)delete b.volumes;
assert.deepEqual(S.normalize(legacy),d);
const bare=S.initial('expanded',32,true),placed=S.place(bare,'add',{x:3,y:3,type:'house'}),cid=placed.selected;
const wing=S.addVolume(placed.draft,cid,'wing'),upper=S.addVolume(wing.draft,cid,'upper','base'),composed=upper.draft,cb=composed.buildings[0];
assert.equal(S.parts(cb).length,3);assert.equal(S.bounds(cb).height,2.5);assert.equal(S.view(composed).site().filter(k=>k===1).length-S.view(bare).site().filter(k=>k===1).length,8);
let spun=composed;for(let n=0;n<4;n++)spun=S.rotate(spun,cid);assert.deepEqual(spun,composed);
const mod=S.editVolume(composed,cid,upper.volume,{height:2,name:'Loft'});assert.equal(S.bounds(mod.buildings[0]).height,3.25);
assert.throws(()=>S.editVolume(composed,cid,upper.volume,{z:1.5}),/roof/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:0}),/intersect/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:-8}),/connect|boundary/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:2,w:8,d:4}),/path|bridge|river/);
const over=S.addVolume(composed,cid,'upper',wing.volume);assert.throws(()=>S.removeVolume(over.draft,cid,wing.volume),/roof|connect/);
assert.throws(()=>S.place(composed,'add',{x:5,y:3,type:'house'}),/overlap/);
assert.throws(()=>S.replace(composed,cid,{x:1,y:1,volumes:[{...cb.volumes[0],dx:-2},cb.volumes[1]]}),/boundary/);
const saved=S.saveTemplate(mod,cid,'Stepped house');assert.equal(saved.draft.templates.length,1);const choice='template:'+saved.template;
assert.equal(S.labelForChoice(saved.draft,choice),'Stepped house');const placedCopy=find(saved.draft,choice);const cp=placedCopy.draft.buildings.at(-1);
assert.deepEqual(cp.volumes,mod.buildings[0].volumes);assert.notEqual(cp.id,cid);
const movedCopy=find(placedCopy.draft,'house','move',cp.id);assert.deepEqual(movedCopy.draft.buildings.find(v=>v.id===cp.id).volumes,cp.volumes);
assert.deepEqual(S.initial('campus',16,true,saved.draft.templates).templates,saved.draft.templates);
assert.deepEqual(S.clear(saved.draft).templates,saved.draft.templates);assert.deepEqual(S.removeTemplate(placedCopy.draft,saved.template).buildings,placedCopy.draft.buildings);
const mh=S.history(composed);mh.commit(mod);mh.commit(saved.draft);assert(mh.undo());assert.deepEqual(mh.current,mod);assert(mh.redo());assert.deepEqual(mh.current,saved.draft);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(saved.draft))),saved.draft);
assert.throws(()=>S.normalize({...saved.draft,version:1}),/Version 1/);
console.log('PASS modular massing, exact projected footprint, roof support, collision and connectivity, four rotations, independent reusable templates, history and v1 migration');
// Test the actual shared renderer using a finite-coordinate Canvas oracle.
const finite=(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),'non-finite rendering coordinate');};
const gradient=()=>({addColorStop:finite});let polygons=0;
const fake=new Proxy({createLinearGradient:(...a)=>{finite(...a);return gradient();},createRadialGradient:(...a)=>{finite(...a);return gradient();},fill(){polygons++;}}, {get:(o,k)=>k in o?o[k]:finite});
const canvas=()=>({width:1400,height:880,getContext:()=>fake});
const context=vm.createContext({document:{createElement:canvas},Path2D:class {moveTo(...a){finite(...a);}lineTo(...a){finite(...a);}quadraticCurveTo(...a){finite(...a);}closePath(){};}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../docs/habitat-renderer.js'),'utf8'),context);
const tall=S.replace(mod,cid,{height:1.25});const renderer=context.HabitatRenderer.renderer(canvas(),S.view(tall));
for(let a=0;a<4;a++){
 renderer.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});
 for(const pt of [[4,5],[12.5,9.5],[30,30]]){const p=renderer.projection(...pt),out=renderer.groundPoint(...p);assert(Math.hypot(pt[0]-out[0],pt[1]-out[1])<1e-8);}
 renderer.rotate(1);renderer.zoom(1.1);renderer.pan(8,-4);
}
assert(polygons>500);
const view=renderer.view(),next=context.HabitatRenderer.renderer(canvas(),S.view(tall));next.setView(view);
assert.deepEqual(Array.from(next.projection(10,10,2)),Array.from(renderer.projection(10,10,2)));
console.log('PASS shared renderer draws tall architectural masses with finite geometry; inverse projection and camera preservation across edits');
