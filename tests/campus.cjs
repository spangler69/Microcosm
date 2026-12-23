'use strict';
// The actual residential inhabitant (not the standalone wide navigation witness).
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const W=require('../docs/world.js'),B=require('../docs/buildings.js'),F=require('../docs/food.js'),R=require('../docs/residence.js'),L=require('../docs/landscape.js');
const html=fs.readFileSync(require('node:path').join(__dirname,'../docs/index.html'),'utf8'),ctx=vm.createContext({console,Uint8Array,Uint16Array,Uint32Array,Int32Array,Float64Array,ArrayBuffer,DataView,WebAssembly,TextDecoder,TextEncoder,MicroWorld:W});
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].includes('const M=Microcore,A=Microapps,O=Microobserve'))break;if(m[1].trim())vm.runInContext(m[1],ctx);}
const M=ctx.Microcore,H=ctx.Microhabitat,wasm=Buffer.from(html.match(/wasmBytes=Uint8Array.from\(atob\('([^']+)'/)[1],'base64'),CPU=ctx.Microwasm.makeWasmAgent(wasm);
function setup(C,n=4,manifest=W.presets.campus){
 let l,f,r;const a=H.makeHabitat(n,8192,100000,C,{world:manifest,timed:true,life:true,rhythm:true,preferences:true,routing:true,walks:true,intentions:true,environmental:true,finiteFood:true,residential:true,trailSensor:k=>l.sense(k),foodInput:i=>f.input(i),foodAction:(...args)=>f.action(...args),restInput:(...args)=>r.input(...args),restAction:(...args)=>r.action(...args)});
 l=L.create(a.world,a.terrain,a.footTraffic);const b=B.create(M,C,{service:true,hour:a.clock().hour});f=F.create(b,n,{court:a.world.foodCourt});r=R.create(M,C,n,{roles:a.world.residenceRoles});
 const snap=()=>[a.snapshot(),l.snapshot(),b.snapshot(),f.snapshot(),r.snapshot()];
 const restore=([as,ls,bs,fs,rs])=>{a.restore(as);l.restore(ls);b.restore(bs);f.restore(fs);r.restore(rs);};
 const step=()=>{const positions=a.people.map(p=>p.pos);a.step();r.flush(a.engine.tick);f.flush(a.engine.tick,a.clock().hour);b.step(H.CLOCK_UNITS_PER_TICK,a.clock().hour);l.step(H.DAY_FRACTION_PER_TICK);for(let id=0;id<n;id++){const p=a.people[id],c=a.engine.agents[id];assert.notEqual(c.status,'fault',c.fault);assert.notEqual(c.status,'budget','bounded turn');assert(a.terrain[p.pos]===2);assert(p.pos===positions[id]||[0,1,2,3].some(d=>a.world.neighbor(positions[id],d)===p.pos));}assert.equal(a.summary().blocked,0);assert.equal(a.engine.dropped,0);};
 const verify=()=>{for(const c of a.engine.agents){assert.equal(c.ram.length,32768);for(let k=0;k<a.world.area;k++){const known=c.ram[0x2000+k];if(known)assert.equal(known,a.terrain[k], 'private terrain / observed peer frame at '+k);}
 for(let i=0;i<8;i++){const hi=c.ram[0x788+i];if(hi!==255)assert.equal(c.ram[0x780+i]+256*hi,a.world.preferenceSites[i].k,'learned site coordinates');}
 if(c.ram[0x47]){let k=a.people[c.id].walkTo??a.people[c.id].pos;if(c.ram[0x92]+256*c.ram[0x93]===k){const len=c.ram[0x90]+256*c.ram[0x91];assert(len<=1024);for(let i=len-1;i>=0;i--){const d=c.ram[0x4400+i];assert(d<4); k=a.world.neighbor(k,d);assert(k>=0);}}}}
 assert(F.ledger(f,b,a).balanced);f.check();r.check();};
 return {a,f,r,step,snap,restore,verify};
}
const ws=setup(CPU),js=setup(M.Agent);for(let t=0;t<2400;t++){ws.step();js.step();if(t%80===0){assert.equal(JSON.stringify(ws.a.people),JSON.stringify(js.a.people));for(let i=0;i<4;i++){const a=ws.a.engine.agents[i],b=js.a.engine.agents[i];assert.equal(a.instructions,b.instructions);assert.equal(a.status,b.status);assert.deepEqual(a.ram,b.ram);}}}
ws.verify();js.verify();assert(ws.a.engine.agents.some(c=>c.ram.slice(0x788,0x790).some(v=>v!==255&&v>0)));assert(ws.a.engine.agents.some(c=>c.ram[0xaf]>0));assert(ws.a.people.some(p=>p.trail.some(k=>k>255)));console.log('PASS full inhabitant JS/WASM parity, 16-bit local and peer observations, legal motion');
const before=ws.snap();for(let t=0;t<600;t++)ws.step();const expected=JSON.stringify(ws.snap());ws.restore(before);for(let t=0;t<600;t++)ws.step();assert.equal(JSON.stringify(ws.snap()),expected);ws.verify();assert.throws(()=>setup(CPU,4,W.presets.original).restore(before),/world checkpoint mismatch/);console.log('PASS full settlement exact replay; cross-world checkpoint refused');
const community=setup(CPU,8);for(let t=0;t<36000;t++)community.step();community.verify();const v=community.a.summary();assert(v.activities.every(n=>n>0));assert(v.walksCompleted>0);assert(community.f.summary().meals>0);assert(community.r.summary().completed>0);assert(v.interruptions>0&&v.resumptions>0);console.log('PASS three-day integrated campus',JSON.stringify(v));

// Isolate scale from topology with two identical 32×32 layouts and the same guest.
const fine=setup(CPU,1),stretch=setup(CPU,1,W.selection('campus',32));
assert.equal(fine.a.speed(fine.a.people[0]),stretch.a.speed(stretch.a.people[0])*2);
assert.equal(fine.a.speed(fine.a.people[0])*fine.a.world.cellSize,stretch.a.speed(stretch.a.people[0])*stretch.a.world.cellSize);
function firstTravel(q){let begun=null;const p=q.a.people[0],start=p.pos;for(let t=0;t<2000;t++){q.step();if(begun===null&&p.walkTo!==null)begun=q.a.engine.tick;if(p.pos!==start)return {ticks:q.a.engine.tick-begun,from:start,to:p.pos};}throw Error('no guest-owned movement');}
const f=firstTravel(fine),g=firstTravel(stretch);assert.equal(f.from,g.from);assert.equal(f.to,g.to);assert(Math.abs(g.ticks-2*f.ticks)<=1);assert.throws(()=>stretch.restore(fine.snap()),/world checkpoint mismatch/);
console.log('PASS actual guest-chosen first step takes twice as long at double physical cell size',JSON.stringify({fine:f,stretched:g}));
const extended=setup(CPU,8,W.presets.expanded);for(let t=0;t<72000;t++)extended.step();extended.verify();const x=extended.a.summary();assert(x.activities.every(n=>n>0));assert(extended.f.summary().meals>0);assert(extended.r.summary().completed>0);assert(x.walksCompleted>0);const extSnap=extended.snap();for(let t=0;t<600;t++)extended.step();const extExpected=JSON.stringify(extended.snap());extended.restore(extSnap);for(let t=0;t<600;t++)extended.step();assert.equal(JSON.stringify(extended.snap()),extExpected);console.log('PASS expanded physical campus and exact replay',JSON.stringify(x));
// Geometry oracle exercises the actual renderer in a finite-coordinate canvas stub.
// Browser CI separately renders the real canvas, controls and atmosphere.
const finite=(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),'non-finite rendering coordinate');};
const gradient=()=>({addColorStop:finite}),fakeContext=new Proxy({createLinearGradient:(...a)=>{finite(...a);return gradient();},createRadialGradient:(...a)=>{finite(...a);return gradient();}},{get:(o,k)=>k in o?o[k]:finite});
const canvas=()=>({width:1400,height:880,getContext:()=>fakeContext});
ctx.document={createElement:canvas};ctx.Path2D=class {moveTo(...x){finite(...x);}lineTo(...x){finite(...x);}quadraticCurveTo(...x){finite(...x);}closePath(){}};
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../docs/habitat-renderer.js'),'utf8'),ctx);
const physical=ctx.HabitatRenderer.renderer(canvas(),extended.a.world),small=ctx.HabitatRenderer.renderer(canvas(),fine.a.world);
const span=(r,w)=>Math.hypot(...r.projection(w.width,0).map((v,i)=>v-r.projection(0,0)[i]));
assert(Math.abs(span(physical,extended.a.world)-span(small,fine.a.world))<1e-9);
const unitPx=(r,w)=>Math.hypot(...r.projection(1/w.cellSize,0).map((v,i)=>v-r.projection(0,0)[i]));
assert(Math.abs(unitPx(physical,extended.a.world)*2-unitPx(small,fine.a.world))<1e-9);
physical.draw(extended.a,1000,0,0,0,true,true,{weather:'rain',motion:true});physical.rotate(1);physical.zoom(1.17);physical.draw(extended.a,2000,0,0,.85,true,true,{weather:'mist',motion:false});
console.log('PASS actual perspective projection: equal board fit, half pixels per physical unit in expanded layout, finite geometry under rotation and weather');
