/* M0.10e.1 — read-only settlement overview. No inputs or decisions feed back into guests. */
(function(g){'use strict';
const sum=a=>a.reduce((n,v)=>n+v,0);
function inspect(app,building,food,residence,energy,science){
 if(!app?.residential||!building||!food||!residence||!energy)return null;
 const f=g.MicroFood.ledger(food,building,app),r=residence.summary(),e=energy.summary(),s=science?.summary(),w=app.summary();
 const engines=[app.engine,building.engine,residence.engine,energy.engine,...(science?[science.engine]:[])],metrics=engines.map(x=>x.metrics());
 const requested=sum(e.events.flatMap(x=>x.demand)),allocated=sum(e.events.flatMap(x=>x.allocation));
 return {population:app.people.length,urgent:f.urgent,stock:f.stock,available:f.available,meals:f.meals,harvested:f.harvested,denied:f.denied,foodBalanced:f.balanced,battery:e.battery,capacity:e.capacity,energyBalanced:e.balanced,hours:e.hours,windowHours:e.events.length,requested,allocated,unserved:requested-allocated,residenceCompleted:r.completed,bedsOccupied:sum(r.roles.map(x=>x.occupied)),bedsTotal:sum(r.roles.map(x=>x.capacity)),visits:w.visits,walks:w.walksCompleted,guests:sum(engines.map(x=>x.agents.length)),ram:sum(metrics.map(x=>x.ram)),cycles:sum(metrics.map(x=>x.cycles)),instructions:sum(metrics.map(x=>x.instructions)),faults:sum(metrics.map(x=>x.faults)),forecast:s?{scored:s.scored,trend:s.trendMAE,baseline:s.baselineMAE}:null};
}
const fmt=n=>n.toLocaleString('en-US'),pct=(a,b)=>b?Math.round(a/b*100)+'%':'—',mae=n=>n===null?'—':n.toFixed(1)+' pp';
function html(v){
 const row=(label,value,key)=>'<div class="buildingRow"><span>'+label+'</span><strong'+(key?' data-settlement="'+key+'"':'')+'>'+value+'</strong></div>';
 const card=(title,body)=>'<section class="buildingCard"><h2>'+title+'</h2>'+body+'</section>';
 return card('FOOD',row('Available / stored',fmt(v.available)+' / '+fmt(v.stock),'food')+row('Urgent hunger now',fmt(v.urgent)+' / '+fmt(v.population),'hunger')+row('Meals completed',fmt(v.meals))+row('Deferred requests',fmt(v.denied))+'<small>Request attempts, not unique inhabitants or missed meals.</small>')
 +card('ENERGY',row('Stored',fmt(v.battery)+' / '+fmt(v.capacity),'battery')+row('Demand unserved',pct(v.unserved,v.requested),'unserved')+row('Allocated / requested',fmt(v.allocated)+' / '+fmt(v.requested))+'<small>Latest '+v.windowHours+' of up to 24 hourly intervals.</small>')
 +card('RESIDENCES &amp; LIFE',row('Beds occupied',fmt(v.bedsOccupied)+' / '+fmt(v.bedsTotal),'beds')+row('Completed rests',fmt(v.residenceCompleted))+row('All completed activities',fmt(v.visits))+row('Scenic walks',fmt(v.walks)))
 +card('COMPUTATION',row('Guest processors',fmt(v.guests),'guests')+row('Private guest RAM',fmt(v.ram/1024)+' KiB','ram')+row('Guest cycles',fmt(v.cycles))+row('Guest instructions',fmt(v.instructions))+row('CPU faults',fmt(v.faults),'faults')+row('Food / energy ledgers',v.foodBalanced&&v.energyBalanced?'Balanced':'MISMATCH','ledger')+'<small>Includes inhabitants and separate building processors; excludes host memory.</small>')
 +(v.forecast?card('OBSERVATORY',row('Scored forecasts',fmt(v.forecast.scored))+row('Trend MAE',mae(v.forecast.trend))+row('Persistence MAE',mae(v.forecast.baseline))+'<small>One-hour cloud forecast error against later physical conditions.</small>'):'');
}
// The panel is derived presentation state, not part of a settlement checkpoint.
const panels=new WeakMap();
function refresh(panel,state){if(!state.value||!panel.open)return;const content=html(state.value);if(state.content!==content){panel.querySelector('[data-settlement-body]').innerHTML=content;state.content=content;}}
function render(panel,app,b,f,r,e,s){
 const v=inspect(app,b,f,r,e,s);panel.hidden=!v;
 let state=panels.get(panel);if(!state){state={value:null,content:null};panels.set(panel,state);panel.addEventListener('toggle',()=>refresh(panel,state));}
 state.value=v;if(!v)return;
 const node=panel.querySelector('[data-settlement-summary]'),summary=' · '+v.urgent+'/'+v.population+' urgent hunger · '+pct(v.unserved,v.requested)+' recent energy unserved';
 if(node.textContent!==summary)node.textContent=summary;
 refresh(panel,state);
}
g.MicroSettlement={inspect,html,render};if(typeof module!=='undefined')module.exports=g.MicroSettlement;
})(globalThis);
