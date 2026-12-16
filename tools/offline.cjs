const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('path');
(async()=>{
const party=require('./party.cjs');
const channel=process.argv[2]||'chrome';
const b=await chromium.launch({channel,headless:true});
try {
const p=await b.newPage({viewport:{width:1366,height:768},offline:true});
const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.goto(require('url').pathToFileURL(path.resolve('거울의탑.html')).href);
const click=async k=>p.locator('[data-do="'+k+'"]').first().click({timeout:2500});
await party.recruitParty(p,'normal');await click('hero:0');await click('store');await click('next');await click('buy:9');await click('bag');await click('roster');await party.depart(p);await click('route:1');
for (const scene of ['bless','curse']){
  assert.equal(await p.evaluate(()=>s.scene),scene);
  await p.locator('.offer').first().click();
}
await p.locator('.node.ready.battle').click({timeout:2000});
await click('pause');
await p.evaluate(()=>{s.team.forEach(h=>h.hp=1);s.fight.members.forEach(m=>{m.shield=0;m.cooldowns.fill(null);m.due=9999});s.fight.enemies.forEach(e=>e.atk=999);});
await click('pause');
await click('speed');await click('speed');await p.locator('.summarycard').waitFor({timeout:11000});
assert.equal(await p.evaluate(()=>s.scene),'lost');
await click('returnHome');
assert.equal(await p.evaluate(()=>s.scene),'city');
await click('reset');await click('restart');
assert.equal(await p.evaluate(()=>s.scene),'difficulty');
assert.deepEqual(errors,[]);
console.log(channel,'1366 x 768, offline, battle loss and reset verified');
}finally{await b.close()}
})()
