'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');

(async()=>{
  const browser=await chromium.launch(process.env.CHROMIUM_PATH?
    {executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'});
  try{
    const p=await browser.newPage({viewport:{width:1366,height:768},offline:true});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    p.setDefaultTimeout(4500);
    // A stable offline origin allows a real reload with the same local storage.
    const bundle=fs.readFileSync('거울의탑.html');
    await p.route('https://game.test/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:bundle}));
    await p.addInitScript(()=>{let seed=282;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)});
    await p.goto('https://game.test/');
    const button=key=>p.locator('[data-do="'+key+'"]').first();
    const click=async(...keys)=>{for(const key of keys)await button(key).click()};
    const visit=async name=>click('visit:city','visit:'+name);
    await click('difficulty:child','pick:9','confirmMain','visit:recruit');
    assert.equal(await p.locator('.candidate').count(),4);
    const [a,b]=await p.evaluate(()=>s.city.board);
    await click('hire:'+a,'hire:'+b,'swap');
    await visit('training');await click('train:choice:1');
    await visit('market');await click('purchase:0');
    await visit('inn');await click('drink:'+b);
    assert(await button('drink:'+b).isDisabled());
    await click('visit:city','tomorrow','visit:inn','drink:'+b,'story');
    assert(await p.evaluate(()=>document.querySelector('blockquote').innerText.includes(s.team[1].story)));
    await click('visit:city','hero:0','preview:mend');
    assert.equal(await p.locator('.job-model').count(),1);
    await click('close','roster','visit:quests','quest:0','visit:city');
    await p.reload();await click('resume');
    assert.deepEqual(await p.evaluate(()=>[s.team.map(m=>m.id),s.city.bonds[s.team[1].id],s.quest,s.city.traits]),
      [[9,b,a],4,0,[0]]);
    await click('visit:talent');
    assert.equal(await p.locator('.talent').count(),4);
    await p.locator('.talent').first().click();await click('route:4');
    await p.locator('.offer').first().click();
    await p.locator('.node.battle.ready').first().click();
    await click('pause');await p.reload();await click('resume');
    assert.equal(await p.evaluate(()=>s.scene),'battle');
    await click('reset','retreat');
    assert.deepEqual(await p.evaluate(()=>[s.report.delta,s.city.bonds[s.team[1].id]]),[-1,3]);
    await p.reload();await click('resume','returnHome');
    assert.deepEqual(await p.evaluate(id=>[s.team[0].id,s.team.length,s.city.day,s.city.bonds[id]],b),[9,1,3,3]);
    await click('reset','restart','difficulty:normal','pick:0','confirmMain');
    assert(await button('replace').isVisible());
    await click('close','pickBack','resume');
    assert.equal(await p.evaluate(()=>s.city.main),9);
    assert.deepEqual(errors,[]);
    console.log('Town facilities, story, talent selection, quest, battle reload and single settlement verified.');
  }finally{await browser.close()}
})();
