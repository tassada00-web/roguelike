'use strict';
const assert=require('node:assert/strict');
const T=require('../tower.js');
const all=()=>T.skills.map((_,i)=>i);
function set(...rows){
  const s=T.start();
  for(let i=0;i<3;i++){
    s.slots[i].fill(null);s.owned[i]=all();
    (rows[i]||[]).forEach((id,k)=>assert(T.equip(s,id,i,k)));
  }
  return s;
}
function duel(s){
  for(let i=0;i<3;i++)if(!s.jobs[i]){
    const k=Object.keys(T.paths[i]).find(key=>T.canPromote(s,i,key));
    if(k)assert(T.promote(s,i,k));
  }
  s.route=1;T.makeMap(s);s.path=[0,0,0,0,1];T.visit(s,5,0);
  const b=s.fight,e=b.enemies[0];
  Object.assign(e,{x:595,y:332,hp:10000,max:10000,due:9999});
  return b;
}
function until(s,t){
  const events=[];
  while(s.fight.t<t){assert.equal(s.scene,'battle');events.push(...T.tick(s))}
  return events;
}
const jobs=new Set();
for(const [i,tree] of T.paths.entries()){
  const allIds=Object.values(tree).flatMap(p=>p.ids).sort((a,b)=>a-b);
  assert.deepEqual(allIds,all());
  for(const [key,p] of Object.entries(tree)){
    jobs.add(p.job);
    // Every path can be demonstrated on the starting budget without random rewards.
    const s=T.start(),ownedBefore=JSON.stringify(s.owned.filter((_,idx)=>idx!==i));
    const options=p.ids.slice().sort((a,b)=>Number(s.owned[i].includes(b))-Number(s.owned[i].includes(a))||T.price(s,i,a)-T.price(s,i,b));
    assert(!T.promote(s,i,key));
    for(const id of options){
      if(T.canPromote(s,i,key))break;
      if(s.slots[i].includes(id))continue;
      if(!s.owned[i].includes(id))assert(T.buy(s,i,id),p.job);
      assert(T.equip(s,id,i,s.slots[i].indexOf(null)));
    }
    assert.equal(s.jobs[i],null);assert(T.promote(s,i,key));
    assert.equal(s.jobs[i],key);
    assert(!T.promote(s,i,key));
    assert.deepEqual(Object.values(p.secondary).flatMap(x=>x.ids).sort((a,b)=>a-b),all());
    const stats=T.heroTraits(s,i);assert.equal(Object.keys(stats).length,3);
    for(const [stat,spec] of Object.entries(p.secondary)){
      const master=T.start(); master.owned[i]=all();
      master.slots[i].fill(null);p.ids.forEach((id,k)=>T.equip(master,id,i,k));
      assert(T.promote(master,i,key));
      master.slots[i].forEach((_,k)=>T.unequip(master,i,k));
      assert.equal(T.levelsFor(master,i)[key],3);
      assert.equal(T.levelsFor(master,i)[stat],0);
      spec.ids.forEach((id,k)=>T.equip(master,id,i,k));
      assert.equal(T.levelsFor(master,i)[stat],spec.values[2]);
      assert.equal(master.team[i].role,p.job);
      assert.equal(Object.keys(tree).some(k=>T.canPromote(master,i,k)),false);
    }
    assert.equal(s.team[i].role,p.job);
    assert.equal(s.jobs.filter(Boolean).length,1);
    assert.equal(JSON.stringify(s.owned.filter((_,idx)=>idx!==i)),ownedBefore);
    const b=duel(s);
    assert.equal(b.members[i].job,key);
    assert(!T.promote(s,i,key));
    until(s,60);
  }
}
assert.equal(jobs.size,12);
for(const [ids,points,level] of [[[],0,0],[[0],5,1],[[0,10],10,1],[[0,3],11,2],[[0,3,10],16,2],[[0,3,9],17,2],[[0,3,9,10],17,2]]){
  const s=set(ids,[2,5],[3,10]),row=T.heroTraits(s,0).blade;
  assert.deepEqual([row.points,row.level],[points,level]);
  assert.deepEqual(s.jobs.slice(1),[null,null]);
}
{
  const s=set([0,3,9,1,4,7],[6,12,13,2,5,8],[3,8,10]);
  assert.deepEqual(s.jobs,[null,null,null]);
  assert.equal(T.heroTraits(s,0).wall.level,2);
  assert(T.promote(s,0,'wall'));assert(T.promote(s,1,'element'));assert(T.promote(s,2,'flurry'));
  assert(!T.promote(s,0,'blade'));assert(!T.promote(s,1,'frost'));
  assert.deepEqual(s.jobs,['wall','element','flurry']);
  T.unequip(s,0,4);T.unequip(s,0,5);assert.equal(s.jobs[0],'wall');
  assert.equal(s.team[0].role,'철벽 기사');
  T.autoEquip(s,0);assert(!T.promote(s,0,'blade'));
  assert.deepEqual(s.jobs,['wall','element','flurry']);
  assert.deepEqual(T.start().jobs,[null,null,null]);
}
{
  const s=set([0,3,9],[2,5,8],[3,8,10]),b=duel(s);
  const hits=until(s,35).filter(e=>e.kind==='dmg');
  assert.equal(hits.filter(e=>e.src==='h0'&&e.icon===null).length,5);
  const spear=hits.find(e=>e.icon===2);
  assert(hits.some(e=>e.icon==='element'&&e.amt===Math.round(spear.amt*.95)));
  assert.equal(hits.filter(e=>e.src==='h2'&&e.icon===null).length+b.shots.filter(p=>p.i===2&&p.icon===null).length,2*b.members[2].attacks);
}
{
  const s=set([1,4,7],[6,12,13],[1,4,7]),b=duel(s),e=b.enemies[0];
  assert.equal(b.members[1].shield,10);b.members[1].shield=0;Object.assign(e,{x:210,y:310,atk:20,due:1});
  const hit=T.tick(s).filter(a=>a.kind==='enemy');
  assert.equal(hit.length,2);assert.equal(hit[0].dst,'h0');assert.equal(hit[0].amt,0);assert.equal(hit[1].amt,10);
  const events=until(s,30);
  assert(events.some(e=>e.icon==='forest'&&e.kind==='shield'));
  assert.equal(e.frozenUntil,47);assert(e.due>=47);
}
{
  const s=set([2,5,6],[1,4,7],[0,5,14]),b=duel(s);
  s.team.forEach(h=>h.hp=5);b.members[1].cooldowns.fill(null);
  const events=until(s,30);
  assert.equal(events.filter(e=>e.icon==='grace').length,3);
  assert(events.some(e=>e.icon==='rune'&&e.amt===34));
  assert.equal(b.members[2].range,462*1.2);
  assert(events.some(e=>e.src==='h2'&&e.icon===null&&e.amt===21));
}
{
  const s=set([12,13,14],[3,9,10],[6,9,12]),b=duel(s);
  s.team[0].hp=30;b.enemies[0].hp=4800;
  const events=until(s,24);
  assert(events.some(e=>e.kind==='heal'&&e.icon==='fury'));
  assert(events.some(e=>e.kind==='dmg'&&e.icon==='bolt'));
  assert(events.some(e=>e.src==='h2'&&e.icon===null&&e.amt===20));
}
{
  const s=set([0,1,2,3,4,5,6,7,8,9],[0],[0]);const b=duel(s);
  assert.equal(s.slots[0].length,10);assert.equal(T.equip(s,10,0,10),false);
  assert(until(s,85).some(a=>a.src==='h0'&&a.icon===9));
  assert.equal(b.members[0].cooldowns.length,10);
  assert.equal(s.slots[1][0],0);assert.equal(s.slots[2][0],0);
}
{
  const s=T.start();const old=s.owned.map(b=>b.slice());
  T.offerReward(s,6);assert(!T.assignReward(s,1));assert(T.assignReward(s,0));
  assert.deepEqual(s.owned[0],[...old[0],6]);assert.deepEqual(s.owned.slice(1),old.slice(1));
  assert(T.stored(s,0).includes(6));assert(!s.slots[0].includes(6));
  const snapshot=JSON.stringify(s.slots.slice(1));T.autoEquip(s,0);
  assert.equal(snapshot,JSON.stringify(s.slots.slice(1)));
  s.incident='fairy';T.incident(s,0);assert.equal(s.scene,'assign');
  assert(T.assignReward(s,s.owned.findIndex(bag=>!bag.includes(s.reward))));
}
console.log('All 12 job paths and signatures, thresholds, 36 secondary traits, promotion lock and individual inventories verified.');
