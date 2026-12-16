'use strict';
const assert=require('node:assert/strict');
const T=require('../tower.js'),C=require('../city.js');
let rand=64;
Math.random=()=>((rand=Math.imul(rand,1664525)+1013904223>>>0)/4294967296);
const kinds=list=>[...new Set(list.map(id=>T.people[id].kind))].sort();
function hire(s,id){
  s.scene='recruit';
  for(let n=0;n<80&&!s.city.board.includes(id);n++)C.rest(s);
  assert(C.hire(s,id,s.team.length));
}
function begin(s,quest){
  s.scene='talent';s.quest=quest;
  assert(C.chooseTalent(s,C.choices(s)[0]));
  const r=s.routeOptions[1];
  assert(C.launch(s,r));assert(!C.launch(s,r));
  assert.equal(s.route,quest===0?4:1);
}
function takeBlessing(s){
  assert.equal(s.scene,'bless');
  T.choose(s,s.choices[0]);
  while(s.scene==='curse')T.choose(s,s.choices[0]);
}
function battle(s){
  let ticks=0;
  while(s.scene==='battle'){T.tick(s);assert(++ticks<1500)}
}
for(const u of T.people){
  const s=C.start('normal',u.id);
  for(let day=1;day<25;day++){
    const old=s.city.board;
    assert.equal(new Set(old).size,4);
    assert.equal(s.city.day,day);
    assert(!old.includes(u.id));
    assert(C.rest(s));
    assert.notDeepEqual(kinds(old),kinds(s.city.board));
  }
}
{
  // Same identity, same loadout, regardless of the contract slot or board.
  let s=C.start('normal',6);
  s.scene='recruit';
  assert(!C.hire(s,s.city.board[0],0));assert(!C.hire(s,6,1));
  hire(s,0);hire(s,5);assert(!C.hire(s,0,2));
  assert.equal(s.gold,120);assert(C.ready(s));
  s.scene='prep';assert(T.buy(s,1,9));assert(T.equip(s,9,1,3));
  assert(!T.buy(s,0,9));assert(!T.eligible(s,0,9));
  s.scene='inn';assert(C.drink(s,0));assert(!C.drink(s,0));
  assert.deepEqual(s.team.map(m=>m.bondAtk),[1,1,0]);
  s.scene='city';assert(C.swap(s));assert.equal(s.slots[2][3],9);
  s.scene='recruit';assert(!C.dismiss(s,0));assert(C.dismiss(s,2));assert(C.rest(s));
  hire(s,0);assert.equal(s.slots[2][3],9);
  assert.equal(s.city.bonds[0],2);
  s.scene='inn';C.drink(s,0);assert(s.city.stories[0]);
  begin(s,0);takeBlessing(s);
  s.scene='lost';C.settle(s);C.settle(s);
  assert.equal(s.city.bonds[0],2);assert.equal(s.city.bonds[5],-2);
  s=C.returnHome(s);
  assert.equal(s.team[0].id,6);assert.equal(s.team.length,1);
  hire(s,5);hire(s,0);
  assert.equal(s.city.bonds[5],-2);assert(s.city.stories[0]);
  assert.deepEqual(s.team.map(m=>m.bondAtk),[-1,-2,1]);
  const hp=s.team[0].hp-30;s.team[0].hp=hp;
  s.scene='event';s.incident='rest';assert(C.party(s));assert(!C.party(s));
  assert.equal(s.team[0].hp,hp);assert.equal(s.city.bonds[5],0);assert.equal(s.team[1].bondAtk,0);
}
{
  let s=C.start('child',8);
  s.scene='market';assert(C.trade(s,0));assert(!C.trade(s,0));
  assert(C.trade(s,0,true));assert(!C.trade(s,0,true));
  assert(C.trade(s,1));assert(!C.trade(s,3));
  s.scene='training';assert.equal(C.points(s.city),1);
  assert(C.train(s,'choice',1));assert(!C.train(s,'luck',1));assert.equal(C.choices(s).length,4);
  assert(C.train(s,'choice',-1));assert(C.train(s,'luck',1));
  hire(s,9);hire(s,3);
  s.talentOrder=[0,1,2,3,4,5,6,7];
  const atk=s.team[0].atk,hp=s.team[0].max;
  begin(s,0);
  assert.equal(s.team[0].atk,atk+5);assert.equal(s.team[0].max,hp+28+16);
  assert.equal(s.team[1].atk,T.people[9].atk+1);
  takeBlessing(s);
  for(const type of ['event','gift','bless','rest','event','boss']){
    const x=s.path.length,options=s.map[x].filter(n=>T.reachable(s,x,n.y));
    T.visit(s,x,(options.find(n=>n.type===type)||options[0]).y);
    if(s.scene==='battle'){battle(s);assert.equal(s.scene,'win');T.continueWin(s)}
    if(s.scene==='assign')assert(T.assignReward(s,s.team.findIndex((_,h)=>T.canReceive(s,h,s.reward))));
    if(s.scene==='event')T.incident(s,s.incident==='rest'?0:1);
    if(s.scene==='gift'){T.offerReward(s,s.choices[0]);assert(T.assignReward(s,s.team.findIndex((_,h)=>T.canReceive(s,h,s.reward))))}
    if(s.scene==='bless')takeBlessing(s);
  }
  assert.equal(s.scene,'gate');assert.equal(C.quests[0].progress(s),3);
  assert.equal(s.stats.bosses,1);s.scene='retreat';
  const gold=s.gold;
  C.settle(s);C.settle(s);
  assert.equal(s.city.xp,3);assert.equal(s.gold,gold+60);
  s=C.returnHome(s);assert.deepEqual(s.city.traits,[1]);assert.equal(s.quest,null);
  s.scene='training';assert(C.train(s,'luck',-1));assert(C.train(s,'choice',1));
  assert(C.train(s,'choice',1));assert.equal(C.choices(s).length,5);
}
let parties=0;
for(const a of T.people)for(const b of T.people)for(const c of T.people){
  const ids=[a.id,b.id,c.id];
  if(new Set(ids).size<3)continue;
  const s=T.start('child',ids);s.route=parties%T.routes.length;
  for(const [i,h] of s.team.entries()){
    assert(s.owned[i].every(id=>T.canUse(h.kind,id)));
    assert.equal(T.eligible(s,i,9),h.kind===0);
    assert.equal(s.owned[i].length,3);
    assert.equal(T.pathsFor(s,i),T.paths[h.kind]);
  }
  T.makeMap(s);T.visit(s,0,s.map[0].find(n=>n.type==='battle').y);
  battle(s);
  assert(['win','lost'].includes(s.scene));
  assert(s.team.every(u=>Number.isFinite(u.hp)));
  parties++;
}
assert.equal(parties,720);
console.log('Verified 720 lineups, 240 board refreshes, rehires, purchases, bonds, camp parties, quests, rewards and level points.');
