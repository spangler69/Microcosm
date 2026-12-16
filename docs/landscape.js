/* M0.9.5b: observed wear; no guest-facing inputs or route changes. */
(function(g){'use strict';
const HALF_LIFE=2, PASS=.04, STEPS=12;
function create(H,terrain,traffic){
 H=H.world??H;const uv=k=>H.xy(k).map(v=>v+.5);if(terrain.length!==H.area||traffic.length!==H.area*4)throw Error("landscape geometry mismatch");
 const edges=[];
 const dry=(u,v)=>Math.abs(u-H.river(v))>H.riverWidth+.29&&!H.buildings.some(b=>u>b.x-.25&&u<b.x+b.w+.25&&v>b.y-.25&&v<b.y+b.h+.25)&&!H.visualStations.some(s=>{const [a,b]=uv(s.k);return Math.abs(u-a)<.55&&Math.abs(v-b)<.55;})&&!H.nearPath(u,v,.28);
 for(let a=0;a<H.area;a++)for(const d of [1,2]){const b=H.neighbor(a,d);if(b<0||terrain[a]!==2||terrain[b]!==2||H.onPath(a,b))continue;
  const [u,v]=uv(a),[x,y]=uv(b),segments=[];let seg=[];
  for(let j=0;j<=STEPS;j++){const t=j/STEPS,offset=.045*Math.sin(Math.PI*t)*Math.sin(a*1.71),p=[u+(x-u)*t+(d===2?offset:0),v+(y-v)*t+(d===1?offset:0)];if(dry(...p))seg.push(p);else{if(seg.length>1)segments.push(seg);seg=[];}}if(seg.length>1)segments.push(seg);if(!segments.length)continue;
  edges.push({a,b,d,segments});}
 const count=e=>traffic[e.a*4+e.d]+traffic[e.b*4+((e.d+2)&3)];
 const values=new Float64Array(edges.length),prior=edges.map(count),levels=new Uint8Array(edges.length);let revision=0;const masks=new Uint8Array(H.area);
 function quantize(){let changed=false;for(let i=0;i<values.length;i++){const q=Math.min(20,Math.floor(values[i]*20+1e-9));if(q!==levels[i]){levels[i]=q;changed=true;}}if(changed){masks.fill(0);for(let i=0;i<edges.length;i++)if(levels[i]>=10){const e=edges[i];masks[e.a]|=1<<e.d;masks[e.b]|=1<<((e.d+2)&3);}revision++;}}
 function step(days){if(!Number.isFinite(days)||days<0)throw Error('invalid landscape time');const decay=2**(-days/HALF_LIFE);for(let i=0;i<edges.length;i++){const n=count(edges[i]),delta=n-prior[i];if(delta<0)throw Error('restore landscape with traffic');prior[i]=n;values[i]=1-(1-values[i]*decay)*(1-PASS)**delta;}quantize();}
 function snapshot(){return {version:2,worldSignature:H.signature,wear:Array.from(values),counts:prior.slice()};}
 function restore(s){if(s?.version!==2||s.worldSignature!==H.signature||s.wear?.length!==edges.length||s.counts?.length!==edges.length||s.wear.some(v=>!Number.isFinite(v)||v<0||v>1)||s.counts.some((v,i)=>v!==count(edges[i])))throw Error('invalid landscape checkpoint');values.set(s.wear);for(let i=0;i<prior.length;i++)prior[i]=s.counts[i];quantize();revision++;}
 function summary(){return {faint:levels.filter(x=>x>=2&&x<10).length,established:levels.filter(x=>x>=10).length,eligible:edges.length};}
 return {edges,levels,xy:H.xy,step,snapshot,restore,summary,sense:k=>masks[k]&15,get revision(){return revision;}};
}
function paint(ctx,model,P,height,light){
 // World-space ribbons, clipped during construction to dry, unpaved ground.
 const blend=(a,b)=>a.map((v,i)=>Math.round(v+(b[i]-v)*light)).join(',');
 const color=(a,b,alpha)=>`rgba(${blend(a,b)},${alpha})`;
 const layers=[{scale:1.65,day:[167,153,115],night:[104,124,118],alpha:.22},{scale:1,day:[177,152,110],night:[109,118,111],alpha:.43},{scale:.47,day:[222,197,150],night:[146,153,132],alpha:.22}];
 for(let i=0;i<model.edges.length;i++){const level=model.levels[i]/20;if(level<.1)continue;const e=model.edges[i],dx=e.d===2?1:0,dy=e.d===1?1:0;
  for(const layer of layers)for(const seg of e.segments){const left=[],right=[];for(const [u,v] of seg){const [ax,ay]=model.xy(e.a);const t=e.d===1?u-ax-.5:v-ay-.5;const w=(.018+.092*level)*layer.scale*(.68+.32*Math.sin(Math.PI*Math.max(0,Math.min(1,t)))+.13*Math.sin(t*17+e.a));for(const [side,arr] of [[-1,left],[1,right]]){const x=u+dx*w*side,y=v+dy*w*side;arr.push(P(x,y,height(x,y)+.012));}}
   ctx.fillStyle=color(layer.day,layer.night,layer.alpha*Math.min(1,level*1.65));ctx.beginPath();ctx.moveTo(...left[0]);for(const p of left.slice(1))ctx.lineTo(...p);for(const p of right.reverse())ctx.lineTo(...p);ctx.closePath();ctx.fill();}}
}
g.MicroLandscape={create,paint,HALF_LIFE,PASS};if(typeof module!=='undefined')module.exports=g.MicroLandscape;
})(globalThis);
