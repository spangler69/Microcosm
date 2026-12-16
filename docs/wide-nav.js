/* M0.11a research witness: 16-bit cell, guest-private local map and frontier/BFS.
 * Standalone navigation workload, not yet the inhabited settlement ABI.
 */
(function(g){'use strict';
const MAP=0x2000,FIRST=0x2400,QUEUE_LO=0x2800,QUEUE_HI=0x2c00,RAM=16384,BUDGET=1000000;
function firmware(A,width=32){if(![16,32].includes(width))throw Error('unsupported navigation width');
 return A.assemble(({emit:e,label:l,branch:b,jump:j})=>{
 let serial=0;const far=(op,n)=>{const skip='skip'+serial++;b(op^0x20,skip);j(n);l(skip);};
 const P=0x10,C=0x12,N=0x14,I=0x16,H=0x18,T=0x1a,F=0x1c,D=0x1d,W=0x1e,G=0x20,S=0x22;
 const ptr=(z,base)=>e(0xa5,z,0x85,I,0xa5,z+1,0x18,0x69,base>>8,0x85,I+1);
 const inc=z=>{e(0xe6,z);const skip='inc'+serial++;b(0xd0,skip);e(0xe6,z+1);l(skip);};
 const neighbor=z=>{e(0xa6,D,0xa5,z,0x18,0x75,0x30,0x85,N,0xa5,z+1,0x75,0x34,0x85,N+1);};
 const read=(z,base)=>{ptr(z,base);e(0xb2,I);};const write=(z,base,val)=>{ptr(z,base);e(0xa5,val,0x92,I);};
 const enqueue=z=>{write(T,QUEUE_LO,z);write(T,QUEUE_HI,z+1);inc(T);};
 const labelNext='next';
 for(const [i,d] of [-width,1,width,-1].entries()){e(0xa9,d&255,0x85,0x30+i,0xa9,(d>>8)&255,0x85,0x34+i);}
 l('turn');e(0xad,0,0x81,0x85,P,0xad,1,0x81,0x85,P+1,0xad,6,0x81,0x85,G,0xad,7,0x81,0x85,G+1);
 // Observe current and four immediate neighbors, only. No map copying from host.
 e(0xa9,2,0x85,S);write(P,MAP,S);e(0x64,D);l('sense');neighbor(P);e(0xa6,D,0xbd,2,0x81,0x85,S);write(N,MAP,S);e(0xe6,D,0xa5,D,0xc9,4);b(0xd0,'sense');
 e(0xa5,P,0xc5,G);b(0xd0,'build');e(0xa5,P+1,0xc5,G+1);b(0xd0,'build');e(0xa9,4);j('publish');
 l('build');e(0xa2,0,0xa9,255);l('clear');for(let page=0;page<4;page++)e(0x9d,0,(FIRST>>8)+page);e(0xe8);b(0xd0,'clear');
 e(0x64,H,0x64,H+1,0x64,T,0x64,T+1,0xa9,255,0x85,W,0xa9,4,0x85,S);write(P,FIRST,S);enqueue(P);
 l('scan');e(0xa5,H+1,0xc5,T+1);b(0xd0,'dequeue');e(0xa5,H,0xc5,T);far(0xf0,'finish');
 l('dequeue');read(H,QUEUE_LO);e(0x85,C);read(H,QUEUE_HI);e(0x85,C+1);inc(H);read(C,FIRST);e(0x85,F);
 e(0xa5,C,0xc5,G);b(0xd0,'neighbors');e(0xa5,C+1,0xc5,G+1);b(0xd0,'neighbors');e(0xa5,F);j('publish');
 l('neighbors');e(0x64,D);l('edge');neighbor(C);read(N,MAP);b(0xf0,'frontier');e(0xc9,2);far(0xd0,labelNext);read(N,FIRST);e(0xc9,255);far(0xd0,labelNext);
 // Remember the first direction, not a host-selected route.
 e(0xa5,F,0xc9,4);b(0xd0,'direction');e(0xa5,D);l('direction');e(0x85,S);write(N,FIRST,S);enqueue(N);j(labelNext);
 l('frontier');e(0xa5,W,0xc9,255);b(0xd0,labelNext);e(0xa5,F,0xc9,4);b(0xd0,'saveFrontier');e(0xa5,D);l('saveFrontier');e(0x85,W);
 l(labelNext);e(0xe6,D,0xa5,D,0xc9,4);far(0xd0,'edge');j('scan');
 l('finish');e(0xa5,W,0xc9,255);b(0xd0,'publish');e(0xa9,4);
 l('publish');e(0x8d,0,0x83,0x9c,0xff,0x83,0x9c,0,0x86);j('turn');
 });}
function create(M,A,CPU,world,start,goal){
 const terrain=world.site();if(terrain[start]!==2||terrain[goal]!==2)throw Error('navigation endpoints');
 const engine=new M.Engine(CPU),cpu=engine.add(firmware(A,world.width),RAM,BUDGET);let pos=start,history=[start],blocked=0;
 function step(){if(pos===goal)return false;let commits=0;engine.step(a=>{a.input[0]=pos&255;a.input[1]=pos>>8;for(let d=0;d<4;d++)a.input[2+d]=terrain[world.neighbor(pos,d)]??1;a.input[6]=goal&255;a.input[7]=goal>>8;},(a,o)=>{commits++;const d=o[0];if(d>3)throw Error('wide guest stuck or invalid direction');const p=world.neighbor(pos,d);if(p<0||terrain[p]!==2){blocked++;throw Error('wide guest blocked');}pos=p;history.push(pos);});if(commits!==1||cpu.status==='fault')throw Error('wide navigation fault '+cpu.fault);return pos!==goal;}
 function snapshot(){return {version:1,world:world.signature,goal,pos,history:history.slice(),blocked,engine:engine.snapshot()};}
 function restore(s){if(s?.version!==1||s.world!==world.signature||s.goal!==goal||!Array.isArray(s.history)||s.history[0]!==start||s.history.at(-1)!==s.pos||s.blocked!==0||s.engine?.tick!==s.history.length-1||s.history.some((k,i)=>terrain[k]!==2||i>0&&![0,1,2,3].some(d=>world.neighbor(s.history[i-1],d)===k)))throw Error('wide navigation checkpoint');engine.restore(s.engine);pos=s.pos;history=s.history.slice();blocked=s.blocked;}
 return {engine,cpu,step,snapshot,restore,get pos(){return pos;},get history(){return history.slice();},get reached(){return pos===goal;},summary:()=>({width:world.width,start,goal,pos,steps:history.length-1,known:cpu.ram.slice(MAP,MAP+world.area).filter(Boolean).length,blocked,cycles:cpu.cycles,instructions:cpu.instructions,ram:cpu.ram.length,rom:cpu.rom.length})};}
g.MicroWideNav={firmware,create,MAP,FIRST,RAM,BUDGET};if(typeof module!=='undefined')module.exports=g.MicroWideNav;
})(globalThis);
