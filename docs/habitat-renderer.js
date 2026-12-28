(function(root){'use strict';
/* Shared perspective renderer. Physical units and camera are unchanged from M0.11c. */
function noise(x,y,seed=17){let n=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
const TAU=Math.PI*2, rnd=(i,j=0)=>noise(i|0,j|0,89), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function renderer(canvas,world=root.Microhabitat.world){const scale=1/world.cellSize,wide=world.guestABI==="cell16",extent=world.extent,fit=16/extent,density=1/(fit*fit),uv=k=>world.xy(k).map(n=>(n+.5)/scale);
 // Architecture and terrain use world units. Camera fit is separate from cell size.
 const H=scale!==1?{...world,river:v=>world.river(v*scale)/scale,riverWidth:world.riverWidth/scale,bridges:world.bridges.map(y=>(y+.5)/scale-.5),buildings:world.buildings.map(b=>({...b,x:b.x/scale,y:b.y/scale,w:b.w/scale,h:b.h/scale})),walkways:world.walkways.map(line=>line.map(([u,v])=>[(u+.5)/scale-.5,(v+.5)/scale-.5])),nearPath:(u,v,t)=>world.nearPath(u*scale,v*scale,t*scale)}:world;
 // Studio sub-volumes already carry physical coordinates. Keep concave gaps open in the vegetation/ground shadow pass.
 const footprints=H.buildings.flatMap(b=>b.studioParts?b.studioParts.map(v=>({x:v.u,y:v.v,w:v.w,h:v.h,type:b.type})): [b]);
 // Custom ground works and gangway corridors suppress generated vegetation.
 const siteSurfaces=world.studioSurfaces||[],siteCoverage=siteSurfaces.map(r=>({x:r.u,y:r.v,w:r.w,h:r.h}));
 for(const b of H.buildings){const a=b.studioFoundation?.access;if(a){const [u,v]=a.from,[lx,ly]=a.landing,c=a.cell;siteCoverage.push({x:Math.min(u,lx)-c*.5,y:Math.min(v,ly)-c*.5,w:Math.abs(u-lx)+c,h:Math.abs(v-ly)+c});}}
 const vegetationFootprints=[...footprints,...siteCoverage];
 const routeCells=a=>wide?(a.ram[0x47]?a.ram[0x90]+256*a.ram[0x91]:0):a.ram[0x47],routeStart=wide?0x4400:0xc00;
 const ctx=canvas.getContext('2d'),W=canvas.width,HT=canvas.height;let trailLayer=null,trailKey=null,trailModel=null;let angle=0,zoom=.91,panX=0,panY=10,light=-1,cache=null,objects=[],bridgeSurfaces=[],hits=[],lastScene=null,waterClip=null,boardClip=null,causticLayers=[],reflection=null;
 const base=document.createElement('canvas');base.width=W;base.height=HT;const bx=base.getContext('2d');
 let x=ctx;
 const pal={day:['#ede7d7','#e5ddc5','#d2c8ad','#a99e84','#96a28a'],night:['#9298a0','#7b8790','#687983','#515f69','#6c8583']};
 function mix(a,b,t){const v=s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));let av=v(a),bv=v(b);return '#'+av.map((n,i)=>Math.round(n+(bv[i]-n)*t).toString(16).padStart(2,'0')).join('');}
 const c=(a,b)=>mix(a,b,light);function rot(u,v){let a=u-extent/2,b=v-extent/2;switch(angle){case 1:return [b,-a];case 2:return [-a,-b];case 3:return [-b,a];default:return [a,b];}}
 function P(u,v,z=0){const [a,b]=rot(u,v);return [W*.5+panX+(a-b)*W*.0355*zoom*fit,HT*.515+panY+(a+b)*W*.0188*zoom*fit-z*W*.039*zoom*fit];}
 function depth(u,v){let [a,b]=rot(u,v);return a+b;}
 function poly(pts,fill,stroke=null,lw=1){if(!pts.length)return;x.beginPath();x.moveTo(...pts[0]);for(let k=1;k<pts.length;k++)x.lineTo(...pts[k]);x.closePath();if(fill){x.fillStyle=fill;x.fill();}if(stroke){x.strokeStyle=stroke;x.lineWidth=lw;x.stroke();}}
 function line(pts,col,lw=1){x.beginPath();x.moveTo(...pts[0]);for(let k=1;k<pts.length;k++)x.lineTo(...pts[k]);x.lineCap='round';x.lineJoin='round';x.strokeStyle=col;x.lineWidth=lw;x.stroke();}
 function oval(p,rx,ry,fill){x.beginPath();x.ellipse(p[0],p[1],Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);x.fillStyle=fill;x.fill();}
 const S=()=>W*.0355*zoom*fit;
 function slab(u,v,w,h,z,th,top,side1,side2){const a=P(u,v,z),b=P(u+w,v,z),d=P(u,v+h,z),e=P(u+w,v+h,z),a0=P(u,v,z-th),b0=P(u+w,v,z-th),d0=P(u,v+h,z-th),e0=P(u+w,v+h,z-th);const faces=[{p:[a,b,b0,a0],d:depth(u+w/2,v),col:side2},{p:[b,e,e0,b0],d:depth(u+w,v+h/2),col:side1},{p:[e,d,d0,e0],d:depth(u+w/2,v+h),col:side2},{p:[d,a,a0,d0],d:depth(u,v+h/2),col:side1}];faces.sort((a,b)=>a.d-b.d);for(const f of faces)poly(f.p,f.col);poly([a,b,e,d],top,c('#f9f6ec','#b7bcc0'),.7*zoom);}
 const ground=()=>c('#e2d8bd','#849196'),edge=()=>c('#b4a88e','#52636c');
 function band(side,t,y){return side===0? t+.30*Math.sin(y*.47+t*.5)+.14*Math.sin(y*1.05):extent-t+.30*Math.cos(y*.42+t*.8);}
 function height(u,v){let z=.02;for(let t of [1.1,2.05,2.95])if(u<band(0,t,v)||u>band(1,t,v))z+=.10;return z;}
 function terrace(side,t,z){let a=[],b=[];for(let j=0;j<=extent*4;j++){let v=j/4,u=band(side,t,v);a.push(P(u,v,z));b.push(P(u,v,z-.10));}poly([...a,...b.reverse()],edge());let end=side===0?0:extent;poly([P(end,0,z),...a,P(end,extent,z)],c(['#e0d5b6','#e4dbc0','#e9e1ca'][Math.round((t-1)/.95)],'#85938e'));line(a,c('#f1e9d0','#9ba7a3'),.8*zoom);}
 function bank(v,s){return H.river(v)+s*H.riverWidth;}
 // The same dimensions drive both the visible deck and pedestrian foot height.
 const deckZ=.11, footZ=deckZ+.004, approach=.25;
 const bridgeGeometry=world.bridges.map(y=>{const u=(Math.floor(world.river(y+.5)-world.riverWidth)-.12)/scale,v=(y+.13)/scale;return {u,v,w:(Math.ceil(world.river(y+.5)+world.riverWidth)+.12)/scale-u,h:.74/scale};});
 function surfaceAt(u,v){const groundZ=height(u,v)+.025;for(const b of bridgeGeometry){const dx=Math.max(b.u-u,0,u-b.u-b.w),dy=Math.max(b.v-v,0,v-b.v-b.h);if(dx===0&&dy===0)return footZ;const d=Math.hypot(dx,dy);if(d<approach){const t=1-d/approach;return groundZ+(footZ-groundZ)*t;}}return groundZ;}
 function bridgeSprite(b){const {u,v,w,h}=b,top=c('#d6c6aa','#89918d'),side=c('#9e9078','#647379');
  // Short sloped landings connect the visual deck to the ground paths.
  for(const sign of [-1,1]){const a=sign<0?u:u+w,e=a+sign*approach,z1=height(e,v)+.025,z2=height(e,v+h)+.025;poly([P(a,v,deckZ),P(e,v,z1),P(e,v+h,z2),P(a,v+h,deckZ)],top,side,.45*zoom);}
  slab(u,v,w,h,deckZ,.105,top,side,c('#c4b398','#73807f'));for(let j=.12;j<w;j+=.12)line([P(u+j,v,deckZ+.002),P(u+j,v+h,deckZ+.002)],c('#ad9e85','#6e7b7d'),.55*zoom);
 }
 function waterPath(){let a=[],b=[];for(let j=0;j<=extent*8;j++){let v=j/8;a.push(P(bank(v,-1),v,.025));b.push(P(bank(v,1),v,.025));}return [...a,...b.reverse()];}
 function shape(pts){const p=new Path2D();p.moveTo(...pts[0]);pts.slice(1).forEach(q=>p.lineTo(...q));p.closePath();return p;}
 function clipWater(){x.clip(waterClip);}
 // Curvilinear depth ribbons follow the same shoreline as the original terrain.
 function ribbon(width){let a=[],b=[];for(let j=0;j<=extent*8;j++){let v=j/8,u=H.river(v),w=H.riverWidth*width*(1+.035*Math.sin(v*1.4));a.push(P(u-w,v,.025));b.push(P(u+w,v,.025));}return [...a,...b.reverse()];}
 function makeWaterPatterns(){waterClip=shape(waterPath());boardClip=shape([P(0,0),P(extent,0),P(extent,extent),P(0,extent)]);causticLayers=Array.from({length:3},()=>new Path2D());
  // Irregular Voronoi-like cells give the caustics organic branching rather than a visible grid.
  const step=.34,nodes=(i,j)=>[(i+(rnd(i+90,j+260)-.5)*.92)*step,(j+(rnd(i+120,j+310)-.5)*.92)*step],seen=new Set();
  for(let j=-1;j<Math.ceil(extent/.34)+1;j++)for(let i=0;i<Math.ceil(extent/.34)+1;i++){const a=nodes(i,j);if(Math.abs(a[0]-H.river(a[1]))>H.riverWidth+.65)continue;let q=[[a[0]-step*2,a[1]-step*2],[a[0]+step*2,a[1]-step*2],[a[0]+step*2,a[1]+step*2],[a[0]-step*2,a[1]+step*2]];
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(!dx&&!dy)continue;const b=nodes(i+dx,j+dy),vx=b[0]-a[0],vy=b[1]-a[1],mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2,dist=p=>(p[0]-mx)*vx+(p[1]-my)*vy,out=[];for(let k=0;k<q.length;k++){const p=q[k],r=q[(k+1)%q.length],dp=dist(p),dr=dist(r);if(dp<=0)out.push(p);if((dp<0&&dr>0)||(dp>0&&dr<0)){const t=dp/(dp-dr);out.push([p[0]+(r[0]-p[0])*t,p[1]+(r[1]-p[1])*t]);}}q=out;}
   for(let k=0;k<q.length;k++){const a=q[k],b=q[(k+1)%q.length],key=[a,b].map(p=>p.map(v=>Math.round(v*10000)).join(',')).sort().join('/');if(seen.has(key))continue;seen.add(key);if(rnd(i*11+k,j+380)<.12)continue;const p=P(...a,.025),r=P(...b,.025),m=[(p[0]+r[0])/2+(rnd(i,j+k+510)-.5)*S()*.06,(p[1]+r[1])/2+(rnd(j,i+k+560)-.5)*S()*.045],path=causticLayers[(i+j+k+120)%3];path.moveTo(...p);path.quadraticCurveTo(...m,...r);}}

 }
 function waterMotion(now,weather,motion){const t=motion?now*.001:0;x.save();clipWater();
  // Faint reflected silhouettes remain under moving refracted light. They are a cached illustration, not ray-traced reflections.
  if(reflection){x.globalAlpha=weather==='rain'?.62:.86;x.drawImage(reflection,Math.sin(t*.37)*S()*.016,0);}
  x.lineCap='round';x.lineJoin='round';for(let i=0;i<3;i++){x.save();x.translate(Math.sin(t*.28+i*2)*S()*.025,Math.cos(t*.23+i)*S()*.013);x.globalAlpha=(.15+.045*Math.sin(t*.72+i*2))*(1-light*.84)*(weather==='rain'?.35:weather==='mist'?.7:1);x.strokeStyle='#e9f8cf';x.lineWidth=Math.max(.4,.72*zoom);x.stroke(causticLayers[i]);x.restore();}
  x.globalAlpha=1;for(let i=0;i<42/fit;i++){let v=(rnd(i,91)*extent+t*.042)%extent,u=H.river(v)+(rnd(i,92)-.5)*1.85*H.riverWidth,p=P(u,v,.03),len=(.035+rnd(i,93)*.16)*S();x.globalAlpha=(.08+.12*Math.sin(t*.63+i)**2)*(1-light*.35);line([[p[0]-len,p[1]],[p[0]+len,p[1]-.6]],'#f2fae9',.7*zoom);}
  if(weather==='rain'){for(let i=0;i<52/fit;i++){let age=(t*.47+rnd(i,401))%1,v=rnd(i,402)*extent,u=H.river(v)+(rnd(i,403)-.5)*1.9*H.riverWidth,p=P(u,v,.026),r=(.025+age*.21)*S();x.globalAlpha=(1-age)*.36;x.strokeStyle='#e2f1ec';x.lineWidth=.7*zoom;x.beginPath();x.ellipse(...p,r,r*.53,0,0,TAU);x.stroke();}}
  x.restore();
 }
 function atmosphere(now,weather,motion){const t=motion?now*.001:0;x.save();x.clip(boardClip);
  if(weather!=='rain'){for(let i=0;i<3;i++){const p=P((3+i*5+Math.sin(t*.025+i*2)*2.4)/fit,(3+i*4)/fit,.03),r=S()*3.6/fit;let g=x.createRadialGradient(...p,0,...p,r);g.addColorStop(0,'rgba(65,84,78,.075)');g.addColorStop(1,'rgba(65,84,78,0)');x.fillStyle=g;x.fillRect(p[0]-r,p[1]-r,r*2,r*2);}}
  if(weather==='mist'){for(let i=0;i<7/fit;i++){let v=(1+i*2.25)%extent,u=H.river(v)+Math.sin(t*.09+i)*.65,p=P(u,v,.06),r=S()*(1.2+rnd(i,781)*.85);x.save();x.translate(...p);x.scale(1,.39);let g=x.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'rgba(239,244,232,.31)');g.addColorStop(.55,'rgba(239,244,232,.14)');g.addColorStop(1,'rgba(239,244,232,0)');oval([0,0],r,r,g);x.restore();}}
  if(weather==='rain'){x.fillStyle='rgba(85,112,122,.095)';x.fillRect(0,0,W,HT);}
  x.restore();
 }
 function rainAir(now,motion){const t=motion?now*.001:0;x.save();x.clip(boardClip);x.globalAlpha=.16;for(let i=0;i<76/fit;i++){const u=rnd(i,701)*extent,v=(rnd(i,702)*extent+t*.65)%extent,z=.1+((rnd(i,703)+t*.75)%1)*1.5,p=P(u,v,z);line([p,[p[0]-2.2*zoom,p[1]+8*zoom]],'#d8e9e7',.65*zoom);}x.restore();}
 function path(points,w=.15,col=c('#c4bba3','#67767a')){const p=points.map(([u,v])=>P(u,v,height(u,v)+.03));line(p,col,w*S());line(p,c('#eee8d5','#a1aaa4'),Math.max(1,w*S()*.69));}
 const planted=(world.studioLandscape?.plants??[]).map((p,i)=>({...p,id:Number(p.id.split('-').at(-1))||i+1,spread:p.radius}));
 const natural=world.studioLandscape?.natural!==false;
 const treeList=[];if(natural)for(let i=0;i<145*density;i++){let u=.6+rnd(i,2)*(extent-1.2),v=.6+rnd(i,3)*(extent-1.2);let near=Math.abs(u-H.river(v));if(H.nearPath(u,v,.50)||near<1.75||vegetationFootprints.some(b=>u>b.x-.35&&u<b.x+b.w+.35&&v>b.y-.35&&v<b.y+b.h+.35)||H.bridges.some(y=>Math.abs(v-y-.5)<.44)||H.visualStations.some(s=>{const [x,y]=uv(s.k);return Math.hypot(u-x,v-y)<.8;}))continue;if(treeList.some(t=>Math.hypot(t.u-u,t.v-v)<.72)||planted.some(t=>Math.hypot(t.u-u,t.v-v)<Math.max(.55,t.spread)))continue;treeList.push({u,v,id:i,h:.60+rnd(i,7)*1.05,spread:.34+rnd(i,10)*.53});}
 function shadow(u,v,rad,z=0){let p=P(u,v,z);const sh=x.createRadialGradient(p[0]+S()*.23,p[1]+S()*.1,0,p[0]+S()*.23,p[1]+S()*.1,rad*S());sh.addColorStop(0,'rgba(65,59,42,.21)');sh.addColorStop(1,'rgba(65,59,42,0)');x.save();x.translate(p[0]+S()*.23,p[1]+S()*.1);x.scale(1,.55);x.translate(-p[0]-S()*.23,-p[1]-S()*.1);oval([p[0]+S()*.23,p[1]+S()*.1],rad*S(),rad*S(),sh);x.restore();}
 function tree(t){const {u,v,id,h,spread}=t,z=height(u,v),lean=(rnd(id,19)-.5)*.42,leanY=(rnd(id,18)-.5)*.21;
  function branch(a,b,d,w,col){x.beginPath();x.moveTo(...a);x.quadraticCurveTo(...b,...d);x.lineWidth=w;x.lineCap='round';x.strokeStyle=col;x.stroke();}
  const bark=c(t.type==='birch'?'#d9d1b7':'#8d785c','#46595a'),twig=c(t.type==='birch'?'#c2bca7':'#9d8a6e','#60736d'),foot=P(u,v,z),fork=P(u+lean*.46,v+leanY*.4,z+h*.49),crown=P(u+lean,v+leanY,z+h*.88);branch(foot,P(u-lean*.18,v,z+h*.20),fork,Math.max(.9,S()*(.026+rnd(id,12)*.014)),bark);branch(fork,P(u+lean*.56,v+leanY*.8,z+h*.72),crown,Math.max(.6,S()*.020),bark);
  const leaves=[];let branchCount=t.type?3+t.density*2:4+(id%4);for(let j=0;j<branchCount;j++){let a=j*2.399+rnd(id,j+30)*1.2,rr=spread*(.48+rnd(id,j+40)*.7),hh=h*(.64+rnd(id,j+50)*.43),sx=u+lean*.3+Math.cos(a)*rr,sy=v+Math.sin(a)*rr;let root=P(u+lean*.42,v+leanY*.42,z+h*(.32+j/branchCount*.29)),mid=P(u+Math.cos(a)*rr*.57,v+Math.sin(a)*rr*.57,z+hh*.72),tip=P(sx,sy,z+hh);branch(root,mid,tip,Math.max(.55,S()*.018),bark);for(let k=0;k<3;k++){let aa=a+(k-1)*.88,tx=sx+Math.cos(aa)*spread*(.16+rnd(id,k+j+60)*.23),ty=sy+Math.sin(aa)*spread*.27,th=hh+(.02+rnd(id,k+j+70)*.18)*h;let q=P(tx,ty,z+th);branch(mid,tip,q,.65*zoom,twig);leaves.push([q,j*3+k,th]);}leaves.push([tip,j+30,hh]);}
  const colors=t.color?[t.color,mix(t.color,'#395d4c',.20),mix(t.color,'#f5ebcf',.30)]:id%11===0?['#e6dbc1','#c6b798','#f4e8d1']:id%7===0?['#a39b72','#c3b987','#d7cba2']:['#85946d','#718563','#a6ad80'];leaves.sort((a,b)=>a[2]-b[2]);
  for(const [p,j] of leaves){let r=(.09+rnd(id,j+80)*.13)*S()*(t.type?Math.min(1.7,Math.max(.5,t.spread/.55)):1);const rx=r*1.28,ry=r*.69;let points=[];for(let k=0;k<12;k++){let a=k*TAU/12,rr=.74+rnd(id*73+j,k+130)*.47;points.push([p[0]+Math.cos(a)*rx*rr,p[1]+Math.sin(a)*ry*rr]);}poly(points,c(colors[j%3],'#627c76'));for(let k=0;k<9;k++){let a=rnd(id,j*10+k+100)*TAU,rad=rnd(id,j*10+k+230)*r*.95,sz=(.10+rnd(id,k+j*19+340)*.22)*r;oval([p[0]+Math.cos(a)*rad,p[1]+Math.sin(a)*rad*.56],sz*1.15,sz*.60,c(colors[(j+k+1)%3],'#82948a'));}}
 }
 // Explicit Studio plant palette. The legacy natural tree renderer above is
 // reused for deciduous specimens; the remaining species have different silhouettes.
 function designedPlant(t){
  const {u,v,h,spread:rad,id,type,color,density:den,orientation}=t,z=height(u,v),leaf=c(color,'#637c72'),
   lightLeaf=c(mix(color,'#f4ebc9',.32),'#84978d'),darkLeaf=c(mix(color,'#35574a',.26),'#455e5d'),bark=c('#927b5b','#52645e');
  if(['deciduous','birch','blossom'].includes(type)){tree(t);return;}
  const p=(a,b,d)=>P(u+a,v+b,z+d),r=rad*S(),trunk=p(0,0,0);
  if(type==='pine'){
   line([trunk,p(0,0,h*.95)],bark,Math.max(1,S()*.035));
   const tiers=4+den;for(let k=0;k<tiers;k++){
    const q=k/(tiers-1),base=h*(.11+q*.68),radius=rad*(1-q*.82),peak=h*(.45+q*.55);
    const tip=p(0,0,peak),ring=Array.from({length:8},(_,i)=>p(Math.cos(i*TAU/8)*radius,Math.sin(i*TAU/8)*radius,base+.025*(i%2)));
    const sides=ring.map((a,i)=>({pts:[a,ring[(i+1)%8],tip],d:(a[1]+ring[(i+1)%8][1])/2,i})).sort((a,b)=>a.d-b.d);
    for(const f of sides)poly(f.pts,[darkLeaf,leaf,lightLeaf][f.i%3]);
   }return;
  }
  if(type==='willow'){
   line([trunk,p(rad*.12,0,h*.72),p(0,0,h*.91)],bark,Math.max(1,S()*.035));
   const n=5+den*3;for(let i=0;i<n;i++){
    const a=i*TAU/n,dx=Math.cos(a)*rad,dy=Math.sin(a)*rad,tip=p(dx,dy,h*(.48+.14*rnd(id,i))),arch=p(dx*.58,dy*.58,h*.92);
    x.beginPath();x.moveTo(...p(0,0,h*.55));x.quadraticCurveTo(...arch,...tip);x.strokeStyle=bark;x.lineWidth=Math.max(.6,S()*.023);x.stroke();
    for(let k=0;k<4;k++){const off=(k-1.5)*.13,px=dx+Math.cos(a+Math.PI/2)*rad*off,py=dy+Math.sin(a+Math.PI/2)*rad*off,
     q=p(px,py,h*(.65+.07*rnd(id,k+i))),low=p(px*.95,py*.95,h*(.22+.15*rnd(id,k+i+40)));
     line([q,low],darkLeaf,Math.max(.5,S()*.011));
     for(let j=0;j<6;j++){const t1=j/6;oval([q[0]+(low[0]-q[0])*t1,q[1]+(low[1]-q[1])*t1],Math.max(.5,r*.11),Math.max(.5,r*.19),[leaf,lightLeaf,darkLeaf][(j+i)%3]);}
    }
   }
   return;
  }
  const n=type==='hedge'?5+den*2:7+den*5,clusters=[];
  for(let j=0;j<n;j++){
   const angle=j*2.399+rnd(id,j+19),rr=rad*Math.sqrt((j+.5)/n)*.78;
   let dx=Math.cos(angle)*rr,dy=Math.sin(angle)*rr;
   if(type==='hedge'){const along=rad*1.36*(2*j/(n-1)-1),cross=(rnd(id,j+55)-.5)*rad*.55;dx=orientation===0?along:cross;dy=orientation===0?cross:along;}
   clusters.push({dx,dy,j,d:depth(u+dx,v+dy)});
  }
  if(type==='flower'){
   const points=Array.from({length:20},(_,j)=>p(Math.cos(j*TAU/20)*rad,Math.sin(j*TAU/20)*rad,.018));
   poly(points,c('#c7b698','#718478'),c('#a69b7f','#657c76'),.8*zoom);
  }
  for(const {dx,dy,j} of clusters.sort((a,b)=>a.d-b.d)){
   const hh=h*(.55+.44*rnd(id,j+11)),q=p(dx,dy,hh);
   if(type==='reed'||type==='grass'){
    for(let k=0;k<3;k++){let sway=(k-1)*rad*.2,tx=dx+sway,ty=dy+(rnd(id,j+k)-.5)*rad*.3,top=p(tx,ty,hh*(.75+k*.13));
     line([p(dx,dy,.02),p(dx+sway*.3,dy,hh*.48),top],k===1?darkLeaf:leaf,Math.max(.45,S()*.014));if(type==='reed')oval(top,Math.max(.5,r*.055),Math.max(.65,r*.11),c('#ae9466','#84928c'));else oval(top,Math.max(.5,r*.045),Math.max(.55,r*.10),lightLeaf);
    }
   }else if(type==='flower'){
    line([p(dx,dy,.015),q],darkLeaf,Math.max(.45,S()*.015));
    const petal=Math.max(.5,Math.min(r*.105,h*S()*.21));for(let k=0;k<5;k++)oval([q[0]+Math.cos(k*TAU/5)*petal*.75,q[1]+Math.sin(k*TAU/5)*petal*.55],petal,petal*.76,j%2?lightLeaf:leaf);
    oval(q,petal*.45,petal*.43,c('#d0b76e','#a3a68d'));
   }else {const rr=Math.max(.7,r*(type==='hedge'?.25:.20));oval(p(dx,dy,hh*.62),rr,rr*.82,darkLeaf);oval(q,rr*.95,rr*.69,leaf);oval([q[0]-rr*.24,q[1]-rr*.23],rr*.60,rr*.48,lightLeaf);}
  }
 }
 const nominalWidth=b=>b.type==='research'?3:2;
 const buildingFrame=b=>{if(b.type==='studio'){const anchor=b.studioAnchor||[b.x+b.w/2,b.y+b.h/2];return {...b,u:b.x,v:b.y,w:b.w,h:b.h,z:b.studioFoundation?.level??height(...anchor),f:1};}const f=b.w/nominalWidth(b),pad=.12*f,u=b.x+pad,v=b.y+pad,w=b.w-2*pad,h=b.h-2*pad,z=height(b.x+b.w/2,b.y+b.h/2);return {...b,u,v,w,h,z,f};};
 const physicalProject=P;
 // Studio architectural details. Legacy live Habitat illustrations below are unchanged.
 function studioVolume(b){
  const {u,v,w,h,z,studioHeight:height,orientation=0}=b;
  const f=b.studioFeatures??{roofForm:'flat',roofSkin:'solid',openings:'style',entry:b.entrance===false?'none':'single',detail:'none'};
  const rise=b.studioRoofRise??(f.roofForm==='flat'?0:Math.min(.60,height*.30,Math.min(w,h)*.35)),hh=height-rise,top=z+hh;
  const tint=b.studioUseColor,a=b.studioArchitecture,style=a?.style??'neutral',styled=style!=='neutral';
  const wallBase=styled?a.facade.color:'#dcd2bd',roofBase=styled?a.roof.color:'#eeeae0',accent=styled?a.accent.color:'#e6e1d2';
  // Use-map colors are an analytical layer, not saved material changes.
  const roof=tint?mix(tint,'#ffffff',.20):styled?roofBase:c('#eeeae0','#b3bfc1');
  const wall=tint?mix(tint,'#384b4c',.20):styled?mix(wallBase,'#384b4c',.20):c('#c6bba5','#6b7a80');
  const wall2=tint?mix(tint,'#ffffff',.08):styled?mix(wallBase,'#ffffff',.06):c('#dcd2bd','#819095');
  const glass=styled?mix(a.facade.material==='glass'?wallBase:'#648984','#243d49',.22):c('#718c88','#586e7c');
  const trim=tint?mix(tint,'#ffffff',.35):styled?accent:c('#e6e1d2','#a5afb2');
  const frame=styled?accent:'#e3e9de',glassTint=tint?mix(tint,'#bfdcd3',.40):styled&&a.facade.material==='glass'?mix(a.facade.color,'#b7e0d6',.40):'#a1c8be';
  const clearShell=f.openings==='glass'&&f.roofSkin==='glass';
  const visibleX=depth(u+w,v+h/2)>depth(u,v+h/2),visibleY=depth(u+w/2,v+h)>depth(u+w/2,v);
  const faces=[{length:h,side:visibleX?1:3,project:(q,t)=>physicalProject(visibleX?u+w:u,v+q,t)},
               {length:w,side:visibleY?0:2,project:(q,t)=>physicalProject(u+q,visibleY?v+h:v,t)}];
  const groundRect=(xx,yy,ww,dd,zz,col,edge=null)=>poly([P(u+xx,v+yy,zz),P(u+xx+ww,v+yy,zz),P(u+xx+ww,v+yy+dd,zz),P(u+xx,v+yy+dd,zz)],col,edge,.7*zoom);
  if(clearShell){
   groundRect(0,0,w,h,z+.015,mix(wallBase,'#8e9f85',.4),frame);
   // Render the interior floor and back glazing before plants and front panes.
   const backFaces=[{length:h,project:(q,t)=>P(visibleX?u:u+w,v+q,t)},{length:w,project:(q,t)=>P(u+q,visibleY?v:v+h,t)}];
   for(const face of backFaces){const F=face.project,L=face.length;poly([F(0,z),F(L,z),F(L,top),F(0,top)],'rgba(163,205,194,.36)',frame,.9*zoom);}
   if(f.detail==='beds'){
    const rows=Math.max(2,Math.min(6,Math.floor(w/.42))),cols=Math.max(2,Math.min(13,Math.floor(h/.25)));
    for(let i=0;i<rows;i++){const dx=w/rows,bx=(i+.16)*dx;groundRect(bx,h*.09,dx*.65,h*.82,z+.045,'#776951','#bcad8b');
     for(let j=0;j<cols;j++){const px=u+bx+dx*.325,py=v+h*(.13+.74*(j+.5)/cols),pz=z+hh*(.14+.12*rnd(i,j+44));const r=Math.min(dx*.36,hh*.2)*S();
      line([P(px,py,z+.04),P(px,py,pz)],'#486e4a',Math.max(.55,zoom*.7));oval(P(px,py,pz),r,r*.55,['#71975d','#8faa65','#4f8056'][(i+j)%3]);oval(P(px+dx*.09,py,pz+hh*.035),r*.65,r*.39,'#b0c47f');
     }
    }
   }
  }else slab(u,v,w,h,top,hh,roof,wall,wall2);

  // Roof ornament is kept in the existing envelope so no unsupported mass is
  // introduced. Keep the entire neutral rendering path intact for migrated work.
  if(styled&&rise===0&&f.roofSkin==='solid'){
   const R=(q,r)=>physicalProject(u+q,v+r,top+.003),edge=mix(roof,'#263d3b',.22),light=mix(roof,'#ffffff',.28);
   const inset=Math.min(.09,w*.10,h*.10),roofRect=(x,y,ww,dd,color,outline=null)=>poly([R(x,y),R(x+ww,y),R(x+ww,y+dd),R(x,y+dd)],color,outline,.6*zoom);
   if(a.roof.material==='green'){
    for(let i=0;i<Math.min(10,Math.ceil(w*4));i++)for(let j=0;j<Math.min(10,Math.ceil(h*4));j++){
     const nx=Math.min(10,Math.ceil(w*4)),ny=Math.min(10,Math.ceil(h*4)),dx=(w-2*inset)/nx,dy=(h-2*inset)/ny;
     roofRect(inset+i*dx,inset+j*dy,dx*.92,dy*.9,mix(roof,(i*13+j*7)%3===0?'#f1e6b9':'#35594a',.12+((i+j)%3)*.07));
    }
   }else if(['metal','slate','tile','copper'].includes(a.roof.material)){
    const nx=Math.max(2,Math.min(18,Math.round(w/.19)));for(let i=1;i<nx;i++)line([R(w*i/nx,inset),R(w*i/nx,h-inset)],edge,Math.max(.35,.65*zoom));
    if(a.roof.material==='tile'||a.roof.material==='slate')for(let j=1;j<Math.min(14,Math.ceil(h/.19));j++){const q=h*j/Math.min(14,Math.ceil(h/.19));line([R(inset,q),R(w-inset,q)],light,.5*zoom);}
   }else{
    roofRect(inset,inset,w-2*inset,h-2*inset,mix(roof,'#ffffff',.06),edge);
    if(style==='brutalist')for(let j=1;j<Math.min(8,Math.ceil(h/.6));j++){const q=h*j/Math.min(8,Math.ceil(h/.6));line([R(inset,q),R(w-inset,q)],edge,.6*zoom);}
   }
   line([R(inset,inset),R(w-inset,inset),R(w-inset,h-inset),R(inset,h-inset),R(inset,inset)],trim,Math.max(.6,1.1*zoom));
  }
  // Only paint the two camera-facing walls, never a facade through a solid roof.
  const floors=Math.max(1,Math.round(hh/.66)),floorHeight=hh/floors;
  for(const face of faces){
   const F=face.project,L=face.length,fc=face.side===1||face.side===3?wall:wall2,texture=mix(fc,'#344642',.22),pale=mix(fc,'#ffffff',.24);
   const quad=(l,r,lo,hi,color,stroke=null,lw=.6*zoom)=>poly([F(l,lo),F(r,lo),F(r,hi),F(l,hi)],color,stroke,lw);
   // Material joints are drawn on the facade plane, underneath openings.
   if(styled&&!clearShell){
    const mat=a.facade.material;
    if(['timber','darkTimber','bamboo'].includes(mat)){
     const n=Math.max(2,Math.min(24,Math.round(L/(mat==='bamboo'?.12:.16))));
     for(let i=1;i<n;i++)line([F(L*i/n,z),F(L*i/n,top)],texture,Math.max(.35,.58*zoom));
    }else if(['brick','stone'].includes(mat)){
     const rows=Math.max(2,Math.min(24,Math.round(hh/(mat==='brick'?.12:.23)))),cols=Math.max(2,Math.min(20,Math.round(L/(mat==='brick'?.25:.40))));
     for(let k=1;k<rows;k++)line([F(0,z+hh*k/rows),F(L,z+hh*k/rows)],pale,.5*zoom);
     for(let k=0;k<rows;k++)for(let j=1;j<cols;j++){const q=(j+(k%2)*.5)*L/cols;if(q<L)line([F(q,z+k*hh/rows),F(q,z+(k+1)*hh/rows)],pale,.42*zoom);}
    }else if(mat==='concrete'){
     const n=Math.max(2,Math.min(10,Math.ceil(L/.65)));for(let i=1;i<n;i++)line([F(L*i/n,z),F(L*i/n,top)],texture,.7*zoom);
     for(let i=1;i<floors;i++)line([F(0,z+i*floorHeight),F(L,z+i*floorHeight)],texture,.7*zoom);
    }
    if(style==='japanese'||style==='historic'||style==='brutalist')quad(0,L,top-Math.min(hh*.12,.11),top,trim);
    if(style==='modernist')for(let k=0;k<floors;k++){const hi=z+(k+1)*floorHeight;quad(0,L,hi-floorHeight*.13,hi,trim);}
   }
   // The programme selects a distinct opening system; style still specifies
   // material and window articulation wherever applicable.
   if(f.openings==='glass'){
    const n=Math.max(1,Math.min(18,Math.ceil(L/.39))),lo=z+hh*.05,hi=top-hh*.055;
    if(clearShell){x.save();x.globalAlpha=.34;quad(0,L,lo,hi,glassTint);x.restore();}
    else quad(0,L,lo,hi,glassTint,frame,.8*zoom);
    quad(0,L,z,lo,wall);quad(0,L,hi,top,frame);
    for(let j=0;j<=n;j++)line([F(L*j/n,lo),F(L*j/n,hi)],frame,Math.max(.8,1.4*zoom));
    for(let j=1;j<Math.max(2,floors);j++)line([F(0,lo+(hi-lo)*j/Math.max(2,floors)),F(L,lo+(hi-lo)*j/Math.max(2,floors))],frame,.85*zoom);
    if(!clearShell&&f.detail==='beds')for(let j=0;j<n;j++){const q=(j+.5)*L/n;oval(F(q,z+hh*.24),Math.min(L/n*.24,hh*.12)*S(),Math.min(L/n*.18,hh*.09)*S(),'#739a5c');}
   }else if(f.openings==='shop'||(f.openings==='garage'&&face.side===orientation/90)){
    const isGarage=f.openings==='garage',n=Math.max(1,Math.min(8,Math.round(L/(isGarage?.83:.68))));
    for(let j=0;j<n;j++){
     const q=L/n,l=(j+.065)*q,r=(j+.935)*q,lo=z+hh*(isGarage?.018:.12),hi=z+Math.min(hh*.81,.93);
     quad(l,r,lo,hi,isGarage?mix(roof,'#50676a',.34):glass,trim,1.1*zoom);
     if(isGarage){for(let k=1;k<6;k++)line([F(l,lo+(hi-lo)*k/6),F(r,lo+(hi-lo)*k/6)],pale,.65*zoom);quad(l+(r-l)*.13,r-(r-l)*.13,lo+(hi-lo)*.67,lo+(hi-lo)*.83,glass);}
     else {line([F((l+r)/2,lo),F((l+r)/2,hi)],trim,.9*zoom);quad(l,r,hi-(hi-lo)*.18,hi,mix(glass,'#e1ebe1',.25),trim,.65*zoom);quad(l+(r-l)*.12,r-(r-l)*.12,lo+(hi-lo)*.08,lo+(hi-lo)*.13,trim);}
    }
    // Taller commercial volumes get a second band of storefront transoms.
    if(hh>1.3)for(let j=0;j<n;j++)quad((j+.12)*L/n,(j+.88)*L/n,z+hh*.73,z+hh*.92,glass,trim,.7*zoom);
   }else{
   const spacing=f.openings==='institution'?.72:f.openings==='residential'?.60:style==='modernist'?.60:style==='japanese'?.75:style==='brutalist'?.62:style==='historic'?.52:style==='organic'?.60:.48;
   const columns=Math.max(1,Math.min(12,Math.round(L/spacing))),step=L/columns;
   for(let k=0;k<floors;k++)for(let j=0;j<columns;j++){
    const level=z+k*floorHeight,margin=style==='modernist'?.055:style==='japanese'?.10:style==='brutalist'?.32:style==='historic'?.22:style==='scandinavian'?.22:style==='organic'?.13:.23;
    const left=(j+margin)*step,right=(j+1-margin)*step,bottom=level+floorHeight*(style==='scandinavian'?.16:style==='japanese'?.12:.26),up=level+floorHeight*(style==='historic'?.87:style==='organic'?.83:style==='scandinavian'?.87:style==='brutalist'?.83:.76);
    if(style==='historic'){
     const rise=(up-bottom)*.32,mid=(left+right)/2,rad=(right-left)/2,pts=[F(left,bottom),F(right,bottom),F(right,up-rise)];
     for(let t=0;t<=8;t++){const theta=Math.PI*t/8;pts.push(F(mid+rad*Math.cos(theta),up-rise+rise*Math.sin(theta)));}
     pts.push(F(left,bottom));poly(pts,glass,trim,Math.max(.45,.8*zoom));
     quad(Math.max(0,left-step*.06),Math.min(L,right+step*.06),bottom-floorHeight*.05,bottom,trim);
     quad(mid-step*.017,mid+step*.017,bottom,up-rise*.55,trim);
    }else if(style==='organic'){
     const dx=(right-left)*.15,dy=(up-bottom)*.18;poly([F(left+dx,bottom),F(right-dx,bottom),F(right,bottom+dy),F(right,up-dy),F(right-dx,up),F(left+dx,up),F(left,up-dy),F(left,bottom+dy)],glass,trim,.75*zoom);
    }else{
     if(style==='brutalist')quad(Math.max(0,left-step*.07),Math.min(L,right+step*.07),bottom-floorHeight*.06,up+floorHeight*.035,texture);
     quad(left,right,bottom,up,glass,trim,Math.max(.35,(styled?.7:.48)*zoom));
     if(style==='japanese'){
      for(let t=1;t<=2;t++)line([F(left+(right-left)*t/3,bottom),F(left+(right-left)*t/3,up)],trim,.65*zoom);
      line([F(left,(bottom+up)/2),F(right,(bottom+up)/2)],trim,.65*zoom);
     }else if(style==='modernist'||style==='scandinavian')line([F((left+right)/2,bottom),F((left+right)/2,up)],trim,.55*zoom);
    }
   }
   }
   // Balconies and awnings are recessed or facade-mounted design details,
   // not extra occupiable geometry or additional collision footprint.
   if(f.detail==='balcony'&&f.openings!=='glass'){
    const n=Math.max(1,Math.min(7,Math.round(L/.8))),start=hh>=1.4?1:0;
    for(let level=start;level<floors;level++)for(let j=0;j<n;j++){const q=L/n,l=(j+.12)*q,r=(j+.88)*q,bz=z+level*floorHeight;
     quad(l,r,bz+floorHeight*.06,bz+floorHeight*.87,mix(fc,'#284949',.42),trim,.85*zoom);
     quad(l+(r-l)*.15,r-(r-l)*.15,bz+floorHeight*.12,bz+floorHeight*.80,glass,trim,.7*zoom);
     quad(l,r,bz+floorHeight*.06,bz+floorHeight*.15,trim);
     const rail=bz+floorHeight*.40;line([F(l,rail),F(r,rail)],frame,1.15*zoom);
     for(let k=0;k<=5;k++)line([F(l+(r-l)*k/5,bz+floorHeight*.13),F(l+(r-l)*k/5,rail)],frame,.65*zoom);
    }
   }
   if(f.detail==='planter'){
    const n=Math.max(1,Math.min(10,Math.round(L/.6)));for(let j=0;j<n;j++){const q=L/n,l=(j+.22)*q,r=(j+.78)*q,bz=z+Math.min(.23,hh*.26);
     quad(l,r,bz,bz+hh*.065,styled?accent:'#a49176');for(let k=0;k<4;k++)oval(F(l+(r-l)*(k+.5)/4,bz+hh*.09),Math.min(q*.13,hh*.075)*S(),Math.min(q*.10,hh*.055)*S(),['#839b68','#a6b779','#c3ac93','#688e62'][k]);
    }
   }
   if(face.side===orientation/90&&f.entry==='garage'&&f.openings!=='garage'){
    const l=L*.16,r=L*.84,lo=z+.012,hi=z+Math.min(hh*.78,.92);
    quad(l,r,lo,hi,mix(roof,'#50676a',.34),trim,1.1*zoom);
    for(let k=1;k<6;k++)line([F(l,lo+(hi-lo)*k/6),F(r,lo+(hi-lo)*k/6)],pale,.65*zoom);
    quad(l+(r-l)*.14,r-(r-l)*.14,lo+(hi-lo)*.68,lo+(hi-lo)*.83,glass);
   }
   if(face.side===orientation/90&&f.entry!=='none'&&f.entry!=='garage'){
    const half=Math.min(f.entry==='double'?.37:.21,L*.28),mid=L*.5,hi=z+Math.min(f.entry==='double'?.63:.44,hh*.78);
    quad(mid-half,mid+half,z+.012,hi,clearShell?glassTint:mix(glass,'#253b39',.25),trim,1*zoom);if(f.entry==='double')line([F(mid,z+.012),F(mid,hi)],frame,.95*zoom);
   }
   if(face.side===orientation/90&&(f.detail==='awning'||f.detail==='sign')){
    const awning=f.detail==='awning',lo=z+hh*.80,hi=z+hh*.96,l=L*.06,r=L*.94;
    quad(l,r,lo,hi,awning?mix(accent,'#e7d4b0',.32):mix(wallBase,'#334d4b',.25),trim,.85*zoom);
    if(awning){const n=Math.max(4,Math.min(16,Math.round(L/.16)));for(let j=0;j<n;j+=2)quad(l+(r-l)*j/n,l+(r-l)*(j+1)/n,lo,hi,mix(wallBase,'#567572',.35));line([F(l,lo),F(r,lo)],trim,1.2*zoom);}
    else{
     const name={store:'SHOP',cafe:'CAFÉ',market:'MARKET',hospital:'HOSPITAL',school:'SCHOOL',police:'POLICE',fire:'FIRE',library:'LIBRARY',community:'COMMUNITY',observatory:'OBSERVATORY'}[b.studioUse]??'ENTRANCE';
     const center=F((l+r)/2,(lo+hi)/2),end=F(r,(lo+hi)/2),length=Math.hypot(end[0]-center[0],end[1]-center[1])*2;
     const size=Math.min(hh*.12*W*.039*zoom*fit,length/(name.length*.68));
     if(size>=5){let angle=Math.atan2(end[1]-center[1],end[0]-center[0]);if(Math.abs(angle)>Math.PI/2)angle+=Math.PI;
      x.save();x.translate(...center);x.rotate(angle);x.textAlign='center';x.textBaseline='middle';x.font='600 '+size+'px system-ui';x.fillStyle='#f7f3e8';x.fillText(name,0,0);x.restore();}
    }
   }
  }
  // Roof surfaces sit within the existing height, with true sloping planes.
  // Ridge spans the entrance width, rotating with the building.
  if(rise>0||f.roofSkin==='glass'){
   const swap=orientation%180!==0,A=swap?h:w,B=swap?w:h;
   const Z=(along,across)=>top+(rise===0?0:f.roofForm==='gable'?rise*(1-Math.abs(2*across/B-1)):rise*across/B);
   const R=(along,across)=>swap?P(u+across,v+along,Z(along,across)):P(u+along,v+across,Z(along,across));
   const Q=(along,across,zz)=>swap?P(u+across,v+along,zz):P(u+along,v+across,zz);
   const dp=(along,across)=>swap?depth(u+across,v+along):depth(u+along,v+across);
   const breaks=f.roofForm==='gable'&&rise>0?[0,B/2,B]:[0,B];
   // Triangle/trapezoid roof ends and, for a shed, the tall wall.
   if(rise>0){
    for(const a0 of [dp(A,B/2)>dp(0,B/2)?A:0]){const pts=[Q(a0,0,top),Q(a0,B,top),...breaks.slice().reverse().map(b0=>R(a0,b0))];
     poly(pts,clearShell?'rgba(163,205,194,.53)':wall,frame,.8*zoom);}
    if(f.roofForm==='shed'&&dp(A/2,B)>dp(A/2,0))poly([Q(0,B,top),Q(A,B,top),R(A,B),R(0,B)],clearShell?'rgba(163,205,194,.53)':wall2,frame,.8*zoom);
   }
   const panels=breaks.slice(0,-1).map((low,i)=>({low,high:breaks[i+1],d:dp(A/2,(low+breaks[i+1])/2)})).sort((a,b)=>a.d-b.d);
   for(const {low,high} of panels){
    const glassRoof=f.roofSkin==='glass',color=glassRoof?glassTint:mix(roof,dp(A/2,(low+high)/2)>dp(A/2,B/2)?'#455b56':'#ffffff',.12);
    const pts=[R(0,low),R(A,low),R(A,high),R(0,high)];
    if(glassRoof&&clearShell){x.save();x.globalAlpha=.4;poly(pts,color);x.restore();poly(pts,null,frame,1.1*zoom);}else poly(pts,color,frame,.9*zoom);
    const n=Math.max(2,Math.min(24,Math.ceil(A/(glassRoof?.34:.20))));
    for(let i=1;i<n;i++)line([R(A*i/n,low),R(A*i/n,high)],glassRoof?frame:mix(roof,'#314c48',.22),glassRoof?1.15*zoom:.65*zoom);
    if(glassRoof||['tile','slate'].includes(a?.roof.material))for(let i=1;i<Math.max(2,Math.min(12,Math.ceil((high-low)/.25)));i++){const q=low+(high-low)*i/Math.max(2,Math.min(12,Math.ceil((high-low)/.25)));line([R(0,q),R(A,q)],glassRoof?frame:mix(roof,'#ffffff',.24),.65*zoom);}
   }
   if(breaks.length===3)line([R(0,B/2),R(A,B/2)],frame,1.4*zoom);
  }else line([physicalProject(u,v,top+.002),physicalProject(u+w,v,top+.002),physicalProject(u+w,v+h,top+.002),physicalProject(u,v+h,top+.002),physicalProject(u,v,top+.002)],trim,.9*zoom);
 }
 // Water structures use their explicit level, not the terrain height below.
 const boardLevel=.42;
 function post(u,v,z,wet,width=.10){
  const bottom=wet?.015:height(u,v),top=z-.035;
  if(top<=bottom)return;
  const w=Math.min(width,.16);
  slab(u-w/2,v-w/2,w,w,top,top-bottom,c('#a79679','#6e7f7d'),c('#82715d','#465b62'),c('#9d8970','#607177'));
 }
 function woodenDeck(u,v,w,h,z,color,th=.10,planks=true){
  slab(u,v,w,h,z,th,color,mix(color,'#354d4b',.48),mix(color,'#5c5347',.28));
  if(planks)for(let j=.14;j<w;j+=.14)line([P(u+j,v,z+.003),P(u+j,v+h,z+.003)],mix(color,'#555f55',.27),Math.max(.4,.55*zoom));
 }
 function studioFoundation(b){
  const f=b.studioFoundation;if(!f)return;
  const wood=c('#c6b28d','#7c8d88'),pontoon=c('#526c6c','#405b65');
  const cells=f.cells.slice().sort((a,b)=>depth(a.u+a.w/2,a.v+a.h/2)-depth(b.u+b.w/2,b.v+b.h/2));
  if(f.type==='piles'){
   for(const r of cells){for(const [a,d] of [[.16,.16],[.84,.84]])post(r.u+r.w*a,r.v+r.h*d,f.level,Math.abs(r.u+r.w*a-H.river(r.v+r.h*d))<H.riverWidth,.13);}
  }
  for(const r of cells){
   if(f.type==='floating'){const q=Math.min(.09,r.w*.10);slab(r.u+q,r.v+q,r.w-2*q,r.h-2*q,f.level-.075,.20,pontoon,mix(pontoon,'#263d46',.30),pontoon);}
   woodenDeck(r.u,r.v,r.w,r.h,f.level,wood,.075);
  }
 }
 function studioGangway(b){
  const f=b.studioFoundation,a=f?.access;if(!a)return;
  const [u,v]=a.from,[lx,ly]=a.landing,dx=a.dx,dy=a.dy,cw=a.cell;
  const start=[u+dx*cw*.5,v+dy*cw*.5],end=[lx,ly],len=Math.hypot(end[0]-start[0],end[1]-start[1]);
  const z0=f.level,z1=a.landingDeck?boardLevel:height(lx,ly)+.035,hw=cw*.28,side=[-dy*hw,dx*hw],z=t=>z0+(z1-z0)*t;
  const point=(t,s,offset=0)=>P(start[0]+(end[0]-start[0])*t+side[0]*s,start[1]+(end[1]-start[1])*t+side[1]*s,z(t)+offset);
  const color=c('#d2bd96','#84958e'),edge=c('#8e7d62','#576d70');
  for(let i=0;i<=Math.ceil(len/.65);i++){const t=i/Math.max(1,Math.ceil(len/.65)),pu=start[0]+(end[0]-start[0])*t,pv=start[1]+(end[1]-start[1])*t;for(const sign of [-1,1])post(pu+side[0]*sign*.8,pv+side[1]*sign*.8,z(t),Math.abs(pu-H.river(pv))<H.riverWidth,.08);}
  poly([point(0,-1),point(1,-1),point(1,1),point(0,1)],color,edge,.75*zoom);
  const n=Math.max(2,Math.ceil(len/.13));for(let i=1;i<n;i++)line([point(i/n,-1,.002),point(i/n,1,.002)],edge,.45*zoom);
  // Fine rails identify the access separately from the building mass.
  for(const sign of [-1,1]){line([point(0,sign,.19),point(1,sign,.19)],edge,1.05*zoom);for(let i=0;i<=Math.ceil(len/.55);i++){const t=i/Math.max(1,Math.ceil(len/.55));line([point(t,sign),point(t,sign,.19)],edge,.85*zoom);}}
 }
 function studioSurface(r){
  const {u,v,w,h,color}=r;
  if(r.type==='deck'){
   for(let x=0;x<w;x+=world.cellSize)for(let y=0;y<h;y+=world.cellSize)for(const [a,b] of [[.14,.14],[.86,.86]]){
    const pu=u+x+Math.min(world.cellSize,w-x)*a,pv=v+y+Math.min(world.cellSize,h-y)*b;post(pu,pv,boardLevel,Math.abs(pu-H.river(pv))<H.riverWidth,.10);}
   woodenDeck(u,v,w,h,boardLevel,color,.09);
  }else{
   // Lay pavers at their individual terrain heights rather than hovering over terraces.
   const step=world.cellSize;
   for(let x=0;x<w-1e-7;x+=step)for(let y=0;y<h-1e-7;y+=step){
    const ww=Math.min(step,w-x),hh=Math.min(step,h-y),px=u+x,py=v+y,z=height(px+ww/2,py+hh/2)+.025;
    woodenDeck(px,py,ww,hh,z,color,.022,false);
    if(r.material!=='gravel'){const spacing=r.material==='brick'?.17:.32;for(let q=spacing;q<ww;q+=spacing)line([P(px+q,py,z+.002),P(px+q,py+hh,z+.002)],mix(color,'#686c60',.25),.5*zoom);for(let q=spacing;q<hh;q+=spacing)line([P(px,py+q,z+.002),P(px+ww,py+q,z+.002)],mix(color,'#686c60',.25),.5*zoom);}
   }
  }
 }
 function studioBuilding(b){
  if(!b.studioParts){studioVolume(b);return;}
  // A common datum joins volumes without artificial gaps. Lower volumes draw
  // first, and equal levels use the camera depth order. This is architectural
  // massing, not a structural or physically ray-traced model.
  const p=b.studioParts.slice().sort((a,c)=>a.z-c.z||depth(a.u+a.w/2,a.v+a.h/2)-depth(c.u+c.w/2,c.v+c.h/2));
  studioFoundation(b);
  for(const v of p)studioVolume({...v,z:b.z+v.z,entrance:v.id==='base'});
 }
 function building(b){if(b.type==='studio'){studioBuilding(b);return;}let {u,v,w,h,z,f}=b;const origin=[u,v,z],tx=q=>origin[0]+(q-origin[0])*f,ty=q=>origin[1]+(q-origin[1])*f,tz=q=>origin[2]+(q-origin[2])*f;w/=f;h/=f;const P=(u,v,z)=>physicalProject(tx(u),ty(v),tz(z));const roof=c('#f0ede1','#a9b4bb'),front=c('#b9af98','#65747d'),side=c('#d2c7ae','#7b8890'),wood=c('#ae916d','#756c62'),glass=c('#718f8a','#526d78'),glass2=c('#acb6a6','#d1b47f');
 const box=(u,v,w,h,z,th,top=roof,s1=front,s2=side)=>slab(tx(u),ty(v),w*f,h*f,tz(z),th*f,top,s1,s2);
 // Ground-level terrace and continuous glazing with thin timber/stone mullions.
 box(u-.12,v-.12,w+.24,h+.24,z+.06,.06,c('#d9cdb4','#83908e'),front,side);
 function glazed(u,v,w,h,base,hh){box(u,v,w,h,base+hh,hh,glass,glass,glass2);for(let j=0;j<=Math.ceil(w*5);j++){let q=u+j*w/Math.ceil(w*5);line([P(q,v,base),P(q,v,base+hh)],wood,.9*zoom);line([P(q,v+h,base),P(q,v+h,base+hh)],wood,.9*zoom);}for(let j=0;j<=Math.ceil(h*5);j++){let q=v+j*h/Math.ceil(h*5);line([P(u,q,base),P(u,q,base+hh)],wood,.9*zoom);line([P(u+w,q,base),P(u+w,q,base+hh)],wood,.9*zoom);}}
 function roofRibs(u,v,w,h,z){for(let j=.1;j<w;j+=.10)line([P(u+j,v+.035,z+.002),P(u+j,v+h-.035,z+.002)],c('#d9d3c4','#8b979e'),.45*zoom);}
 if(b.type==='research'){glazed(u+.16,v+.15,w-.32,h-.30,z+.06,.58);box(u-.03,v+.02,w+.06,h-.04,z+.72,.12,wood,wood,side);for(const [dx,dy,ww,hh,raise] of [[0,.02,.86,h-.03,0],[.91,-.06,.96,h+.12,.17],[1.96,.15,.82,h-.20,.05]]){glazed(u+dx,v+dy,ww,hh,z+.72,.40+raise);box(u+dx-.04,v+dy-.055,ww+.08,hh+.11,z+1.23+raise,.16);roofRibs(u+dx,v+dy,ww,hh,z+1.232+raise);} }
 else if(b.type==='greenhouse'){glazed(u+.06,v+.10,w-.12,h-.20,z+.06,.69);for(let j=.14;j<w;j+=.33){line([P(u+j,v+.10,z+.75),P(u+j,v+h/2,z+1.12),P(u+j,v+h-.10,z+.75)],roof,1.1*zoom);}poly([P(u+.06,v+.10,z+.75),P(u+w-.06,v+.10,z+.75),P(u+w-.06,v+h/2,z+1.12),P(u+.06,v+h/2,z+1.12)],'rgba(198,225,211,.30)',roof,.9);poly([P(u+.06,v+h/2,z+1.12),P(u+w-.06,v+h/2,z+1.12),P(u+w-.06,v+h-.10,z+.75),P(u+.06,v+h-.10,z+.75)],'rgba(188,215,201,.27)',roof,.9);line([P(u+.06,v+h/2,z+1.12),P(u+w-.06,v+h/2,z+1.12)],roof,1.6);}
 else if(b.type==='observatory'){glazed(u+.09,v+.10,w-.18,h-.2,z+.06,.45);box(u,v,w,h,z+.62,.13);box(u+.55,v+.48,.9,1.02,z+1.65,1.03);const p=P(u+1,v+1,z+1.65);const r=S()*.44*f;let g=x.createLinearGradient(p[0]-r,p[1],p[0]+r,p[1]);g.addColorStop(0,c('#b1ada1','#667b87'));g.addColorStop(.5,roof);g.addColorStop(1,side);x.beginPath();x.ellipse(p[0],p[1],r,r*.85,0,Math.PI,TAU);x.lineTo(p[0]+r,p[1]);x.closePath();x.fillStyle=g;x.fill();line([[p[0],p[1]-r*.85],[p[0]+r*.1,p[1]]],front,.9*zoom);}
 else {const hh=b.type==='retreat'?.60:.68;glazed(u+.12,v+.11,w-.24,h-.22,z+.06,hh);box(u+.01,v+.01,w-.02,h-.02,z+.06+hh+.13,.13);roofRibs(u+.03,v+.03,w-.06,h-.06,z+.06+hh+.135);if(b.type==='water'){for(let j=0;j<5;j++){let q=u+j*w/4;line([P(q,v-.13,z+.03),P(q,v-.13,z+.06+hh)],wood,1.5*zoom);}box(u-.1,v-.30,w+.2,.3,z+.06+hh+.13,.10);const rz=z+.06+hh+.15;for(let i=0;i<3;i++)for(let j=0;j<2;j++){const a=u+.15+i*(w-.3)/3,b=v+.15+j*(h-.3)/2,ww=(w-.3)/3-.035,dh=(h-.3)/2-.035;poly([P(a,b,rz),P(a+ww,b,rz),P(a+ww,b+dh,rz),P(a,b+dh,rz)],c('#47666c','#40515c'),c('#94a7a4','#77858b'),.8);}}}
 }
 function makeTerrain(){x=bx;const g=x.createLinearGradient(0,0,0,HT);g.addColorStop(0,c('#f0eee4','#344b59'));g.addColorStop(1,c('#d6d4c5','#1e3342'));x.fillStyle=g;x.fillRect(0,0,W,HT);let board=[P(0,0,0),P(extent,0,0),P(extent,extent,0),P(0,extent,0)];x.save();x.shadowColor='rgba(43,49,44,.26)';x.shadowBlur=32*zoom;x.shadowOffsetY=17*zoom;poly(board,ground());x.restore();slab(0,0,extent,extent,0,.29,ground(),c('#aaa48f','#51616e'),c('#c0b7a1','#62727a'));for(const t of [2.95,2.05,1.1])for(const s of [0,1])terrace(s,t,(t===2.95?.10:t===2.05?.20:.30));
 // fine speckled ground material, no tile grid
 for(let i=0;i<4600*density;i++){let u=rnd(i,11)*extent,v=rnd(i,12)*extent;if(Math.abs(u-H.river(v))<H.riverWidth)continue;let p=P(u,v,height(u,v)+.006);x.fillStyle=i%2===0?'rgba(116,103,74,.14)':'rgba(255,255,239,.25)';x.fillRect(p[0],p[1],.8*zoom,.65*zoom);}
 // Clear shallow margins, darker channel, riverbed stones and submerged gravel.
 makeWaterPatterns();const wp=waterPath();poly(wp,c('#bed3bd','#668b8e'),c('#9eac9c','#506b71'),1.2*zoom);x.save();clipWater();
 for(let i=0;i<28;i++){let f=1-i*.027;poly(ribbon(f),c(mix('#bed9c0','#4b8f91',i/27),mix('#789a98','#294f63',i/27)));}
 for(let i=0;i<620/fit;i++){let v=rnd(i,43)*extent,off=(rnd(i,44)*2-1)*H.riverWidth,u=H.river(v)+off,p=P(u,v,.025),shallow=Math.abs(off)/H.riverWidth,r=(.009+rnd(i,45)**3*(i<145?.19:.038))*S(),points=[];for(let j=0;j<9;j++){let a=j*TAU/9,rr=.79+rnd(i,j+90)*.41;points.push([p[0]+Math.cos(a)*r*1.35*rr,p[1]+Math.sin(a)*r*.67*rr]);}x.globalAlpha=.39+shallow*.51;oval([p[0]+r*.24,p[1]+r*.23],r*1.48,r*.78,'rgba(25,65,62,.30)');poly(points,c(['#a3b9a0','#d4d5b6','#8ca9a0','#c4cdb7'][i%4],'#829a96'));oval([p[0]-r*.25,p[1]-r*.19],r*.5,r*.25,'rgba(255,248,211,.45)');}x.globalAlpha=1;
 for(let s of [-1,1]){let a=[];for(let i=0;i<=extent*5;i++){let v=i/5;a.push(P(bank(v,s)-s*.095,v,.025));}line(a,'rgba(239,249,218,.53)',S()*.035);}
 x.restore();
 // Cache reflected trees and architecture, clipped to the river in the dynamic pass.
 reflection=document.createElement('canvas');reflection.width=W;reflection.height=HT;x=reflection.getContext('2d');x.save();clipWater();
 for(const t of treeList.filter(t=>Math.abs(t.u-H.river(t.v))<3.5)){let p=P(t.u,t.v,.025);x.save();x.translate(0,p[1]*2);x.scale(1,-1);x.globalAlpha=.12+light*.06;tree(t);x.restore();}
 for(const t of planted.filter(t=>Math.abs(t.u-H.river(t.v))<3.5)){const p=P(t.u,t.v,.025);x.save();x.translate(0,p[1]*2);x.scale(1,-1);x.globalAlpha=.10;designedPlant(t);x.restore();}
 for(const b of H.buildings){const frame=buildingFrame(b),{u,v,w,h}=frame,p=P(u+w/2,v+h/2,.025);if(Math.abs(u+w/2-H.river(v+h/2))>4.7)continue;x.save();x.translate(0,p[1]*2);x.scale(1,-1);x.globalAlpha=.09+light*.10;building(frame);x.restore();}x.restore();x=bx;
 // Landscaped route network and plazas, kept outside building collision footprints.
 for(const route of H.walkways)path(route.map(([u,v])=>[u+.5,v+.5]),.32);
 for(const st of H.visualStations){let [u,v]=uv(st.k),z=height(u,v)+.025;poly([P(u-.43,v-.43,z),P(u+.43,v-.43,z),P(u+.43,v+.43,z),P(u-.43,v+.43,z)],c('#eae3d0','#a1aaa7'));for(let j=-.3;j<=.3;j+=.2){line([P(u+j,v-.43,z),P(u+j,v+.43,z)],c('#cfc4aa','#79888b'),.65);line([P(u-.43,v+j,z),P(u+.43,v+j,z)],c('#cfc4aa','#79888b'),.65);}}
 for(const t of treeList){shadow(t.u,t.v,t.spread*1.3,height(t.u,t.v));let p=P(t.u,t.v,height(t.u,t.v)),q=[p[0]+t.h*S()*.70,p[1]+t.h*S()*.33];line([p,q],'rgba(78,68,43,.13)',1.3*zoom);oval(q,t.spread*S()*.85,t.spread*S()*.33,'rgba(74,69,45,.08)');}
 for(const t of planted)shadow(t.u,t.v,Math.max(.18,t.spread*1.2),height(t.u,t.v));
 for(const b of footprints){let u=b.x+b.w/2,v=b.y+b.h/2,z=height(u,v);shadow(u,v,1.7,z);let q=[P(b.x,b.y,z),P(b.x+b.w,b.y,z),P(b.x+b.w,b.y+b.h,z),P(b.x,b.y+b.h,z)];let shift=S()*(b.type==='observatory'?1.10:.65),pts=q.map(p=>[p[0]+shift,p[1]+shift*.4]);poly(pts,'rgba(73,65,46,.16)');}
 // low groundcover, organic clusters along edges, no giant cartoon trees
 if(natural)for(let i=0;i<340*density;i++){let u=rnd(i,71)*(extent-1)+.5,v=rnd(i,72)*(extent-1)+.5;if(H.nearPath(u,v,.22)||Math.abs(u-H.river(v))<H.riverWidth+.13||vegetationFootprints.some(b=>u>b.x-.1&&u<b.x+b.w+.1&&v>b.y-.1&&v<b.y+b.h+.1)||H.bridges.some(y=>Math.abs(v-y-.5)<.35))continue;if(rnd(i,73)>.55)continue;let p=P(u,v,height(u,v)+.01),r=(.035+rnd(i,74)*.045)*S();oval(p,r*1.2,r*.7,c('#b3b69a','#718b80'));oval([p[0]-r*.3,p[1]-r*.45],r*.42,r*.40,c('#d2cdb0','#a1a899'));}
 x=ctx;}
 function objectSprites(){objects=[];bridgeSurfaces=[];let drawFns=[];for(const t of treeList)drawFns.push({u:t.u,v:t.v,fn:()=>tree(t),range:2.2,tree:t});for(const t of planted)drawFns.push({u:t.u,v:t.v,fn:()=>designedPlant(t),range:Math.max(.85,t.h*1.35+t.spread*.5,t.spread*1.8)});for(const b of H.buildings){const frame=buildingFrame(b),{u,v,w,h,f}=frame;drawFns.push({u:u+w/2,v:v+h/2,fn:()=>building(frame),range:b.type==='studio'?Math.max(4.2,(w+h)*.75+(b.studioHeight+(b.studioFoundation?.level??0))*1.25):4.2*Math.max(f,1)});}
 for(const r of siteSurfaces)drawFns.push({u:r.u+r.w/2,v:r.v+r.h/2,range:Math.max(3,r.w+r.h+1),surface:true,fn:()=>studioSurface(r)});
 for(const b of H.buildings){const a=b.studioFoundation?.access;if(!a)continue;drawFns.push({u:(a.from[0]+a.landing[0])/2,v:(a.from[1]+a.landing[1])/2,range:Math.max(3,Math.hypot(a.from[0]-a.landing[0],a.from[1]-a.landing[1])+2),surface:true,fn:()=>studioGangway(b)});}
 for(const b of bridgeGeometry)drawFns.push({u:b.u+b.w/2,v:b.v+b.h/2,range:Math.max(4.7,b.w*.8+1),surface:true,fn:()=>bridgeSprite(b)});
 // Bridges are walkable ground surfaces, not occluding buildings. Cache separately.
 for(const o of drawFns){let p=P(o.u,o.v),r=o.range*S(),left=Math.floor(p[0]-r),top=Math.floor(p[1]-r*1.15),cw=Math.ceil(r*2),ch=Math.ceil(r*1.8);let cn=document.createElement('canvas');cn.width=cw;cn.height=ch;x=cn.getContext('2d');x.translate(-left,-top);o.fn();(o.surface?bridgeSurfaces:objects).push({depth:depth(o.u,o.v),cn,left,top,tree:o.tree,anchor:P(o.u,o.v,height(o.u,o.v))});}x=ctx;}
 function make(){makeTerrain();objectSprites();}
 function draw(app,now,f,selected,phase,showRoute=false,showTraffic=false,options={}){let l=Math.round(clamp(phase,0,1)*12)/12;if(cache!==[angle,zoom,panX,panY,l].join(':')){light=l;cache=[angle,zoom,panX,panY,l].join(':');make();}lastScene=app;const weather=options.weather||'clear',motion=options.motion!==false;ctx.drawImage(base,0,0);x=ctx;if(options.landscape){const model=options.landscape,key=cache+":"+model.revision;if(trailModel!==model||trailKey!==key){if(!trailLayer){trailLayer=document.createElement("canvas");trailLayer.width=W;trailLayer.height=HT;}const tx=trailLayer.getContext("2d");tx.clearRect(0,0,W,HT);MicroLandscape.paint(tx,model,(u,v,z)=>P(u/scale,v/scale,z),(u,v)=>height(u/scale,v/scale),light);trailKey=key;trailModel=model;}ctx.drawImage(trailLayer,0,0);}waterMotion(now,weather,motion);atmosphere(now,weather,motion);
 // Water animation stays below deck; walkers and legitimate occluders above it.
 for(const o of bridgeSurfaces)ctx.drawImage(o.cn,o.left,o.top);
 if(showTraffic&&app.walks){let edges=[],max=1;for(let k=0;k<world.area;k++)for(let d=0;d<4;d++){const n=world.neighbor(k,d);if(n<=k)continue;const count=app.footTraffic[k*4+d]+app.footTraffic[n*4+((d+2)&3)];if(count){edges.push([k,n,count]);max=Math.max(max,count);}}for(const [a,b,count] of edges){const pts=[uv(a),uv(b)].map(([u,v])=>P(u,v,surfaceAt(u,v)+.05));x.globalAlpha=.25+.65*Math.log1p(count)/Math.log1p(max);line(pts,H.onPath(a,b)?'#477e88':'#ad7046',(1+4*Math.log1p(count)/Math.log1p(max))*zoom);}x.globalAlpha=1;}
 let list=objects.slice();hits=[];if(showRoute){const p=app.people[selected];if(p){line(p.trail.map(k=>{const [u,v]=uv(k);return P(u,v,surfaceAt(u,v)+.035);}),c('#ab8556','#e1b675'),1.5*zoom);}}
 if(showRoute&&app.routing){const p=app.people[selected],a=app.engine.agents[selected];if(p&&a){let k=p.walkTo??p.pos,points=[p.pos,k];for(let i=routeCells(a)-1;i>=0;i--){let d=a.ram[routeStart+i];if(d>3)break;k=world.neighbor(k,d);if(k<0)break;points.push(k);}line(points.map(k=>{const [u,v]=uv(k);return P(u,v,surfaceAt(u,v)+.045);}),c('#548e94','#a2d2dc'),1.8*zoom);}}
 app.people.forEach((p,i)=>{let a=app.timed?p.pos:p.prev,b=app.timed?(p.walkTo??p.pos):p.pos,blend=app.timed?Math.min(1,p.progress+(a===b?0:app.speed(p)*f)):f,du=(rnd(i,3)-.5)*.17/scale,dv=(rnd(i,4)-.5)*.17/scale,[au,av]=uv(a),[bu,bv]=uv(b),u=au+(bu-au)*blend+du,v=av+(bv-av)*blend+dv,z=surfaceAt(u,v);let q=P(u,v,z);hits.push({i,p:q});list.push({depth:depth(u,v),person:true,q,i,moving:a!==b,gaitPhase:(p.moves+blend)*Math.PI*8});});list.sort((a,b)=>a.depth-b.depth);
 for(const o of list){if(!o.person){if(o.tree&&motion){const shear=Math.sin(now*.0011+o.tree.id*1.37)*(weather==='rain'?.024:.011);x.save();x.transform(1,0,shear,1,-shear*o.anchor[1],0);ctx.drawImage(o.cn,o.left,o.top);x.restore();}else ctx.drawImage(o.cn,o.left,o.top);continue;}let {q,i,moving,gaitPhase}=o,r=S()*.047,hh=S()*.27;oval([q[0]+r*.7,q[1]+.5],r*2,r*.7,'rgba(64,62,49,.28)');let gait=moving?Math.sin(app.timed?gaitPhase+i:now*.014+i)*r*.7:0;line([[q[0]-r*.3,q[1]-hh*.40],[q[0]-r*.55-gait,q[1]]],c('#e9e7d8','#d4d7c9'),Math.max(1,r*.55));line([[q[0]+r*.3,q[1]-hh*.4],[q[0]+r*.55+gait,q[1]]],c('#f4f1e4','#ede7cf'),Math.max(1,r*.55));line([[q[0],q[1]-hh*.76],[q[0],q[1]-hh*.36]],c(['#f8f5e9','#e2e0d0','#d0d7c6','#bdc4b3'][i%4],'#e2e4d5'),r*1.65);oval([q[0],q[1]-hh*.91],r*.67,r*.72,c('#f5e9d6','#e8dfcd'));if(i===selected&&showRoute){x.strokeStyle=c('#a57d4d','#f1d294');x.lineWidth=1.4;x.beginPath();x.ellipse(q[0],q[1],r*2.8,r*1.4,0,0,TAU);x.stroke();}}
 if(weather==='rain')rainAir(now,motion);
 // subtle edge haze; the geometry stays sharp.
 let haze=x.createLinearGradient(0,0,0,HT*.5);haze.addColorStop(0,'rgba(241,239,226,.12)');haze.addColorStop(1,'rgba(241,239,226,0)');x.fillStyle=haze;x.fillRect(0,0,W,HT*.5);
 }
 return {draw,view:()=>({angle,zoom,panX,panY}),setView(v){angle=((v.angle%4)+4)%4;zoom=clamp(v.zoom,.65,2.6/fit);panX=clamp(v.panX,-W,W);panY=clamp(v.panY,-HT,HT);},rotate(d){angle=(angle+d+4)%4;},zoom(d){zoom=clamp(zoom*d,.65,2.6/fit);},pan(dx,dy){panX=clamp(panX+dx,-W,W);panY=clamp(panY+dy,-HT,HT);},reset(){angle=0;zoom=.91;panX=0;panY=10;},pick(px,py){let best=Infinity,id=-1;for(const h of hits){let d=Math.hypot(px-h.p[0],py-h.p[1]+S()*.13);if(d<best){best=d;id=h.i;}}return best<Math.max(20,S()*.45)?id:-1;},projection:(u,v,z)=>P(u/scale,v/scale,z),groundHeight:(u,v)=>height(u/scale,v/scale),groundPoint(px,py){
  const [ox,oy]=P(0,0),[ax,ay]=P(1/scale,0),[bx,by]=P(0,1/scale),a=ax-ox,b=bx-ox,c=ay-oy,d=by-oy,det=a*d-b*c;
  return [((px-ox)*d-(py-oy)*b)/det,((py-oy)*a-(px-ox)*c)/det];
 },surfaceAt:(u,v)=>surfaceAt(u/scale,v/scale)};
}
root.HabitatRenderer={renderer};
})(globalThis);
