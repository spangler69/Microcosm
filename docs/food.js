/* M0.10b — physical service boundary between separate CPU fabrics.
 * Decisions: guest requests/collects/acknowledges; greenhouse guest grants, releases, deducts.
 * Host validates presence, authenticates source, routes command/response and manages lease time.
 */
(function(g){'use strict';
const COURT=220,LEASE=2400; // 120 physical simulation seconds at 20 Hz
function create(building,count){
 if(!building.summary().service||!Number.isInteger(count)||count<1||count>256)throw Error('food service configuration');
 const states=new Uint8Array(count),expires=new Float64Array(count);let pending=[],events=[],requests=0,denied=0,grants=0,expired=0,received=0,meals=0,tick=0;
 const log=(id,kind)=>{events.push({tick,id,kind});if(events.length>18)events.shift();};
 function input(id){return states[id];}
 function action(a,p,d,t){const id=a.id;if(id<0||id>=count||!Number.isInteger(t)||t!==tick+1||pending.some(q=>q.id===id))throw Error('invalid or duplicate food action');
  if(d===8){if(a.ram[0x24]!==0||a.ram[0x3a]!==0||p.walkTo!==null||states[id]!==0)throw Error('invalid reservation request');}
  else if(d===9||d===10||d===11){if(p.pos!==COURT||p.walkTo!==null||states[id]!==d-8)throw Error('food action without presence or entitlement');if(d!==11&&(a.ram[0x24]!==0||a.ram[0x3a]!==0))throw Error('invalid food intention');if(d===10&&a.ram[0x72]!==1)throw Error('missing guest meal acknowledgement');if(d===11&&a.ram[0x72]!==0)throw Error('meal completion not retired');}
  else throw Error('unknown food action');pending.push({id,d});
 }
 function check(){const s=building.summary(),reserved=states.filter(v=>v===1).length,transit=states.filter(v=>v===2).length,eating=states.filter(v=>v===3).length;if(s.reserved!==reserved||s.collected!==received+transit||received!==meals+eating||s.harvested+s.openingStock!==s.stock+s.collected||reserved>s.stock)throw Error('food conservation mismatch');for(let i=0;i<count;i++)if(building.cpu.ram[0x200+i]!==+(states[i]===1))throw Error('reservation ledger mismatch');}
 function flush(t,h){if(t!==tick+1)throw Error('food clock mismatch');tick=t;
  // Collection at the deadline wins; otherwise release expired leases before considering new demand.
  const collecting=new Set(pending.filter(q=>q.d===9).map(q=>q.id));for(let i=0;i<count;i++)if(states[i]===1&&expires[i]<=t&&!collecting.has(i)){if(building.exchange(3,i,h)!==3)throw Error('lease release refused');states[i]=0;expires[i]=0;expired++;log(i,'expired');}
  // Rotate tie order by tick; never allocate a portion in the host.
  pending.sort((a,b)=>((a.id-t%count+count)%count)-((b.id-t%count+count)%count));
  for(const {id,d} of pending){if(d===8){requests++;if(building.exchange(1,id,h)===1){states[id]=1;expires[id]=t+LEASE;grants++;log(id,'reserved');}else{denied++;log(id,'deferred · no free stock');}}
   else if(d===9){if(building.exchange(2,id,h)!==2)throw Error('reserved collection refused');states[id]=2;expires[id]=0;log(id,'collected');}
   else if(d===10){states[id]=3;received++;log(id,'meal acknowledged');}
   else {states[id]=0;meals++;log(id,'meal completed');}}
  pending=[]; // Cheap invariants on every step; full reservation audit on service/snapshot.
  const s=building.summary();if(s.harvested+s.openingStock!==s.stock+s.collected)throw Error('food inventory imbalance');
  if(collecting.size||events.at(-1)?.tick===t)check();
 }
 function summary(){const b=building.summary();return {tick,requests,denied,grants,expired,received,meals,reserved:b.reserved,available:b.available,collected:b.collected,inTransit:states.filter(v=>v===2).length,eating:states.filter(v=>v===3).length,events:events.map(e=>({...e}))};}
 function snapshot(){if(pending.length)throw Error('snapshot between service commits');check();return {version:1,count,tick,states:Array.from(states),expires:Array.from(expires),requests,denied,grants,expired,received,meals,events:events.map(e=>({...e}))};}
 function restore(s){if(s?.version!==1||s.count!==count||s.states?.length!==count||s.expires?.length!==count||s.states.some(v=>![0,1,2,3].includes(v))||s.expires.some((v,i)=>!Number.isSafeInteger(v)||(s.states[i]===1?v<=s.tick:v!==0))||['tick','requests','denied','grants','expired','received','meals'].some(k=>!Number.isSafeInteger(s[k])||s[k]<0)||s.requests!==s.grants+s.denied||s.grants!==s.expired+building.summary().reserved+building.summary().collected||!Array.isArray(s.events)||s.events.length>18)throw Error('invalid food service snapshot');states.set(s.states);expires.set(s.expires);({tick,requests,denied,grants,expired,received,meals}=s);events=s.events.map(e=>({...e}));pending=[];check();}
 const describe=id=>['No food entitlement','Portion reserved · travel to greenhouse','Portion collected · awaiting acknowledgement','Eating a collected portion'][states[id]];
 return {input,action,flush,summary,snapshot,restore,describe,check};
}
function render(panel,food,building){const status=panel.querySelector('[data-food-status]'),events=panel.querySelector('[data-food-events]');if(!food){status.textContent=building?'Production only · legacy activities':'Food economy off';events.textContent='—';return;}const s=food.summary();status.textContent=`${building.summary().openingStock} opening portions · ${s.available} available · ${s.reserved} reserved · ${s.collected} collected · ${s.meals} meals completed · ${s.denied} deferred · ${s.expired} expired`;events.textContent=s.events.length?s.events.slice().reverse().map(e=>`Tick ${e.tick} · CPU ${e.id} · ${e.kind}`).join('\n'):'No food exchanges yet.';}
g.MicroFood={create,render,COURT,LEASE};if(typeof module!=='undefined')module.exports=g.MicroFood;
})(globalThis);
