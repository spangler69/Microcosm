/* Microcosm mobile presentation — M0.9.5a-mobile.1 */
(function(g){'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function gestures(canvas,view,pick){
 const points=new Map();let moved=false,start=null;
 const pair=()=>{const [a,b]=[...points.values()];return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};};
 const coords=e=>({x:e.clientX,y:e.clientY});
 const move=(dx,dy)=>{const r=canvas.getBoundingClientRect();if(r.width&&r.height)view.pan(dx*canvas.width/r.width,dy*canvas.height/r.height);};
 canvas.addEventListener('wheel',e=>{e.preventDefault();view.zoom(Math.exp(-e.deltaY*.001));},{passive:false});
 canvas.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;const p=coords(e);if(!points.size){moved=false;start=p;}else moved=true;points.set(e.pointerId,p);try{canvas.setPointerCapture(e.pointerId);}catch(_){};});
 canvas.addEventListener('pointermove',e=>{if(!points.has(e.pointerId))return;const old=points.get(e.pointerId),p=coords(e);if(points.size===2){const a=pair();points.set(e.pointerId,p);const b=pair();if(a.d>4&&b.d>4)view.zoom(clamp(b.d/a.d,.7,1.4));move(b.x-a.x,b.y-a.y);moved=true;}else if(points.size===1){if(moved||Math.hypot(p.x-start.x,p.y-start.y)>5){move(p.x-old.x,p.y-old.y);moved=true;}points.set(e.pointerId,p);}else{points.set(e.pointerId,p);moved=true;}});
 function end(e,cancel){if(!points.has(e.pointerId))return;const tap=!cancel&&!moved&&points.size===1;points.delete(e.pointerId);if(tap){const r=canvas.getBoundingClientRect();if(r.width&&r.height)pick((e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height);}if(!points.size){start=null;moved=false;}else moved=true;}
 canvas.addEventListener('pointerup',e=>end(e,false));canvas.addEventListener('pointercancel',e=>end(e,true));canvas.addEventListener('lostpointercapture',e=>end(e,true));
}
function setup(){const $=id=>document.getElementById(id),q=$('graphicsQuality'),coarse=matchMedia('(pointer: coarse)').matches;let saved;try{saved=localStorage.getItem('microcosm.quality');}catch(_){};q.value=['full','balanced','low'].includes(saved)?saved:coarse?'balanced':'full';q.onchange=()=>{try{localStorage.setItem('microcosm.quality',q.value);}catch(_){};};
 const more=$('habMore'),controls=$('habitatPanel');more.onclick=()=>{const open=controls.classList.toggle('showMobileControls');more.setAttribute('aria-expanded',String(open));more.textContent=open?'Less':'Options';};
 const system=$('mobileSystem');system.onclick=()=>{const open=document.body.classList.toggle('showMobileSystem');system.setAttribute('aria-expanded',String(open));};const stage=$('habitatStage');$('fullRun').onclick=()=>{($('run').disabled?$('pause'):$('run')).click();};$('fullSound').onclick=()=>$('ambientToggle').click();$('fullFit').onclick=()=>$('cameraReset').click();
 const sync=()=>{if(stage.classList.contains('expanded')){$('fullRun').textContent=$('run').disabled?'Pause':'Run';$('fullSound').textContent=$('ambientToggle').textContent;}};new MutationObserver(sync).observe($('run'),{attributes:true,attributeFilter:['disabled']});new MutationObserver(sync).observe($('ambientToggle'),{childList:true,subtree:true});new MutationObserver(sync).observe(stage,{attributes:true,attributeFilter:['class']});
 let installEvent=null;const install=$('installApp'),status=$('installStatus');g.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;install.hidden=false;});g.addEventListener('appinstalled',()=>{install.hidden=true;installEvent=null;status.textContent='Installed';});install.onclick=async()=>{if(!installEvent)return;const e=installEvent;installEvent=null;install.hidden=true;try{await e.prompt();await e.userChoice;}catch(_){};};
 if('serviceWorker' in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{status.textContent='Offline ready';}).catch(()=>{status.textContent='Online only';});}
 return {quality:()=>q.value,interval:()=>q.value==='low'?1000/24:q.value==='balanced'?1000/30:0};
}
g.MicroMobile={gestures,setup};})(globalThis);
