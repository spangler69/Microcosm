'use strict';
const assert=require('node:assert/strict'),F=require('../docs/food.js');
const b={summary:()=>({openingStock:16,harvested:0,stock:11})},f={summary:()=>({available:8,reserved:3,requests:12,grants:9,denied:3,expired:1,collected:5,inTransit:1,received:4,eating:2,meals:2}),input:id=>id===0?0:1};
const app={engine:{agents:[{id:0,instructions:1,ram:{36:0,32:225}},{id:1,instructions:1,ram:{36:0,32:100}}]}};
const v=F.ledger(f,b,app);assert.equal(v.balanced,true);assert.equal(v.seeking,1);assert.equal(F.ledger(f,b,{engine:{agents:[{id:0,instructions:0,ram:{36:0,32:0}}]}}).seeking,0);assert.equal(v.urgent,1);assert.match(F.dashboard(v),/16 opening \+ 0 harvested = 11 stored \+ 5 collected/);assert.equal(F.ledger(f,{summary:()=>({...b.summary(),stock:12})},app).balanced,false);console.log('PASS food ledger conservation, current demand and opening pantry attribution');
