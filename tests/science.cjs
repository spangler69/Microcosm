'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8'),context=vm.createContext({console,Uint8Array,Uint16Array,Uint32Array,Int32Array,Float64Array,ArrayBuffer,DataView,WebAssembly,TextDecoder,TextEncoder});
context.MicroWorld=require("../docs/world.js");
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].includes('const M=Microcore,A=Microapps,O=Microobserve'))break;if(m[1].trim())vm.runInContext(m[1],context);}
const M=context.Microcore,H=context.Microhabitat,L=require('../docs/landscape.js'),B=require('../docs/buildings.js'),F=require('../docs/food.js'),R=require('../docs/residence.js'),E=require('../docs/energy.js'),wasm=Buffer.from(html.match(/wasmBytes=Uint8Array.from\(atob\('([^']+)'/)[1],'base64');const cpu=()=>context.Microwasm.makeWasmAgent(wasm);
const S=require('../docs/science.js');
const a=S.create(M,M.Agent),b=S.create(M,cpu());assert.equal(a.summary().hours,0);
for(let i=0;i<400;i++){for(const x of [a,b]){assert.equal(x.step(3000,i%24),false);assert.equal(x.step(3000,i%24),true);}assert.deepEqual(a.summary(),b.summary());const s=a.summary();assert(s.cloud>=0&&s.cloud<=100);assert.equal(s.scored,i);assert.equal(s.last.forecast,i?Math.max(0,Math.min(100,2*s.last.measured-s.history.at(-2).measured)):s.last.measured);if(i)assert.equal(s.last.error,Math.abs(s.cloud-s.history.at(-2).forecast));}
let snap=JSON.stringify(a.snapshot());for(let i=0;i<36;i++)a.step(6000,i%24);let expected=JSON.stringify(a.snapshot());a.restore(JSON.parse(snap));for(let i=0;i<36;i++)a.step(6000,i%24);assert.equal(JSON.stringify(a.snapshot()),expected);console.log('PASS 400 hourly guest forecasts, ring wrap, independent scoring, portable/WASM parity and replay',JSON.stringify({...b.summary(),history:undefined}));
for(let h=0;h<24;h++){assert(E.conditions(h,[0,0],'normal',100).generation<=E.conditions(h,[0,0],'normal',0).generation);assert.equal(E.conditions(h,[0,0],'off',50).generation,0);}assert.equal(E.conditions(12,[0,0],'normal',0).generation,E.MAX_GENERATION);assert.equal(E.conditions(12,[0,0],'normal',100).generation,Math.floor(E.MAX_GENERATION/5));
function world(science,dayMinutes=10){let l,f,r,e;const a=H.makeHabitat(32,8192,100000,cpu(),{timed:true,life:true,rhythm:true,preferences:true,routing:true,walks:true,intentions:true,environmental:true,dayMinutes,finiteFood:true,residential:true,trailSensor:k=>l.sense(k),foodInput:id=>f.input(id),foodAction:(...args)=>f.action(...args),restInput:(...args)=>r.input(...args),restAction:(...args)=>r.action(...args),restQuality:(site,q)=>e&&(site===1||site===5)&&!e.powered(site===1?1:2)?Math.max(0,q-8):q});l=L.create(H,a.terrain,a.footTraffic);const b=B.create(M,cpu(),{service:true});f=F.create(b,32);r=R.create(M,cpu(),32);e=E.create(M,cpu());const s=science?S.create(M,cpu()):null;return {a,b,f,r,e,s,step(){a.step();r.flush(a.engine.tick);f.flush(a.engine.tick,a.clock().hour);const u=H.CLOCK_UNITS_PER_TICK,h=a.clock().hour;s?.step(u,h);e.step(u,h,()=>r.summary().roles.map(q=>q.occupied),s?.cloud()??0);b.step(u,h,1,+e.powered(0));l.step(H.DAY_FRACTION_PER_TICK);},snapshot(){return JSON.stringify([a.snapshot(),l.snapshot(),b.snapshot(),f.snapshot(),r.snapshot(),e.snapshot(),s?.snapshot()??null]);},restore(v){const [as,ls,bs,fs,rs,es,ss]=JSON.parse(v);a.restore(as);l.restore(ls);b.restore(bs);f.restore(fs);r.restore(rs);e.restore(es);s?.restore(ss);}};}
const results=[];for(const enabled of [false,true]){const w=world(enabled);for(let i=0;i<12000;i++)w.step();w.e.check();w.f.check();w.r.check();assert.equal(w.a.engine.metrics().faults,0);assert.equal(w.e.summary().hours,24);if(w.s)assert.equal(w.s.summary().hours,24);const z=w.snapshot();for(let i=0;i<600;i++)w.step();const after=w.snapshot();w.restore(z);for(let i=0;i<600;i++)w.step();assert.equal(w.snapshot(),after);const result={enabled,generated:w.e.summary().generated,unserved:w.e.summary().unserved,harvested:w.b.summary().harvested,meals:w.f.summary().meals,rests:w.r.summary().completed,forecast:w.s?{...w.s.summary(),history:undefined}:null};results.push(result);console.log('PASS integrated weather/energy/food/residence and checkpoint',JSON.stringify(result));}assert(results[1].generated<results[0].generated);console.log('PASS physical solar dependence; forecast is advisory only');

// Exercise actual logical updates, including day-rate changes, with all five fabrics.
const fast=world(true,10),slow=world(true,60);
for(let i=0;i<12000;i++){if(i===3500)slow.a.setDayMinutes(120);if(i===8000)slow.a.setDayMinutes(30);fast.step();slow.step();}
const normalized=w=>{const snap=JSON.parse(w.snapshot());delete snap[0].dayMinutes;return JSON.stringify(snap);};
assert.equal(normalized(fast),normalized(slow));assert.equal(fast.a.clock().day,2);assert.equal(fast.a.clock().hour,6);
const old=fast.a.snapshot();delete old.timeModel;assert.throws(()=>fast.a.restore(old),/incompatible clock checkpoint/);
console.log('PASS identical full settlement state across all playback rates and live rate changes');
for(const minutes of [10,30,60,120]){
 const c=new H.HabitatClock();let ticks=0;c.anchor(0);
 for(let t=50;t<=minutes*60000;t+=50)c.update(t,true,()=>ticks++,minutes);
 assert.equal(ticks,H.LOGICAL_DAY_TICKS);
 assert(c.remainder<1e-7);
 c.update(minutes*60000+10000,false,()=>ticks++,minutes);assert.equal(ticks,H.LOGICAL_DAY_TICKS);
 c.update(minutes*60000+20000,true,()=>ticks++,minutes);assert(ticks<=H.LOGICAL_DAY_TICKS+5);assert(c.dropped>0);
}
console.log('PASS clock pacing, paused frame, bounded backlog');
