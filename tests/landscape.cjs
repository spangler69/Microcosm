'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../docs/index.html'),'utf8');
const context=vm.createContext({console,Uint8Array,Uint16Array,Uint32Array,Int32Array,Float64Array,ArrayBuffer,DataView,WebAssembly,TextDecoder,TextEncoder});
context.MicroWorld=require("../docs/world.js");
const scripts=[...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
for(const script of scripts){if(script.includes('const M=Microcore,A=Microapps,O=Microobserve'))break;if(script.trim())vm.runInContext(script,context);}
const H=context.Microhabitat,M=context.Microcore,L=require('../docs/landscape.js');
const terrain=H.site(),traffic=Array(1024).fill(0),l=L.create(H,terrain,traffic);assert(l.edges.length>20);assert.equal(l.summary().faint,0);assert.equal(l.summary().established,0);
for(const e of l.edges){assert.equal(terrain[e.a],2);assert.equal(terrain[e.b],2);assert(!H.onPath(e.a,e.b));}
const e=l.edges[0],i=e.a*4+e.d,j=e.b*4+((e.d+2)&3);traffic[i]+=10;traffic[j]+=10;l.step(0);assert.equal(l.summary().established,1);const before=l.snapshot().wear[0];assert(Math.abs(before-(1-(1-L.PASS)**20))<1e-12);l.step(2);assert(Math.abs(l.snapshot().wear[0]-before/2)<1e-12);l.step(12);assert.equal(l.summary().faint,0);assert.equal(l.summary().established,0);console.log('PASS bidirectional wear, bounded growth, two-day half-life, regrowth');
const saved=l.snapshot();traffic[i]+=20;l.step(0);traffic[i]-=20;l.restore(saved);assert.deepEqual(l.snapshot(),saved);assert.throws(()=>l.restore({...saved,wear:[NaN]}));console.log('PASS landscape checkpoint and rejection');
const opts={timed:true,life:true,rhythm:true,preferences:true,routing:true,walks:true,intentions:true,excursions:true,dayMinutes:10};const wasm=Buffer.from(html.match(/wasmBytes=Uint8Array.from\(atob\('([^']+)'/)[1],'base64');const CPU=context.Microwasm.makeWasmAgent(wasm);const a=H.makeHabitat(32,8192,100000,CPU,opts),b=H.makeHabitat(32,8192,100000,CPU,opts),land=L.create(H,a.terrain,a.footTraffic);
const t=Date.now();for(let i=0;i<4800;i++){a.step();land.step(H.DAY_FRACTION_PER_TICK);b.step();}assert.equal(JSON.stringify(a.snapshot()),JSON.stringify(b.snapshot()));assert(a.summary().offSteps>0);assert(land.summary().faint+land.summary().established>0);console.log('PASS 4,800 ticks: exact guest checkpoint parity, real traffic',JSON.stringify({moves:a.summary().moves,offSteps:a.summary().offSteps,...land.summary(),ms:Date.now()-t}));
const ss=a.snapshot(),ls=land.snapshot();for(let i=0;i<400;i++){a.step();land.step(H.DAY_FRACTION_PER_TICK);}const after=JSON.stringify([a.snapshot(),land.snapshot()]);a.restore(ss);land.restore(ls);for(let i=0;i<400;i++){a.step();land.step(H.DAY_FRACTION_PER_TICK);}assert.equal(JSON.stringify([a.snapshot(),land.snapshot()]),after);console.log('PASS deterministic replay of world plus landscape');
