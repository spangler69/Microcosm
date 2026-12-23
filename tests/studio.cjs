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
assert.throws(()=>S.normalize({...d,version:2}),/supported/);assert.throws(()=>S.normalize({...d,preset:'toString'}),/Unknown/);assert.throws(()=>S.normalize({...d,extent:100}),/Unknown/);
assert.deepEqual(signatures,Object.fromEntries(Object.entries(W.presets).map(([k,v])=>[k,W.compile(v).signature])));
console.log('PASS rejected invalid or conflicting edits; baseline manifests unchanged');
// Test the actual shared renderer using a finite-coordinate Canvas oracle.
const finite=(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),'non-finite rendering coordinate');};
const gradient=()=>({addColorStop:finite});let polygons=0;
const fake=new Proxy({createLinearGradient:(...a)=>{finite(...a);return gradient();},createRadialGradient:(...a)=>{finite(...a);return gradient();},fill(){polygons++;}}, {get:(o,k)=>k in o?o[k]:finite});
const canvas=()=>({width:1400,height:880,getContext:()=>fake});
const context=vm.createContext({document:{createElement:canvas},Path2D:class {moveTo(...a){finite(...a);}lineTo(...a){finite(...a);}quadraticCurveTo(...a){finite(...a);}closePath(){};}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../docs/habitat-renderer.js'),'utf8'),context);
const tall=S.replace(changed,id,{height:6});const renderer=context.HabitatRenderer.renderer(canvas(),S.view(tall));
for(let a=0;a<4;a++){
 renderer.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});
 for(const pt of [[4,5],[12.5,9.5],[30,30]]){const p=renderer.projection(...pt),out=renderer.groundPoint(...p);assert(Math.hypot(pt[0]-out[0],pt[1]-out[1])<1e-8);}
 renderer.rotate(1);renderer.zoom(1.1);renderer.pan(8,-4);
}
assert(polygons>500);
const view=renderer.view(),next=context.HabitatRenderer.renderer(canvas(),S.view(tall));next.setView(view);
assert.deepEqual(Array.from(next.projection(10,10,2)),Array.from(renderer.projection(10,10,2)));
console.log('PASS shared renderer draws tall architectural masses with finite geometry; inverse projection and camera preservation across edits');
