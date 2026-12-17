'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const W=require('../docs/world.js'),N=require('../docs/wide-nav.js'),L=require('../docs/landscape.js'),B=require('../docs/buildings.js'),F=require('../docs/food.js'),R=require('../docs/residence.js');
const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8'),context=vm.createContext({console,Uint8Array,Uint16Array,Uint32Array,Int32Array,Float64Array,ArrayBuffer,DataView,WebAssembly,TextDecoder,TextEncoder,MicroWorld:W});
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].includes('const M=Microcore,A=Microapps,O=Microobserve'))break;if(m[1].trim())vm.runInContext(m[1],context);}
const M=context.Microcore,A=context.Microapps,H=context.Microhabitat,wasm=Buffer.from(html.match(/wasmBytes=Uint8Array.from\(atob\('([^']+)'/)[1],'base64'),CPU=()=>context.Microwasm.makeWasmAgent(wasm);
const orig=W.compile(),mirror=W.compile(W.presets.mirrored),large=W.compile(W.presets.campus);

const expanded=W.compile(W.presets.expanded);
assert.equal(orig.extent,16);assert.equal(orig.physicalArea,256);assert.equal(orig.cellSize,1);
assert.equal(large.extent,16);assert.equal(large.physicalArea,256);assert.equal(large.cellSize,.5);
assert.equal(expanded.extent,32);assert.equal(expanded.physicalArea,1024);assert.equal(expanded.cellSize,1);assert.equal(expanded.area,large.area);
assert.equal(expanded.site().filter(t=>t===2).length,800);assert.equal(expanded.network.edges.length,165);
for(let i=0;i<orig.buildings.length;i++){assert.equal(expanded.buildings[i].w*expanded.cellSize,orig.buildings[i].w*orig.cellSize);assert.equal(expanded.buildings[i].h*expanded.cellSize,orig.buildings[i].h*orig.cellSize);}
for(const [key,def] of Object.entries(W.presets)){
 const reference=W.compile(def);
 for(const extent of W.EXTENTS){const w=W.compile(W.selection(key,extent));assert.equal(w.extent,extent);assert.equal(w.cellSize,extent/w.width);assert.equal(w.physicalArea,extent*extent);assert.deepEqual(w.site(),reference.site());assert.deepEqual(w.network,reference.network);assert.deepEqual(w.preferenceSites,reference.preferenceSites);if(extent!==reference.extent)assert.notEqual(w.signature,reference.signature);else assert.equal(w.signature,reference.signature);
  assert.deepEqual(W.decodeSelection(W.encodeSelection(key,extent)),{preset:key,extent});
  assert.equal(W.compile(JSON.parse(JSON.stringify(w.manifest))).signature,w.signature);
 }
}
for(const extent of [0,-1,17,Infinity,'32',null])assert.throws(()=>W.compile({...W.presets.original,extent}),/physical extent/);
assert.throws(()=>W.selection('toString',16),/unknown preset/);
assert.deepEqual(W.decodeSelection('#expanded/24'),{preset:'expanded',extent:24});
assert.deepEqual(W.decodeSelection('#bad/32'),{preset:'original',extent:16});
assert.equal(JSON.stringify(orig.manifest),orig.signature);assert(!Object.hasOwn(large.manifest,'extent')); // old checkpoint identity preserved
console.log('PASS physical extent and grid independent; all twelve selections; original-size expanded buildings; share/export round trips');

for(const w of [orig,mirror,large,expanded]){const t=w.site();assert.equal(t.length,w.width*w.height);for(let i=0;i<w.area;i++)assert.equal(w.at(...w.xy(i)),i);assert.equal(w.neighbor(w.at(0,0),3),-1);assert.equal(w.neighbor(w.at(w.width-1,1),1),-1);for(const [a,b] of w.network.edges){assert(t[a]===2&&t[b]===2&&w.onPath(a,b)&&w.onPath(b,a));}assert.equal(w.foodCourt,w.preferenceSites[0].k);assert(w.residenceRoles.every(r=>r.cell===w.preferenceSites[r.site].k));}
assert.equal(orig.foodCourt,220);assert.equal(mirror.foodCourt,211);assert.equal(large.area,1024);assert(large.foodCourt>255);assert.notEqual(large.at(1,1),large.at(1,9));assert.equal(large.at(1,1)&255,large.at(1,9)&255);
for(let i=0;i<orig.area;i++){const [x,y]=orig.xy(i);assert.equal(orig.site()[i],mirror.site()[mirror.at(15-x,y)]);}
const clone=x=>JSON.parse(JSON.stringify(x));let invalid=clone(W.presets.original);invalid.sites[0].x=0;assert.throws(()=>W.compile(invalid),/site ABI/);invalid=clone(W.presets.original);invalid.buildings[1].x=3;invalid.buildings[1].y=6;assert.throws(()=>W.compile(invalid),/overlap/);invalid=clone(W.presets.original);invalid.walkways.push([[2,5],[5,9]]);assert.throws(()=>W.compile(invalid),/diagonal/);invalid=clone(W.presets.original);invalid.services.residences[0].capacity=0;assert.throws(()=>W.compile(invalid),/service ABI/);
assert.throws(()=>H.makeHabitat(8,8192,100000,CPU(),{world:W.presets.campus}),/cell16 settlement integration/);
const opts={timed:true,life:true,rhythm:true,preferences:true,routing:true,walks:true,intentions:true,environmental:true,dayMinutes:10};
const a=H.makeHabitat(8,8192,100000,CPU(),opts),b=H.makeHabitat(8,8192,100000,CPU(),{...opts,world:W.presets.mirrored});assert.throws(()=>b.restore(a.snapshot()),/world checkpoint mismatch/);
const l=L.create(large,large.site(),Array(large.area*4).fill(0));assert(l.edges.some(e=>e.a>255));assert.throws(()=>l.restore(L.create(orig,orig.site(),Array(orig.area*4).fill(0)).snapshot()),/landscape checkpoint/);
console.log('PASS manifest validation, distinct 16/32 geometry, no wrap, mirror, wide checkpoint refusal and 1024-cell landscape');
const building=B.create(M,CPU(),{service:true}),food=F.create(building,1,{court:mirror.foodCourt}),guest={id:0,ram:new Uint8Array(8192)},person={pos:orig.foodCourt,walkTo:null};guest.ram[0x24]=guest.ram[0x3a]=0;food.action(guest,person,8,1);food.flush(1,12);assert.throws(()=>food.action(guest,person,9,2),/presence/);person.pos=mirror.foodCourt;food.action(guest,person,9,2);food.flush(2,12);assert.equal(food.summary().collected,1);
const residence=R.create(M,CPU(),1,{roles:mirror.residenceRoles});guest.ram[0x24]=1;guest.ram[0x3a]=1;person.pos=orig.residenceRoles[0].cell;assert.throws(()=>residence.action(guest,person,1,1,1),/physical action/);person.pos=mirror.residenceRoles[0].cell;residence.action(guest,person,1,1,1);residence.flush(1);assert.equal(residence.summary().roles[0].occupied,1);
const configured=clone(W.presets.mirrored);configured.services.residences[0].capacity=1;const customized=W.compile(configured),limited=R.create(M,CPU(),2,{roles:customized.residenceRoles});for(let id=0;id<2;id++){const q={id,ram:new Uint8Array(8192)};q.ram[0x24]=q.ram[0x3a]=1;limited.action(q,{pos:customized.residenceRoles[0].cell,walkTo:null},1,1,1);}limited.flush(1);assert.equal(limited.summary().grants,1);assert.equal(limited.summary().denied,1);assert.equal(limited.summary().roles[0].capacity,1);
console.log('PASS relocated food and bed services refuse legacy coordinates');
for(const [w,start,goal] of [[orig,orig.starts[0],orig.foodCourt],[large,large.starts[0],large.foodCourt],[large,large.foodCourt,large.starts[0]]]){
 const js=N.create(M,A,M.Agent,w,start,goal),ws=N.create(M,A,CPU(),w,start,goal);
 for(let n=0;n<2500&&!ws.reached;n++){ws.step();js.step();assert.equal(ws.pos,js.pos);assert.equal(ws.cpu.status,js.cpu.status);}
 assert(ws.reached&&js.reached);assert.deepEqual(Array.from(ws.cpu.ram),Array.from(js.cpu.ram));assert.equal(ws.cpu.instructions,js.cpu.instructions);assert.equal(ws.summary().blocked,0);
 const trace=ws.history;assert(trace.every((k,i)=>i===0||[0,1,2,3].some(d=>w.neighbor(trace[i-1],d)===k)));
 if(w.width===32){assert(trace.some(k=>k>255));assert(new Set(trace.map(k=>k>>8)).size>=3);}
 console.log('PASS guest-only wide navigation and portable/WASM parity',JSON.stringify(ws.summary()));
}

const run=N.create(M,A,CPU(),large,large.starts[0],large.foodCourt);for(let i=0;i<30;i++)run.step();const checkpoint=run.snapshot();for(let i=0;i<12;i++)run.step();const expected=JSON.stringify(run.snapshot());run.restore(checkpoint);for(let i=0;i<12;i++)run.step();assert.equal(JSON.stringify(run.snapshot()),expected);console.log('PASS exact wide guest checkpoint replay and distinct high-byte cells');
