'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const W=require('../docs/world.js'),S=require('../docs/studio-model.js');
const find=(d,type='house',operation='add',id)=>{const w=S.base(d.preset,d.extent);for(let y=1;y<w.height-1;y++)for(let x=1;x<w.width-1;x++)try{return S.place(d,operation,{x,y,type,id});}catch(_){}throw Error('No valid cell in test');};
const signatures=Object.fromEntries(Object.entries(W.presets).map(([k,d])=>[k,W.compile(d).signature]));
for(const preset of Object.keys(W.presets))for(const extent of W.EXTENTS){
 const d=S.initial(preset,extent),w=W.compile(W.selection(preset,extent));
 assert.deepEqual(S.view(d).site(),w.site());assert.equal(S.view(d).extent,extent);assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(d))),d);
 const empty=S.clear(d);assert.equal(empty.buildings.length,0);assert.equal(S.view(empty).site().filter(x=>x===2).length,w.site().filter(x=>x===2).length+d.buildings.reduce((n,b)=>n+b.w*b.d,0));
}
console.log('PASS all 12 preset/extent draft copies, shared terrain, empty sites and manifest round trips');
let d=S.initial('expanded',32),original=JSON.stringify(d),result=find(d,'house');assert.equal(JSON.stringify(d),original);d=result.draft;const id=result.selected;let b=d.buildings.find(q=>q.id===id);
assert.equal(d.buildings.length,7);assert.equal(b.type,'house');
const changed=S.replace(d,id,{name:'My house',height:2.75,type:'apartment'});assert.equal(changed.buildings.find(q=>q.id===id).height,2.75);
const rotated=S.rotate(changed,id);assert.equal(rotated.buildings.find(q=>q.id===id).orientation,90);
const duplicated=find(rotated,'house','duplicate',id);assert.equal(duplicated.draft.buildings.length,8);assert.notEqual(duplicated.selected,id);assert.equal(duplicated.draft.buildings.find(q=>q.id===duplicated.selected).height,2.75);
const moved=find(duplicated.draft,'house','move',id);assert.equal(moved.draft.buildings.length,8);assert.equal(moved.selected,id);assert.equal(S.remove(moved.draft,id).buildings.length,7);
const asymmetric=find(S.clear(d),'fire').draft;const q=asymmetric.buildings[0];const turn=S.rotate(asymmetric,q.id).buildings[0];assert.equal(turn.w,q.d);assert.equal(turn.d,q.w);assert.equal(turn.orientation,90);
console.log('PASS add, edit type and dimensions, quarter-turn footprint, duplicate, move and remove with stable identity');
const h=S.history(d);assert(!h.canUndo);h.commit(changed);assert(h.canUndo);assert.equal(h.current.buildings.find(q=>q.id===id).name,'My house');assert(h.undo());assert.deepEqual(h.current,d);assert(h.redo());assert.deepEqual(h.current,changed);h.undo();h.commit(rotated);assert(!h.canRedo);
const before=h.current;assert.throws(()=>h.commit({...before,buildings:[...before.buildings,before.buildings[0]]}),/unique/);assert.deepEqual(h.current,before);const copy=h.current;copy.buildings=[];assert.notDeepEqual(h.current,copy);
console.log('PASS transactional edit history, undo/redo, redo invalidation and defensive copies');
const w=S.base(d.preset,d.extent),bad=(patch,pattern)=>assert.throws(()=>S.replace(d,id,patch),pattern);
bad({x:0},/boundary/);bad({w:0},/Width and depth/);bad({height:6.25},/Height/);bad({height:NaN},/Height/);bad({orientation:45},/quarter turn/);bad({name:' '},/name/);bad({type:'__proto__'},/Unknown/);bad({id:'new'},/identity/);
const other=d.buildings[0];bad({x:other.x,y:other.y,w:1,d:1},/overlap/);
const river=w.xy(Array.from({length:w.area},(_,i)=>i).find(k=>{const [x,y]=w.xy(k);return y>0&&y<w.height-1&&w.water(x,y);}));bad({x:river[0],y:river[1],w:1,d:1},/river/);
const reserved=S.reserved(w),freePath=[...reserved.paths].find(k=>!w.water(...w.xy(k)));const [px,py]=w.xy(freePath);bad({x:px,y:py,w:1,d:1},/path|bridge/);
const baseCopy=S.clear(d);const site=[...reserved.services].find(k=>!reserved.paths.has(k));if(site!==undefined){const [x,y]=w.xy(site);assert.throws(()=>S.place(baseCopy,'add',{x,y,type:'house'}),/activity court|path|river/);}
assert.throws(()=>S.normalize({...d,version:8}),/supported/);assert.throws(()=>S.normalize({...d,preset:'toString'}),/Unknown/);assert.throws(()=>S.normalize({...d,extent:100}),/Unknown/);
assert.deepEqual(signatures,Object.fromEntries(Object.entries(W.presets).map(([k,v])=>[k,W.compile(v).signature])));
console.log('PASS rejected invalid or conflicting edits; baseline manifests unchanged');
// M0.12b: migrate version 1, retain complete geometry and validate whole compositions.
const legacy=JSON.parse(JSON.stringify(d));legacy.version=1;delete legacy.landscape;delete legacy.surfaces;for(const b of [...legacy.buildings,...(legacy.templates||[])])delete b.foundation;delete legacy.templates;for(const b of legacy.buildings){delete b.volumes;delete b.architecture;delete b.features;}
assert.deepEqual(S.normalize(legacy),d);
const bare=S.initial('expanded',32,true),placed=S.place(bare,'add',{x:3,y:3,type:'house'}),cid=placed.selected;
const wing=S.addVolume(placed.draft,cid,'wing'),upper=S.addVolume(wing.draft,cid,'upper','base'),composed=upper.draft,cb=composed.buildings[0];
assert.equal(S.parts(cb).length,3);assert.equal(S.bounds(cb).height,2.5);assert.equal(S.view(composed).site().filter(k=>k===1).length-S.view(bare).site().filter(k=>k===1).length,8);
let spun=composed;for(let n=0;n<4;n++)spun=S.rotate(spun,cid);assert.deepEqual(spun,composed);
const mod=S.editVolume(composed,cid,upper.volume,{height:2,name:'Loft'});assert.equal(S.bounds(mod.buildings[0]).height,3.25);
assert.throws(()=>S.editVolume(composed,cid,upper.volume,{z:1.5}),/roof/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:0}),/intersect/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:-8}),/connect|boundary/);
assert.throws(()=>S.editVolume(composed,cid,wing.volume,{dx:2,w:8,d:4}),/path|bridge|river/);
const over=S.addVolume(composed,cid,'upper',wing.volume);assert.throws(()=>S.removeVolume(over.draft,cid,wing.volume),/roof|connect/);
assert.throws(()=>S.place(composed,'add',{x:5,y:3,type:'house'}),/overlap/);
assert.throws(()=>S.replace(composed,cid,{x:1,y:1,volumes:[{...cb.volumes[0],dx:-2},cb.volumes[1]]}),/boundary/);
const saved=S.saveTemplate(mod,cid,'Stepped house');assert.equal(saved.draft.templates.length,1);const choice='template:'+saved.template;
assert.equal(S.labelForChoice(saved.draft,choice),'Stepped house');const placedCopy=find(saved.draft,choice);const cp=placedCopy.draft.buildings.at(-1);
assert.deepEqual(cp.volumes,mod.buildings[0].volumes);assert.notEqual(cp.id,cid);
const movedCopy=find(placedCopy.draft,'house','move',cp.id);assert.deepEqual(movedCopy.draft.buildings.find(v=>v.id===cp.id).volumes,cp.volumes);
assert.deepEqual(S.initial('campus',16,true,saved.draft.templates).templates,saved.draft.templates);
assert.deepEqual(S.clear(saved.draft).templates,saved.draft.templates);assert.deepEqual(S.removeTemplate(placedCopy.draft,saved.template).buildings,placedCopy.draft.buildings);
const mh=S.history(composed);mh.commit(mod);mh.commit(saved.draft);assert(mh.undo());assert.deepEqual(mh.current,mod);assert(mh.redo());assert.deepEqual(mh.current,saved.draft);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(saved.draft))),saved.draft);
assert.throws(()=>S.normalize({...saved.draft,version:1}),/Version 1/);
console.log('PASS modular massing, exact projected footprint, roof support, collision and connectivity, four rotations, independent reusable templates, history and v1 migration');
// M0.12b.1: explicit functions are independent of geometry and survive all operations.
const legacy2=JSON.parse(JSON.stringify(saved.draft));legacy2.version=2;delete legacy2.landscape;delete legacy2.surfaces;for(const b of [...legacy2.buildings,...(legacy2.templates||[])])delete b.foundation;
for(const b of [...legacy2.buildings,...legacy2.templates]){delete b.architecture;delete b.features;for(const v of b.volumes){delete v.use;delete v.architecture;delete v.features;}}
assert.deepEqual(S.normalize(legacy2),saved.draft);
const ground=S.replace(placed.draft,cid,{type:'cafe',height:1.25,name:'Market Street'});
const floor=S.addVolume(ground,cid,'floor','base'),f=floor.draft.buildings[0].volumes[0];
assert.deepEqual([f.dx,f.dy,f.w,f.d,f.z,f.use],[0,0,2,2,1.25,null]);
let mixed=S.editVolume(floor.draft,cid,floor.volume,{name:'Apartments',use:'apartment'});
const f2=S.addVolume(mixed,cid,'floor',floor.volume);mixed=f2.draft;assert.equal(mixed.buildings[0].volumes[1].use,'apartment');
const side=S.addVolume(mixed,cid,'wing','base');mixed=S.editVolume(side.draft,cid,side.volume,{use:'store'});
const mb=mixed.buildings[0];assert.deepEqual(S.uses(mb),['cafe','apartment','store']);
assert.deepEqual(S.parts(mb).map(v=>S.effectiveUse(mb,v)),['cafe','apartment','apartment','store']);
assert.deepEqual(S.view(floor.draft).site(),S.view(ground).site()); // same footprint
const revised=S.replace(floor.draft,cid,{type:'library'});assert.deepEqual(S.uses(revised.buildings[0]),['library']);
const revisedMixed=S.replace(mixed,cid,{type:'office'});assert.deepEqual(S.uses(revisedMixed.buildings[0]),['office','apartment','store']);
const inherited=S.editVolume(mixed,cid,floor.volume,{use:null});assert.equal(S.effectiveUse(inherited.buildings[0],inherited.buildings[0].volumes[0]),'cafe');
assert.equal(inherited.buildings[0].volumes[1].use,'apartment'); // copied, not dynamically parent-linked
assert.throws(()=>S.editVolume(mixed,cid,floor.volume,{use:'__proto__'}),/Unknown volume function/);
assert.throws(()=>S.editVolume(mixed,cid,floor.volume,{use:5}),/Unknown volume function/);
assert.throws(()=>S.normalize({...mixed,version:2}),/Older design versions/);
assert.throws(()=>S.normalize({...mixed,buildings:[{...mb,volumes:mb.volumes.map(({use,...v})=>v)}]}),/Unknown volume function/);
const useHist=S.history(floor.draft);assert(useHist.commit(mixed));useHist.undo();assert.deepEqual(useHist.current,floor.draft);useHist.redo();assert.deepEqual(useHist.current,mixed);
const mt=S.saveTemplate(mixed,cid,'Café apartments');assert.deepEqual(S.uses(mt.draft.templates[0]),S.uses(mb));
const mc=find(mt.draft,'template:'+mt.template);assert.deepEqual(S.uses(mc.draft.buildings.at(-1)),S.uses(mb));assert.deepEqual(mc.draft.buildings.at(-1).volumes,mb.volumes);
const dup=find(mt.draft,'house','duplicate',cid);assert.deepEqual(dup.draft.buildings.at(-1).volumes,mb.volumes);
assert.deepEqual(S.rotate(mixed,cid).buildings[0].volumes.map(v=>v.use),mb.volumes.map(v=>v.use));
const movedMixed=find(mixed,'house','move',cid);assert.deepEqual(movedMixed.draft.buildings.find(v=>v.id===cid).volumes,mb.volumes);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(mt.draft))),mt.draft);
const program=S.view(mixed,true).buildings[0].studioParts,neutral=S.view(mixed).buildings[0].studioParts;
assert.deepEqual(program.map(v=>v.studioUse),['cafe','apartment','apartment','store']);
assert.equal(new Set(program.map(v=>v.studioUseColor)).size,2);assert(neutral.every(v=>v.studioUseColor===null));
assert.deepEqual(S.view(mixed,true).site(),S.view(mixed).site());assert.deepEqual(S.initial('campus',16,true,mt.draft.templates).templates,mt.draft.templates);
console.log('PASS v2 migration, mixed-use floors and wings, inherited/explicit program, full-floor footprints, invalid-function rejection, rotation, reuse, movement, undo and independent use visualization');
// M0.12c: style, material shades and program stay independently configurable.
const legacy3=JSON.parse(JSON.stringify(mt.draft));legacy3.version=3;delete legacy3.landscape;delete legacy3.surfaces;for(const b of [...legacy3.buildings,...(legacy3.templates||[])])delete b.foundation;
for(const b of [...legacy3.buildings,...legacy3.templates]){delete b.architecture;delete b.features;for(const v of b.volumes){delete v.architecture;delete v.features;}}
assert.deepEqual(S.normalize(legacy3),mt.draft);
const six=Object.keys(S.styles).filter(k=>k!=='neutral');assert.equal(six.length,6);
for(const style of six){const a=S.defaultArchitecture(style);assert.deepEqual(S.normalizeArchitecture(a),a);
 for(const role of S.roles)for(const mat of S.styles[style][role])for(let n=0;n<3;n++){const edited={...a,[role]:mat+':'+n};assert.deepEqual(S.normalizeArchitecture(edited),edited);assert.match(S.shade(edited[role]).color,/^#[a-f0-9]{6}$/);}
 const one=S.place(bare,'add',{x:3,y:3,type:'house',style});assert.equal(one.draft.buildings[0].architecture.style,style);
}
const historic=S.defaultArchitecture('historic'),scandi={...S.defaultArchitecture('scandinavian'),facade:'timber:2'},modern=S.defaultArchitecture('modernist');
const styledBase=S.setArchitecture(mixed,cid,'base',historic);assert.deepEqual(S.view(styledBase).site(),S.view(mixed).site());
assert.deepEqual(S.uses(styledBase.buildings[0]),S.uses(mixed.buildings[0]));
assert(S.parts(styledBase.buildings[0]).every(v=>S.effectiveArchitecture(styledBase.buildings[0],v).style==='historic'));
const styled=S.setArchitecture(styledBase,cid,floor.volume,scandi),sb=styled.buildings[0];
assert.equal(S.effectiveArchitecture(sb,sb.volumes[0]).facade,'timber:2');assert.equal(S.effectiveArchitecture(sb,sb.volumes[1]).style,'historic');
assert.equal(sb.volumes[0].use,'apartment');
const changedBase=S.setArchitecture(styled,cid,'base',modern);assert.equal(S.effectiveArchitecture(changedBase.buildings[0],changedBase.buildings[0].volumes[0]).style,'scandinavian');assert.equal(S.effectiveArchitecture(changedBase.buildings[0],changedBase.buildings[0].volumes[1]).style,'modernist');
const allStyled=S.setArchitecture(styled,cid,'base',modern,true);assert(allStyled.buildings[0].volumes.every(v=>v.architecture===null));
const inheritedStyle=S.setArchitecture(styled,cid,floor.volume,null);assert.equal(inheritedStyle.buildings[0].volumes[0].architecture,null);
assert.throws(()=>S.setArchitecture(styled,cid,'base',{...modern,facade:'brick:1'}),/Material is not available/);
assert.throws(()=>S.setArchitecture(styled,cid,'base',{...modern,roof:'metal:9'}),/Invalid roof/);
assert.throws(()=>S.setArchitecture(styled,cid,'base',{...modern,style:'__proto__'}),/Unknown architectural style/);
const archSaved=S.saveTemplate(styled,cid,'Historic café and Scandinavian apartments');const aCopy=find(archSaved.draft,'template:'+archSaved.template);
assert.deepEqual(aCopy.draft.buildings.at(-1).architecture,historic);assert.deepEqual(aCopy.draft.buildings.at(-1).volumes,sb.volumes);
assert.deepEqual(S.rotate(styled,cid).buildings[0].volumes.map(v=>v.architecture),sb.volumes.map(v=>v.architecture));
const arHist=S.history(styledBase);arHist.commit(styled);arHist.undo();assert.deepEqual(arHist.current,styledBase);arHist.redo();assert.deepEqual(arHist.current,styled);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(archSaved.draft))),archSaved.draft);
const colored=S.view(styled,true).buildings[0].studioParts;assert.equal(colored[1].studioArchitecture.style,'scandinavian');assert(colored[1].studioUseColor);
console.log('PASS six styles, every permitted material shade, v3 migration, independent per-volume style/use, inheritance, whole-building update, template persistence, rotation and undo');
// M0.12d: functional feature defaults, independent overrides, geometry invariants.
const legacy4=JSON.parse(JSON.stringify(archSaved.draft));legacy4.version=4;delete legacy4.landscape;delete legacy4.surfaces;for(const b of [...legacy4.buildings,...(legacy4.templates||[])])delete b.foundation;
for(const b of [...legacy4.buildings,...legacy4.templates]){delete b.features;for(const v of b.volumes)delete v.features;}
assert.deepEqual(S.normalize(legacy4),archSaved.draft);
const greenhouse=S.place(bare,'add',{x:3,y:3,type:'greenhouse',style:'japanese'}),gid=greenhouse.selected,gb=greenhouse.draft.buildings[0];
assert.deepEqual(S.resolvedFeatures(gb,S.parts(gb)[0]),{roofForm:'gable',roofSkin:'glass',openings:'glass',entry:'double',detail:'beds',covered:false});
const gOld=S.setFeatures(greenhouse.draft,gid,'base',{roofForm:'flat',roofSkin:'solid',openings:'style',entry:'single',detail:'none'});
assert.deepEqual(S.view(gOld).site(),S.view(greenhouse.draft).site());assert.deepEqual(S.bounds(gOld.buildings[0]),S.bounds(gb));
assert.equal(S.roofRise(1.25,2,2,'flat'),0);assert.equal(S.roofRise(1.25,2,2,'gable'),.375);assert.equal(S.view(greenhouse.draft).buildings[0].studioParts[0].studioRoofRise,.375);
assert.deepEqual(S.uses(gOld.buildings[0]),S.uses(gb));assert.deepEqual(gOld.buildings[0].architecture,gb.architecture);
const gTop=S.addVolume(greenhouse.draft,gid,'floor');const g2=gTop.draft.buildings[0];assert.equal(S.resolvedFeatures(g2,S.parts(g2)[0]).roofForm,'flat');
assert.equal(S.resolvedFeatures(g2,S.parts(g2)[0]).roofSkin,'solid');assert.equal(S.resolvedFeatures(g2,g2.volumes[0]).roofForm,'gable');
assert.equal(S.resolvedFeatures(g2,g2.volumes[0]).entry,'none');assert.equal(S.resolvedFeatures(S.removeVolume(gTop.draft,gid,gTop.volume).buildings[0],S.parts(gb)[0]).roofForm,'gable');
const fcfg={...S.defaultFeatures(),roofForm:'shed',detail:'balcony',roofSkin:'glass'};
const customised=S.setFeatures(styled,cid,f2.volume,fcfg);
assert.deepEqual(customised.buildings[0].volumes[1].features,fcfg);assert.deepEqual(customised.buildings[0].architecture,sb.architecture);assert.deepEqual(S.uses(customised.buildings[0]),S.uses(sb));
assert.deepEqual(S.view(customised).site(),S.view(styled).site());
assert.equal(S.resolvedFeatures(customised.buildings[0],customised.buildings[0].volumes[1]).roofForm,'shed');
assert.deepEqual(S.rotate(customised,cid).buildings[0].volumes[1].features,fcfg);
const fSaved=S.saveTemplate(customised,cid,'Mixed form and features'),fCopy=find(fSaved.draft,'template:'+fSaved.template);
assert.deepEqual(fCopy.draft.buildings.at(-1).volumes,customised.buildings[0].volumes);
const fHist=S.history(styled);fHist.commit(customised);fHist.undo();assert.deepEqual(fHist.current,styled);fHist.redo();assert.deepEqual(fHist.current,customised);
for(const role of S.featureRoles){for(const id of Object.keys(S.featureOptions[role]))assert.deepEqual(S.normalizeFeatures({...S.defaultFeatures(),[role]:id})[role],id);assert.throws(()=>S.normalizeFeatures({...S.defaultFeatures(),[role]:'__proto__'}),/Unknown/);}
for(const type of Object.keys(S.catalog)){const x=S.replace(placed.draft,cid,{type}),b=x.buildings[0],r=S.resolvedFeatures(b,S.parts(b)[0]);assert(S.featureRoles.every(k=>r[k]!=='auto'));}
console.log('PASS function-specific features for every building, greenhouse glazing, roof support, v4 migration, persistent independent overrides, geometry and program preservation, rotation, history and templates');
// M0.13a: optional natural vegetation and user-defined planting layer.
const legacy5=JSON.parse(JSON.stringify(fSaved.draft));legacy5.version=5;delete legacy5.landscape;delete legacy5.surfaces;for(const b of [...legacy5.buildings,...(legacy5.templates||[])])delete b.foundation;
assert.deepEqual(S.normalize(legacy5),fSaved.draft);
const plantConfig={type:'willow',x:3.25,y:3.25,size:1.25,spread:1.5,shade:1,density:3,orientation:0};
const plant=S.setPlant(bare,plantConfig),pid=plant.selected,planted=plant.draft;
assert.equal(planted.landscape.plants.length,1);assert.equal(planted.landscape.natural,true);
assert.deepEqual(S.view(planted).site(),S.view(bare).site());assert.equal(S.view(planted).studioLandscape.plants[0].h,S.plantCatalog.willow.height*1.25);
assert.throws(()=>S.setPlant(planted,plantConfig),/already occupies/);
assert.throws(()=>S.setPlant(placed.draft,plantConfig),/building footprint/);
assert.throws(()=>S.place(planted,'add',{x:3,y:3,type:'house'}),/building footprint/);
assert.throws(()=>S.setPlant(bare,{...plantConfig,shade:4}),/shade/);
assert.throws(()=>S.setPlant(bare,{...plantConfig,x:3.12}),/quarter cells/);
const riverPlant={...plantConfig,x:Math.round(w.river(8)*4)/4,y:8};assert.throws(()=>S.setPlant(bare,riverPlant),/river/);
const shore=S.shorePlant(planted,{...plantConfig,type:'reed'});assert.equal(shore.draft.landscape.plants.length,2);
const sp=shore.draft.landscape.plants[1];assert(S.riverDistance(w,sp.x,sp.y)<=2.5);assert(!w.water(Math.floor(sp.x),Math.floor(sp.y)));
const editedPlant=S.setPlant(shore.draft,{...plantConfig,x:4.25,y:3.25,type:'blossom'},pid).draft;assert.equal(editedPlant.landscape.plants[0].id,pid);assert.equal(editedPlant.landscape.plants[0].type,'blossom');
const noNatural=S.setNatural(editedPlant,false);assert.equal(S.view(noNatural).studioLandscape.natural,false);assert.deepEqual(noNatural.buildings,editedPlant.buildings);
const ph=S.history(editedPlant);ph.commit(noNatural);ph.undo();assert.deepEqual(ph.current,editedPlant);ph.redo();assert.deepEqual(ph.current,noNatural);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(noNatural))),noNatural);
assert.deepEqual(S.clear(noNatural).landscape,noNatural.landscape);assert.equal(S.removePlant(noNatural,pid).landscape.plants.length,1);assert.equal(S.clearPlants(noNatural).landscape.plants.length,0);
assert.equal(W.compile(W.presets.expanded).studioLandscape,undefined);
console.log('PASS v5 migration, independent planting, quarter-cell anchors, protected water/building checks, riverbank auto-placement, height/spread/density/shade, natural toggle, history and persistence');
// M0.13b — genuine v6 migration, separate foundations and surface layer.
const v6=JSON.parse(JSON.stringify(noNatural));v6.version=6;delete v6.surfaces;for(const b of [...v6.buildings,...v6.templates])delete b.foundation;
assert.deepEqual(S.normalize(v6),noNatural);
const wetPlace=(draft,type,foundation,requireWet=true)=>{const w=S.base(draft.preset,draft.extent);for(let y=1;y<w.height-1;y++)for(let x=1;x<w.width-1;x++)try{const r=S.place(draft,'add',{x,y,type,foundation});const l=S.siteLayout(w,r.draft.buildings,r.draft.surfaces,r.draft.landscape.plants);if(!requireWet||l.waterCount.get(r.selected)>0)return r;}catch(_){}throw Error('No valid waterfront location');};
let waterfront=S.initial('expanded',32,true);
const floating=wetPlace(waterfront,'cafe',{type:'floating',rise:.75});waterfront=floating.draft;
const fb=waterfront.buildings[0],fId=floating.selected;assert.equal(fb.foundation.type,'floating');
let layout=S.siteLayout(w,waterfront.buildings,waterfront.surfaces,waterfront.landscape.plants);
assert.equal(layout.waterCount.get(fId),4);assert(layout.access.has(fId));
assert(layout.access.get(fId).cells.every(k=>layout.terrain[k]===2));
assert(!w.water(...w.xy(layout.access.get(fId).landing)));
assert.throws(()=>S.replace(waterfront,fId,{foundation:S.defaultFoundation()}),/river/);
assert.throws(()=>S.replace(waterfront,fId,{x:3,y:3}),/Floating/);
assert.throws(()=>S.replace(waterfront,fId,{foundation:{type:'piles',rise:3}}),/Pile height/);
const overFloor=S.addVolume(waterfront,fId,'floor'),mixedWater=S.editVolume(overFloor.draft,fId,overFloor.volume,{use:'apartment'});
const wf=S.setArchitecture(mixedWater,fId,'base',S.defaultArchitecture('modernist'));
const reuse=S.saveTemplate(wf,fId,'Floating café and apartments');
assert.equal(reuse.draft.templates[0].foundation.type,'floating');
assert.equal(S.template(reuse.draft,'template:'+reuse.template).foundation.type,'floating');
assert.equal(S.template(reuse.draft,'template:'+reuse.template,'neutral',S.defaultFoundation()).foundation.type,'ground');
const pile=wetPlace(reuse.draft,'house',{type:'piles',rise:1.25});waterfront=pile.draft;
const pId=pile.selected;
layout=S.siteLayout(w,waterfront.buildings,waterfront.surfaces,waterfront.landscape.plants);
assert(layout.waterCount.get(pId)>0);assert.equal(S.view(waterfront).buildings.find(b=>b.id===pId).studioFoundation.level,1.25);
assert.equal(S.view(waterfront).buildings.find(b=>b.id===fId).studioFoundation.level,.28);
const raisedOnLand=S.replace(placed.draft,cid,{foundation:{type:'piles',rise:.75}});assert.equal(S.view(raisedOnLand).buildings[0].studioFoundation.type,'piles');
function surfFind(draft,type,wet){for(let y=1;y<w.height-1;y++)for(let x=1;x<w.width-1;x++)try{const r={type,material:type==='deck'?'timber':'stone',x,y,w:2,d:2};if(wet&&!Array.from({length:2},(_,j)=>Array.from({length:2},(_,i)=>w.water(x+i,y+j))).flat().some(Boolean))continue;return S.setSurface(draft,r);}catch(_){}throw Error('No valid surface');}
const boardwalk=surfFind(waterfront,'deck',true);waterfront=boardwalk.draft;
const paving=surfFind(waterfront,'paving',false);waterfront=paving.draft;
assert.equal(S.view(waterfront).studioSurfaces.length,2);
const board=waterfront.surfaces[0];for(let y=board.y;y<board.y+board.d;y++)for(let x=board.x;x<board.x+board.w;x++)assert.equal(S.view(waterfront).site()[w.at(x,y)],2);
assert.throws(()=>S.setSurface(waterfront,{...board,type:'paving',material:'stone'},board.id),/water|land/);
assert.throws(()=>S.setSurface(waterfront,{type:'paving',material:'stone',x:fb.x,y:fb.y,w:1,d:1}),/building|land/);
assert.throws(()=>S.setPlant(waterfront,{...plantConfig,x:paving.draft.surfaces[1].x+.25,y:paving.draft.surfaces[1].y+.25}),/footprint/);
const landSurface=waterfront.surfaces[1];const movedSurface=S.setSurface(waterfront,{...landSurface,material:'brick'},landSurface.id).draft;
assert.equal(movedSurface.surfaces[1].material,'brick');
const groundHistory=S.history(waterfront);groundHistory.commit(movedSurface);groundHistory.undo();assert.deepEqual(groundHistory.current,waterfront);groundHistory.redo();assert.deepEqual(groundHistory.current,movedSurface);
assert.deepEqual(S.normalize(JSON.parse(JSON.stringify(waterfront))),waterfront);
assert.equal(S.removeSurface(waterfront,landSurface.id).surfaces.length,1);
const ww=S.base('expanded',32);let isolated=null;
for(let y=2;y<30&&!isolated;y++)for(let x=2;x<30&&!isolated;x++)if(ww.water(x,y)&&[0,1,2,3].every(dir=>{const k=ww.neighbor(ww.at(x,y),dir);return ww.water(...ww.xy(k));})&&!ww.bridges.includes(y)&&!ww.bridges.includes(y-1)&&!ww.bridges.includes(y+1))isolated={type:'deck',material:'timber',x,y,w:1,d:1};
assert(isolated);assert.throws(()=>S.setSurface(bare,isolated),/connect|protected/);
assert.equal(W.compile(W.presets.expanded).studioSurfaces,undefined);
console.log('PASS v6 migration, pile and floating foundations, protected ground and river, explicit shore connectivity, mixed-use template reuse, boardwalks, paving, history and JSON round-trip');
// Test the actual shared renderer using a finite-coordinate Canvas oracle.
const finite=(...args)=>{for(const v of args)if(typeof v==='number')assert(Number.isFinite(v),'non-finite rendering coordinate');};
const gradient=()=>({addColorStop:finite});let polygons=0;
const fake=new Proxy({createLinearGradient:(...a)=>{finite(...a);return gradient();},createRadialGradient:(...a)=>{finite(...a);return gradient();},fill(){polygons++;}}, {get:(o,k)=>k in o?o[k]:finite});
const canvas=()=>({width:1400,height:880,getContext:()=>fake});
const context=vm.createContext({document:{createElement:canvas},Path2D:class {moveTo(...a){finite(...a);}lineTo(...a){finite(...a);}quadraticCurveTo(...a){finite(...a);}closePath(){};}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../docs/habitat-renderer.js'),'utf8'),context);
const tall=S.replace(mod,cid,{height:1.25});const renderer=context.HabitatRenderer.renderer(canvas(),S.view(tall));
for(let a=0;a<4;a++){
 renderer.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});
 for(const pt of [[4,5],[12.5,9.5],[30,30]]){const p=renderer.projection(...pt),out=renderer.groundPoint(...p);assert(Math.hypot(pt[0]-out[0],pt[1]-out[1])<1e-8);}
 renderer.rotate(1);renderer.zoom(1.1);renderer.pan(8,-4);
}
assert(polygons>500);
const view=renderer.view(),next=context.HabitatRenderer.renderer(canvas(),S.view(tall));next.setView(view);
assert.deepEqual(Array.from(next.projection(10,10,2)),Array.from(renderer.projection(10,10,2)));
for(const style of six){
 const design=S.setArchitecture(mixed,cid,'base',S.defaultArchitecture(style),true),r=context.HabitatRenderer.renderer(canvas(),S.view(design));
 for(let i=0;i<4;i++){r.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});r.rotate(1);}
}
for(const type of ['greenhouse','house','apartment','cafe','store','hospital','school','police','fire']){
 const design=S.replace(placed.draft,cid,{type}),r=context.HabitatRenderer.renderer(canvas(),S.view(design));
 for(let i=0;i<4;i++){r.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});r.rotate(1);}
}
for(const style of six){const design=S.setArchitecture(greenhouse.draft,gid,'base',S.defaultArchitecture(style)),r=context.HabitatRenderer.renderer(canvas(),S.view(design));r.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});}
let botanic=S.setNatural(bare,false);for(const type of Object.keys(S.plantCatalog))botanic=S.shorePlant(botanic,{...plantConfig,type}).draft;
const plantRenderer=context.HabitatRenderer.renderer(canvas(),S.view(botanic));
for(let i=0;i<4;i++){plantRenderer.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});plantRenderer.rotate(1);}
const useRenderer=context.HabitatRenderer.renderer(canvas(),S.view(mixed,true));for(let n=0;n<4;n++){useRenderer.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});useRenderer.rotate(1);}
console.log('PASS shared renderer draws tall architectural masses with finite geometry; inverse projection and camera preservation across edits');

for(const design of [waterfront,raisedOnLand]){const r=context.HabitatRenderer.renderer(canvas(),S.view(design));for(let i=0;i<4;i++){r.draw({people:[]},0,0,-1,0,false,false,{weather:'clear',motion:false});r.rotate(1);}}
console.log('PASS raised and floating foundations, gangways, paving and boardwalk finite perspective rendering in four rotations');
