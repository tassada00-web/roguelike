'use strict';
const assert=require('node:assert/strict');
const T=require('../tower.js');
function firstBattle(route,bless=[],curse=[]){
  const s=T.start();
  Object.assign(s,{route,bless,curse});
  T.makeMap(s);
  T.visit(s,0,s.map[0].find(n=>n.type==='battle').y);
  return s;
}
// Verify damage dealt, including the innate bonus with all slots empty.
const basic=firstBattle(0),hits=new Set();
while(basic.scene==='battle'&&basic.fight.t<100){
  for(const hit of T.tick(basic)){
    if(hit.kind!=='dmg'||!hit.src.startsWith('h'))continue;
    const h=Number(hit.src.slice(1));
    assert.equal(hit.icon,null);
    assert.equal(hit.amt,T.heroes[h].atk+1);
    hits.add(h);
  }
}
assert.equal(hits.size,T.heroes.length);
const ice=firstBattle(2,['ward','ward'],['debt','debt','debt']);
assert(ice.fight.members.every(m=>m.shield===12+2*17));
assert.equal(ice.fight.gold,0);
const moon=firstBattle(3,['speed','speed']);
assert(moon.fight.members.every((m,i)=>m.shield===0&&m.interval===Math.round(T.heroes[i].interval*.88*.82**2)));
const seed=T.start('child');
assert.deepEqual(seed.slots.map(r=>r.length),[10,10,10]);
T.equip(seed,0,0,9);
assert.equal(seed.slots[0][0],null);
assert.equal(seed.slots[0][9],0);
assert(!T.equip(seed,0,1,0));
assert(!T.buy(seed,1,0));
for(const h of [1,2]){
  assert(!T.buy(seed,h,9));
  seed.owned[h].push(9);
  assert(!T.equip(seed,9,h,9));
}
assert(T.buy(seed,1,12)&&!T.buy(seed,1,12));
assert(T.equip(seed,12,1,9));assert.equal(seed.slots[0][9],0);
for(const id of T.skills.keys()){
  const s=T.start('normal',id<38?T.defaultIds:[8,9,0]);
  const eligible=s.team.map((_,i)=>i).filter(i=>T.eligible(s,i,id));
  assert.equal(eligible.length,id===12?3:1);
  for(const h of s.team.keys()){
    assert.equal(T.availableSkills(s,h).includes(id),eligible.includes(h));
    if(!eligible.includes(h))assert(!T.buy(s,h,id));
  }
  T.offerReward(s,id);
  for(const h of s.team.keys())if(!eligible.includes(h))assert(!T.assignReward(s,h));
  assert(T.assignReward(s,eligible[0]));
}
const cases={child:[3,0],easy:[2,1],normal:[0,1],hard:[0,2],veryHard:[0,3]};
assert.deepEqual(Object.keys(T.difficulties),Object.keys(cases));
const results={},encountered=new Set();
let repeated=false;
// Reproducible paths with a planned run as well as randomized exploration.
let rng=754;
Math.random=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
for(const [difficulty,[extra,curses]] of Object.entries(cases)){
  let wins=0;
  for(let run=0;run<120;run++){
    const s=T.start(difficulty),planned=run%3===0;
    for(const [h,unit] of s.team.entries()){
      assert.equal(unit.atk,T.heroes[h].atk+1);
      assert.equal(s.owned[h].length,extra);
      assert.deepEqual(s.slots[h].filter(id=>id!==null),s.owned[h]);
      assert(s.owned[h].every(id=>T.canUse(h,id)));
    }
    function supply(){
      for(const [h,key] of [[2,'flurry'],[0,'wall'],[1,'grace']]){
        for(const id of T.paths[h][key].ids)T.buy(s,h,id);
        T.autoEquip(s,h);T.promote(s,h,key);
      }
    }
    if(planned)supply();
    s.scene='gate';
    let gates=0,last=null,previous=[];
    const stages=[];
    for(let n=0;n<150;n++){
      if(s.scene==='gate'){
        assert.equal(s.floor,++gates);assert.equal(s.route,null);assert.equal(s.path.length,0);
        assert.equal(s.routeOptions.length,2);assert.equal(new Set(s.routeOptions).size,2);
        assert(s.routeOptions.some(id=>!previous.includes(id)));
        previous=s.routeOptions.slice();
        if(s.routeOptions.includes(last))repeated=true;
        assert(!T.enterRoute(s,99));
        last=s.routeOptions[run%2];
        assert(T.enterRoute(s,last));encountered.add(last);
        assert.equal(s.ritual.stage,'entry');assert(!T.enterRoute(s,last));
      }else if(s.scene==='map'){
        const x=s.path.length,options=s.map[x].filter(node=>T.reachable(s,x,node.y));
        assert(options.length);
        const pick=planned?['event','shop','gift','rest','bless','battle','boss'].map(t=>options.find(o=>o.type===t)).find(Boolean):options[Math.floor(Math.random()*options.length)];
        T.visit(s,x,pick.y);
      }else if(s.scene==='battle'){
        while(s.scene==='battle'){T.tick(s);assert(s.fight.t<2000)}
      }else if(s.scene==='assign'){
        assert(T.assignReward(s,s.team.findIndex((_,h)=>T.canReceive(s,h,s.reward))));
      }else if(s.scene==='win')T.continueWin(s);
      else if(s.scene==='bless'){
        const floor=s.floor,stage=s.ritual.stage;
        stages.push(stage);
        assert.equal(stage,['entry','middle','boss'][(stages.length-1)%3]);
        assert.equal(s.path.length,{entry:0,middle:3,boss:6}[stage]);
        for(let i=0;i<=curses;i++){
          assert.equal(s.floor,floor);
          assert.equal(s.scene,i?'curse':'bless');
          assert.equal(s.ritual.chosen.length,Math.max(0,i-1));
          assert.equal(new Set(s.choices).size,3);
          assert(s.choices.every(k=>T.pools[s.scene].includes(k)&&!s.ritual.chosen.includes(k)));
          const order=['speed','power','ward','vitality','echo','dew','fog','debt','famine','blood','stone','rage'];
          T.choose(s,planned?order.find(k=>s.choices.includes(k)):s.choices[0]);
        }
        assert.equal(s.bless.length,stages.length);assert.equal(s.curse.length,stages.length*curses);
        assert(s.gold>=0&&s.team.every(h=>h.max>0&&h.hp>=0&&h.hp<=h.max));
        assert.equal(s.scene,stage==='boss'?(floor===4?'finish':'gate'):'map');
      }else if(s.scene==='event')T.incident(s,['ash','spikes','fairy'].includes(s.incident)?1:0);
      else if(s.scene==='shop'){if(planned)supply();s.scene='map'}
      else if(s.scene==='gift'){if(s.choices.length)T.offerReward(s,s.choices[0]);else s.scene='map'}
      else break;
    }
    assert(['lost','finish'].includes(s.scene));
    if(s.scene==='finish'){
      assert.deepEqual([s.floor,gates,s.stats.rooms,s.bless.length,s.curse.length],[5,4,24,12,curses*12]);
      wins++;
    }
  }
  assert(wins>0,difficulty);
  results[difficulty]={runs:120,wins,blessings:12,curses:curses*12};
}
assert(repeated);assert.equal(encountered.size,T.routes.length);
console.table(results);
