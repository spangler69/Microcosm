/* M0.12d — browser UI for the separate Studio draft. No simulation clock is started. */
(()=>{'use strict';
const S=MicroStudio,W=MicroWorld,$=id=>document.getElementById(id),model=$('model'),overlay=$('overlay'),ctx=model.getContext('2d'),ox=overlay.getContext('2d'),STORE='microcosm-studio-draft-v5',LEGACY_STORES=['microcosm-studio-draft-v4','microcosm-studio-draft-v3','microcosm-studio-draft-v1'];
const WIDTH=model.width,HEIGHT=model.height,blankScene={people:[]};
let draft,history,selected=null,selectedVolume="base",mode='select',viewMode='perspective',showUses=false,renderer,world,preview=null,pointer=null,framePending=false,planZoom=1,planPan=[0,0],saveAvailable=true;
let savedTemplates=[];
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
  const b=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span');b.type='button';b.dataset.template=t.id;b.setAttribute('aria-pressed',String(choice===v));name.textContent=t.name;detail.textContent=useDescription(t)+' · '+S.parts(t).length+' volumes · '+S.styles[t.architecture.style].label;b.append(name,detail);b.onclick=()=>{el.value=v;templateControls();preview=null;status('Ready to place '+t.name+'.');drawOverlay();};list.append(b);}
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
 const labels={select:'Select a building',add:'Tap an open cell to add',move:'Tap the new location',duplicate:'Tap to place a copy'};
 $('modeLabel').textContent=labels[mode];$('placementPanel').hidden=mode==='select';
 if(mode!=='select'){$('placementTitle').textContent=mode==='add'?'Place a building':mode==='move'?'Move building':'Duplicate building';$('placementHint').textContent='Tap the map, or enter grid coordinates. Green is valid; red is blocked.';}
 $('add').textContent=mode==='add'?'Choose location…':'Place building';
}
function inspector(){
 const b=byId();$('editForm').hidden=!b;$('emptySelection').hidden=!!b;$('inspectorStatus').textContent=b?S.uses(b).length>1?'Mixed use':S.catalog[b.type].group:'No selection';
 if(b){for(const [id,value] of Object.entries({name:b.name,type:b.type,width:b.w,depth:b.d,height:b.height,orientation:b.orientation,x:b.x,y:b.y}))$(id).value=value;
 $('useSummary').textContent=useDescription(b);
 const size=S.base(draft.preset,draft.extent).cellSize,q=S.bounds(b);$('dimensions').textContent=(q.w*size)+' × '+(q.d*size)+' units overall · '+q.height+' units high';}
}
function listing(){
 const list=$('buildingList');list.replaceChildren();
 for(const b of draft.buildings){
  const bt=document.createElement('button'),name=document.createElement('strong'),detail=document.createElement('span');bt.type='button';bt.dataset.building=b.id;bt.setAttribute('aria-pressed',String(b.id===selected));name.textContent=b.name;detail.textContent=useDescription(b)+' · '+S.parts(b).length+' volume'+(S.parts(b).length===1?'':'s')+' · height '+S.bounds(b).height;bt.append(name,detail);bt.onclick=()=>choose(b.id);list.append(bt);
 }
 if(!draft.buildings.length){const p=document.createElement('p');p.className='muted';p.textContent='No buildings. Use Add a building to begin.';list.append(p);}
 $('count').textContent=draft.buildings.length+' / '+S.LIMIT;
}
function controls(){siteControls();modeControls();useLegend();inspector();volumeControls();templateControls();listing();$('undo').disabled=!history.canUndo;$('redo').disabled=!history.canRedo;$('clear').disabled=!draft.buildings.length;
 $('stats').textContent=world.width+' × '+world.height+' grid · '+world.extent+' × '+world.extent+' units · '+draft.buildings.length+' buildings · '+world.cellSize+' unit cell';}
function rebuild(reset=false){
 const old=!reset&&renderer?renderer.view():null;world=S.view(draft,showUses);renderer=HabitatRenderer.renderer(model,world);if(old)renderer.setView(old);
 if(reset){planZoom=1;planPan=[0,0];}schedule();
}
function schedule(){if(framePending)return;framePending=true;requestAnimationFrame(()=>{framePending=false;drawBase();drawOverlay();});}
function choose(id,vol='base'){selectedVolume=vol;selected=byId(id)?id:null;mode='select';preview=null;modeControls();inspector();volumeControls();templateControls();listing();drawOverlay();if(selected)status('Selected '+byId().name+'.');}
function commit(next,id,message,vol='base'){
 selectedVolume=vol;
 const reset=next.preset!==draft.preset||next.extent!==draft.extent;
 history.commit(next);draft=history.current;selected=draft.buildings.some(b=>b.id===id)?id:null;mode='select';preview=null;rebuild(reset);controls();persist();status(message+(saveAvailable?'':' (Local storage unavailable; export to keep this design.)'));
}
function restore(direction){
 if(!history[direction]())return;
 const next=history.current,reset=next.preset!==draft.preset||next.extent!==draft.extent;draft=next;if(!byId())selected=null;mode='select';preview=null;rebuild(reset);controls();persist();status(direction==='undo'?'Undid the last design change.':'Restored the design change.');
}
function setMode(next){
 if((next==='move'||next==='duplicate')&&!byId())return;
 mode=next;preview=null;modeControls();const b=byId();$('placeX').value=b?b.x:1;$('placeY').value=b?b.y:1;drawOverlay();
 status(next==='select'?'Placement cancelled.':next==='add'?'Choose an open location for '+S.labelForChoice(draft,$('addType').value)+'.':'Choose a location for '+b.name+'.');
 if(next!=='select'&&matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});
}
function placeAt(x,y){
 if(mode==='select')return;
 safe(()=>{const r=S.place(draft,mode,{x,y,type:$('addType').value,style:$('addStyle').value,id:selected});const action={add:'Added',move:'Moved',duplicate:'Duplicated'}[mode];commit(r.draft,r.selected,action+' '+r.draft.buildings.find(b=>b.id===r.selected).name+'.');});
}
function bestSpot(){
 const c=world.width/2,cells=[];for(let y=1;y<world.height-1;y++)for(let x=1;x<world.width-1;x++)cells.push([x,y]);
 cells.sort((a,b)=>Math.hypot(a[0]-c,a[1]-c)-Math.hypot(b[0]-c,b[1]-c)||a[1]-b[1]||a[0]-b[0]);
 for(const [x,y] of cells){try{return S.place(draft,'add',{x,y,type:$('addType').value,style:$('addStyle').value});}catch(_){}}
 throw Error('No valid location for that footprint. Try a smaller design, clear space or choose a larger site.');
}
function selectPreset(preset,extent){safe(()=>commit(S.initial(preset,extent,false,draft.templates),null,'Opened '+S.base(preset,extent).manifest.name+' with preset buildings. Undo to return to your previous draft.'));}
$('preset').onchange=()=>selectPreset($('preset').value,W.presets[$('preset').value].extent??16);
$('extent').onchange=()=>safe(()=>commit(S.normalize({...draft,extent:+$('extent').value}),selected,'Changed the physical site extent; grid positions are unchanged.'));
$('undo').onclick=()=>restore('undo');$('redo').onclick=()=>restore('redo');
$('add').onclick=()=>setMode(mode==='add'?'select':'add');
$('addStyle').onchange=()=>{preview=null;drawOverlay();};
$('addType').onchange=()=>{templateControls();preview=null;if(mode==='add')status('Choose an open location for '+S.labelForChoice(draft,$('addType').value)+'.');drawOverlay();};
$('autoAdd').onclick=()=>safe(()=>{const r=bestSpot();commit(r.draft,r.selected,'Added '+r.draft.buildings.find(b=>b.id===r.selected).name+' at an available location.');});
$('cancel').onclick=()=>setMode('select');
$('placeForm').onsubmit=e=>{e.preventDefault();placeAt(+$('placeX').value,+$('placeY').value);};
$('editForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.replace(draft,selected,{name:$('name').value,type:$('type').value,x:+$('x').value,y:+$('y').value,w:+$('width').value,d:+$('depth').value,height:+$('height').value,orientation:+$('orientation').value}),selected,'Updated '+$('name').value+'.',selectedVolume));};
for(const [id,kind] of [['addWing','wing'],['addUpper','upper'],['addFloor','floor']])$(id).onclick=()=>safe(()=>{const r=S.addVolume(draft,selected,kind,selectedVolume);commit(r.draft,selected,kind==='floor'?'Added a full upper floor. Choose its function.':kind==='upper'?'Added an upper volume. Choose its function.':'Added an attached side volume. Choose its function.',r.volume);});
$('volumeForm').onsubmit=e=>{e.preventDefault();safe(()=>commit(S.editVolume(draft,selected,selectedVolume,{name:$('volumeName').value,use:$('volumeUse').value||null,dx:+$('volumeDX').value,dy:+$('volumeDY').value,z:+$('volumeZ').value,w:+$('volumeW').value,d:+$('volumeD').value,height:+$('volumeHeight').value}),selected,'Updated volume.',selectedVolume));};
$('removeVolume').onclick=()=>safe(()=>commit(S.removeVolume(draft,selected,selectedVolume),selected,'Removed volume. Undo to restore.'));
$('saveTemplateForm').onsubmit=e=>{e.preventDefault();safe(()=>{const r=S.saveTemplate(draft,selected,$('templateName').value);commit(r.draft,selected,'Saved reusable design.',selectedVolume);$('templateName').value='';$('addType').value='template:'+r.template;templateControls();});};
$('removeTemplate').onclick=()=>safe(()=>{const v=$('addType').value;if(v.startsWith('template:'))commit(S.removeTemplate(draft,v.slice(9)),selected,'Deleted saved design. Existing buildings are unchanged.',selectedVolume);});
$('move').onclick=()=>setMode('move');$('duplicate').onclick=()=>setMode('duplicate');
$('rotate').onclick=()=>safe(()=>commit(S.rotate(draft,selected),selected,'Rotated '+byId().name+' by 90°.'));
$('remove').onclick=()=>safe(()=>commit(S.remove(draft,selected),null,'Removed '+byId().name+'. Undo to restore it.'));
$('clear').onclick=()=>safe(()=>commit(S.clear(draft),null,'Cleared all buildings. Preset paths and courts remain. Undo to restore.'));
$('restore').onclick=()=>selectPreset(draft.preset,draft.extent);
$('export').onclick=()=>safe(()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(draft,null,2)+'\n'],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='microcosm-'+draft.preset+'-design.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('Exported the current Studio design as JSON.');});
$('import').onclick=()=>$('file').click();
$('file').onchange=async()=>{const f=$('file').files[0];$('file').value='';if(!f)return;try{if(f.size>256*1024)throw Error('Design file exceeds the 256 KiB import limit.');const next=S.normalize(JSON.parse(await f.text()));commit(next,null,'Imported '+f.name+'. Undo to return to your previous design.');}catch(e){status('Import rejected: '+e.message,true);}};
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
 for(const [i,b] of draft.buildings.entries()){for(const v of S.worldParts(b).sort((a,b)=>a.z-b.z)){
  const f=S.resolvedFeatures(b,v),color=showUses?S.useColor(b,v):f.roofSkin==='glass'?'#9fcbc0':S.effectiveArchitecture(b,v).style==='neutral'?(v.z?'#e4dfc9':'#d4c7aa'):S.shade(S.effectiveArchitecture(b,v).roof).color;
  poly(ctx,rect(v),color,'#9b937b',1.5);
  if(!showUses&&f.roofForm==='gable'){const a=b.orientation%180===0?[[v.x,v.y+v.d/2],[v.x+v.w,v.y+v.d/2]]:[[v.x+v.w/2,v.y],[v.x+v.w/2,v.y+v.d]];line(ctx,a.map(([x,y])=>project(x,y)),'#6f8277',1.6);}
 }const q=project(b.x+b.w/2,b.y+b.d/2);ctx.fillStyle='#43584a';ctx.font='600 '+Math.max(11,Math.min(22,n*.55))+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(i+1),...q);}
}
function drawBase(){if(!renderer)return;if(viewMode==='perspective')renderer.draw(blankScene,0,0,-1,0,false,false,{weather:'clear',motion:false});else drawPlan();}
function buildingGround(b){return viewMode==='perspective'?renderer.groundHeight(b.x+b.w/2,b.y+b.d/2):0;}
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
function drawOverlay(){
 ox.clearRect(0,0,WIDTH,HEIGHT);if(!renderer)return;const b=byId();
 if(b){const parts=S.worldParts(b).sort((a,b)=>a.z-b.z);for(const v of parts)if(v.id!==selectedVolume)outline(b,v,'#6c978d99',null,1.5);const active=parts.find(v=>v.id===selectedVolume);if(active)outline(b,active,'#367f70','#6aa28b20',3);}
 if(preview){const {b,valid}=preview;for(const v of S.worldParts(b))outline(b,v,valid?'#347c50':'#a64237',valid?'#91b98b45':'#d47c6650',2);}
}
function pointerCoords(ev){const r=overlay.getBoundingClientRect();return [(ev.clientX-r.left)*WIDTH/r.width,(ev.clientY-r.top)*HEIGHT/r.height];}
function cellAt(p){return groundPoint(...p).map(Math.floor);}
function hover(p){
 if(mode==='select')return;const [x,y]=cellAt(p);if(preview?.b.x===x&&preview?.b.y===y)return;
 if(x<0||y<0||x>=world.width||y>=world.height){preview=null;drawOverlay();return;}
 try{const args={x,y,type:$('addType').value,style:$('addStyle').value,id:selected},b=S.candidate(draft,mode,args);let valid=true;try{S.place(draft,mode,args);}catch(_){valid=false;}preview={b,valid};}catch(_){preview=null;}
 $('placeX').value=x;$('placeY').value=y;drawOverlay();
}
function pan(dx,dy){if(viewMode==='perspective')renderer.pan(dx,dy);else{planPan[0]+=dx;planPan[1]+=dy;}preview=null;schedule();}
function zoom(f){if(viewMode==='perspective')renderer.zoom(f);else planZoom=Math.max(.8,Math.min(3,planZoom*f));preview=null;schedule();}
overlay.addEventListener('pointerdown',ev=>{if(ev.button!==0&&ev.pointerType==='mouse')return;const p=pointerCoords(ev);pointer={id:ev.pointerId,start:p,last:p,drag:false};overlay.setPointerCapture(ev.pointerId);});
overlay.addEventListener('pointermove',ev=>{const p=pointerCoords(ev);if(pointer?.id===ev.pointerId){if(Math.hypot(p[0]-pointer.start[0],p[1]-pointer.start[1])>10)pointer.drag=true;if(pointer.drag){pan(p[0]-pointer.last[0],p[1]-pointer.last[1]);overlay.classList.add('dragging');}pointer.last=p;}else hover(p);});
overlay.addEventListener('pointerup',ev=>{if(pointer?.id!==ev.pointerId)return;const p=pointerCoords(ev),drag=pointer.drag;pointer=null;overlay.classList.remove('dragging');if(drag)return;if(mode==='select'){const hit=pick(p);choose(hit?.id??null,hit?.volume??'base');}else{const [x,y]=cellAt(p);placeAt(x,y);if(mode!=='select')hover(p);}});
overlay.addEventListener('pointercancel',()=>{pointer=null;overlay.classList.remove('dragging');preview=null;drawOverlay();});
overlay.addEventListener('pointerleave',()=>{if(!pointer){preview=null;drawOverlay();}});
overlay.addEventListener('wheel',ev=>{ev.preventDefault();zoom(ev.deltaY<0?1.12:1/1.12);},{passive:false});
$('focusVolume').onclick=()=>{const b=byId();if(!b)return;const v=S.worldParts(b).find(p=>p.id===selectedVolume);if(!v)return;
 setView('perspective');const fit=16/world.extent,span=Math.max((v.w+v.d)*world.cellSize,v.height*2),target=Math.min(2.6/fit,Math.max(.91,7/span/fit));
 renderer.zoom(target/renderer.view().zoom);const q=renderer.projection(v.x+v.w/2,v.y+v.d/2,buildingGround(b)+v.z+v.height/2);renderer.pan(WIDTH/2-q[0],HEIGHT*.48-q[1]);schedule();
 if(matchMedia('(max-width:850px)').matches)$('stage').scrollIntoView({block:'center',behavior:'smooth'});
};
function setView(next){viewMode=next;preview=null;$('perspective').setAttribute('aria-pressed',String(next==='perspective'));$('plan').setAttribute('aria-pressed',String(next==='plan'));$('turnLeft').disabled=$('turnRight').disabled=next==='plan';useLegend();schedule();}
$('useMap').onclick=()=>{showUses=!showUses;$('useMap').setAttribute('aria-pressed',String(showUses));useLegend();rebuild();};
$('perspective').onclick=()=>setView('perspective');$('plan').onclick=()=>setView('plan');
$('turnLeft').onclick=()=>{renderer.rotate(-1);preview=null;schedule();};$('turnRight').onclick=()=>{renderer.rotate(1);preview=null;schedule();};
$('zoomIn').onclick=()=>zoom(1.25);$('zoomOut').onclick=()=>zoom(.8);$('resetCamera').onclick=()=>{renderer.reset();planZoom=1;planPan=[0,0];preview=null;schedule();};
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&mode!=='select'){setMode('select');return;}if(ev.ctrlKey||ev.metaKey){if(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName))return;if(ev.key.toLowerCase()==='z'){ev.preventDefault();restore(ev.shiftKey?'redo':'undo');}else if(ev.key.toLowerCase()==='y'){ev.preventDefault();restore('redo');}}});
rebuild(true);controls();persist();status('Design ready. Add or select a building to start.');
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
