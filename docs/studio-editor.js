/* M0.13b — browser UI for the separate Studio draft. No simulation clock is started. */
(()=>{'use strict';
const S=MicroStudio,W=MicroWorld,$=id=>document.getElementById(id),model=$('model'),overlay=$('overlay'),ctx=model.getContext('2d'),ox=overlay.getContext('2d'),STORE='microcosm-studio-draft-v7',LEGACY_STORES=['microcosm-studio-draft-v6','microcosm-studio-draft-v5','microcosm-studio-draft-v4','microcosm-studio-draft-v3','microcosm-studio-draft-v1'];
const WIDTH=model.width,HEIGHT=model.height,blankScene={people:[]};
let draft,history,selected=null,selectedVolume="base",mode='select',viewMode='perspective',showUses=false,renderer,world,preview=null,pointer=null,framePending=false,planZoom=1,planPan=[0,0],saveAvailable=true;
let savedTemplates=[],selectedPlant=null,plantPreview=null,selectedSurface=null,surfacePreview=null;
const presets=Object.keys(W.presets),hasHash=!!location.hash&&presets.includes(location.hash.slice(1).split('/')[0]);
const initialSelection=hasHash?W.decodeSelection(location.hash):{preset:'expanded',extent:32};
try{
 const saved=localStorage.getItem(STORE)??LEGACY_STORES.map(k=>localStorage.getItem(k)).find(v=>v!==null);if(saved){const d=S.normalize(JSON.parse(saved));savedTemplates=d.templates;if(!hasHash||(d.preset===initialSelection.preset&&d.extent===initialSelection.extent))draft=d;}
}catch(_){/* a malformed or inaccessible saved draft cannot block a new design */}
draft=draft||S.initial(initialSelection.preset,initialSelection.extent,false,savedTemplates);history=S.history(draft);
function status(message,error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
function persist(){try{localStorage.setItem(STORE,JSON.stringify(draft));}catch(_){saveAvailable=false;}}
function safe(action){try{return action();}catch(e){status(e.message||String(e),true);return null;}}
function byId(id=selected){return draft.buildings.find(b=>b.id===id);}
function populateTypes(el){
 let group=null,groupEl=null;for(const [id,b] of Object.entries(S.catalog)){if(group!==b.group){group=b.group;groupEl=document.createElement('optgroup');groupEl.label=group;el.append(groupEl);}const opt=document.createElement('option');opt.value=id;opt.textContent=b.label;groupEl.append(opt);}
}
populateTypes($('addType'));populateTypes($('type'));populateTypes($('volumeUse'));
function option(value,label){const o=document.createElement('option');o.value=value;o.textContent=label;return o;}
for(const [key,s] of Object.entries(S.styles))$('addStyle').append(option(key,s.label));
for(const prefix of ['add','edit']){
 const [type,rise]=prefix==='add'?['addFoundation','addRise']:['foundation','rise'];
 for(const [id,label] of Object.entries(S.foundations))$(type).append(option(id,label));
 for(const n of [.5,.75,1,1.25,1.5])$(rise).append(option(String(n),n+' units'));$(rise).value='0.75';
}
function foundationConfig(add=false){return {type:$(add?'addFoundation':'foundation').value,rise:+$(add?'addRise':'rise').value};}
function foundationControls(add=false){
 const f=foundationConfig(add);$(add?'addRiseLabel':'riseLabel').hidden=f.type!=='piles';
 if(add){$('waterAdd').hidden=f.type==='ground';$('riverAdd').hidden=f.type==='floating';}
 else $('foundationNote').textContent=f.type==='ground'?'Standard land foundation.':f.type==='floating'?'Platform sits on water; the shore gangway is automatic.':'Raised platform on land or water. The shore gangway is automatic.';
}
function addChoiceFoundation(){const t=draft.templates.find(t=>'template:'+t.id===$('addType').value),f=t?.foundation??S.defaultFoundation();$('addFoundation').value=f.type;$('addRise').value=f.rise;foundationControls(true);}
$('addFoundation').onchange=$('addRise').onchange=()=>{foundationControls(true);preview=null;drawOverlay();};
$('foundation').onchange=()=>foundationControls();
foundationControls(true);
function materialControls(config,inherited=false){
 const style=S.styles[config.style];$('styleDescription').textContent=inherited?'Follows the base: '+style.label+'. '+style.description:style.description;
 $('materialControls').hidden=config.style==='neutral';
 for(const role of S.roles){const el=$(role);el.replaceChildren();for(const mat of style[role]){const group=document.createElement('optgroup');group.label=S.materials[mat].label;S.materials[mat].shades.forEach((sh,i)=>group.append(option(mat+':'+i,S.materials[mat].label+' · '+sh.label)));el.append(group);}
  el.value=config[role];el.disabled=inherited||config.style==='neutral';}
 $('styleAll').disabled=inherited;
 materialSwatches();
}
function materialSwatches(){
 const root=$('materialSwatches');root.replaceChildren();for(const role of S.roles){const v=$(role).value;if(!v)continue;const info=S.shade(v),tile=document.createElement('div'),sw=document.createElement('i'),label=document.createElement('span');
  tile.className='material-swatch';sw.className='material-color';sw.style.backgroundColor=info.color;label.textContent=info.shade;tile.append(sw,label);root.append(tile);}
}
function architectureControls(){
 const b=byId();$('architecturePanel').hidden=!b;if(!b)return;
 const parts=S.parts(b),v=parts.find(p=>p.id===selectedVolume)??parts[0];
 const el=$('styleVolume');el.replaceChildren(...parts.map(p=>option(p.id,p.name)));el.value=v.id;
 const st=$('style');st.replaceChildren();if(v.id!=='base')st.append(option('inherit','Inherit base / default'));
 for(const [key,style] of Object.entries(S.styles))st.append(option(key,style.label));
 const inherited=v.id!=='base'&&v.architecture===null;st.value=inherited?'inherit':S.effectiveArchitecture(b,v).style;
 $('architectureScope').textContent=v.id==='base'?'Base / default':v.name;
 materialControls(S.effectiveArchitecture(b,v),inherited);
}
function styleConfig(){
 const v=$('style').value;if(v==='inherit')return null;
 return {style:v,...Object.fromEntries(S.roles.map(role=>[role,$(role).value]))};
}
$('styleVolume').onchange=()=>{selectedVolume=$('styleVolume').value;volumeControls();drawOverlay();};
$('style').onchange=()=>{const v=$('style').value;materialControls(v==='inherit'?byId().architecture:S.defaultArchitecture(v),v==='inherit');};
for(const role of S.roles)$(role).onchange=materialSwatches;
$('architectureForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.setArchitecture(draft,selected,selectedVolume,styleConfig()),selected,'Applied architectural style.',selectedVolume));};
$('styleAll').onclick=()=>safe(()=>commit(S.setArchitecture(draft,selected,selectedVolume,styleConfig(),true),selected,'Applied architecture to the entire building.',selectedVolume));
// Features follow use by default, independently of the architecture palette.
for(const role of S.featureRoles){const el=$('feature-'+role);for(const [id,label] of Object.entries(S.featureOptions[role]))el.append(option(id,label));}
function featureControls(){
 const b=byId();$('featurePanel').hidden=!b;if(!b)return;
 const parts=S.parts(b),v=parts.find(p=>p.id===selectedVolume)??parts[0],select=$('featureVolume');
 select.replaceChildren(...parts.map(p=>option(p.id,p.name)));select.value=v.id;
 $('featureScope').textContent=S.catalog[S.effectiveUse(b,v)].label;
 const effective=S.resolvedFeatures(b,v),automatic=S.resolvedFeatures(b,{...v,features:S.defaultFeatures()});
 for(const role of S.featureRoles){const el=$('feature-'+role);el.value=v.features[role];el.options[0].textContent='Automatic · '+S.featureOptions[role][automatic[role]];}
 $('featureNote').textContent=(effective.covered?'An upper volume needs a flat solid supporting roof here. Roof choice is retained for when the top is exposed. ':'Roof shapes fit inside the volume height. ')+(v.z>0?'Upper volumes have no ground-level entrance.':'Features can be changed independently of style and use.');
}
$('featureVolume').onchange=()=>{selectedVolume=$('featureVolume').value;volumeControls();drawOverlay();};
$('featureForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.setFeatures(draft,selected,selectedVolume,Object.fromEntries(S.featureRoles.map(role=>[role,$('feature-'+role).value]))),selected,'Applied architectural features.',selectedVolume));};
$('featureAuto').onclick=()=>safe(()=>commit(S.setFeatures(draft,selected,selectedVolume,S.defaultFeatures()),selected,'Restored automatic features for this volume.',selectedVolume));
$('featureOriginal').onclick=()=>safe(()=>commit(S.setFeatures(draft,selected,selectedVolume,{roofForm:'flat',roofSkin:'solid',openings:'style',entry:'single',detail:'none'}),selected,'Restored original massing features.',selectedVolume));
$('featureFocus').onclick=()=>$('focusVolume').click();
// Planting tool. A manual plant is a persistent, independently selected object.
for(const [id,spec] of Object.entries(S.plantCatalog))$('plantType').append(option(id,spec.label));
for(const id of ['plantSize','plantSpread']){for(const n of [.5,.75,1,1.25,1.5,1.75])$(id).append(option(String(n),n+'×'));$(id).value='1';}
function plantShades(shade=0){const spec=S.plantCatalog[$('plantType').value];$('plantShade').replaceChildren(...spec.shades.map((s,i)=>option(String(i),s.label)));$('plantShade').value=String(shade);}
plantShades();
const plantById=()=>draft.landscape.plants.find(p=>p.id===selectedPlant);
function plantConfig(x=+$('plantX').value,y=+$('plantY').value){return {type:$('plantType').value,x,y,size:+$('plantSize').value,spread:+$('plantSpread').value,shade:+$('plantShade').value,density:+$('plantDensity').value,orientation:+$('plantDirection').value};}
function plantControls(){
 const p=plantById();if(!p)selectedPlant=null;
 $('naturalTrees').checked=draft.landscape.natural;$('plantCount').textContent=draft.landscape.plants.length+' / '+S.MAX_PLANTS;
 for(const id of ['plantX','plantY'])$(id).max=world.width-1.25;
 $('plantRemove').disabled=$('plantFocus').disabled=!p;$('plantClear').disabled=!draft.landscape.plants.length;
 $('plantApply').textContent=p?'Apply planting changes':'Plant here';$('plantOnMap').textContent=mode==='plant'?'Cancel map placement':p?'Move on model':'Place on model';
 $('plantByWater').textContent=p?'Move to river':'Plant by river';$('plantDirection').disabled=$('plantType').value!=='hedge';
 if(p){for(const [id,value] of Object.entries({plantType:p.type,plantX:p.x,plantY:p.y,plantSize:p.size,plantSpread:p.spread,plantDensity:p.density,plantDirection:p.orientation}))$(id).value=value;plantShades(p.shade);$('plantDirection').disabled=p.type!=='hedge';}
 const list=$('plantList');list.replaceChildren();
 for(const p of draft.landscape.plants){const b=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('span'),sw=document.createElement('i'),spec=S.plantCatalog[p.type];b.type='button';b.dataset.plant=p.id;b.setAttribute('aria-pressed',String(p.id===selectedPlant));sw.className='plant-swatch';sw.style.backgroundColor=spec.shades[p.shade].color;
  title.append(sw,spec.label+' · '+spec.shades[p.shade].label);detail.textContent=p.x+', '+p.y+' · '+p.size+'× height · '+p.spread+'× spread';b.append(title,detail);b.onclick=()=>choosePlant(p.id);list.append(b);}
}
function choosePlant(id){
 selected=null;selectedSurface=null;surfacePreview=null;selectedVolume='base';selectedPlant=draft.landscape.plants.some(p=>p.id===id)?id:null;mode='select';preview=null;plantPreview=null;$('plantingPanel').open=true;controls();drawOverlay();status(selectedPlant?'Selected '+S.plantCatalog[plantById().type].label+'.':'Ready for a new planting.');
}
function placePlant(x,y){safe(()=>{const result=S.setPlant(draft,plantConfig(x,y),selectedPlant);commit(result.draft,null,selectedPlant?'Updated planting.':'Added planting.','base',result.selected);});}
$('plantType').onchange=()=>{plantShades();$('plantDirection').disabled=$('plantType').value!=='hedge';};
$('plantForm').onsubmit=e=>{e.preventDefault();placePlant(+$('plantX').value,+$('plantY').value);};
$('plantOnMap').onclick=()=>{if(mode==='plant'){setMode('select');return;}selected=null;selectedSurface=null;surfacePreview=null;selectedVolume='base';preview=null;plantPreview=null;mode='plant';modeControls();inspector();volumeControls();templateControls();listing();surfaceControls();$('plantOnMap').textContent='Cancel map placement';drawOverlay();status('Tap an open land location for this planting.');if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});};
$('plantByWater').onclick=()=>safe(()=>{const r=S.shorePlant(draft,plantConfig(),selectedPlant);commit(r.draft,null,'Placed planting beside the river.','base',r.selected);});
$('plantNew').onclick=()=>choosePlant(null);
$('plantRemove').onclick=()=>safe(()=>commit(S.removePlant(draft,selectedPlant),null,'Removed planting. Undo to restore.'));
$('plantClear').onclick=()=>safe(()=>commit(S.clearPlants(draft),null,'Cleared custom plantings. Undo to restore.'));
$('naturalTrees').onchange=()=>safe(()=>commit(S.setNatural(draft,$('naturalTrees').checked),null,'Changed natural vegetation.','base',selectedPlant));
$('plantFocus').onclick=()=>{const p=plantById();if(!p)return;setView('perspective');const fit=16/world.extent,target=Math.min(2.6/fit,Math.max(.91,2.2/fit));renderer.zoom(target/renderer.view().zoom);const q=renderer.projection(p.x,p.y,renderer.groundHeight(p.x,p.y)+S.plantCatalog[p.type].height*p.size*.45);renderer.pan(WIDTH/2-q[0],HEIGHT*.48-q[1]);schedule();if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});};
// Site surfaces use the same grid and validated history as architectural objects.
for(const [id,label] of Object.entries(S.surfaceTypes))$('surfaceType').append(option(id,label));
function surfaceMaterials(material=null){const types=S.surfaceChoices[$('surfaceType').value];$('surfaceMaterial').replaceChildren(...types.map(id=>option(id,S.surfaceMaterials[id].label)));if(types.includes(material))$('surfaceMaterial').value=material;}
surfaceMaterials();
const surfaceById=()=>draft.surfaces.find(r=>r.id===selectedSurface);
function surfaceConfig(x=+$('surfaceX').value,y=+$('surfaceY').value){return {type:$('surfaceType').value,material:$('surfaceMaterial').value,x,y,w:+$('surfaceW').value,d:+$('surfaceD').value};}
function surfaceControls(){
 const r=surfaceById();if(!r)selectedSurface=null;
 $('surfaceCount').textContent=draft.surfaces.length+' / '+S.MAX_SURFACES;
 $('surfaceRemove').disabled=$('surfaceFocus').disabled=!r;$('surfaceApply').textContent=r?'Apply surface changes':'Add surface here';$('surfaceOnMap').textContent=mode==='surface'?'Cancel map placement':r?'Move on model':'Place on model';$('surfaceByWater').textContent=r?'Move to river':'Place by river';
 for(const id of ['surfaceX','surfaceY'])$(id).max=world.width-2;
 if(r){for(const [id,value] of Object.entries({surfaceType:r.type,surfaceX:r.x,surfaceY:r.y,surfaceW:r.w,surfaceD:r.d}))$(id).value=value;surfaceMaterials(r.material);}
 const list=$('surfaceList');list.replaceChildren();
 for(const r of draft.surfaces){const b=document.createElement('button'),title=document.createElement('strong'),detail=document.createElement('span');b.type='button';b.dataset.surface=r.id;b.setAttribute('aria-pressed',String(r.id===selectedSurface));title.textContent=S.surfaceTypes[r.type]+' · '+S.surfaceMaterials[r.material].label;detail.textContent=r.w+' × '+r.d+' cells · '+r.x+', '+r.y;b.append(title,detail);b.onclick=()=>chooseSurface(r.id);list.append(b);}
}
function chooseSurface(id){selected=null;selectedVolume='base';selectedPlant=null;selectedSurface=draft.surfaces.some(r=>r.id===id)?id:null;mode='select';preview=null;plantPreview=null;surfacePreview=null;$('surfacePanel').open=true;controls();drawOverlay();status(selectedSurface?'Selected '+S.surfaceTypes[surfaceById().type]+'.':'Ready for a new surface.');}
function placeSurface(x,y){safe(()=>{const r=S.setSurface(draft,surfaceConfig(x,y),selectedSurface);commit(r.draft,null,selectedSurface?'Updated surface.':'Added surface.','base',null,r.selected);});}
$('surfaceType').onchange=()=>{surfaceMaterials();surfacePreview=null;drawOverlay();};
$('surfaceForm').onsubmit=e=>{e.preventDefault();placeSurface(+$('surfaceX').value,+$('surfaceY').value);};
$('surfaceNew').onclick=()=>chooseSurface(null);
$('surfaceRemove').onclick=()=>safe(()=>commit(S.removeSurface(draft,selectedSurface),null,'Removed surface. Undo to restore.'));
$('surfaceOnMap').onclick=()=>{if(mode==='surface'){setMode('select');return;}selected=null;selectedPlant=null;selectedVolume='base';preview=plantPreview=surfacePreview=null;mode='surface';modeControls();inspector();volumeControls();listing();plantControls();$('surfaceOnMap').textContent='Cancel map placement';drawOverlay();status('Tap a valid grid location for the surface.');if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});};
$('surfaceFocus').onclick=()=>{const r=surfaceById();if(!r)return;setView('perspective');const fit=16/world.extent,span=(r.w+r.d)*world.cellSize,target=Math.min(2.6/fit,Math.max(.91,7/span/fit)),x=r.x+r.w/2,y=r.y+r.d/2;renderer.zoom(target/renderer.view().zoom);const q=renderer.projection(x,y,r.type==='deck'?.42:renderer.groundHeight(x,y));renderer.pan(WIDTH/2-q[0],HEIGHT*.48-q[1]);schedule();if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});};
$('surfaceByWater').onclick=()=>safe(()=>{
 const config=surfaceConfig(),cells=[],center=world.width/2;
 for(let y=1;y<world.height-config.d;y++)for(let x=1;x<world.width-config.w;x++){let wet=0,dist=Infinity;for(let j=0;j<config.d;j++)for(let i=0;i<config.w;i++){if(world.water(x+i,y+j))wet++;dist=Math.min(dist,S.riverDistance(world,x+i+.5,y+j+.5));}
 if(config.type==='deck'?wet>0:wet===0&&dist<=2.5)cells.push({x,y,wet,dist});}
 cells.sort((a,b)=>config.type==='deck'?Number(a.wet===config.w*config.d)-Number(b.wet===config.w*config.d)||b.wet-a.wet||Math.abs(a.y-center)-Math.abs(b.y-center)||a.x-b.x:a.dist-b.dist||Math.abs(a.y-center)-Math.abs(b.y-center)||a.x-b.x);
 for(const c of cells)try{const r=S.setSurface(draft,{...config,x:c.x,y:c.y},selectedSurface);commit(r.draft,null,'Placed waterfront surface.','base',null,r.selected);return;}catch(_){}
 throw Error('No valid waterfront surface fits. Try a smaller rectangle.');
});
function useDescription(b){const labels=S.uses(b).map(id=>S.catalog[id].label);return labels.length===1?labels[0]:'Mixed use: '+labels.join(' + ');}
function useSwatch(color){const sw=document.createElement('i');sw.className='use-swatch';sw.style.backgroundColor=color;sw.setAttribute('aria-hidden','true');return sw;}
function useLegend(){
 const el=$('useLegend');el.hidden=!showUses;el.replaceChildren();if(!showUses)return;
 const groups=new Set(draft.buildings.flatMap(b=>S.uses(b).map(k=>S.catalog[k].group)));
 for(const [label,color] of Object.entries(S.useColors))if(groups.has(label)){const item=document.createElement('span');item.append(useSwatch(color),label);el.append(item);}
 const note=document.createElement('small');note.className='use-note';note.textContent=viewMode==='plan'?'Plan shows the uppermost visible volume. Use perspective or the volume list to inspect levels.':'Colors show functional groups, not materials.';el.append(note);
}
const savedGroup=document.createElement('optgroup');savedGroup.label='Saved designs';$('addType').append(savedGroup);
function templateControls(){
 const el=$('addType'),choice=el.value; savedGroup.replaceChildren();const list=$('templateList');list.replaceChildren();
 for(const t of draft.templates){const v='template:'+t.id,opt=document.createElement('option');opt.value=v;opt.textContent=t.name;savedGroup.append(opt);
  const b=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span');b.type='button';b.dataset.template=t.id;b.setAttribute('aria-pressed',String(choice===v));name.textContent=t.name;detail.textContent=useDescription(t)+' · '+S.parts(t).length+' volumes · '+S.styles[t.architecture.style].label+' · '+S.foundations[t.foundation.type];b.append(name,detail);b.onclick=()=>{el.value=v;addChoiceFoundation();templateControls();preview=null;status('Ready to place '+t.name+'.');drawOverlay();};list.append(b);}
 savedGroup.hidden=!draft.templates.length;if([...el.options].some(o=>o.value===choice))el.value=choice;else el.value='house';
 $('templateCount').textContent=draft.templates.length+' / '+S.MAX_TEMPLATES;$('removeTemplate').disabled=!el.value.startsWith('template:');$('addStyle').disabled=el.value.startsWith('template:');$('saveTemplateForm').hidden=!byId();
 if(!draft.templates.length){const p=document.createElement('p');p.className='muted';p.textContent='No saved designs yet.';list.append(p);}
}
function volumeControls(){
 const b=byId();$('volumePanel').hidden=!b;if(!b){architectureControls();featureControls();return;}
 const parts=S.parts(b);if(!parts.some(v=>v.id===selectedVolume))selectedVolume='base';
 const list=$('volumeList');list.replaceChildren();$('volumeCount').textContent=parts.length+' / '+S.MAX_VOLUMES;
 for(const v of parts){const bt=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span'),use=document.createElement('span');bt.type='button';bt.dataset.volume=v.id;bt.setAttribute('aria-pressed',String(v.id===selectedVolume));name.textContent=v.name;use.className='volume-use';use.append(useSwatch(S.useColor(b,v)),S.catalog[S.effectiveUse(b,v)].label+(v.id!=='base'&&v.use===null?' (inherited)':''));detail.textContent=v.w+' × '+v.d+' cells · '+v.height+' high · z '+v.z+' · '+S.styles[S.effectiveArchitecture(b,v).style].label;bt.append(name,use,detail);bt.onclick=()=>{selectedVolume=v.id;volumeControls();drawOverlay();};list.append(bt);}
 const v=parts.find(v=>v.id===selectedVolume);$('baseNote').hidden=v.id!=='base';$('volumeForm').hidden=v.id==='base';$('addWing').disabled=$('addUpper').disabled=$('addFloor').disabled=parts.length>=S.MAX_VOLUMES;
 $('volumeUse').options[0].textContent='Inherit: '+S.catalog[b.type].label;
 if(v.id!=='base')for(const [id,value] of Object.entries({volumeName:v.name,volumeUse:v.use??'',volumeDX:v.dx,volumeDY:v.dy,volumeZ:v.z,volumeW:v.w,volumeD:v.d,volumeHeight:v.height}))$(id).value=value;
 architectureControls();featureControls();
}
function coordinateLimits(){const max=S.base(draft.preset,draft.extent).width-2;for(const id of ['x','y','placeX','placeY'])$(id).max=max;}
function siteControls(){
 $('preset').value=draft.preset;$('extent').value=draft.extent;coordinateLimits();
 const hash=W.encodeSelection(draft.preset,draft.extent);$('habitat').href='./index.html'+hash;$('plans').href='./world-plans.html'+hash;
 try{window.history.replaceState(null,'',hash);}catch(_){}
}
function modeControls(){
 const labels={select:'Select a building, planting or surface',add:'Tap an open cell to add',move:'Tap the new location',duplicate:'Tap to place a copy',plant:'Tap land to plant',surface:'Tap a location for the surface'};
 $('modeLabel').textContent=labels[mode];$('placementPanel').hidden=mode==='select'||mode==='plant'||mode==='surface';
 if(mode!=='select'&&mode!=='plant'&&mode!=='surface'){$('placementTitle').textContent=mode==='add'?'Place a building':mode==='move'?'Move building':'Duplicate building';$('placementHint').textContent='Tap the map, or enter grid coordinates. Green is valid; red is blocked.';}
 $('add').textContent=mode==='add'?'Choose location…':'Place building';
}
function inspector(){
 const b=byId();$('editForm').hidden=!b;$('emptySelection').hidden=!!b;$('inspectorStatus').textContent=b?S.uses(b).length>1?'Mixed use':S.catalog[b.type].group:'No selection';
 if(b){for(const [id,value] of Object.entries({name:b.name,type:b.type,width:b.w,depth:b.d,height:b.height,orientation:b.orientation,x:b.x,y:b.y,foundation:b.foundation.type,rise:b.foundation.rise}))$(id).value=value;
 foundationControls();$('useSummary').textContent=useDescription(b);
 const size=S.base(draft.preset,draft.extent).cellSize,q=S.bounds(b);$('dimensions').textContent=(q.w*size)+' × '+(q.d*size)+' units overall · '+q.height+' units high'+(S.foundationLevel(b)===null?'':' · '+S.foundations[b.foundation.type]);}
}
function listing(){
 const list=$('buildingList');list.replaceChildren();
 for(const b of draft.buildings){
  const bt=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span');bt.type='button';bt.dataset.building=b.id;bt.setAttribute('aria-pressed',String(b.id===selected));name.textContent=b.name;detail.textContent=useDescription(b)+' · '+S.parts(b).length+' volume'+(S.parts(b).length===1?'':'s')+' · height '+S.bounds(b).height+(b.foundation.type==='ground'?'':' · '+S.foundations[b.foundation.type]);bt.append(name,detail);bt.onclick=()=>choose(b.id);list.append(bt);
 }
 if(!draft.buildings.length){const p=document.createElement('p');p.className='muted';p.textContent='No buildings. Use Add a building to begin.';list.append(p);}
 $('count').textContent=draft.buildings.length+' / '+S.LIMIT;
}
function controls(){siteControls();foundationControls(true);modeControls();useLegend();inspector();volumeControls();templateControls();listing();plantControls();surfaceControls();$('undo').disabled=!history.canUndo;$('redo').disabled=!history.canRedo;$('clear').disabled=!draft.buildings.length;
 $('stats').textContent=world.width+' × '+world.height+' grid · '+world.extent+' × '+world.extent+' units · '+draft.buildings.length+' buildings · '+world.cellSize+' unit cell';}
function rebuild(reset=false){
 const old=!reset&&renderer?renderer.view():null;world=S.view(draft,showUses);renderer=HabitatRenderer.renderer(model,world);if(old)renderer.setView(old);
 if(reset){planZoom=1;planPan=[0,0];}schedule();
}
function schedule(){if(framePending)return;framePending=true;requestAnimationFrame(()=>{framePending=false;drawBase();drawOverlay();});}
function choose(id,vol='base'){selectedPlant=null;selectedSurface=null;surfacePreview=null;plantPreview=null;selectedVolume=vol;selected=byId(id)?id:null;mode='select';preview=null;modeControls();inspector();volumeControls();templateControls();listing();plantControls();surfaceControls();drawOverlay();if(selected)status('Selected '+byId().name+'.');}
function commit(next,id,message,vol='base',plant=null,surface=null){
 selectedSurface=surface;surfacePreview=null;selectedPlant=plant;plantPreview=null;selectedVolume=vol;
 const reset=next.preset!==draft.preset||next.extent!==draft.extent;
 history.commit(next);draft=history.current;selected=draft.buildings.some(b=>b.id===id)?id:null;mode='select';preview=null;rebuild(reset);controls();persist();status(message+(saveAvailable?'':' (Local storage unavailable; export to keep this design.)'));
}
function restore(direction){
 if(!history[direction]())return;
 const next=history.current,reset=next.preset!==draft.preset||next.extent!==draft.extent;draft=next;if(!byId())selected=null;if(!plantById())selectedPlant=null;if(!surfaceById())selectedSurface=null;mode='select';preview=null;plantPreview=null;surfacePreview=null;rebuild(reset);controls();persist();status(direction==='undo'?'Undid the last design change.':'Restored the design change.');
}
function setMode(next){
 if((next==='move'||next==='duplicate')&&!byId())return;
 mode=next;preview=null;plantPreview=null;surfacePreview=null;modeControls();$('surfaceOnMap').textContent=selectedSurface?'Move on model':'Place on model';$('plantOnMap').textContent=selectedPlant?'Move on model':'Place on model';const b=byId();$('placeX').value=b?b.x:1;$('placeY').value=b?b.y:1;drawOverlay();
 status(next==='select'?'Placement cancelled.':next==='add'?'Choose an open location for '+S.labelForChoice(draft,$('addType').value)+'.':'Choose a location for '+b.name+'.');
 if(next!=='select'&&matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});
}
function placeAt(x,y){
 if(mode==='select')return;
 safe(()=>{const r=S.place(draft,mode,{x,y,type:$('addType').value,style:$('addStyle').value,foundation:foundationConfig(true),id:selected});const action={add:'Added',move:'Moved',duplicate:'Duplicated'}[mode];commit(r.draft,r.selected,action+' '+r.draft.buildings.find(b=>b.id===r.selected).name+'.');});
}
function bestSpot(where='auto'){
 const c=world.width/2,cells=[],foundation=foundationConfig(true),proto=S.template(draft,$('addType').value,$('addStyle').value,foundation),parts=S.parts(proto);
 for(let y=1;y<world.height-1;y++)for(let x=1;x<world.width-1;x++){
  let wet=0,waterCoverage=0,d=Infinity;for(const v of parts)for(let j=0;j<v.d;j++)for(let i=0;i<v.w;i++){const xx=x+v.dx+i,yy=y+v.dy+j;if(world.water(xx,yy))wet++;d=Math.min(d,S.riverDistance(world,xx+.5,yy+.5));if(where==='water')for(const a of [.125,.375,.625,.875])for(const b of [.125,.375,.625,.875])if(Math.abs(xx+a-world.river(yy+b))<world.riverWidth)waterCoverage++;}
  if(where==='shore'&&(wet>0||d>2.5)||where==='water'&&wet===0)continue;
  cells.push({x,y,d,wet,waterCoverage,center:Math.hypot(x-c,y-c)});
 }
 cells.sort((a,b)=>where==='shore'?a.d-b.d||a.center-b.center:where==='water'?b.waterCoverage-a.waterCoverage||b.wet-a.wet||a.center-b.center:a.center-b.center||a.y-b.y||a.x-b.x);
 for(const {x,y} of cells){try{return S.place(draft,'add',{x,y,type:$('addType').value,style:$('addStyle').value,foundation});}catch(_){}}
 throw Error(where==='water'?'No validated over-water location fits. Try a smaller footprint or pilings.':where==='shore'?'No validated riverside location fits this design. Try a smaller footprint.':'No valid location for that footprint. Try a smaller design or a larger site.');
}
function selectPreset(preset,extent){safe(()=>commit(S.initial(preset,extent,false,draft.templates),null,'Opened '+S.base(preset,extent).manifest.name+' with preset buildings. Undo to return to your previous draft.'));}
$('preset').onchange=()=>selectPreset($('preset').value,W.presets[$('preset').value].extent??16);
$('extent').onchange=()=>safe(()=>commit(S.normalize({...draft,extent:+$('extent').value}),selected,'Changed the physical site extent; grid positions are unchanged.'));
$('undo').onclick=()=>restore('undo');$('redo').onclick=()=>restore('redo');
$('add').onclick=()=>setMode(mode==='add'?'select':'add');
$('addStyle').onchange=()=>{preview=null;drawOverlay();};
$('addType').onchange=()=>{addChoiceFoundation();templateControls();preview=null;if(mode==='add')status('Choose an open location for '+S.labelForChoice(draft,$('addType').value)+'.');drawOverlay();};
$('autoAdd').onclick=()=>safe(()=>{const r=bestSpot();commit(r.draft,r.selected,'Added '+r.draft.buildings.find(b=>b.id===r.selected).name+' at an available location.');});
$('riverAdd').onclick=()=>safe(()=>{const r=bestSpot('shore');commit(r.draft,r.selected,'Added building beside the river.');});
$('waterAdd').onclick=()=>safe(()=>{const r=bestSpot('water');commit(r.draft,r.selected,'Added building over the river with a shore connection.');});
$('cancel').onclick=()=>setMode('select');
$('placeForm').onsubmit=e=>{e.preventDefault();placeAt(+$('placeX').value,+$('placeY').value);};
$('editForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.replace(draft,selected,{name:$('name').value,type:$('type').value,x:+$('x').value,y:+$('y').value,w:+$('width').value,d:+$('depth').value,height:+$('height').value,orientation:+$('orientation').value,foundation:foundationConfig()}),selected,'Updated '+$('name').value+'.',selectedVolume));};
for(const [id,kind] of [['addWing','wing'],['addUpper','upper'],['addFloor','floor']])$(id).onclick=()=>safe(()=>{const r=S.addVolume(draft,selected,kind,selectedVolume);commit(r.draft,selected,kind==='floor'?'Added a full upper floor. Choose its function.':kind==='upper'?'Added an upper volume. Choose its function.':'Added an attached side volume. Choose its function.',r.volume);});
$('volumeForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.editVolume(draft,selected,selectedVolume,{name:$('volumeName').value,use:$('volumeUse').value||null,dx:+$('volumeDX').value,dy:+$('volumeDY').value,z:+$('volumeZ').value,w:+$('volumeW').value,d:+$('volumeD').value,height:+$('volumeHeight').value}),selected,'Updated volume.',selectedVolume));};
$('removeVolume').onclick=()=>safe(()=>commit(S.removeVolume(draft,selected,selectedVolume),selected,'Removed volume. Undo to restore.'));
$('saveTemplateForm').onsubmit=e=>{e.preventDefault();safe(()=>{const r=S.saveTemplate(draft,selected,$('templateName').value);commit(r.draft,selected,'Saved reusable design.',selectedVolume);$('templateName').value='';$('addType').value='template:'+r.template;addChoiceFoundation();templateControls();});};
$('removeTemplate').onclick=()=>safe(()=>{const v=$('addType').value;if(v.startsWith('template:'))commit(S.removeTemplate(draft,v.slice(9)),selected,'Deleted saved design. Existing buildings are unchanged.',selectedVolume);});
$('move').onclick=()=>setMode('move');$('duplicate').onclick=()=>setMode('duplicate');
$('rotate').onclick=()=>safe(()=>commit(S.rotate(draft,selected),selected,'Rotated '+byId().name+' by 90°.'));
$('remove').onclick=()=>safe(()=>commit(S.remove(draft,selected),null,'Removed '+byId().name+'. Undo to restore it.'));
$('clear').onclick=()=>safe(()=>commit(S.clear(draft),null,'Cleared all buildings. Preset paths and courts remain. Undo to restore.'));
$('restore').onclick=()=>safe(()=>{const original=S.initial(draft.preset,draft.extent,false,draft.templates);commit(S.normalize({...draft,buildings:original.buildings}),null,'Restored preset buildings. Landscape retained.');});
$('export').onclick=()=>safe(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='microcosm-'+draft.preset+'-design.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Exported the current Studio design as JSON.');});
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;try{if(f.size>1024*1024)throw Error('Design file exceeds the 1 MiB import limit.');const next=S.normalize(JSON.parse(await f.text()));commit(next,null,'Imported '+f.name+'. Undo to return to your previous design.');}catch(e){status('Import rejected: '+e.message,true);}};
function planTransform(){const n=Math.min(WIDTH,HEIGHT)*.88/world.width*planZoom;return {n,left:(WIDTH-world.width*n)/2+planPan[0],top:(HEIGHT-world.height*n)/2+planPan[1]};}
function project(x,y,z=0){if(viewMode==='perspective')return renderer.projection(x,y,z);const p=planTransform();return [p.left+x*p.n,p.top+y*p.n];}
function groundPoint(x,y){if(viewMode==='perspective')return renderer.groundPoint(x,y);const p=planTransform();return [(x-p.left)/p.n,(y-p.top)/p.n];}
function poly(context,points,fill,stroke,width=1){
 context.beginPath();points.forEach((p,i)=>i?context.lineTo(...p):context.moveTo(...p));context.closePath();if(fill){context.fillStyle=fill;context.fill();}if(stroke){context.strokeStyle=stroke;context.lineWidth=width;context.stroke();}
}
function line(context,points,color,width){context.beginPath();points.forEach((p,i)=>i?context.lineTo(...p):context.moveTo(...p));context.strokeStyle=color;context.lineWidth=width;context.lineCap='round';context.lineJoin='round';context.stroke();}
function rect(b,z=0){return [[b.x,b.y],[b.x+b.w,b.y],[b.x+b.w,b.y+b.d],[b.x,b.y+b.d]].map(([x,y])=>project(x,y,z));}
function drawPlan(){
 const p=planTransform(),n=p.n,d=world.width,protectedCells=S.reserved(S.base(draft.preset,draft.extent));ctx.fillStyle='#e8e6da';ctx.fillRect(0,0,WIDTH,HEIGHT);
 ctx.fillStyle='#e3e3d3';ctx.fillRect(p.left,p.top,n*d,n*d);
 for(let y=0;y<d;y++)for(let x=0;x<d;x++){const k=world.at(x,y);ctx.fillStyle=world.water(x,y)?'#a2c7c8':x===0||y===0||x===d-1||y===d-1?'#cbcaba':protectedCells.services.has(k)?'#b3c4a6':protectedCells.starts.has(k)?'#d8d0ac':'#e6e7d8';ctx.fillRect(p.left+x*n,p.top+y*n,n,n);ctx.strokeStyle='#c8cfc0';ctx.lineWidth=.65;ctx.strokeRect(p.left+x*n,p.top+y*n,n,n);}
 for(const route of world.walkways)line(ctx,route.map(([x,y])=>project(x+.5,y+.5)),'#939c82',Math.max(2,n*.23));
 for(const s of world.preferenceSites){const [x,y]=world.xy(s.k);const q=project(x+.5,y+.5);ctx.fillStyle='#456954';ctx.beginPath();ctx.arc(q[0],q[1],n*.2,0,Math.PI*2);ctx.fill();}
 for(const r of draft.surfaces){poly(ctx,rect(r),S.surfaceMaterials[r.material].color,'#8c8271',1.2);const step=r.type==='deck'?.25:.5;for(let x=r.x+step;x<r.x+r.w;x+=step)line(ctx,[project(x,r.y),project(x,r.y+r.d)],'#8b8d7866',.7);}
 for(const b of world.buildings){const f=b.studioFoundation,a=f?.access;if(!a)continue;const c=world.cellSize;line(ctx,[project(a.from[0]/c,a.from[1]/c),project(a.landing[0]/c,a.landing[1]/c)],'#a28e71',Math.max(2,n*.55));}
 for(const p1 of draft.landscape.plants){const spec=S.plantCatalog[p1.type],q=project(p1.x,p1.y),r=Math.max(3,spec.spread*p1.spread/world.cellSize*n);
  ctx.beginPath();ctx.ellipse(q[0],q[1],p1.type==='hedge'&&p1.orientation===0?r*1.4:r,p1.type==='hedge'&&p1.orientation===90?r*1.4:r,0,0,Math.PI*2);ctx.fillStyle=spec.shades[p1.shade].color;ctx.fill();ctx.lineWidth=.9;ctx.strokeStyle='#71836c';ctx.stroke();}
 for(const [i,b] of draft.buildings.entries()){for(const v of S.worldParts(b).sort((a,b)=>a.z-b.z)){
  const f=S.resolvedFeatures(b,v),color=showUses?S.useColor(b,v):f.roofSkin==='glass'?'#9fcbc0':S.effectiveArchitecture(b,v).style==='neutral'?(v.z?'#e4dfc9':'#d4c7aa'):S.shade(S.effectiveArchitecture(b,v).roof).color;
  poly(ctx,rect(v),color,'#9b937b',1.5);
  if(!showUses&&f.roofForm==='gable'){const a=b.orientation%180===0?[[v.x,v.y+v.d/2],[v.x+v.w,v.y+v.d/2]]:[[v.x+v.w/2,v.y],[v.x+v.w/2,v.y+v.d]];line(ctx,a.map(([x,y])=>project(x,y)),'#6f8277',1.6);}
 }const q=project(b.x+b.w/2,b.y+b.d/2);ctx.fillStyle='#43584a';ctx.font='600 '+Math.max(11,Math.min(22,n*.55))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),...q);}
}
function drawBase(){if(!renderer)return;if(viewMode==='perspective')renderer.draw(blankScene,0,0,-1,0,false,false,{weather:'clear',motion:false});else drawPlan();}
function buildingGround(b){return viewMode==='perspective'?(S.foundationLevel(b)??renderer.groundHeight(b.x+b.w/2,b.y+b.d/2)):0;}
// Match the actual roof planes for picking and highlighting without changing
// the conservative validated site footprint or nominal massing height.
function volumeSurfaces(b,v){
 const z=buildingGround(b)+v.z,f=S.resolvedFeatures(b,v),rise=S.roofRise(v.height,v.w*world.cellSize,v.d*world.cellSize,f.roofForm),eave=z+v.height-rise;
 const swap=b.orientation%180!==0,A=swap?v.d:v.w,B=swap?v.w:v.d;
 const Q=(a,c,h)=>swap?project(v.x+c,v.y+a,h):project(v.x+a,v.y+c,h);
 const R=(a,c)=>Q(a,c,eave+(rise===0?0:f.roofForm==='gable'?rise*(1-Math.abs(2*c/B-1)):rise*c/B));
 const cuts=f.roofForm==='gable'&&rise>0?[0,B/2,B]:[0,B],roof=cuts.slice(0,-1).map((c,i)=>[R(0,c),R(A,c),R(A,cuts[i+1]),R(0,cuts[i+1])]);
 const walls=[...[0,B].map(c=>[Q(0,c,z),Q(A,c,z),R(A,c),R(0,c)]),...[0,A].map(a=>[Q(a,0,z),Q(a,B,z),...cuts.slice().reverse().map(c=>R(a,c))])];
 return {foot:rect(v,z),roof,walls};
}
function hitPolygons(b,v){
 if(viewMode==='plan')return [rect(v)];
 const surfaces=volumeSurfaces(b,v);return [...surfaces.roof,...surfaces.walls];
}
function contains(point,poly){let inside=false;const [x,y]=point;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
 const [a,b]=poly[i],[c,d]=poly[j];if(((b>y)!==(d>y))&&(x<(c-a)*(y-b)/(d-b)+a))inside=!inside;
 }return inside;}
