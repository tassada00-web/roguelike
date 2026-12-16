const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const path=require('path');
(async()=>{
const channel=process.argv[2]||'chrome';
const b=await chromium.launch({channel,headless:true});
try {
const p=await b.newPage({viewport:{width:1366,height:768},offline:true});
const errors=[];p.on("pageerror",e=>errors.push(e.message));
await p.goto(require('url').pathToFileURL(path.resolve('거울의탑.html')).href);
const click=async k=>p.locator('[data-do="'+k+'"]').first().click({timeout:2500});
await click('hero:0');await click('store');await click('buy:8');await click('bag');await click('roster');await click('depart');await click('route:1');
await p.locator('.node.ready.battle').click({timeout:2000});
await click('pause');
await p.evaluate(()=>{s.team.forEach(h=>h.hp=1);s.fight.members.forEach(m=>{m.shield=0;m.cooldowns.fill(null);m.due=9999});s.fight.enemies.forEach(e=>e.atk=999);});
await click('pause');
await click('speed');await click('speed');await p.locator('.summarycard').waitFor({timeout:11000});
assert.equal(await p.evaluate(()=>s.scene),'lost');
await click('restart');
assert.equal(await p.evaluate(()=>s.scene),'prep');
assert.deepEqual(errors,[]);
console.log(channel,'1366 x 768, offline, battle loss and reset verified');
}finally{await b.close()}
})()
