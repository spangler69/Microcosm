/* M0.12a — versioned architectural drafts. No guest firmware or live-map mutation. */
(function(root){'use strict';
const W=root.MicroWorld||(typeof module!=='undefined'?require('./world.js'):null);
const VERSION=1,KIND='microcosm-studio',LIMIT=96,copy=o=>JSON.parse(JSON.stringify(o)),cache=new Map();
const catalog=Object.freeze(Object.fromEntries([
 ['house','House','Residential',2,2,1.25],['apartment','Apartment','Residential',3,2,3],
 ['store','Store','Retail & hospitality',2,2,1],['cafe','Restaurant / café','Retail & hospitality',2,2,1],
 ['market','Market','Retail & hospitality',3,2,1.25],
 ['hospital','Hospital','Public services',4,3,2.5],['school','School','Public services',4,3,1.75],
 ['police','Police station','Public services',2,2,1.25],['fire','Fire station','Public services',3,2,1.5],
 ['library','Library','Community & recreation',3,2,1.5],['community','Community centre','Community & recreation',3,2,1.5],
 ['research','Research pavilion','Existing habitat',3,2,1.25],['water','Water pavilion','Existing habitat',2,2,1],
 ['observatory','Observatory','Existing habitat',2,2,1.75],['greenhouse','Greenhouse','Existing habitat',2,2,1.25],
 ['retreat','Study retreat','Existing habitat',2,2,1],
].map(([key,label,group,w,d,height])=>[key,Object.freeze({label,group,w,d,height})])));
const assert=(v,m)=>{if(!v)throw new Error(m);};
const validPreset=p=>typeof p==='string'&&Object.hasOwn(W.presets,p);
function base(preset,extent){
 assert(validPreset(preset)&&W.EXTENTS.includes(extent),'Unknown site or physical extent.');
 const key=preset+'/'+extent;if(!cache.has(key))cache.set(key,W.compile(W.selection(preset,extent)));return cache.get(key);
}
function reserved(world){
 const paths=new Set(world.network.edges.flat()),services=new Set(world.preferenceSites.map(s=>s.k)),starts=new Set(world.starts);
 return {paths,services,starts};
}
function initial(preset='expanded',extent=W.presets[preset]?.extent??16,empty=false){
 const world=base(preset,extent);
 const buildings=empty?[]:world.buildings.map(b=>{
  const type=b.type==='residence'?'house':b.type;
  return {id:b.id,name:b.name,type,x:b.x,y:b.y,w:b.w,d:b.h,height:catalog[type].height*world.extent/(W.presets[preset].extent??16),orientation:0};
 });
 // Height is a physical unit, quantized to quarter units for editing.
 for(const b of buildings)b.height=Math.max(.5,Math.round(b.height*4)/4);
 return normalize({kind:KIND,version:VERSION,preset,extent,buildings});
}
function normalize(draft){
 assert(draft&&typeof draft==='object'&&draft.kind===KIND&&draft.version===VERSION,'Not a supported Microcosm Studio design file.');
 const world=base(draft.preset,draft.extent);
 assert(Array.isArray(draft.buildings)&&draft.buildings.length<=LIMIT,'A design may have at most '+LIMIT+' buildings.');
 const {paths,services,starts}=reserved(world),occupied=new Set(),ids=new Set(),clean=[];
 for(const raw of draft.buildings){
  assert(raw&&typeof raw==='object','Invalid building.');
  const {id,name,type,x,y,w,d,height,orientation}=raw;
  assert(typeof id==='string'&&/^[a-zA-Z0-9-]{1,48}$/.test(id)&&!ids.has(id),'Building identifiers must be valid and unique.');
  ids.add(id);
  assert(typeof name==='string'&&name.trim().length>0&&name.trim().length<=64,'Give each building a name of 1–64 characters.');
  assert(typeof type==='string'&&Object.hasOwn(catalog,type),'Unknown building function.');
  assert([x,y,w,d].every(Number.isInteger)&&w>=1&&w<=8&&d>=1&&d<=8,'Width and depth must be whole grid cells from 1 to 8.');
  assert(x>=1&&y>=1&&x+w<world.width&&y+d<world.height,'The footprint must stay inside the site boundary.');
  assert(Number.isFinite(height)&&height>=.5&&height<=6&&Number.isInteger(height*4),'Height must be 0.5–6 physical units, in 0.25-unit steps.');
  assert([0,90,180,270].includes(orientation),'Orientation must be a quarter turn.');
  for(let v=y;v<y+d;v++)for(let u=x;u<x+w;u++){
   const k=world.at(u,v);
   assert(!world.water(u,v),'Buildings cannot occupy the river.');
   assert(!paths.has(k),'The footprint overlaps an existing path or bridge.');
   assert(!services.has(k),'The footprint overlaps an existing activity court.');
   assert(!starts.has(k),'The footprint overlaps an existing inhabitant start.');
   assert(!occupied.has(k),'Buildings cannot overlap.');
   occupied.add(k);
  }
  clean.push({id,name:name.trim(),type,x,y,w,d,height,orientation});
 }
 // Shared base terrain is authoritative for the river and border. Buildings are
 // the only editable obstacles. Keep all existing activity/spawn cells connected.
 const terrain=Array.from({length:world.area},(_,k)=>{const [x,y]=world.xy(k);return x===0||y===0||x===world.width-1||y===world.height-1||(world.water(x,y)&&!world.bridges.includes(y))||occupied.has(k)?1:2;});
 const seen=new Set([world.starts[0]]),queue=[world.starts[0]];
 for(let i=0;i<queue.length;i++)for(let dir=0;dir<4;dir++){const b=world.neighbor(queue[i],dir);if(b>=0&&terrain[b]===2&&!seen.has(b)){seen.add(b);queue.push(b);}}
 assert([...starts,...services].every(k=>seen.has(k)),'That layout disconnects an existing inhabitant start or activity court.');
 return {kind:KIND,version:VERSION,preset:draft.preset,extent:draft.extent,buildings:clean};
}
function replace(draft,id,patch){
 assert(draft.buildings.some(b=>b.id===id),'Select a building first.');
 assert(!Object.hasOwn(patch,'id'),'Building identity cannot change.');
 return normalize({...draft,buildings:draft.buildings.map(b=>b.id===id?{...b,...patch}:b)});
}
function nextId(draft){let i=1;const ids=new Set(draft.buildings.map(b=>b.id));while(ids.has('building-'+i))i++;return 'building-'+i;}
function template(draft,type){
 assert(typeof type==='string'&&Object.hasOwn(catalog,type),'Choose a building type.');
 const {label,w,d,height}=catalog[type];let i=1;const names=new Set(draft.buildings.map(b=>b.name));while(names.has(label+' '+i))i++;
 return {id:nextId(draft),name:label+' '+i,type,w,d,height,orientation:0};
}
function candidate(draft,operation,{x,y,type,id}){
 const selected=draft.buildings.find(b=>b.id===id);
 if(operation==='add')return {...template(draft,type),x,y};
 assert(selected,'Select a building first.');
 if(operation==='move')return {...selected,x,y};
 if(operation==='duplicate')return {...selected,id:nextId(draft),name:(selected.name.slice(0,59)+' copy'),x,y};
 throw new Error('Unknown placement mode.');
}
function place(draft,operation,args){
 const b=candidate(draft,operation,args);
 return {draft:operation==='move'?replace(draft,b.id,{x:b.x,y:b.y}):normalize({...draft,buildings:[...draft.buildings,b]}),selected:b.id};
}
function rotate(draft,id){
 const b=draft.buildings.find(q=>q.id===id);assert(b,'Select a building first.');
 return replace(draft,id,{w:b.d,d:b.w,orientation:(b.orientation+90)%360});
}
function remove(draft,id){assert(draft.buildings.some(b=>b.id===id),'Select a building first.');return normalize({...draft,buildings:draft.buildings.filter(b=>b.id!==id)});}
function clear(draft){return normalize({...draft,buildings:[]});}
function view(draft){
 const clean=normalize(draft),world=base(clean.preset,clean.extent);
 // The shared renderer uses familiar footprint cells and physical-height forms.
 // This projection is design-only: never hand it to the guest runtime.
 const buildings=clean.buildings.map(b=>({...b,studioFunction:b.type,type:'studio',h:b.d,studioHeight:b.height}));
 const occupied=new Set();for(const b of buildings)for(let y=b.y;y<b.y+b.h;y++)for(let x=b.x;x<b.x+b.w;x++)occupied.add(world.at(x,y));
 return {...world,buildings,site:()=>Array.from({length:world.area},(_,k)=>{const [x,y]=world.xy(k);return x===0||y===0||x===world.width-1||y===world.height-1||(world.water(x,y)&&!world.bridges.includes(y))||occupied.has(k)?1:2;})};
}
function history(draft){
 let current=normalize(draft),past=[],future=[];
 return {get current(){return copy(current);},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},commit(next){
  const validated=normalize(next);if(JSON.stringify(validated)===JSON.stringify(current))return false;
  past.push(current);if(past.length>80)past.shift();current=validated;future=[];return true;},
  undo(){if(!past.length)return false;future.push(current);current=past.pop();return true;},
  redo(){if(!future.length)return false;past.push(current);current=future.pop();return true;}};
}
root.MicroStudio={VERSION,KIND,LIMIT,catalog,base,reserved,initial,normalize,template,candidate,place,replace,rotate,remove,clear,view,history};
if(typeof module!=='undefined')module.exports=root.MicroStudio;
})(globalThis);
