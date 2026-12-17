/* Versioned world data and physical geometry. No guest or host navigation decisions. */
(function(g){'use strict';
const VERSION=1, LEGACY_SIZE=16, SIZES=[16,32], EXTENTS=[16,24,32], clone=x=>JSON.parse(JSON.stringify(x));
const deepFreeze=x=>{if(x&&typeof x==='object'){Object.values(x).forEach(deepFreeze);Object.freeze(x);}return x;};
const original={
 version:VERSION,id:'habitat-01',name:'River habitat',width:16,height:16,
 river:{center:7.7,amplitude:1.05,offset:2,frequency:.43,width:1.23},
 bridges:[5,11],
 buildings:[
  {id:'research',name:'Research pavilion',x:3,y:6,w:3,h:2,type:'research'},
  {id:'residence',name:'Residence',x:2,y:11,w:2,h:2,type:'residence'},
  {id:'water',name:'Water pavilion',x:10,y:6,w:2,h:2,type:'water'},
  {id:'observatory',name:'Observatory',x:11,y:2,w:2,h:2,type:'observatory'},
  {id:'greenhouse',name:'Greenhouse',x:11,y:11,w:2,h:2,type:'greenhouse'},
  {id:'retreat',name:'Study retreat',x:3,y:2,w:2,h:2,type:'retreat'}
 ],
 sites:[
  {id:'food',name:'Greenhouse court',x:12,y:13,need:'Hunger',activity:'Eating',quality:[16,28,26,12]},
  {id:'home',name:'Residence garden',x:4,y:12,need:'Fatigue',activity:'Resting',quality:[30,18,10,24]},
  {id:'observatory',name:'Observatory garden',x:12,y:4,need:'Curiosity',activity:'Studying',quality:[8,15,30,18]},
  {id:'terrace',name:'Water terrace',x:10,y:8,need:'Leisure',activity:'Contemplating',quality:[12,27,12,29]},
  {id:'picnic',name:'Community picnic court',x:4,y:9,need:'Hunger',activity:'Eating',quality:[10,20,18,28]},
  {id:'retreat',name:'Retreat garden',x:5,y:4,need:'Fatigue',activity:'Resting',quality:[21,26,22,14]},
  {id:'court',name:'Research courtyard',x:5,y:9,need:'Curiosity',activity:'Studying',quality:[14,29,23,12]},
  {id:'garden',name:'Western river garden',x:6,y:8,need:'Leisure',activity:'Contemplating',quality:[17,21,30,19]}
 ],
 tour:['court','terrace','observatory','food'],
 starts:[[2,5],[5,4],[4,9],[10,5],[13,8],[10,12],[4,13],[12,5]],
 walkways:[[[2,5],[13,5]],[[4,11],[10,11]],[[5,4],[5,5]],[[2,5],[2,9],[5,9],[5,11]],[[13,5],[13,8],[10,8]],[[13,8],[13,13],[12,13]],[[13,5],[13,4],[12,4]],[[4,11],[4,12]],[[5,9],[5,8],[6,8]],[[10,11],[10,13],[12,13]]],
 services:{foodSite:'food',residences:[{site:'home',name:'Residence',capacity:12},{site:'retreat',name:'Retreat',capacity:4}]}
};
function mirrored(){const d=clone(original);d.id='habitat-02';d.name='River habitat · mirrored';d.river.center=16-d.river.center;d.river.amplitude=-d.river.amplitude;
 for(const b of d.buildings)b.x=16-b.x-b.w;
 for(const s of d.sites){s.x=15-s.x;if(s.id==="garden")s.name="Eastern river garden";}
 for(const p of [...d.starts,...d.walkways.flat()])p[0]=15-p[0];
 return d;
}
function campus(){const d=clone(original);d.id='campus-32';d.name='Extended campus · spatial research';d.width=d.height=32;
 d.river.center*=2;d.river.amplitude*=2;d.river.offset*=2;d.river.frequency/=2;d.river.width*=1.5;
 d.bridges=d.bridges.map(y=>y*2+1);
 for(const b of d.buildings){b.x*=2;b.y*=2;b.w*=2;b.h*=2;}
 for(const s of d.sites){s.x=s.x*2+1;s.y=s.y*2+1;}
 for(const p of [...d.starts,...d.walkways.flat()]){p[0]=p[0]*2+1;p[1]=p[1]*2+1;}
 return d;
}
// Same 32×32 addressing, but at the original physical cell size. Buildings
// retain the 16×16 habitat's physical footprints; open space grows around them.
function expanded(){const d=campus();d.id='campus-expanded-32';d.name='Expanded river campus';d.extent=32;
 d.river.width=original.river.width;
 const placement=[[8,15],[6,24],[21,14],[25,6],[25,24],[8,8]];
 d.buildings.forEach((b,i)=>{[b.x,b.y]=placement[i];b.w=original.buildings[i].w;b.h=original.buildings[i].h;});
 // Five transverse connections and two bank-side walks link the distributed courts.
 d.bridges=[5,11,17,23,27];
 d.walkways=[
  [[5,5],[27,5]],[[5,11],[27,11]],[[5,17],[27,17]],[[5,23],[27,23]],[[5,27],[27,27]],
  [[5,5],[5,27]],[[27,5],[27,27]],
  [[11,9],[11,11]],[[9,19],[9,17]],[[11,19],[11,17]],[[13,17],[13,18]],
  [[9,25],[9,27]],[[25,9],[27,9]],[[21,17],[27,17]],[[25,27],[27,27]]
 ];
 // Spread actual spawn points across the walkable campus, including service-adjacent starts.
 d.starts=[[5,11],[11,10],[9,19],[21,11],[27,17],[25,27],[9,25],[25,9]];
 return d;
}
const presets=deepFreeze({original,mirrored:mirrored(),campus:campus(),expanded:expanded()});
function withExtent(def,extent){const d=clone(def);if(!EXTENTS.includes(extent))throw Error('world definition: unsupported physical extent');if(extent===16)delete d.extent;else d.extent=extent;return d;}
function selection(key,extent){const def=Object.hasOwn(presets,key)?presets[key]:null;if(!def)throw Error('world definition: unknown preset');return extent===undefined||extent===(def.extent??LEGACY_SIZE)?def:withExtent(def,extent);}
function decodeSelection(hash){const [key,raw,extra]=String(hash).replace(/^#/,'').split('/');const preset=Object.hasOwn(presets,key)?key:'original',requested=Number(raw);return {preset,extent:Object.hasOwn(presets,key)&&extra===undefined&&EXTENTS.includes(requested)?requested:presets[preset].extent??LEGACY_SIZE};}
function encodeSelection(key,extent){const def=selection(key,extent);return '#'+key+((def.extent??LEGACY_SIZE)===(presets[key].extent??LEGACY_SIZE)?'':'/'+extent);}

function compile(def=presets.original){
 const d=clone(def);const fail=m=>{throw Error('world definition: '+m);};
 if(!d||typeof d!=="object"||d.version!==VERSION||!SIZES.includes(d.width)||d.height!==d.width||typeof d.id!=='string'||!d.id||typeof d.name!=='string'||!d.name)fail('unsupported schema or dimensions');
 if(Object.hasOwn(d,"extent")&&!EXTENTS.includes(d.extent))fail("unsupported physical extent");
 const {width,height}=d,extent=d.extent??LEGACY_SIZE,cellSize=extent/width,physicalArea=extent*extent,area=width*height,inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<width&&y<height;
 const at=(x,y)=>{if(!inside(x,y))throw Error('world coordinate outside grid');return y*width+x;};
 const xy=k=>{if(!Number.isInteger(k)||k<0||k>=area)throw Error('invalid world cell');return [k%width,Math.floor(k/width)];};
 const dirs=[[0,-1],[1,0],[0,1],[-1,0]],neighbor=(k,dir)=>{const [x,y]=xy(k),p=dirs[dir];if(!p)throw Error('invalid world direction');const u=x+p[0],v=y+p[1];return inside(u,v)?at(u,v):-1;};
 const {river:r}=d;if(!r||['center','amplitude','offset','frequency','width'].some(k=>!Number.isFinite(r[k]))||r.width<=0||r.center<=0||r.center>=width||Math.abs(r.amplitude)+r.width>=Math.min(r.center,width-r.center))fail('river geometry');
 if(!Array.isArray(d.bridges)||d.bridges.some(x=>!Number.isInteger(x)||x<=0||x>=height-1)||new Set(d.bridges).size!==d.bridges.length)fail('bridge rows');
 const river=y=>r.center+r.amplitude*Math.sin((y-r.offset)*r.frequency),riverWidth=r.width,water=(x,y)=>Math.abs(x+.5-river(y+.5))<riverWidth+.25;
 if(!Array.isArray(d.buildings)||!d.buildings.length)fail('building list');
 const buildingIds=new Set(),footprints=new Set();
 for(const b of d.buildings){if(!b.id||buildingIds.has(b.id)||typeof b.name!=='string'||!['research','residence','water','observatory','greenhouse','retreat'].includes(b.type)||!inside(b.x,b.y)||!Number.isInteger(b.w)||!Number.isInteger(b.h)||b.w<1||b.h<1||!inside(b.x+b.w-1,b.y+b.h-1)||b.x===0||b.y===0||b.x+b.w>=width||b.y+b.h>=height)fail('building footprint/type');
  buildingIds.add(b.id);for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++){const k=at(x,y);if(footprints.has(k)||water(x,y))fail('building overlap or water');footprints.add(k);}
 }
 const terrain=Array.from({length:area},(_,k)=>{const [x,y]=xy(k);return x===0||x===width-1||y===0||y===height-1||(water(x,y)&&!d.bridges.includes(y))||footprints.has(k)?1:2;});
 const legal=(p)=>Array.isArray(p)&&p.length===2&&inside(p[0],p[1])&&terrain[at(...p)]===2;
 const siteIds=['food','home','observatory','terrace','picnic','retreat','court','garden'],needs=['Hunger','Fatigue','Curiosity','Leisure'],activities=['Eating','Resting','Studying','Contemplating'];
 if(!Array.isArray(d.sites)||d.sites.length!==8)fail('guest site ABI');
 d.sites.forEach((s,i)=>{if(s.id!==siteIds[i]||typeof s.name!=='string'||s.need!==needs[i%4]||s.activity!==activities[i%4]||!legal([s.x,s.y])||!Array.isArray(s.quality)||s.quality.length!==4||s.quality.some(v=>!Number.isInteger(v)||v<0||v>31))fail('site ABI, position or quality');});
 const preferenceSites=d.sites.map(s=>({name:s.name,k:at(s.x,s.y),need:s.need,activity:s.activity}));if(new Set(preferenceSites.map(s=>s.k)).size!==8)fail('duplicate service locations');
 if(!Array.isArray(d.tour)||d.tour.length!==4||d.tour.some(id=>!siteIds.includes(id)))fail('tour sites');
 const stations=d.tour.map(id=>{const s=preferenceSites[siteIds.indexOf(id)];return {name:s.name,k:s.k};}),lifeStations=preferenceSites.slice(0,4);
 const visualStations=[...new Map([...stations,...preferenceSites].map(s=>[s.k,s])).values()];
 if(!Array.isArray(d.starts)||!d.starts.length||d.starts.some(p=>!legal(p)))fail('start positions');
 if(!d.services||d.services.foodSite!=='food'||!Array.isArray(d.services.residences)||d.services.residences.length!==2||d.services.residences.some((q,i)=>q.site!==['home','retreat'][i]||typeof q.name!=='string'||!Number.isInteger(q.capacity)||q.capacity<1||q.capacity>255))fail('physical service ABI');
 const residenceRoles=d.services.residences.map(q=>({name:q.name,site:siteIds.indexOf(q.site),cell:preferenceSites[siteIds.indexOf(q.site)].k,capacity:q.capacity}));
 const m=Array(area).fill(0),edges=[];
 if(!Array.isArray(d.walkways))fail('walkways');
 for(const line of d.walkways){if(!Array.isArray(line)||line.length<2||line.some(p=>!legal(p)))fail('invalid walkway endpoint');
  for(let i=1;i<line.length;i++){let [x,y]=line[i-1],[tx,ty]=line[i];if(x!==tx&&y!==ty)fail('diagonal walkway');while(x!==tx||y!==ty){let dx=Math.sign(tx-x),dy=Math.sign(ty-y),a=at(x,y),b=at(x+dx,y+dy),dir=dx===1?1:dx===-1?3:dy===1?2:0;if(terrain[a]!==2||terrain[b]!==2)fail('walkway intersects obstacle '+a+' '+b);if(!(m[a]&(1<<dir)))edges.push([a,b]);m[a]|=1<<dir;m[b]|=1<<((dir+2)&3);x+=dx;y+=dy;}}
 }
 // Structural validation, not a per-agent path service: all habitable starts/sites must be in one component.
 const starts=d.starts.map(p=>at(...p)),seen=new Set([starts[0]]),queue=[starts[0]];
 for(let i=0;i<queue.length;i++)for(let dir=0;dir<4;dir++){const b=neighbor(queue[i],dir);if(b>=0&&terrain[b]===2&&!seen.has(b)){seen.add(b);queue.push(b);}}
 if([...starts,...preferenceSites.map(s=>s.k)].some(k=>!seen.has(k)))fail('disconnected service or spawn');
 const network={masks:m,edges};
 const onPath=(a,b)=>dirs.some((_,i)=>neighbor(a,i)===b&&!!(m[a]&(1<<i)));
 const nearPath=(u,v,rad=.45)=>edges.some(([a,b])=>{const [ax,ay]=xy(a).map(z=>z+.5),[bx,by]=xy(b).map(z=>z+.5),dx=Math.max(Math.min(ax,bx)-u,0,u-Math.max(ax,bx)),dy=Math.max(Math.min(ay,by)-v,0,v-Math.max(ay,by));return Math.hypot(dx,dy)<rad;});
 const siteQuality=(site,hour)=>d.sites[site].quality[hour<6||hour>=22?0:hour<11?1:hour<17?2:3];
 const scenicQuality=(k,hour)=>{const [x,y]=xy(k),dist=Math.abs(x+.5-river(y+.5)),shore=Math.max(0,12-Math.round(Math.abs(dist-1.8)*4)),green=m[k]?3:7,light=hour<6||hour>=22?0:hour<11||hour>=17?5:2;return Math.min(31,5+shore+green+light);};
 deepFreeze(d);deepFreeze(network);deepFreeze(preferenceSites);deepFreeze(stations);deepFreeze(lifeStations);deepFreeze(visualStations);deepFreeze(residenceRoles);deepFreeze(starts);
 return Object.freeze({manifest:d,signature:JSON.stringify(d),width,height,extent,cellSize,physicalArea,area,at,xy,neighbor,OFF:Object.freeze(width===16?[240,1,16,255]:[-width,1,width,-1]),site:()=>terrain.slice(),river,riverWidth,water,bridges:d.bridges,buildings:d.buildings,stations,lifeStations,preferenceSites,visualStations,walkways:d.walkways,network,onPath,nearPath,siteQuality,scenicQuality,starts,foodCourt:preferenceSites[0].k,residenceRoles,guestABI:width===16?'cell8':'cell16'});
}
g.MicroWorld={VERSION,EXTENTS:Object.freeze(EXTENTS),presets,compile,withExtent,selection,decodeSelection,encodeSelection};if(typeof module!=='undefined')module.exports=g.MicroWorld;
})(globalThis);
