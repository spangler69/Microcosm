'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8'),context=vm.createContext({console,Uint8Array,Uint16Array,Uint32Array,Int32Array,Float64Array,ArrayBuffer,DataView,WebAssembly,TextDecoder,TextEncoder});
context.MicroWorld=require("../docs/world.js");
for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)){if(m[1].includes('const M=Microcore,A=Microapps,O=Microobserve'))break;if(m[1].trim())vm.runInContext(m[1],context);}
const M=context.Microcore,H=context.Microhabitat,B=require('../docs/buildings.js'),F=require('../docs/food.js'),R=require('../docs/residence.js'),E=require('../docs/energy.js'),S=require('../docs/science.js'),D=require('../docs/settlement.js');
let f,r;const a=H.makeHabitat(32,8192,100000,M.Agent,{timed:true,life:true,rhythm:true,preferences:true,routing:true,walks:true,intentions:true,environmental:true,finiteFood:true,residential:true,foodInput:i=>f.input(i),foodAction:(...args)=>f.action(...args),restInput:(...args)=>r.input(...args),restAction:(...args)=>r.action(...args)});
const b=B.create(M,M.Agent,{service:true}),e=E.create(M,M.Agent,{solar:"off"}),s=S.create(M,M.Agent);f=F.create(b,32);r=R.create(M,M.Agent,32);
let v=D.inspect(a,b,f,r,e,s);
assert.equal(v.guests,37);assert.equal(v.ram,37*8192);assert.equal(v.stock,16);assert.equal(v.bedsTotal,16);assert.equal(v.windowHours,0);assert.equal(v.faults,0);assert(v.foodBalanced&&v.energyBalanced);assert.equal(v.forecast.scored,0);
assert.equal(D.inspect(null,b,f,r,e,s),null);assert.equal(D.inspect(a,b,f,r,null,s),null);assert.equal(D.inspect(a,b,f,r,e,null).guests,36);
assert(D.html(v).includes('data-settlement="guests">37'));assert(D.html(v).includes('data-settlement="ram">296 KiB'));assert(D.html(v).includes('data-settlement="unserved">—'));
for(let i=0;i<30;i++){s.step(6000,i%24);e.step(6000,i%24,[0,0],s.cloud());}
v=D.inspect(a,b,f,r,e,s);assert.equal(v.windowHours,24);assert.equal(v.unserved,v.requested-v.allocated);assert.equal(v.forecast.scored,29);assert(v.unserved>0);
const before=JSON.stringify([a.snapshot(),b.snapshot(),f.snapshot(),r.snapshot(),e.snapshot(),s.snapshot()]);D.inspect(a,b,f,r,e,s);D.html(v);assert.equal(JSON.stringify([a.snapshot(),b.snapshot(),f.snapshot(),r.snapshot(),e.snapshot(),s.snapshot()]),before);
const panel={open:false,hidden:false,nodes:{},querySelector(k){return this.nodes[k]??=(k.includes('summary')?{textContent:''}:{innerHTML:''});},addEventListener(_,cb){this.toggle=cb;}};
D.render(panel,a,b,f,r,e,s);assert.equal(panel.nodes['[data-settlement-body]'],undefined);panel.open=true;panel.toggle();assert(panel.nodes['[data-settlement-body]'].innerHTML.includes('296 KiB'));assert(!panel.hidden);D.render(panel,null,b,f,r,e,s);assert(panel.hidden);
console.log('PASS live settlement dashboard: private guest totals, rolling energy, forecast, disabled modes, paused toggle and no simulation mutation');
// A service transaction may not overwrite the previous cultivation interval's diagnostic sensors.
const test=B.create(M,M.Agent,{service:true});test.step(6000,12,1,0);assert.equal(test.summary().lastSensors.power,0);assert.equal(test.exchange(1,0,12),1);assert.equal(test.summary().lastSensors.power,0);assert.equal(test.summary().rate,0);assert.equal(test.exchange(2,0,12),2);assert.equal(test.summary().lastSensors.power,0);test.step(6000,13,1,1);assert.equal(test.summary().lastSensors.power,1);assert.equal(test.summary().rate,8);
console.log('PASS greenhouse cultivation sensor diagnostics survive service transactions');
