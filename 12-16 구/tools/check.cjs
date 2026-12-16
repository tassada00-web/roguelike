const assert=require('node:assert/strict');
const T=require('../tower.js');
const seed=T.start();
assert.deepEqual(seed.slots.map(r=>r.length),[10,10,10]);
assert.deepEqual(seed.slots.map(r=>r.filter(id=>id!==null).length),[3,3,3]);
T.equip(seed,0,0,9);
assert.equal(seed.slots[0][0],null);
assert.equal(seed.slots[0][9],0);
assert(!T.equip(seed,0,1,0));
assert(T.buy(seed,1,0)&&!T.buy(seed,1,0));
assert(T.equip(seed,0,1,9));assert.equal(seed.slots[0][9],0);
const results={};
for(const kind of ['start','auto','shop']){
 for(const route of [0,1]){
  let wins=0,time=0,finhp=0;
  const count=180;
  for(let run=0;run<count;run++){
   const s=T.start();s.route=route;
   if(kind!=='start')s.team.forEach((u,h)=>T.autoEquip(s,h));
   if(kind==='shop'){T.buy(s,0,7);T.equip(s,7,0,8);T.buy(s,0,10);T.equip(s,10,0,9)}
   T.makeMap(s);
   for(let n=0;n<100;n++){
    if(s.scene==='map'){
     const x=s.path.length, options=s.map[x].filter(node=>T.reachable(s,x,node.y));
     assert(options.length);
     const pick=options[Math.floor(Math.random()*options.length)];
     T.visit(s,x,pick.y);
    }else if(s.scene==='battle'){
     while(s.scene==='battle'){T.tick(s);assert(s.fight.t<1200)}
     time+=s.fight.t/10;
    }else if(s.scene==='assign')T.assignReward(s,s.owned.findIndex(b=>!b.includes(s.reward)));else if(s.scene==='win')T.continueWin(s);
    else if(['bless','curse'].includes(s.scene))T.choose(s,s.choices[0]);
    else if(s.scene==='event')T.incident(s,s.incident==='ash'&&s.gold<18?1:0);
    else if(['gift','shop'].includes(s.scene))s.scene='map';
    else break;
   }
   assert(['lost','finish'].includes(s.scene));
   if(s.scene==='finish'){
     assert.equal(s.floor,5);assert(s.bless.length===4&&s.curse.length===4&&s.stats.rooms===24);
     wins++;finhp+=s.team.reduce((a,h)=>a+h.hp,0);
   }
  }
  results[kind+route]={wins,avgSec:Math.round(time/count),avgHP:wins?Math.round(finhp/wins):null};
 }
}
console.table(results);