function pick(point){
 const sorted=draft.buildings.slice().sort((a,b)=>project(b.x+b.w/2,b.y+b.d/2)[1]-project(a.x+a.w/2,a.y+a.d/2)[1]);
 for(const b of sorted){const vs=S.worldParts(b).sort((a,b)=>b.z-a.z||project(b.x+b.w/2,b.y+b.d/2)[1]-project(a.x+a.w/2,a.y+a.d/2)[1]);for(const v of vs)if(hitPolygons(b,v).some(p=>contains(point,p)))return {id:b.id,volume:v.id};}
 return null;
}
function outline(b,v,edge,fill,width){
 if(viewMode==='plan'){poly(ox,rect(v),fill,edge,width);return;}
 const surfaces=volumeSurfaces(b,v);for(const wall of surfaces.walls)poly(ox,wall,null,edge,Math.max(1,width-1));
 for(const roof of surfaces.roof)poly(ox,roof,fill,edge,width);
}
function surfacePolygon(r){return rect(r,viewMode==='perspective'?(r.type==='deck'?.42:renderer.groundHeight(r.x+r.w/2,r.y+r.d/2)+.025):0);}
function pickSurface(point){return draft.surfaces.slice().reverse().find(r=>contains(point,surfacePolygon(r)))?.id??null;}
function plantMarker(p,edge,fill=null){
 const ground=viewMode==='perspective'?renderer.groundHeight(p.x,p.y):0,q=project(p.x,p.y,ground);
 const q2=project(p.x+.27,p.y,ground),r=Math.max(10,Math.hypot(q2[0]-q[0],q2[1]-q[1]));
 ox.beginPath();ox.ellipse(q[0],q[1],r,viewMode==='plan'?r:r*.66,0,0,Math.PI*2);if(fill){ox.fillStyle=fill;ox.fill();}ox.strokeStyle=edge;ox.lineWidth=3;ox.stroke();
 if(viewMode==='perspective'&&p.id===selectedPlant){const top=project(p.x,p.y,ground+S.plantCatalog[p.type].height*p.size);line(ox,[q,top],edge,1.6);ox.beginPath();ox.arc(top[0],top[1],4,0,Math.PI*2);ox.strokeStyle=edge;ox.stroke();}
}
function pickPlant(point){let best=null,dist=Infinity;for(const p of draft.landscape.plants){const ground=viewMode==='perspective'?renderer.groundHeight(p.x,p.y):0,hh=viewMode==='perspective'?S.plantCatalog[p.type].height*p.size:0;for(const z of [ground,ground+hh*.65]){const q=project(p.x,p.y,z),d=Math.hypot(point[0]-q[0],point[1]-q[1]);if(d<dist&&d<24){best=p.id;dist=d;}}}return best;}
const plantCellAt=p=>groundPoint(...p).map(n=>Math.floor(n*2)/2+.25);
function drawOverlay(){
 ox.clearRect(0,0,WIDTH,HEIGHT);if(!renderer)return;const b=byId();const p=plantById();if(p)plantMarker(p,'#367f70','#6aa28b20');if(plantPreview)plantMarker(plantPreview.p,plantPreview.valid?'#347c50':'#a64237',plantPreview.valid?'#91b98b45':'#d47c6650');
 const r=surfaceById();if(r)poly(ox,surfacePolygon(r),'#6aa28b20','#367f70',3);
 if(surfacePreview)poly(ox,surfacePolygon(surfacePreview.r),surfacePreview.valid?'#91b98b45':'#d47c6650',surfacePreview.valid?'#347c50':'#a64237',2);
 if(b){const parts=S.worldParts(b).sort((a,b)=>a.z-b.z);for(const v of parts)if(v.id!==selectedVolume)outline(b,v,'#6c978d99',null,1.5);const active=parts.find(v=>v.id===selectedVolume);if(active)outline(b,active,'#367f70','#6aa28b20',3);}
 if(preview){const {b,valid}=preview;for(const v of S.worldParts(b))outline(b,v,valid?'#347c50':'#a64237',valid?'#91b98b45':'#d47c6650',2);}
}
function pointerCoords(ev){const r=overlay.getBoundingClientRect();return [(ev.clientX-r.left)*WIDTH/r.width,(ev.clientY-r.top)*HEIGHT/r.height];}
function cellAt(p){return groundPoint(...p).map(Math.floor);}
function hover(p){
 if(mode==='select')return;if(mode==='surface'){const [x,y]=cellAt(p);if(surfacePreview?.r.x===x&&surfacePreview?.r.y===y)return;const r=surfaceConfig(x,y);let valid=true;try{S.setSurface(draft,r,selectedSurface);}catch(_){valid=false;}surfacePreview={r,valid};drawOverlay();return;}if(mode==='plant'){const [x,y]=plantCellAt(p);if(plantPreview?.p.x===x&&plantPreview?.p.y===y)return;const config=plantConfig(x,y);let valid=true;try{S.setPlant(draft,config,selectedPlant);}catch(_){valid=false;}plantPreview={p:config,valid};drawOverlay();return;}const [x,y]=cellAt(p);if(preview?.b.x===x&&preview?.b.y===y)return;
 if(x<0||y<0||x>=world.width||y>=world.height){preview=null;drawOverlay();return;}
 try{const args={x,y,type:$('addType').value,style:$('addStyle').value,foundation:foundationConfig(true),id:selected},b=S.candidate(draft,mode,args);let valid=true;try{S.place(draft,mode,args);}catch(_){valid=false;}preview={b,valid};}catch(_){preview=null;}
 $('placeX').value=x;$('placeY').value=y;drawOverlay();
}
function pan(dx,dy){if(viewMode==='perspective')renderer.pan(dx,dy);else{planPan[0]+=dx;planPan[1]+=dy;}preview=null;plantPreview=null;surfacePreview=null;schedule();}
function zoom(f){if(viewMode==='perspective')renderer.zoom(f);else planZoom=Math.max(.8,Math.min(3,planZoom*f));preview=null;plantPreview=null;surfacePreview=null;schedule();}
overlay.addEventListener('pointerdown',ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;const p=pointerCoords(ev);pointer={id:ev.pointerId,start:p,last:p,drag:false};overlay.setPointerCapture(ev.pointerId);});
overlay.addEventListener('pointermove',ev=>{const p=pointerCoords(ev);if(pointer?.id===ev.pointerId){if(Math.hypot(p[0]-pointer.start[0],p[1]-pointer.start[1])>10)pointer.drag=true;if(pointer.drag){pan(p[0]-pointer.last[0],p[1]-pointer.last[1]);overlay.classList.add('dragging');}pointer.last=p;}else hover(p);});
overlay.addEventListener('pointerup',ev=>{if(pointer?.id!==ev.pointerId)return;const p=pointerCoords(ev),drag=pointer.drag;pointer=null;overlay.classList.remove('dragging');if(drag)return;if(mode==='select'){const hit=pick(p),plant=pickPlant(p);if(hit)choose(hit.id,hit.volume);else if(plant)choosePlant(plant);else {const r=pickSurface(p);if(r)chooseSurface(r);else choose(null);}}else if(mode==='surface'){const [x,y]=cellAt(p);placeSurface(x,y);}else if(mode==='plant'){const [x,y]=plantCellAt(p);placePlant(x,y);}else{const [x,y]=cellAt(p);placeAt(x,y);if(mode!=='select')hover(p);}});
overlay.addEventListener('pointercancel',()=>{pointer=null;overlay.classList.remove('dragging');preview=null;plantPreview=null;surfacePreview=null;drawOverlay();});
overlay.addEventListener('pointerleave',()=>{if(!pointer){preview=null;plantPreview=null;surfacePreview=null;drawOverlay();}});
overlay.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.12:1/1.12);},{passive:false});
$('focusVolume').onclick=()=>{const b=byId();if(!b)return;const v=S.worldParts(b).find(p=>p.id===selectedVolume);if(!v)return;
 setView('perspective');const fit=16/world.extent,span=Math.max((v.w+v.d)*world.cellSize,v.height*2),target=Math.min(2.6/fit,Math.max(.91,7/span/fit));
 renderer.zoom(target/renderer.view().zoom);const q=renderer.projection(v.x+v.w/2,v.y+v.d/2,buildingGround(b)+v.z+v.height/2);renderer.pan(WIDTH/2-q[0],HEIGHT*.48-q[1]);schedule();
 if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});
};
function setView(next){viewMode=next;preview=null;surfacePreview=null;$('perspective').setAttribute('aria-pressed',String(next==='perspective'));$('plan').setAttribute('aria-pressed',String(next==='plan'));$('turnLeft').disabled=$('turnRight').disabled=next==='plan';useLegend();schedule();}
$('useMap').onclick=()=>{showUses=!showUses;$('useMap').setAttribute('aria-pressed',String(showUses));useLegend();rebuild();};
$('perspective').onclick=()=>setView('perspective');$('plan').onclick=()=>setView('plan');
$('turnLeft').onclick=()=>{renderer.rotate(-1);preview=null;plantPreview=null;surfacePreview=null;schedule();};$('turnRight').onclick=()=>{renderer.rotate(1);preview=null;plantPreview=null;surfacePreview=null;schedule();};
$('zoomIn').onclick=()=>zoom(1.25);$('zoomOut').onclick=()=>zoom(.8);$('resetCamera').onclick=()=>{renderer.reset();planZoom=1;planPan=[0,0];preview=null;plantPreview=null;surfacePreview=null;schedule();};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&mode!=='select'){setMode('select');return;}if(ev.ctrlKey||ev.metaKey){if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))return;if(ev.key.toLowerCase()==='z'){ev.preventDefault();restore(ev.shiftKey?'redo':'undo');}else if(ev.key.toLowerCase()==='y'){ev.preventDefault();restore('redo');}}});
rebuild(true);controls();persist();status('Design ready. Add or select a building to start.');
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
