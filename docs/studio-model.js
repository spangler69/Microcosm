/* M0.13a — versioned architectural drafts. No guest firmware or live-map mutation. */
(function(root){'use strict';
const W=root.MicroWorld||(typeof module!=='undefined'?require('./world.js'):null);
const VERSION=6,KIND='microcosm-studio',LIMIT=96,MAX_VOLUMES=8,MAX_TEMPLATES=32,MAX_TOTAL=384,MAX_SPAN=12,MAX_TOP=12,copy=o=>JSON.parse(JSON.stringify(o)),cache=new Map();
const catalog=Object.freeze(Object.fromEntries([
 ['house','House','Residential',2,2,1.25],['apartment','Apartment','Residential',3,2,3],
 ['store','Store','Retail & hospitality',2,2,1],['cafe','Restaurant / café','Retail & hospitality',2,2,1],
 ['market','Market','Retail & hospitality',3,2,1.25],
 ['office','Office','Workplaces',3,2,2.5],
 ['hospital','Hospital','Public services',4,3,2.5],['school','School','Public services',4,3,1.75],
 ['police','Police station','Public services',2,2,1.25],['fire','Fire station','Public services',3,2,1.5],
 ['library','Library','Community & recreation',3,2,1.5],['community','Community centre','Community & recreation',3,2,1.5],
 ['research','Research pavilion','Existing habitat',3,2,1.25],['water','Water pavilion','Existing habitat',2,2,1],
 ['observatory','Observatory','Existing habitat',2,2,1.75],['greenhouse','Greenhouse','Existing habitat',2,2,1.25],
 ['retreat','Study retreat','Existing habitat',2,2,1],
].map(([key,label,group,w,d,height])=>[key,Object.freeze({label,group,w,d,height})])));
// Architectural style, material and program are independent of massing.
const materials=Object.freeze(Object.fromEntries([
 ['timber','Timber',[['Pale ash','#e0c7a2'],['Honey oak','#b88c54'],['Smoked oak','#76553b']]],
 ['darkTimber','Dark timber',[['Weathered cedar','#a18b73'],['Chestnut','#80644c'],['Charred cedar','#4b4841']]],
 ['plaster','Plaster',[['Chalk','#f0ede3'],['Warm ivory','#e0d8c4'],['Sand','#c2ad91']]],
 ['brick','Brick',[['Buff','#d1ad85'],['Terracotta','#ae7159'],['Deep red','#804d43']]],
 ['stone','Stone',[['Limestone','#d9d3c0'],['Sandstone','#bdab91'],['Basalt','#777b78']]],
 ['concrete','Concrete',[['Mist','#d9d9d2'],['Natural grey','#b0b2ae'],['Graphite','#777d7c']]],
 ['glass','Glass',[['Pale aqua','#a3bec1'],['Sage glass','#729994'],['Smoked blue','#4c6f7c']]],
 ['metal','Metal',[['Silver zinc','#c2cac9'],['Weathered zinc','#879694'],['Charcoal','#4d565b']]],
 ['slate','Slate',[['Silver grey','#a5adaa'],['Blue slate','#657a87'],['Charcoal slate','#465158']]],
 ['tile','Clay tile',[['Rose clay','#c99a82'],['Terracotta','#b47353'],['Dark clay','#784b3e']]],
 ['green','Living roof',[['Sedum','#aabd81'],['Meadow','#829864'],['Forest moss','#5c7953']]],
 ['copper','Copper',[['Satin copper','#c58b64'],['Weathered copper','#9d8064'],['Verdigris','#72958a']]],
 ['bamboo','Bamboo',[['Pale cane','#e2d3a0'],['Golden cane','#b89b59'],['Smoked cane','#85754b']]]
].map(([id,label,shades])=>[id,Object.freeze({label,shades:Object.freeze(shades.map(([label,color])=>Object.freeze({label,color})))})])));
const styleRows=[
 ['neutral','Original massing','The original neutral architectural model.', ['plaster'],['plaster'],['plaster'],['plaster:0','plaster:0','plaster:0']],
 ['scandinavian','Scandinavian','Vertical timber cladding, tall windows and a restrained standing-seam roof.', ['timber','plaster','darkTimber'],['metal','slate','green'],['timber','darkTimber','plaster'],['timber:0','metal:2','plaster:0']],
 ['modernist','Modernist','Clean geometric massing, ribbon glazing and horizontal slab lines.', ['plaster','concrete','glass'],['metal','concrete','green'],['metal','glass','timber'],['plaster:0','metal:0','metal:2']],
 ['japanese','Japanese minimalism','Timber screens, regular grid glazing and a deep roof-edge expression.', ['darkTimber','timber','plaster','bamboo'],['metal','slate','tile'],['darkTimber','bamboo','timber'],['darkTimber:1','slate:2','bamboo:0']],
 ['historic','Historic European','Masonry courses, arched openings, sills and cornice bands.', ['brick','stone','plaster'],['tile','slate','copper'],['stone','plaster','darkTimber'],['brick:1','tile:1','stone:0']],
 ['brutalist','Brutalist','Expressive concrete panels, deep slit windows and strong vertical piers.', ['concrete','stone'],['concrete','metal','green'],['concrete','metal','glass'],['concrete:1','concrete:2','concrete:0']],
 ['organic','Organic & ecological','Earthy textures, faceted glazing and planted roof treatment.', ['timber','stone','bamboo','plaster'],['green','metal','tile'],['timber','bamboo','stone'],['timber:1','green:1','stone:0']]
];
const roles=['facade','roof','accent'];
const styles=Object.freeze(Object.fromEntries(styleRows.map(([id,label,description,facade,roof,accent,defaults])=>[id,Object.freeze({label,description,facade:Object.freeze(facade),roof:Object.freeze(roof),accent:Object.freeze(accent),defaults:Object.freeze(defaults)})])));
function defaultArchitecture(style='neutral'){
 assert(typeof style==='string'&&Object.hasOwn(styles,style),'Unknown architectural style.');
 return {style,...Object.fromEntries(roles.map((role,i)=>[role,styles[style].defaults[i]]))};
}
function normalizeArchitecture(a){
 assert(a&&typeof a==='object'&&!Array.isArray(a)&&typeof a.style==='string'&&Object.hasOwn(styles,a.style),'Unknown architectural style.');
 const config={style:a.style};
 for(const role of roles){const token=a[role];assert(typeof token==='string'&&/^[a-zA-Z]+:[0-2]$/.test(token),'Invalid '+role+' material shade.');
  const [mat,index]=token.split(':');assert(styles[a.style][role].includes(mat)&&Object.hasOwn(materials,mat)&&materials[mat].shades[Number(index)],'Material is not available for this architectural style: '+role+'.');config[role]=token;}
 if(a.style==='neutral')assert(roles.every(role=>config[role]===defaultArchitecture()[role]),'Original massing has a fixed palette.');
 return config;
}
function shade(token){const [mat,index]=token.split(':');return {material:mat,label:materials[mat].label,...{shade:materials[mat].shades[Number(index)].label,color:materials[mat].shades[Number(index)].color}};}
const effectiveArchitecture=(b,v)=>v.architecture??b.architecture;
function resolvedArchitecture(a){return {style:a.style,...Object.fromEntries(roles.map(role=>[role,shade(a[role])]))};}
function setArchitecture(draft,id,volumeId,architecture,all=false){
 const b=requireBuilding(draft,id);
 if(all||volumeId==='base'){
  const next=normalizeArchitecture(architecture);
  return replace(draft,id,{architecture:next,...(all?{volumes:b.volumes.map(v=>({...v,architecture:null}))}:{})});
 }
 return editVolume(draft,id,volumeId,{architecture:architecture===null?null:normalizeArchitecture(architecture)});
}
// Function-responsive features are separate from geometry, use and style. Auto
// resolves from EACH volume's effective use. Explicit selections stay put.
const featureOptions=Object.freeze({
 roofForm:Object.freeze({auto:'Automatic',flat:'Flat',gable:'Gabled',shed:'Single slope'}),
 roofSkin:Object.freeze({auto:'Automatic',solid:'Style material',glass:'Glazed roof'}),
 openings:Object.freeze({auto:'Automatic',style:'Style windows',glass:'Full-height glazing',shop:'Storefront glazing',residential:'Residential windows',institution:'Public building windows',garage:'Garage bays'}),
 entry:Object.freeze({auto:'Automatic',single:'Single entrance',double:'Double entrance',garage:'Vehicle bay doors',none:'No entrance'}),
 detail:Object.freeze({auto:'Automatic',none:'No extra detail',balcony:'Recessed balconies',awning:'Canopy / awning',planter:'Window planters',beds:'Planting beds',sign:'Building sign'})
});
const featureRoles=Object.freeze(Object.keys(featureOptions));
function defaultFeatures(){return Object.fromEntries(featureRoles.map(k=>[k,'auto']));}
function normalizeFeatures(f){
 assert(f&&typeof f==='object'&&!Array.isArray(f),'Invalid architectural features.');
 const clean={};for(const k of featureRoles){assert(typeof f[k]==='string'&&Object.hasOwn(featureOptions[k],f[k]),'Unknown '+k+' feature.');clean[k]=f[k];}return clean;
}
const functionFeatures=Object.freeze({
 house:['house','solid','residential','single','planter'],apartment:['flat','solid','residential','single','balcony'],
 store:['flat','solid','shop','double','sign'],cafe:['flat','solid','shop','double','awning'],market:['flat','solid','shop','double','awning'],
 office:['flat','solid','institution','double','none'],hospital:['flat','solid','institution','double','sign'],
 school:['house','solid','institution','double','sign'],police:['flat','solid','institution','double','sign'],fire:['flat','solid','garage','garage','sign'],
 library:['house','solid','institution','double','sign'],community:['house','solid','institution','double','sign'],
 research:['flat','solid','glass','double','none'],water:['flat','solid','glass','single','none'],
 observatory:['flat','solid','institution','single','sign'],greenhouse:['gable','glass','glass','double','beds'],
 retreat:['house','solid','glass','single','planter']
});
function roofSupported(b,v){return parts(b).some(p=>p.id!==v.id&&p.z===v.z+v.height&&overlap(v.dx,v.w,p.dx,p.w)>0&&overlap(v.dy,v.d,p.dy,p.d)>0);}
function resolvedFeatures(b,v){
 const use=effectiveUse(b,v),style=effectiveArchitecture(b,v).style,defaults=functionFeatures[use].slice();
 if(defaults[0]==='house')defaults[0]=['modernist','brutalist'].includes(style)?'flat':style==='organic'?'shed':'gable';
 const f=Object.fromEntries(featureRoles.map((k,i)=>[k,v.features[k]==='auto'?defaults[i]:v.features[k]]));
 const covered=roofSupported(b,v);if(covered){f.roofForm='flat';f.roofSkin='solid';}
 // Only volume entrances at ground level; explicit choices on upper volumes
 // remain saved for reuse but receive no exterior ground-level entrance.
 if(v.z>0){f.entry='none';if(f.openings==='garage')f.openings='institution';}
 return {...f,covered};
}
const roofRise=(height,w,d,roofForm)=>roofForm==='flat'?0:Math.min(.60,height*.30,Math.min(w,d)*.35);
function setFeatures(draft,id,volumeId,features){
 const next=normalizeFeatures(features);
 return volumeId==='base'?replace(draft,id,{features:next}):editVolume(draft,id,volumeId,{features:next});
}
// Function-map colors describe program, not architectural materials or style.
const useColors=Object.freeze({
 'Residential':'#78a8c4','Retail & hospitality':'#d8a16b','Workplaces':'#a497c6',
 'Public services':'#c98581','Community & recreation':'#82ae87','Existing habitat':'#b7b8aa'
});
const effectiveUse=(b,v)=>v.use??b.type;
const uses=b=>[...new Set(parts(b).map(v=>effectiveUse(b,v)))];
const useColor=(b,v)=>useColors[catalog[effectiveUse(b,v)].group];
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
// Geometry lives in grid cells horizontally and physical world units vertically.
// A composition has a stable base at local (0,0,0), and attached named rectangles.
// All tests are exact quarter-unit or integer arithmetic, not pixel intersections.
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9-]{1,48}$/.test(id);
const cleanName=(v,max=64)=>{assert(typeof v==='string'&&v.trim().length>0&&v.trim().length<=max,'Give each design or volume a name of 1–'+max+' characters.');return v.trim();};
const whole=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const quarter=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max&&Number.isInteger(v*4);
const overlap=(a,l,b,m)=>Math.min(a+l,b+m)-Math.max(a,b);
const parts=b=>[{id:'base',name:'Base volume',dx:0,dy:0,z:0,w:b.w,d:b.d,height:b.height,use:b.type,architecture:b.architecture,features:b.features},...(b.volumes||[])];
function bounds(b){const p=parts(b);const left=Math.min(...p.map(v=>v.dx)),right=Math.max(...p.map(v=>v.dx+v.w)),top=Math.min(...p.map(v=>v.dy)),bottom=Math.max(...p.map(v=>v.dy+v.d));return {dx:left,dy:top,w:right-left,d:bottom-top,height:Math.max(...p.map(v=>v.z+v.height))};}
function worldParts(b){return parts(b).map(v=>({...v,x:b.x+v.dx,y:b.y+v.dy}));}
function composition(raw,schema=VERSION){
 const legacy=schema===1;
 assert(raw&&typeof raw==='object','Invalid building or template.');
 const {type,w,d,height,orientation}=raw;
 assert(typeof type==='string'&&Object.hasOwn(catalog,type),'Unknown building function.');
 assert(whole(w,1,8)&&whole(d,1,8),'Width and depth must be whole grid cells from 1 to 8.');
 assert(quarter(height,.5,6),'Height must be 0.5–6 physical units, in 0.25-unit steps.');
 assert([0,90,180,270].includes(orientation),'Orientation must be a quarter turn.');
 if(legacy)assert(raw.volumes===undefined||Array.isArray(raw.volumes)&&!raw.volumes.length,'Version 1 cannot contain added volumes.');
 const incoming=legacy?[]:raw.volumes;
 assert(Array.isArray(incoming)&&incoming.length<MAX_VOLUMES,'Each building supports up to '+MAX_VOLUMES+' volumes including its base.');
 const ids=new Set(['base']),volumes=incoming.map(v=>{
  assert(v&&typeof v==='object'&&validId(v.id)&&!ids.has(v.id),'Volume identifiers must be valid and unique.');ids.add(v.id);
  const {id,dx,dy,z,w,d,height}=v;
  assert(whole(dx,-MAX_SPAN,MAX_SPAN)&&whole(dy,-MAX_SPAN,MAX_SPAN)&&whole(w,1,8)&&whole(d,1,8),'Volume offsets must be whole grid cells (±'+MAX_SPAN+'); width and depth 1–8.');
  assert(quarter(z,0,MAX_TOP-.5)&&quarter(height,.5,6)&&z+height<=MAX_TOP,'Volume elevation and height must use quarter units, with a maximum total height of '+MAX_TOP+'.');
  if(schema<3)assert(v.use===undefined||v.use===null,'Older design versions cannot contain explicit volume functions.');
  const use=schema<3?null:v.use;
  assert(use===null||typeof use==='string'&&Object.hasOwn(catalog,use),'Unknown volume function.');
  if(schema<4)assert(v.architecture===undefined||v.architecture===null,'Older designs cannot contain volume architecture.');
  const architecture=schema<4||v.architecture===null?null:normalizeArchitecture(v.architecture);
  if(schema<5)assert(v.features===undefined||v.features===null,'Older designs cannot contain volume features.');
  const features=schema<5?defaultFeatures():normalizeFeatures(v.features);
  return {id,name:cleanName(v.name),dx,dy,z,w,d,height,use,architecture,features};
 });
 if(schema<4)assert(raw.architecture===undefined||raw.architecture===null,'Older designs cannot contain architecture.');
 const architecture=schema<4?defaultArchitecture():normalizeArchitecture(raw.architecture);
 if(schema<5)assert(raw.features===undefined||raw.features===null,'Older designs cannot contain features.');
 const features=schema<5?defaultFeatures():normalizeFeatures(raw.features);
 const body={type,w,d,height,orientation,architecture,features,volumes},p=parts(body),box=bounds(body);
 assert(box.w<=MAX_SPAN&&box.d<=MAX_SPAN,'The composition must fit within '+MAX_SPAN+' × '+MAX_SPAN+' grid cells.');
 const links=p.map(()=>[]);
 for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){
  const a=p[i],b=p[j],x=overlap(a.dx,a.w,b.dx,b.w),y=overlap(a.dy,a.d,b.dy,b.d),z=overlap(a.z,a.height,b.z,b.height);
  assert(!(x>0&&y>0&&z>0),'Building volumes cannot intersect in three dimensions.');
  if((x===0&&y>0&&z>0)||(y===0&&x>0&&z>0)||(z===0&&x>0&&y>0)){links[i].push(j);links[j].push(i);}
 }
 // Every elevated volume must overlap a lower roof at its exact support elevation.
 // This is a simple compositional support rule, not engineering analysis.
 for(const a of p)if(a.z>0)assert(p.some(b=>b!==a&&b.z+b.height===a.z&&overlap(a.dx,a.w,b.dx,b.w)>0&&overlap(a.dy,a.d,b.dy,b.d)>0),'An elevated volume must attach to a roof directly below it.');
 const seen=new Set([0]),queue=[0];for(let i=0;i<queue.length;i++)for(const j of links[queue[i]])if(!seen.has(j)){seen.add(j);queue.push(j);}
 assert(seen.size===p.length,'Every volume must connect to the base by a shared wall or roof.');
 return body;
}
// Planting is a separate, visual design layer. Ground anchors use quarter
// cells, with independent physical height and spread scales. Canopies may
// overhang the water, but roots cannot be placed on water or protected paths.
const MAX_PLANTS=160;
const plantCatalog=Object.freeze(Object.fromEntries([
 ['deciduous','Deciduous tree',1.45,.60,[['Sage green','#84966c'],['Deep green','#527b60'],['Autumn gold','#bca26b']]],
 ['birch','Birch grove',1.70,.43,[['Spring green','#a2b783'],['Silver green','#859f8a'],['Golden leaves','#c5ae72']]],
 ['pine','Evergreen',1.65,.48,[['Pine green','#537b65'],['Blue spruce','#779b96'],['Dark forest','#3c6656']]],
 ['blossom','Flowering tree',1.25,.60,[['Blush pink','#d5a6b1'],['Cream blossom','#e4d6ba'],['Lavender','#b0a0bf']]],
 ['willow','River willow',1.55,.72,[['Soft olive','#a7b47c'],['Sage green','#849e75'],['Golden willow','#baa768']]],
 ['shrub','Shrub',.45,.38,[['Sage green','#8f9e76'],['Deep green','#587d60'],['Burgundy','#985f73']]],
 ['hedge','Hedge',.48,.55,[['Boxwood','#67895f'],['Silvery green','#9bac92'],['Golden green','#b4b67b']]],
 ['flower','Flower bed',.24,.44,[['Rose pink','#d497ab'],['Lavender','#aca0cd'],['Sunflower gold','#d4ba64']]],
 ['grass','Ornamental grasses',.38,.35,[['Soft gold','#c1b586'],['Silver grass','#a9b9aa'],['Copper grass','#ba9272']]],
 ['reed','Shoreline reeds',.52,.32,[['Reed green','#8e9c65'],['Golden reeds','#b8aa74'],['Blue-green','#829d91']]]
].map(([id,label,height,spread,shades])=>[id,Object.freeze({label,height,spread,shades:Object.freeze(shades.map(([label,color])=>Object.freeze({label,color})))})])));
const defaultLandscape=()=>({natural:true,plants:[]});
function normalizeLandscape(raw,world,occupied,protectedCells){
 assert(raw&&typeof raw==='object'&&!Array.isArray(raw)&&typeof raw.natural==='boolean'&&Array.isArray(raw.plants)&&raw.plants.length<=MAX_PLANTS,'Invalid planting design or planting limit exceeded.');
 const ids=new Set(),positions=new Set(),plants=[];
 for(const p of raw.plants){
  assert(p&&validId(p.id)&&!ids.has(p.id),'Plant identifiers must be unique.');ids.add(p.id);
  assert(typeof p.type==='string'&&Object.hasOwn(plantCatalog,p.type),'Unknown plant type.');
  const {id,type,x,y,size,spread,shade,density,orientation}=p;
  assert(quarter(x,1.25,world.width-1.25)&&quarter(y,1.25,world.height-1.25),'Plant anchors must use quarter cells inside the site.');
  assert(quarter(size,.5,1.75)&&quarter(spread,.5,1.75),'Plant height and spread scales must be 0.5–1.75.');
  assert(whole(shade,0,2)&&whole(density,1,3)&&[0,90].includes(orientation),'Invalid plant shade, density or direction.');
  const cell=world.at(Math.floor(x),Math.floor(y)),key=x+','+y;
  assert(!positions.has(key),'A planting already occupies that anchor.');positions.add(key);
  assert(!world.water(Math.floor(x),Math.floor(y))&&Math.abs(x-world.river(y))>world.riverWidth+.05,'Plant roots must be on land, beside rather than in the river.');
  assert(!occupied.has(cell),'That planting anchor is inside a building footprint.');
  assert(!protectedCells.paths.has(cell)&&!protectedCells.services.has(cell)&&!protectedCells.starts.has(cell),'That planting overlaps a protected path, court or start.');
  plants.push({id,type,x,y,size,spread,shade,density,orientation});
 }
 return {natural:raw.natural,plants};
}
function nextPlantId(draft){const ids=new Set(draft.landscape.plants.map(p=>p.id));let i=1;while(ids.has('plant-'+i))i++;return 'plant-'+i;}
function plantCandidate(draft,config,id=null){return {...config,id:id??nextPlantId(draft)};}
function setPlant(draft,config,id=null){
 if(id!==null)assert(draft.landscape.plants.some(p=>p.id===id),'Select a planting first.');
 const p=plantCandidate(draft,config,id);
 return {draft:normalize({...draft,landscape:{...draft.landscape,plants:id===null?[...draft.landscape.plants,p]:draft.landscape.plants.map(q=>q.id===id?p:q)}}),selected:p.id};
}
function removePlant(draft,id){assert(draft.landscape.plants.some(p=>p.id===id),'Select a planting first.');return normalize({...draft,landscape:{...draft.landscape,plants:draft.landscape.plants.filter(p=>p.id!==id)}});}
const setNatural=(draft,natural)=>normalize({...draft,landscape:{...draft.landscape,natural}});
const clearPlants=draft=>normalize({...draft,landscape:{...draft.landscape,plants:[]}});
function riverDistance(world,x,y){return Math.max(0,Math.abs(x-world.river(y))-world.riverWidth);}
function shorePlant(draft,config,id=null){
 const world=base(draft.preset,draft.extent),p=reserved(world),occ=new Set();
 for(const b of draft.buildings)for(const v of worldParts(b))for(let y=v.y;y<v.y+v.d;y++)for(let x=v.x;x<v.x+v.w;x++)occ.add(world.at(x,y));
 const taken=new Set(draft.landscape.plants.filter(p=>p.id!==id).map(p=>p.x+','+p.y)),choices=[];
 for(let y=1.25;y<=world.height-1.25;y+=.5)for(let x=1.25;x<=world.width-1.25;x+=.5){
  const k=world.at(Math.floor(x),Math.floor(y)),distance=riverDistance(world,x,y);
  if(distance>2.5||distance<=.05||world.water(Math.floor(x),Math.floor(y))||taken.has(x+','+y)||occ.has(k)||p.paths.has(k)||p.services.has(k)||p.starts.has(k))continue;
  choices.push({x,y,distance,center:Math.abs(y-world.height/2)});
 }
 choices.sort((a,b)=>a.distance-b.distance||a.center-b.center||a.y-b.y||a.x-b.x);
 assert(choices.length,'No available riverbank planting location.');return setPlant(draft,{...config,x:choices[0].x,y:choices[0].y},id);
}
function initial(preset='expanded',extent=W.presets[preset]?.extent??16,empty=false,templates=[]){
 const world=base(preset,extent);
 const buildings=empty?[]:world.buildings.map(b=>{
  const type=b.type==='residence'?'house':b.type;
  return {id:b.id,name:b.name,type,x:b.x,y:b.y,w:b.w,d:b.h,height:catalog[type].height*world.extent/(W.presets[preset].extent??16),orientation:0,architecture:defaultArchitecture(),features:defaultFeatures(),volumes:[]};
 });
 for(const b of buildings)b.height=Math.max(.5,Math.round(b.height*4)/4);
 return normalize({kind:KIND,version:VERSION,preset,extent,buildings,templates,landscape:defaultLandscape()});
}
function normalize(draft){
 assert(draft&&typeof draft==='object'&&draft.kind===KIND&&[1,2,3,4,5,VERSION].includes(draft.version),'Not a supported Microcosm Studio design file.');
 const legacy=draft.version===1,world=base(draft.preset,draft.extent);
 assert(Array.isArray(draft.buildings)&&draft.buildings.length<=LIMIT,'A design may have at most '+LIMIT+' buildings.');
 const {paths,services,starts}=reserved(world),occupied=new Set(),ids=new Set(),clean=[];let total=0;
 for(const raw of draft.buildings){
  assert(raw&&typeof raw==='object','Invalid building.');const {id,x,y}=raw;
  assert(validId(id)&&!ids.has(id),'Building identifiers must be valid and unique.');ids.add(id);
  const b={id,name:cleanName(raw.name),x,y,...composition(raw,draft.version)};
  assert(Number.isInteger(x)&&Number.isInteger(y),'Building positions must be whole grid cells.');
  total+=parts(b).length;assert(total<=MAX_TOTAL,'A design may have at most '+MAX_TOTAL+' architectural volumes.');
  const projected=new Set();
  for(const v of worldParts(b)){
   assert(v.x>=1&&v.y>=1&&v.x+v.w<world.width&&v.y+v.d<world.height,'The footprint must stay inside the site boundary.');
   for(let y=v.y;y<v.y+v.d;y++)for(let x=v.x;x<v.x+v.w;x++){
    const k=world.at(x,y);
    assert(!world.water(x,y),'Buildings cannot occupy the river.');
    assert(!paths.has(k),'The footprint overlaps an existing path or bridge.');
    assert(!services.has(k),'The footprint overlaps an existing activity court.');
    assert(!starts.has(k),'The footprint overlaps an existing inhabitant start.');
    assert(!occupied.has(k),'Buildings cannot overlap.');
    projected.add(k);
   }
  }
  for(const k of projected)occupied.add(k);
  clean.push(b);
 }
 const terrain=Array.from({length:world.area},(_,k)=>{const [x,y]=world.xy(k);return x===0||y===0||x===world.width-1||y===world.height-1||(world.water(x,y)&&!world.bridges.includes(y))||occupied.has(k)?1:2;});
 const seen=new Set([world.starts[0]]),queue=[world.starts[0]];
 for(let i=0;i<queue.length;i++)for(let dir=0;dir<4;dir++){const b=world.neighbor(queue[i],dir);if(b>=0&&terrain[b]===2&&!seen.has(b)){seen.add(b);queue.push(b);}}
 assert([...starts,...services].every(k=>seen.has(k)),'That layout disconnects an existing inhabitant start or activity court.');
 if(legacy)assert(draft.templates===undefined||Array.isArray(draft.templates)&&!draft.templates.length,'Version 1 cannot contain saved designs.');
 const source=legacy?[]:draft.templates;assert(Array.isArray(source)&&source.length<=MAX_TEMPLATES,'The design library may contain at most '+MAX_TEMPLATES+' templates.');
 const templateIds=new Set(),templates=source.map(t=>{assert(t&&validId(t.id)&&!templateIds.has(t.id),'Template identifiers must be valid and unique.');templateIds.add(t.id);return {id:t.id,name:cleanName(t.name,56),...composition(t,draft.version)};});
 if(draft.version<6)assert(draft.landscape===undefined||draft.landscape===null,'Older designs cannot contain a planting layer.');
 const landscape=normalizeLandscape(draft.version<6?defaultLandscape():draft.landscape,world,occupied,{paths,services,starts});
 return {kind:KIND,version:VERSION,preset:draft.preset,extent:draft.extent,buildings:clean,templates,landscape};
}
function requireBuilding(draft,id){const b=draft.buildings.find(b=>b.id===id);assert(b,'Select a building first.');return b;}
function replace(draft,id,patch){
 assert(draft.buildings.some(b=>b.id===id),'Select a building first.');
 assert(!Object.hasOwn(patch,'id'),'Building identity cannot change.');
 return normalize({...draft,buildings:draft.buildings.map(b=>b.id===id?{...b,...patch}:b)});
}
function nextId(draft){let i=1;const ids=new Set(draft.buildings.map(b=>b.id));while(ids.has('building-'+i))i++;return 'building-'+i;}
function labelForChoice(draft,choice){if(Object.hasOwn(catalog,choice))return catalog[choice].label;const t=draft.templates.find(t=>'template:'+t.id===choice);return t?.name??'saved design';}
function template(draft,choice,style='neutral'){
 let b,label;
 if(typeof choice==='string'&&Object.hasOwn(catalog,choice)){const c=catalog[choice];label=c.label;b={type:choice,w:c.w,d:c.d,height:c.height,orientation:0,architecture:defaultArchitecture(style),features:defaultFeatures(),volumes:[]};}
 else {const t=draft.templates.find(t=>'template:'+t.id===choice);assert(t,'Choose a building type or saved design.');label=t.name;b=composition(t);}
 let i=1;const names=new Set(draft.buildings.map(b=>b.name));while(names.has(label+' '+i))i++;
 return {id:nextId(draft),name:label+' '+i,...b};
}
function candidate(draft,operation,{x,y,type,id,style}){
 if(operation==='add')return {...template(draft,type,style),x,y};
 const selected=requireBuilding(draft,id);
 if(operation==='move')return {...selected,x,y};
 if(operation==='duplicate')return {...copy(selected),id:nextId(draft),name:(selected.name.slice(0,59)+' copy'),x,y};
 throw new Error('Unknown placement mode.');
}
function place(draft,operation,args){
 const b=candidate(draft,operation,args);
 return {draft:operation==='move'?replace(draft,b.id,{x:b.x,y:b.y}):normalize({...draft,buildings:[...draft.buildings,b]}),selected:b.id};
}
function rotate(draft,id){
 const b=requireBuilding(draft,id);
 // Counterclockwise in the plan's downwards-y coordinates: south entrance → east.
 // Anchor remains the base's north-west corner; additions rotate as one building.
 return replace(draft,id,{w:b.d,d:b.w,orientation:(b.orientation+90)%360,volumes:b.volumes.map(v=>({...v,dx:v.dy,dy:b.w-v.dx-v.w,w:v.d,d:v.w}))});
}
function remove(draft,id){requireBuilding(draft,id);return normalize({...draft,buildings:draft.buildings.filter(b=>b.id!==id)});}
function clear(draft){return normalize({...draft,buildings:[]});}
function nextVolumeId(b){const ids=new Set(b.volumes.map(v=>v.id));let n=1;while(ids.has('volume-'+n))n++;return 'volume-'+n;}
function addVolume(draft,id,kind='wing',parent='base'){
 const b=requireBuilding(draft,id),anchor=parts(b).find(v=>v.id===parent);assert(anchor,'Choose a volume first.');
 assert(b.volumes.length<MAX_VOLUMES-1,'This building already has '+MAX_VOLUMES+' volumes.');
 const volumeId=nextVolumeId(b),name=(kind==='wing'?'Wing':kind==='floor'?'Upper floor':'Upper volume')+' '+volumeId.split('-')[1],proposals=[];
 if(kind==='upper'||kind==='floor'){
  const z=anchor.z+anchor.height,height=Math.min(1.25,MAX_TOP-z);
  assert(height>=.5,'The building has reached its maximum total height.');
  for(const [w,d] of (kind==='floor'?[[anchor.w,anchor.d]]:[[Math.max(1,anchor.w-1),Math.max(1,anchor.d-1)],[1,1]]))proposals.push({id:volumeId,name,dx:anchor.dx+Math.floor((anchor.w-w)/2),dy:anchor.dy+Math.floor((anchor.d-d)/2),w,d,z,height});
 }else if(kind==='wing'){
  const z=anchor.z,height=Math.min(anchor.height,1.25);for(const size of [2,1]){
   const w=Math.min(anchor.w,size),d=Math.min(anchor.d,size);
   for(const [dx,dy] of [[anchor.dx+anchor.w,anchor.dy],[anchor.dx-w,anchor.dy],[anchor.dx,anchor.dy+anchor.d],[anchor.dx,anchor.dy-d]])proposals.push({id:volumeId,name,dx,dy,w,d,z,height});
  }
 }else throw Error('Choose a wing or an upper volume.');
 for(const v of proposals)try{return {draft:replace(draft,id,{volumes:[...b.volumes,{...v,use:anchor.id==='base'?null:anchor.use,architecture:anchor.id==='base'?null:anchor.architecture,features:defaultFeatures()}]}),volume:volumeId};}catch(_){}
 throw Error(kind==='floor'?'No valid full-floor position on the selected roof.':kind==='upper'?'No valid roof position for another volume.':'No available attached wing position. Choose another volume or move the building.');
}
function editVolume(draft,id,volumeId,patch){
 const b=requireBuilding(draft,id);assert(volumeId!=='base','Use the base dimensions to edit the base volume.');assert(b.volumes.some(v=>v.id===volumeId),'Select an added volume first.');
 assert(!Object.hasOwn(patch,'id'),'Volume identity cannot change.');
 return replace(draft,id,{volumes:b.volumes.map(v=>v.id===volumeId?{...v,...patch}:v)});
}
function removeVolume(draft,id,volumeId){
 const b=requireBuilding(draft,id);assert(b.volumes.some(v=>v.id===volumeId),'The base cannot be removed separately.');return replace(draft,id,{volumes:b.volumes.filter(v=>v.id!==volumeId)});
}
function saveTemplate(draft,id,name){
 const b=requireBuilding(draft,id);assert(draft.templates.length<MAX_TEMPLATES,'The design library is full.');
 let i=1;const ids=new Set(draft.templates.map(t=>t.id));while(ids.has('design-'+i))i++;
 const t={id:'design-'+i,name:cleanName(name,56),...composition(b)};
 return {draft:normalize({...draft,templates:[...draft.templates,t]}),template:t.id};
}
function removeTemplate(draft,id){assert(draft.templates.some(t=>t.id===id),'Choose a saved design.');return normalize({...draft,templates:draft.templates.filter(t=>t.id!==id)});}
function view(draft,showUses=false){
 const clean=normalize(draft),world=base(clean.preset,clean.extent);
 // The single architectural sprite has a bounding envelope, plus exact part
 // projections in physical units for rendering and cell footprints for validation.
 const buildings=clean.buildings.map(b=>{
  const box=bounds(b),cp=worldParts(b),c=world.cellSize;
  return {...b,studioFunction:b.type,type:'studio',x:b.x+box.dx,y:b.y+box.dy,w:box.w,h:box.d,studioHeight:box.height,
   studioAnchor:[(b.x+b.w/2)*c,(b.y+b.d/2)*c],
   studioParts:cp.map(v=>({id:v.id,u:v.x*c,v:v.y*c,w:v.w*c,h:v.d*c,z:v.z,studioHeight:v.height,orientation:b.orientation,studioUse:effectiveUse(b,v),studioUseColor:showUses?useColor(b,v):null,studioArchitecture:resolvedArchitecture(effectiveArchitecture(b,v)),studioFeatures:resolvedFeatures(b,v),studioRoofRise:roofRise(v.height,v.w*c,v.d*c,resolvedFeatures(b,v).roofForm)}))};
 });
 const occupied=new Set();for(const b of clean.buildings)for(const v of worldParts(b))for(let y=v.y;y<v.y+v.d;y++)for(let x=v.x;x<v.x+v.w;x++)occupied.add(world.at(x,y));
 const studioLandscape={natural:clean.landscape.natural,plants:clean.landscape.plants.map(p=>{
  const spec=plantCatalog[p.type];return {...p,u:p.x*world.cellSize,v:p.y*world.cellSize,h:spec.height*p.size,radius:spec.spread*p.spread,color:spec.shades[p.shade].color};
 })};
 return {...world,buildings,studioLandscape,site:()=>Array.from({length:world.area},(_,k)=>{const [x,y]=world.xy(k);return x===0||y===0||x===world.width-1||y===world.height-1||(world.water(x,y)&&!world.bridges.includes(y))||occupied.has(k)?1:2;})};
}
function history(draft){
 let current=normalize(draft),past=[],future=[];
 return {get current(){return copy(current);},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;},commit(next){
  const validated=normalize(next);if(JSON.stringify(validated)===JSON.stringify(current))return false;
  past.push(current);if(past.length>80)past.shift();current=validated;future=[];return true;},
  undo(){if(!past.length)return false;future.push(current);current=past.pop();return true;},
  redo(){if(!future.length)return false;past.push(current);current=future.pop();return true;}};
}
root.MicroStudio={VERSION,KIND,MAX_PLANTS,plantCatalog,defaultLandscape,plantCandidate,setPlant,removePlant,setNatural,clearPlants,riverDistance,shorePlant,LIMIT,MAX_VOLUMES,MAX_TEMPLATES,MAX_TOTAL,MAX_SPAN,MAX_TOP,catalog,materials,styles,roles,defaultArchitecture,normalizeArchitecture,effectiveArchitecture,resolvedArchitecture,shade,setArchitecture,featureOptions,featureRoles,defaultFeatures,normalizeFeatures,resolvedFeatures,roofRise,setFeatures,useColors,effectiveUse,uses,useColor,base,reserved,initial,normalize,template,labelForChoice,candidate,place,replace,rotate,remove,clear,parts,bounds,worldParts,addVolume,editVolume,removeVolume,saveTemplate,removeTemplate,view,history};
if(typeof module!=='undefined')module.exports=root.MicroStudio;
})(globalThis);
