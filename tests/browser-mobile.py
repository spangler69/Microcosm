from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,sys,time,os
p=Path(__file__).resolve().parent
subprocess.run(['node',str(p/'studio.cjs')],check=True)
if (p.parent/'docs/index.html').is_file():p=p.parent/'docs'
server=subprocess.Popen([sys.executable,'-m','http.server','8765','--bind','127.0.0.1','--directory',str(p)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 time.sleep(.3)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox']);context=b.new_context(viewport={'width':393,'height':873},device_scale_factor=2.75,is_mobile=True,has_touch=True);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto('http://127.0.0.1:8765/');page.wait_for_function("document.getElementById('n').textContent==='32'");page.wait_for_function("document.getElementById('installStatus').textContent==='Offline ready'");page.wait_for_function('!!navigator.serviceWorker.controller');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not page.locator('#graphicsQuality').is_visible();page.locator('#habMore').click();assert page.locator('#graphicsQuality').is_visible();assert page.locator('#graphicsQuality').input_value()=='balanced';page.locator('#graphicsQuality').select_option('low');page.locator('#mobileSystem').click();assert page.locator('#backend').is_visible();page.locator('#count').select_option('8');page.wait_for_function("document.getElementById('n').textContent==='8'");assert page.locator('#dayLength').input_value()=='10';assert '0/8 urgent hunger' in page.locator('[data-settlement-summary]').inner_text();page.locator('#count').select_option('32');page.wait_for_function("document.getElementById('n').textContent==='32'");page.locator('#mobileSystem').click();print('PASS mobile layout, expandable controls and default quality',flush=True)
  # A real alternate world uses the same guest firmware and moved service courts.
  page.locator('#worldPreset').select_option('mirrored');assert page.locator('#worldPreset').input_value()=='mirrored';page.locator('#run').click();page.wait_for_function("+document.getElementById('ticks').textContent.replaceAll(',','')>0");page.locator('#pause').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.locator('#worldPreset').select_option('campus');page.wait_for_function("document.getElementById('habStats').textContent.includes('32 × 32')");page.locator('#run').click();page.wait_for_function("+document.getElementById('ticks').textContent.replaceAll(',','')>20");page.locator('#pause').click();page.locator('#inspectHab').click();assert '/ 1024 known cells' in page.locator('#habDetail').inner_text();page.locator('#turnRight').click();page.locator('#zoomIn').click();page.locator('#cameraReset').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path='/tmp/microcosm-campus-mobile.png');page.locator('#inspectHab').click();print('PASS live 32 × 32 perspective, inspection and camera controls',flush=True)
  # Physical extent is independent of the grid; a new world resets rather than mutating guest memory.
  page.locator('#worldPreset').select_option('expanded');assert page.locator('#worldExtent').input_value()=='32';page.wait_for_function("document.getElementById('habStats').textContent.includes('32 × 32 grid · 32 × 32 units')");assert page.locator('#worldPlansLink').get_attribute('href').endswith('#expanded');page.locator('#run').click();page.wait_for_function("+document.getElementById('ticks').textContent.replaceAll(',','')>30");page.locator('#pause').click();page.locator('#turnRight').click();page.locator('#zoomIn').click();page.locator('#cameraReset').click();page.locator('#inspectHab').click();assert '/ 1024 known cells' in page.locator('#habDetail').inner_text();page.locator('#inspectHab').click();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.screenshot(path='/tmp/microcosm-expanded-mobile.png')
  page.locator('#worldExtent').select_option('24');assert page.locator('#ticks').inner_text()=='0';assert page.locator('#load').is_disabled();assert '32 × 32 grid · 24 × 24 units' in page.locator('#habStats').inner_text();assert page.locator('#worldPlansLink').get_attribute('href').endswith('#expanded/24');page.locator('#worldExtent').select_option('32');page.locator('#worldPreset').select_option('original');assert page.locator('#worldExtent').input_value()=='16';print('PASS expanded physical world, independent extent, restart, camera and mobile inspection',flush=True);print('PASS configurable habitat restart and mirrored layout',flush=True)
  plan=context.new_page();plan.goto('http://127.0.0.1:8765/world-plans.html');plan.locator('#preset').select_option('campus');assert plan.locator('#size').inner_text()=='32 × 32';assert plan.locator('#walkable').inner_text()=='678';assert 'Live 32 × 32' in plan.locator('#status').inner_text();assert plan.evaluate('document.documentElement.scrollWidth<=innerWidth+1');
  with plan.expect_download() as download: plan.locator('#download').click()
  assert download.value.suggested_filename=='campus-32.json';import json;assert json.loads(Path(download.value.path()).read_text())['width']==32
  plan.locator('#preset').select_option('expanded');assert plan.locator('#physical').inner_text()=='32 × 32 units';assert plan.locator('#cellLength').inner_text()=='1 units';assert plan.locator('#areaRatio').inner_text()=='4×';assert plan.locator('#walkable').inner_text()=='800';plan.locator('#extent').select_option('24');assert plan.locator('#size').inner_text()=='32 × 32';assert plan.locator('#physical').inner_text()=='24 × 24 units';assert plan.locator('#cellLength').inner_text()=='0.75 units'
  with plan.expect_download() as download: plan.locator('#download').click()
  export=json.loads(Path(download.value.path()).read_text());assert export['width']==32 and export['extent']==24;assert download.value.suggested_filename=='campus-expanded-32-extent-24.json';assert plan.locator('#live').get_attribute('href').endswith('#expanded/24');shared=context.new_page();shared.on('pageerror',lambda e:errors.append(str(e)));shared.goto(plan.locator('#live').evaluate('(e)=>e.href'));shared.wait_for_function("document.getElementById('habStats').textContent.includes('32 × 32 grid · 24 × 24 units')");assert shared.locator('#worldExtent').input_value()=='24';shared.close();plan.close();print('PASS physical plan viewer, custom extent export and transferable live link',flush=True)
  # Studio operates on a separate architectural draft; exercise actual touch placement,
  # dimensions, validated rejection, export/import, undo and local persistence.
  studio=context.new_page();studio.on('pageerror',lambda e:errors.append(str(e)));studio.goto('http://127.0.0.1:8765/studio.html#expanded')
  studio.wait_for_function("document.getElementById('count').textContent==='6 / 96'")
  assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  studio.locator('#addType').select_option('apartment');studio.locator('#autoAdd').click();assert studio.locator('#count').inner_text()=='7 / 96'
  studio.locator('#name').fill('Courtyard apartments');studio.locator('#height').fill('4');studio.locator('#editForm button[type=submit]').click()
  assert studio.locator('#height').input_value()=='4';assert 'Courtyard apartments' in studio.locator('#buildingList').inner_text()
  studio.locator('#plan').click()
  # Find a valid duplicate location using the same checked model, then actually tap the plan.
  cell=studio.evaluate('''()=>{const d=JSON.parse(localStorage.getItem('microcosm-studio-draft-v7')),id=d.buildings.at(-1).id;for(let y=1;y<31;y++)for(let x=1;x<31;x++)try{MicroStudio.place(d,'duplicate',{id,x,y});return [x,y];}catch(_){}throw Error('no duplicate position');}''')
  studio.locator('#duplicate').click()
  stage=studio.locator('#overlay');stage.scroll_into_view_if_needed();bounds=stage.bounding_box();n=880*.88/32
  stage.tap(position={'x':((1400-32*n)/2+(cell[0]+.5)*n)*bounds['width']/1400,'y':((880-32*n)/2+(cell[1]+.5)*n)*bounds['height']/880})
  assert studio.locator('#count').inner_text()=='8 / 96'
  studio.locator('#undo').click();assert studio.locator('#count').inner_text()=='7 / 96'
  studio.locator('#redo').click();assert studio.locator('#count').inner_text()=='8 / 96'
  studio.locator('#buildingList button').last.click();studio.locator('#remove').click();assert studio.locator('#count').inner_text()=='7 / 96'
  studio.locator('#perspective').click();studio.locator('#turnRight').click();studio.locator('#zoomIn').click();studio.locator('#resetCamera').click()
  with studio.expect_download() as download: studio.locator('#export').click()
  exported=json.loads(Path(download.value.path()).read_text());assert exported['kind']=='microcosm-studio' and len(exported['buildings'])==7 and exported['buildings'][-1]['height']==4
  studio.locator('#clear').click();assert studio.locator('#count').inner_text()=='0 / 96'
  studio.locator('#file').set_input_files(str(download.value.path()));studio.wait_for_function("document.getElementById('count').textContent==='7 / 96'")
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='7 / 96'");assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  # Modular composition: create a roomy site, attach, edit, save, reuse and reload.
  old_export=str(download.value.path())
  studio.locator('#clear').click();studio.locator('#addType').select_option('house');studio.locator('#add').click()
  studio.locator('#placeX').fill('3');studio.locator('#placeY').fill('3');studio.locator('#placeForm button[type=submit]').click()
  studio.locator('#addWing').click();assert studio.locator('#volumeCount').inner_text()=='2 / 8'
  studio.locator('#volumeList button[data-volume=base]').click();studio.locator('#addUpper').click();assert studio.locator('#volumeCount').inner_text()=='3 / 8'
  studio.locator('#volumeName').fill('Loft');studio.locator('#volumeHeight').fill('2');studio.locator('#volumeForm button[type=submit]').click()
  assert '3.25 units high' in studio.locator('#dimensions').inner_text()
  studio.locator('#templateName').fill('Stepped house');studio.locator('#saveTemplateForm button').click()
  assert studio.locator('#templateCount').inner_text()=='1 / 32'
  studio.locator('#autoAdd').click();assert studio.locator('#count').inner_text()=='2 / 96'
  assert studio.locator('#volumeCount').inner_text()=='3 / 8'
  studio.locator('#undo').click();assert studio.locator('#count').inner_text()=='1 / 96'
  studio.locator('#redo').click();assert studio.locator('#count').inner_text()=='2 / 96'
  studio.locator('#perspective').click();studio.locator('#turnRight').click();studio.locator('#resetCamera').click()
  with studio.expect_download() as modular_download: studio.locator('#export').click()
  modular=json.loads(Path(modular_download.value.path()).read_text());assert modular['version']==7 and len(modular['templates'])==1 and all(len(b['volumes'])==2 for b in modular['buildings'])
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='2 / 96'");assert studio.locator('#templateCount').inner_text()=='1 / 32';assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  # Upgrade a genuine shape of the previous draft, preserving its backup and templates.
  v2=json.loads(json.dumps(modular));v2['version']=2;v2.pop('landscape');v2.pop('surfaces');[b.pop('foundation') for b in v2['buildings']+v2['templates']]
  for building in v2['buildings']+v2['templates']:
   building.pop('architecture');building.pop('features')
   for volume in building['volumes']: volume.pop('use');volume.pop('architecture');volume.pop('features')
  studio.evaluate("""d=>{localStorage.setItem('microcosm-studio-draft-v1',JSON.stringify(d));localStorage.removeItem('microcosm-studio-draft-v7')}""",v2)
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='2 / 96'")
  migrated=studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))");assert migrated==modular
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v1'))")==v2
  # Exact same-footprint café + apartments, copied upper program, and independent side use.
  studio.locator('#clear').click();studio.locator('#addType').select_option('cafe');studio.locator('#add').click()
  studio.locator('#placeX').fill('3');studio.locator('#placeY').fill('3');studio.locator('#placeForm button[type=submit]').click()
  studio.locator('#addFloor').click();assert studio.locator('#volumeCount').inner_text()=='2 / 8'
  assert studio.locator('#volumeW').input_value()=='2' and studio.locator('#volumeD').input_value()=='2'
  studio.locator('#volumeUse').select_option('apartment');studio.locator('#volumeName').fill('Apartments');studio.locator('#volumeForm button[type=submit]').click()
  assert studio.locator('#inspectorStatus').inner_text()=='Mixed use'
  assert 'Restaurant / café' in studio.locator('#useSummary').inner_text() and 'Apartment' in studio.locator('#useSummary').inner_text()
  assert 'Apartment' in studio.locator('#volumeList button[data-volume=volume-1]').inner_text()
  studio.locator('#addFloor').click();assert studio.locator('#volumeCount').inner_text()=='3 / 8'
  assert studio.locator('#volumeUse').input_value()=='apartment'
  studio.locator('#volumeList button[data-volume=base]').click();studio.locator('#addWing').click();studio.locator('#volumeUse').select_option('store');studio.locator('#volumeForm button[type=submit]').click()
  assert 'Store' in studio.locator('#useSummary').inner_text()
  studio.locator('#perspective').click()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  before_map=studio.locator('#model').evaluate('(c)=>c.toDataURL()')
  studio.locator('#useMap').click();assert studio.locator('#useLegend').is_visible()
  assert 'Residential' in studio.locator('#useLegend').inner_text() and 'Retail & hospitality' in studio.locator('#useLegend').inner_text()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  assert studio.locator('#model').evaluate('(c)=>c.toDataURL()')!=before_map
  studio.locator('#plan').click();assert 'uppermost visible volume' in studio.locator('#useLegend').inner_text()
  studio.locator('#perspective').click();studio.locator('#useMap').click();assert not studio.locator('#useLegend').is_visible()
  studio.locator('#templateName').fill('Café apartments');studio.locator('#saveTemplateForm button').click();studio.locator('#autoAdd').click();assert studio.locator('#count').inner_text()=='2 / 96'
  studio.locator('#undo').click();assert studio.locator('#count').inner_text()=='1 / 96'
  studio.locator('#redo').click();assert studio.locator('#count').inner_text()=='2 / 96'
  with studio.expect_download() as mixed_download: studio.locator('#export').click()
  mixed=json.loads(Path(mixed_download.value.path()).read_text());assert mixed['version']==7
  for building in mixed['buildings']:
   assert building['type']=='cafe' and [v['use'] for v in building['volumes']]==['apartment','apartment','store']
  assert [v['use'] for v in mixed['templates'][-1]['volumes']]==['apartment','apartment','store']
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='2 / 96'");assert studio.locator('#templateCount').inner_text()=='2 / 32';assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  studio.locator('#file').set_input_files(str(mixed_download.value.path()));studio.wait_for_function("document.getElementById('count').textContent==='2 / 96'")
  studio.locator('#buildingList button').first.click();assert studio.locator('#inspectorStatus').inner_text()=='Mixed use'
  print('PASS mobile mixed-use full floors and side volumes, inherited/explicit functions, color-coded map, reuse, v2 migration and round-trip',flush=True)
  # Upgrade a mixed-use v3 draft without restyling or changing program.
  v3=json.loads(json.dumps(mixed));v3['version']=3;v3.pop('landscape');v3.pop('surfaces');[b.pop('foundation') for b in v3['buildings']+v3['templates']]
  for building in v3['buildings']+v3['templates']:
   building.pop('architecture');building.pop('features')
   for volume in building['volumes']: volume.pop('architecture');volume.pop('features')
  studio.evaluate("d=>{localStorage.setItem('microcosm-studio-draft-v3',JSON.stringify(d));localStorage.removeItem('microcosm-studio-draft-v7')}",v3)
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='2 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==mixed
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v3'))")==v3
  studio.locator('#buildingList button').first.click();studio.locator('#styleVolume').select_option('base');studio.locator('#focusVolume').click()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  original=studio.locator('#model').evaluate('(c)=>c.toDataURL()')
  studio.locator('#style').select_option('historic');studio.locator('#facade').select_option('brick:2');studio.locator('#roof').select_option('slate:1');studio.locator('#accent').select_option('stone:1')
  studio.locator('#architectureForm button[type=submit]').click()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  assert studio.locator('#model').evaluate('(c)=>c.toDataURL()')!=original
  studio.locator('#styleVolume').select_option('volume-1');assert studio.locator('#style').input_value()=='inherit'
  studio.locator('#style').select_option('scandinavian');studio.locator('#facade').select_option('timber:2');studio.locator('#architectureForm button[type=submit]').click()
  styled=studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")
  assert styled['buildings'][0]['architecture']=={'style':'historic','facade':'brick:2','roof':'slate:1','accent':'stone:1'}
  assert styled['buildings'][0]['volumes'][0]['architecture']['style']=='scandinavian'
  assert styled['buildings'][0]['volumes'][0]['architecture']['facade']=='timber:2'
  assert [v['use'] for v in styled['buildings'][0]['volumes']]==['apartment','apartment','store']
  assert styled['buildings'][0]['volumes'][1]['architecture'] is None
  studio.locator('#styleAll').click();assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7')).buildings[0].volumes.every(v=>v.architecture===null)")
  studio.locator('#undo').click();assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==styled
  studio.locator('#templateName').fill('Masonry café with timber apartments');studio.locator('#saveTemplateForm button').click()
  studio.locator('#autoAdd').click();assert studio.locator('#count').inner_text()=='3 / 96'
  with studio.expect_download() as styled_download: studio.locator('#export').click()
  styled_export=json.loads(Path(styled_download.value.path()).read_text())
  assert styled_export['buildings'][-1]['architecture']==styled['buildings'][0]['architecture']
  assert styled_export['buildings'][-1]['volumes']==styled['buildings'][0]['volumes']
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='3 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==styled_export
  studio.locator('#file').set_input_files(str(styled_download.value.path()));studio.wait_for_function("document.getElementById('count').textContent==='3 / 96'")
  assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  studio.locator('#buildingList button').first.click();studio.locator('#styleVolume').select_option('volume-1');studio.locator('#focusVolume').click()
  studio.screenshot(path='/tmp/microcosm-studio-architecture-mobile.png')
  print('PASS mobile architectural style and shade controls, appearance change, focus, independent mixed use, inheritance, whole-building apply/undo, v3 migration and styled template round-trip',flush=True)
  # Real schema-v4 styled mixed-use draft retains everything except the new auto defaults.
  v4=json.loads(json.dumps(styled_export));v4['version']=4;v4.pop('landscape');v4.pop('surfaces');[b.pop('foundation') for b in v4['buildings']+v4['templates']]
  for building in v4['buildings']+v4['templates']:
   building.pop('features')
   for volume in building['volumes']: volume.pop('features')
  studio.evaluate("d=>{localStorage.setItem('microcosm-studio-draft-v4',JSON.stringify(d));localStorage.removeItem('microcosm-studio-draft-v7')}",v4)
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='3 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==styled_export
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v4'))")==v4
  # Add greenhouse and check real graphical changes, selections and persistence.
  studio.locator('#addType').select_option('greenhouse');studio.locator('#addStyle').select_option('japanese');studio.locator('#autoAdd').click()
  assert studio.locator('#count').inner_text()=='4 / 96'
  assert 'Gabled' in studio.locator('#feature-roofForm option').first.inner_text()
  assert 'Glazed roof' in studio.locator('#feature-roofSkin option').first.inner_text()
  assert 'Full-height glazing' in studio.locator('#feature-openings option').first.inner_text()
  studio.locator('#featureFocus').click();studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  glazed=studio.locator('#model').evaluate('(c)=>c.toDataURL()')
  studio.locator('#featureOriginal').click();studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  assert studio.locator('#model').evaluate('(c)=>c.toDataURL()')!=glazed
  studio.locator('#featureAuto').click();studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  assert studio.locator('#model').evaluate('(c)=>c.toDataURL()')==glazed
  studio.locator('#feature-roofForm').select_option('shed');studio.locator('#feature-detail').select_option('planter');studio.locator('#featureForm button[type=submit]').click()
  assert 'Gabled' in studio.locator('#feature-roofForm option').first.inner_text() # true auto default despite explicit shed
  features=studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")
  assert features['buildings'][-1]['type']=='greenhouse' and features['buildings'][-1]['features']['roofForm']=='shed' and features['buildings'][-1]['architecture']['style']=='japanese'
  studio.locator('#templateName').fill('Glazed garden');studio.locator('#saveTemplateForm button').click();studio.locator('#autoAdd').click();assert studio.locator('#count').inner_text()=='5 / 96'
  with studio.expect_download() as feature_download: studio.locator('#export').click()
  feature_export=json.loads(Path(feature_download.value.path()).read_text());assert feature_export['buildings'][-1]['features']==features['buildings'][-1]['features']
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='5 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==feature_export
  studio.locator('#file').set_input_files(str(feature_download.value.path()));studio.wait_for_function("document.getElementById('count').textContent==='5 / 96'")
  studio.locator('#buildingList button').last.click();studio.locator('#featureFocus').click();studio.screenshot(path='/tmp/microcosm-studio-greenhouse-mobile.png')
  assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print('PASS mobile functional greenhouse defaults, actual rendering change, editable roof and detail, v4 migration, reuse, import/export and storage',flush=True)
  # Upgrade an actual v5-shaped greenhouse draft; preserve materials and features.
  v5=json.loads(json.dumps(feature_export));v5['version']=5;v5.pop('landscape');v5.pop('surfaces');[b.pop('foundation') for b in v5['buildings']+v5['templates']]
  studio.evaluate("d=>{localStorage.setItem('microcosm-studio-draft-v5',JSON.stringify(d));localStorage.removeItem('microcosm-studio-draft-v7')}",v5)
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='5 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==feature_export
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v5'))")==v5
  studio.locator('#plantingPanel summary').click();assert studio.locator('#plantCount').inner_text()=='0 / 160'
  studio.locator('#naturalTrees').uncheck();studio.locator('#plantType').select_option('willow');studio.locator('#plantShade').select_option('1')
  studio.locator('#plantSize').select_option('1.5');studio.locator('#plantSpread').select_option('1.25');studio.locator('#plantByWater').click()
  assert studio.locator('#plantCount').inner_text()=='1 / 160'
  studio.locator('#plantFocus').click();studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  before=studio.locator('#model').evaluate('(c)=>c.toDataURL()')
  studio.locator('#plantType').select_option('blossom');studio.locator('#plantShade').select_option('2');studio.locator('#plantApply').click()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  assert studio.locator('#model').evaluate('(c)=>c.toDataURL()')!=before
  studio.locator('#plantNew').click();studio.locator('#plantType').select_option('flower');studio.locator('#plantByWater').click();assert studio.locator('#plantCount').inner_text()=='2 / 160'
  studio.locator('#plan').click();studio.locator('#resetCamera').click();studio.locator('#plantNew').click()
  # Real touch places a valid quarter-cell anchor in plan, not via model API.
  cell=studio.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'));for(let y=1.25;y<30;y+=.5)for(let x=1.25;x<30;x+=.5)try{MicroStudio.setPlant(d,{type:'flower',x,y,size:1,spread:1,shade:0,density:2,orientation:0});return [x,y];}catch(_){}throw Error('no planting location');}""")
  studio.locator('#plantOnMap').click();stage=studio.locator('#overlay');stage.scroll_into_view_if_needed();bounds=stage.bounding_box();n=880*.88/32
  stage.tap(position={'x':((1400-32*n)/2+cell[0]*n)*bounds['width']/1400,'y':((880-32*n)/2+cell[1]*n)*bounds['height']/880})
  assert studio.locator('#plantCount').inner_text()=='3 / 160'
  studio.locator('#undo').click();assert studio.locator('#plantCount').inner_text()=='2 / 160';studio.locator('#redo').click();assert studio.locator('#plantCount').inner_text()=='3 / 160'
  studio.locator('#addType').select_option('cafe');studio.locator('#riverAdd').click();assert studio.locator('#count').inner_text()=='6 / 96'
  with studio.expect_download() as plant_download: studio.locator('#export').click()
  plant_export=json.loads(Path(plant_download.value.path()).read_text());assert plant_export['landscape']['natural'] is False and len(plant_export['landscape']['plants'])==3
  assert plant_export['landscape']['plants'][0]['type']=='blossom' and plant_export['landscape']['plants'][0]['size']==1.5
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='6 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==plant_export
  if not studio.locator('#plantList').is_visible(): studio.locator('#plantingPanel summary').click()
  studio.locator('#plantList button').first.click();studio.locator('#plantRemove').click();assert studio.locator('#plantCount').inner_text()=='2 / 160'
  studio.locator('#file').set_input_files(str(plant_download.value.path()));studio.wait_for_function("document.getElementById('plantCount').textContent==='3 / 160'")
  assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  studio.locator('#plantList button').first.click();studio.locator('#plantFocus').click();studio.screenshot(path='/tmp/microcosm-studio-planting-mobile.png')
  print('PASS mobile planting, v5 migration, natural toggle, riverbank auto placement, real touch planting, editing, building by river, history and import/export',flush=True)
  # A genuine 13a draft retains plantings, features and saved designs.
  v6=json.loads(json.dumps(plant_export));v6['version']=6;v6.pop('surfaces')
  for building in v6['buildings']+v6['templates']: building.pop('foundation')
  studio.evaluate("d=>{localStorage.setItem('microcosm-studio-draft-v6',JSON.stringify(d));localStorage.removeItem('microcosm-studio-draft-v7')}",v6)
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='6 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==plant_export
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v6'))")==v6
  # A floating café with residential upper floor and a raised pavilion are ordinary editable designs.
  studio.locator('#addType').select_option('cafe');studio.locator('#addStyle').select_option('modernist')
  studio.locator('#addFoundation').select_option('floating');studio.locator('#waterAdd').click()
  assert studio.locator('#count').inner_text()=='7 / 96' and studio.locator('#foundation').input_value()=='floating'
  studio.locator('#addFloor').click();studio.locator('#volumeUse').select_option('apartment');studio.locator('#volumeForm button[type=submit]').click()
  assert studio.locator('#inspectorStatus').inner_text()=='Mixed use'
  studio.locator('#focusVolume').click()
  studio.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
  studio.screenshot(path='/tmp/microcosm-studio-floating-mobile.png')
  # Invalid ground conversion cannot change the design.
  studio.locator('#foundation').select_option('ground');studio.locator('#editForm button[type=submit]').click()
  assert 'river' in studio.locator('#status').inner_text()
  studio.locator('#foundation').select_option('piles');studio.locator('#rise').select_option('1.25');studio.locator('#editForm button[type=submit]').click()
  assert studio.locator('#foundation').input_value()=='piles'
  studio.locator('#undo').click();assert studio.locator('#foundation').input_value()=='floating'
  studio.locator('#templateName').fill('Floating cafe apartments');studio.locator('#saveTemplateForm button').click()
  assert studio.locator('#addFoundation').input_value()=='floating'
  studio.locator('#addType').select_option('water');studio.locator('#addFoundation').select_option('piles');studio.locator('#addRise').select_option('1')
  studio.locator('#waterAdd').click();assert studio.locator('#count').inner_text()=='8 / 96'
  studio.locator('#focusVolume').click();studio.screenshot(path='/tmp/microcosm-studio-piles-mobile.png')
  studio.locator('#surfacePanel summary').click();studio.locator('#surfaceType').select_option('deck');studio.locator('#surfaceByWater').click()
  assert studio.locator('#surfaceCount').inner_text()=='1 / 48'
  studio.locator('#surfaceNew').click();studio.locator('#surfaceType').select_option('paving');studio.locator('#surfaceMaterial').select_option('brick')
  studio.locator('#plan').click();studio.locator('#resetCamera').click()
  cell=studio.evaluate("""()=>{const d=JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'));for(let y=1;y<30;y++)for(let x=1;x<30;x++)try{MicroStudio.setSurface(d,{type:'paving',material:'brick',x,y,w:2,d:2});return [x,y];}catch(_){}throw Error('no paving location');}""")
  studio.locator('#surfaceOnMap').click();stage=studio.locator('#overlay');stage.scroll_into_view_if_needed();bounds=stage.bounding_box();n=880*.88/32
  stage.tap(position={'x':((1400-32*n)/2+(cell[0]+.5)*n)*bounds['width']/1400,'y':((880-32*n)/2+(cell[1]+.5)*n)*bounds['height']/880})
  assert studio.locator('#surfaceCount').inner_text()=='2 / 48'
  studio.locator('#undo').click();assert studio.locator('#surfaceCount').inner_text()=='1 / 48';studio.locator('#redo').click();assert studio.locator('#surfaceCount').inner_text()=='2 / 48'
  with studio.expect_download() as waterfront_download: studio.locator('#export').click()
  water_export=json.loads(Path(waterfront_download.value.path()).read_text())
  assert len(water_export['landscape']['plants'])==3 and len(water_export['surfaces'])==2
  assert water_export['buildings'][-2]['foundation']['type']=='floating' and water_export['buildings'][-2]['volumes'][0]['use']=='apartment'
  assert water_export['buildings'][-1]['foundation']=={'type':'piles','rise':1}
  studio.reload();studio.wait_for_function("document.getElementById('count').textContent==='8 / 96'")
  assert studio.evaluate("JSON.parse(localStorage.getItem('microcosm-studio-draft-v7'))")==water_export
  studio.locator('#file').set_input_files(str(waterfront_download.value.path()));studio.wait_for_function("document.getElementById('surfaceCount').textContent==='2 / 48'")
  assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
  print('PASS mobile v6 migration, floating and pile foundations, mixed use, protected placement, template foundation, deck and touch paving, history and round-trip',flush=True)
  studio.locator('#file').set_input_files(old_export);studio.wait_for_function("document.getElementById('count').textContent==='7 / 96'")
  print('PASS mobile modular volumes, roof attachment, precision editing, reusable designs, undo/redo, export and reload',flush=True)
  studio.screenshot(path='/tmp/microcosm-studio-mobile.png');studio.close();print('PASS mobile Studio: editable height/function, real plan touch placement, history, camera, export/import and local restore',flush=True)
  page.locator('#habFull').click();page.wait_for_function("document.getElementById('habitatStage').classList.contains('expanded')");page.set_viewport_size({'width':873,'height':393});page.wait_for_timeout(250);assert page.locator('#fullRun').is_visible();page.locator('#fullRun').click();page.wait_for_function("document.getElementById('fullRun').textContent==='Pause'");page.locator('#fullRun').click();page.wait_for_function("document.getElementById('fullRun').textContent==='Run'");page.locator('#fullFit').click();page.wait_for_timeout(300);assert page.locator('#exitHabFull').is_visible();page.locator('#exitHabFull').click();page.wait_for_function("!document.getElementById('habitatStage').classList.contains('expanded')");print('PASS fullscreen landscape controls and run/pause',flush=True)
  assert page.evaluate('''()=>{const c=document.createElement('canvas');c.width=200;c.height=100;c.style.cssText='width:100px;height:50px';document.body.append(c);let zoom=1,pan=[0,0],picks=0;MicroMobile.gestures(c,{zoom:f=>zoom*=f,pan:(x,y)=>{pan[0]+=x;pan[1]+=y}},()=>picks++);const e=(type,id,x,y)=>c.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',clientX:x,clientY:y}));e('pointerdown',1,10,10);e('pointerup',1,10,10);e('pointerdown',1,10,10);e('pointermove',1,30,15);e('pointerup',1,30,15);e('pointerdown',1,10,10);e('pointerdown',2,40,10);e('pointermove',2,55,10);e('pointerup',2,55,10);e('pointerup',1,10,10);e('pointerdown',3,10,10);e('pointercancel',3,10,10);c.remove();return picks===1&&zoom>1&&pan[0]>30;}''');print('PASS tap, drag, pinch, no false tap on pinch or cancel',flush=True)
  # Fullscreen test runs the simulation; reset before asserting initial stock.
  page.locator('#buildingMode').select_option('residential');page.locator('#buildingMode').select_option('science');page.locator('#settlementPanel summary').click();assert page.locator('[data-settlement="guests"]').inner_text()=='37';assert page.locator('[data-settlement="ram"]').inner_text()=='296 KiB';assert page.locator('[data-settlement="food"]').inner_text()=='16 / 16';assert page.locator('[data-settlement="ledger"]').inner_text()=='Balanced';assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');page.locator('#settlementPanel summary').click();page.locator('#sciencePanel summary').click();assert '0 observations' in page.locator('[data-science-summary]').inner_text();assert '65C02' in page.locator('[data-science-body]').inner_text();assert page.locator('[data-science-body] svg').is_visible();print('PASS scientific panel startup',flush=True)
  page.locator('#buildingMode').select_option('residential');page.locator('#buildingMode').select_option('energy');page.locator('#energyPanel summary').click();assert '32 / 128' in page.locator('[data-energy-body]').inner_text();assert page.locator('[data-energy-balance="ok"]').is_visible();assert '103 B ROM' in page.locator('[data-energy-body]').inner_text();page.locator('#solarMode').select_option('off');assert 'solar: off' in page.locator('[data-energy-body]').inner_text();page.locator('#solarMode').select_option('normal');print('PASS energy controller startup, solar mode and accounting',flush=True)
  page.locator('#buildingPanel summary').click();assert page.locator('[data-stock]').inner_text()=='16 / 192 portions';assert page.locator('[data-food-value="opening"]').inner_text()=='16';assert page.locator('[data-food-value="harvested"]').inner_text()=='0';assert page.locator('[data-food-value="available"]').inner_text()=='16';assert page.locator('[data-food-value="meals"]').inner_text()=='0';assert page.locator('[data-food-balance="ok"]').is_visible();assert page.locator('[data-bed-value="3"]').inner_text()=='75%';assert '263 B ROM' in page.locator('[data-cpu]').inner_text();page.locator('#residencePanel summary').click();assert '24' in page.locator('#residencePanel [data-rest-body]').inner_text();assert '12' in page.locator('#residencePanel [data-rest-body]').inner_text();assert '76 B ROM' in page.locator('#residencePanel [data-rest-body]').inner_text();page.locator('#buildingMode').select_option('off');assert not page.locator('#buildingPanel').is_visible();assert not page.locator('#residencePanel').is_visible();assert not page.locator('#energyPanel').is_visible();assert not page.locator('#settlementPanel').is_visible();page.locator('#buildingMode').select_option('on');assert page.locator('#buildingPanel').is_visible();assert page.locator('[data-stock]').inner_text()=='0 / 192 portions';assert '163 B ROM' in page.locator('[data-cpu]').inner_text();page.locator('#buildingMode').select_option('finite');assert page.locator('[data-stock]').inner_text()=='16 / 192 portions';print('PASS building controller panel and baseline restart control',flush=True)
  page.reload();page.wait_for_function("document.getElementById('n').textContent==='32'");assert page.locator('#graphicsQuality').input_value()=='low';context.set_offline(True);studio=context.new_page();studio.goto('http://127.0.0.1:8765/studio.html#expanded');studio.wait_for_function("document.getElementById('count').textContent==='7 / 96'");studio.close();print('PASS offline Studio shell and retained architectural draft',flush=True);plan=context.new_page();plan.goto('http://127.0.0.1:8765/world-plans.html');assert plan.locator('#size').inner_text()=='16 × 16';plan.close();page.reload();page.wait_for_function("document.getElementById('n').textContent==='32'");page.locator('#run').click();page.wait_for_function("+document.getElementById('ticks').textContent.replaceAll(',','')>0");start_ticks=page.evaluate("+document.getElementById('ticks').textContent.replaceAll(',','')");start_ms=page.evaluate('performance.now()');page.wait_for_timeout(5000);end_ticks=page.evaluate("+document.getElementById('ticks').textContent.replaceAll(',','')");end_ms=page.evaluate('performance.now()');assert end_ticks>start_ticks;print(f'MOBILE EMULATION SAMPLE: ticks/s={(end_ticks-start_ticks)*1000/(end_ms-start_ms):.2f}; '+page.locator('#habStats').inner_text(),flush=True);page.locator('#pause').click();print('PASS offline reload and live execution, saved quality preference',flush=True);assert not errors,errors
  desktop=b.new_page(viewport={'width':1440,'height':900});desktop.on('pageerror',lambda e:errors.append(str(e)));desktop.goto('http://127.0.0.1:8765/#expanded');desktop.wait_for_function("document.getElementById('habStats').textContent.includes('32 × 32 grid · 32 × 32 units')");assert desktop.evaluate('document.documentElement.scrollWidth<=innerWidth+1');desktop.locator('#habLight').select_option('day');desktop.locator('#habWeather').select_option('rain');desktop.locator('#run').click();desktop.wait_for_function("+document.getElementById('ticks').textContent.replaceAll(',','')>30");desktop.locator('#pause').click();desktop.locator('#habWeather').select_option('clear');desktop.screenshot(path='/tmp/microcosm-expanded-desktop.png');assert not errors,errors;print('PASS desktop expanded perspective and atmosphere',flush=True);desktop.close();b.close()
finally:server.terminate();server.wait()
