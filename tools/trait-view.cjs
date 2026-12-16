(async()=>{
const party=require('./party.cjs');
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
const b=await chromium.launch({headless:true,channel:'chrome'});
try{
  const p=await b.newPage({viewport:{width:1920,height:1080},offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('거울의탑.html')).href);
  const button=k=>p.locator(`[data-do="${k}"]`).first();
  const click=async k=>{await button(k).click({timeout:2500});await p.mouse.move(0,0)};
  const row=h=>p.evaluate(i=>JSON.stringify({bag:s.owned[i],slots:s.slots[i]}),h);
  async function check(key,points,level){
    const box=p.locator(`[data-trait="${key}"]`);
    assert.equal(await box.getAttribute('data-points'),String(points));
    assert.equal(await box.locator('.tier.earned').count(),level);
  }
  await party.recruitParty(p,'child');
  // Exercise a full bag and two available promotions after collecting drops.
  await p.evaluate(()=>{s.owned[0].push(17,18,19,16);s.owned[1].push(8)});
  await click('hero:0');
  const mage=await row(1),archer=await row(2);
  assert.equal(await p.locator('.slots .slot').count(),10);
  assert.equal(await p.locator('.storage>*').count(),10);
  await check('blade',11,2);
  await button('select:17').dragTo(button('slot:0:9'));await check('blade',17,2);
  await click('hero:1');await check('element',11,2);await check('frost',0,0);
  await click('hero:2');await check('flurry',11,2);
  await click('hero:0');await check('blade',17,2);
  await button('slot:0:9').dragTo(p.locator('.storage'));await check('blade',11,2);
  await click('store');await click('buy:20');await click('buy:21');await click('buy:22');await click('bag');await click('auto');
  assert.equal(await p.locator('.slots .filled').count(),10);
  assert.equal(await row(1),mage);assert.equal(await row(2),archer);
  await p.waitForTimeout(2090);await p.screenshot({path:'기획서용 화면/01 카일 장착 슬롯 10칸.png'});
  await check('blade',17,2);await check('rune',17,2);
  await click('job:rune');
  assert.equal(await p.locator('[role=alertdialog]').count(),1);
  assert((await p.locator('#job-warning').textContent()).includes('변경하거나 되돌릴 수 없습니다'));
  assert.equal(await p.evaluate(()=>s.jobs[0]),null);
  await p.keyboard.press('Escape');assert.equal(await p.evaluate(()=>s.jobs[0]),null);
  await click('job:blade');await click('close');assert.equal(await p.evaluate(()=>s.jobs[0]),null);
  await click('job:rune');await click('confirmJob');
  assert.equal(await p.evaluate(()=>s.team[0].role),'마검사');
  assert.equal(await p.locator('.job-change').count(),0);
  assert.equal(await p.locator('.masteries .traitbox').count(),3);
  await check('burst',17,3);
  await button('unequip:0:9').hover();
  assert.equal(await p.evaluate(()=>s.team[0].role),'마검사');
  await click('unequip:0:9');await check('burst',11,2);
  await click('unequip:0:3');assert.equal(await p.evaluate(()=>s.team[0].role),'마검사');
  await click('roster');await party.depart(p);await click('route:0');await p.locator('.offer').first().click();
  await click('traits');await check('burst',11,2);await click('inspect:1');await check('element',11,2);await click('close');
  await click('manage:1');await click('select:8');await click('job:element');await click('confirmJob');await check('repeat',17,3);
  await click('roster');await click('depart');
  await p.locator('.ready.battle').click();await click('traits');await click('inspect:1');await check('repeat',17,3);
  const tick=await p.evaluate(()=>s.fight.t);await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>s.fight.t),tick);
  await click('close');await party.returnToTitle(p);
  await party.recruitParty(p,'child');await click('hero:0');await click('store');
  await click('buy:9');await click('bag');await click('select:9');await click('store');
  assert((await button('buy:14').textContent()).includes('50'));
  await click('hero:1');assert.equal(await button('buy:9').count(),0);
  assert((await button('buy:8').textContent()).includes('65'));
  await click('help');assert(await p.locator('.dialog').evaluate(el=>el.getBoundingClientRect().top>=0));
  await click('close');await click('roster');await party.depart(p);await click('route:0');await p.locator('.offer').first().click();
  const first=await p.evaluate(()=>s.map[0].find(n=>n.links.includes(s.map[1].find(a=>a.type==='gift').y)));
  await click('go:0:'+first.y);
  if(first.type==='battle'){
    await click('speed');await click('speed');
    await button('continue').waitFor({timeout:11000});await click('continue');
  }else await click('act:1');
  await p.locator('.node.ready.gift').click();await p.mouse.move(0,0);
  await p.waitForTimeout(2150);await p.screenshot({path:'기획서용 화면/06 스킬 획득.png'});
  assert.deepEqual(errors,[]);
  console.log('Hero view, slots 1-10, storage, click/drag, promotion, warning, cancellation and permanent job lock, fixed prices, map edits and combat verified.');
}finally{await b.close()}
})()
