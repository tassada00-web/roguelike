'use strict';
const assert=require('node:assert/strict');
const T=require('../tower.js');
function fight(route=0,floor=1,boss=false,active=[0,1,2]){
  const s=T.start();s.floor=floor;s.route=route;
  s.team.forEach((h,i)=>{if(!active.includes(i))h.hp=0});
  T.makeMap(s);
  if(boss){s.path=[0,0,0,0,1];T.visit(s,5,0)}
  else T.visit(s,0,s.map[0].findIndex(n=>n.type==='battle'));
  return s;
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
{
  const s=fight(),b=s.fight;
  const positions=b.members.map(u=>({...u}));
  const health=b.enemies.map(e=>e.hp);
  for(let n=0;n<8;n++){
    assert.equal(T.tick(s).length,0);
    assert.deepEqual(b.enemies.map(e=>e.hp),health);
  }
  assert.equal(b.enemies[1].target,2);
  assert(b.members.every((u,i)=>u.x>positions[i].x&&u.y!==positions[i].y));
  assert(b.members[0].due<=b.t&&b.members[0].attacks===0);
  let flight,landed=false;
  while(s.scene==='battle'&&b.t<180){
    const events=T.tick(s);
    for(const e of events){
      if(e.kind==='dmg'&&!e.ranged){
        const source=b.members[+e.src[1]],dest=b.enemies[+e.dst[1]];
        assert(dist(source,dest)<=source.range+dest.radius);
      }
      if(e.kind==='enemy'){
        const source=b.enemies[+e.src[1]],dest=b.members[+e.dst[1]];
        assert(dist(source,dest)<=source.range+dest.radius);
      }
      if(flight&&e.kind==='dmg'&&e.ranged&&e.src==='h'+flight.i&&e.icon===flight.icon&&b.t===flight.end)landed=true;
    }
    if(!flight&&b.shots.length){
      flight={...b.shots[0]};assert(flight.end>flight.start);
      assert(events.some(e=>e.kind==='cast'&&e.src==='h'+flight.i));
    }
  }
  assert(landed);assert.equal(s.scene,'win');
}
for(const frozen of [true,false]){
  const s=fight(1,1,true),b=s.fight,boss=b.enemies[0];
  while(!boss.cast&&b.t<60)T.tick(s);
  assert(boss.cast);
  const zone={...boss.cast};
  if(frozen)b.members[0].pace=0;
  let events;
  while(b.t<zone.end)events=T.tick(s);
  assert(events.some(e=>e.kind==='wave'));
  assert.deepEqual(events.filter(e=>e.icon==='wave').map(e=>e.dst),frozen?['h0']:[]);
  assert.equal(dist(zone,b.members[0])<=zone.radius,frozen);
}
for(const route of T.routes.keys())for(const floor of [1,4])for(const boss of [true,false]){
  for(const lineup of [[0,1,2],[0],[1],[2],[1,2]]){
    const s=fight(route,floor,boss,lineup),b=s.fight;
    while(s.scene==='battle'){
      T.tick(s);assert(b.t<1200,JSON.stringify([route,floor,boss,lineup]));
      for(const u of [...b.members,...b.enemies]){
        assert(u.x>=74+u.radius&&u.x<=1526-u.radius);
        assert(u.y>=125+u.radius&&u.y<=586-u.radius);
      }
    }
    assert(['win','lost'].includes(s.scene));
  }
}
console.log('Range, pursuit, flight time, wave hit and dodge, bounds and 100 squad encounters verified.');
