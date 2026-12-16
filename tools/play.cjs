(async()=>{
const party=require('./party.cjs');
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),{pathToFileURL}=require('node:url');
const b=await chromium.launch({headless:true,channel:'chrome'});
const url=pathToFileURL(path.resolve('거울의탑.html')).href;
const errors=[];
const p=await b.newPage({viewport:{width:1920,height:1080},offline:true});
p.on('pageerror',e=>errors.push(e.message));
p.setDefaultTimeout(5500);
const val=fn=>p.evaluate(fn);
const click=async k=>{await p.locator(`[data-do="${k}"]`).first().click();await p.mouse.move(0,0)};
async function shot(name){
  await p.mouse.move(0,0);
  await p.waitForTimeout(610);
  if(await p.locator('#toast.on').count())await p.waitForTimeout(1930);
  await p.screenshot({path:`기획서용 화면/${name}.png`});
  console.log(name);
}
async function room(type){
  const pick=await p.evaluate(types=>{
    const avail=s.map[s.path.length].filter(a=>T.reachable(s,a.x,a.y));
    const sel=types.map(type=>avail.find(e=>e.type===type)).find(Boolean)||avail[0];
    return {key:`go:${sel.x}:${sel.y}`,count:avail.length};
  },type);
  assert.equal(await p.locator('.node:enabled').count(),pick.count);
  await click(pick.key);
}
async function enter(id){
  await click('route:'+id);
  for(const type of ['bless','curse']){
    assert.equal(await val(()=>s.scene),type);
    await p.locator('.offer').first().click();
  }
}
async function run(){
  await p.addInitScript(()=>{let seed=312;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)});
  await p.goto(url);
  await party.recruitParty(p,'easy');await shot('01 원정대 편성');
  await click('hero:0');await shot('01 카일 개인 설정');
  await click('store');await shot('02 스킬 상점');
  await click('buy:15');await click('buy:17');await click('bag');
  await p.locator('[data-do="select:15"]').dragTo(p.locator('[data-do="slot:0:3"]'));
  assert.equal(await val(()=>s.slots[0][3]),15);
  await click('slot:0:9');await click('select:17');
  assert.equal(await val(()=>s.slots[0][9]),17);
  await click('job:blade');await shot('01 카일 전직 확인');await click('confirmJob');await shot('01 카일 검성 전직');
  await click('hero:1');await shot('01 세레나 개인 설정');
  await click('hero:2');await click('store');await click('buy:29');assert.equal(await val(()=>s.gold),0);
  await click('bag');await click('select:29');await click('job:flurry');await click('confirmJob');
  await click('roster');await party.depart(p);await shot('03 통로 선택');
  await enter(0);await shot('04 탐험 지도');
  await click('manage');await click('depart');
  const seen=new Set();
  for(let turn=0;turn<96;turn++){
    const {scene,floor,len,choices}=await val(()=>({scene:s.scene,floor:s.floor,len:s.path.length,choices:s.choices}));
    if(scene==='gate')await enter(await val(()=>s.routeOptions[0]));
    else if(scene==='map'){
      const desired=[floor===1||floor===3?['event']:['battle'],['gift','shop'],['bless'],['rest'],['event','shop'],['boss']][len];
      await room(desired);
    }else if(scene==='event'){
      const inc=await val(()=>s.incident);
      if(inc==='rest'&&!seen.has('camp')){await shot('08 야영지');seen.add('camp')}
      else if(['ash','spikes'].includes(inc)&&!seen.has('trap')){await shot('05 함정 사건');seen.add('trap')}
      else if(['fairy','spring'].includes(inc)&&!seen.has('good')){await shot('05 행운 사건');seen.add('good')}
      await click('act:'+(['spikes','ash'].includes(inc)?1:0));
    }else if(scene==='assign'){if(!seen.has('assign')){await shot('06 스킬 받을 캐릭터 선택');seen.add('assign')} await p.locator('[data-do^="assign:"]:enabled').first().click()}else if(scene==='shop')await click('depart');
    else if(scene==='gift'){
      if(!seen.has('gift')){await shot('06 스킬 획득');seen.add('gift')}
      if(choices.length)await click('claim:'+choices[0]);else await click('takegold');
    }else if(scene==='battle'){
      const boss=await val(()=>s.fight.type==='boss');
      if(!seen.has('fight')&&boss){
        await click('pause');const time=await val(()=>s.fight.t);await p.waitForTimeout(220);assert.equal(await val(()=>s.fight.t),time);
        while(await val(()=>speed!==1))await click('speed');
        await p.keyboard.press('Space');await p.evaluate(()=>document.activeElement.blur());
        await p.waitForFunction(()=>s.fight.t>=16);
        await p.screenshot({path:'기획서용 화면/09 수문장 자동 전투.png'});seen.add('fight');
        await p.waitForFunction(()=>s.fight.enemies[0].cast?.end-s.fight.t<=2,null,{timeout:11000});
        await p.screenshot({path:'기획서용 화면/09 수문장 광역기 예고.png'});
      }
      if(await val(()=>speed===1)){await click('speed');await click('speed')}
      await p.waitForFunction(()=>s.scene!=='battle',null,{timeout:18000});
      const result=await val(()=>s.scene);
      if(result==='lost')throw Error('lost floor '+floor);
      await p.locator('[data-do="continue"]').waitFor();
      if(!seen.has('win')){await shot('10 전투 결과');seen.add('win')}
      await click('continue');
    }else if(scene==='bless'||scene==='curse'){
      if(floor===1&&len===3)await shot(scene==='bless'?'07 축복 선택':'11 저주 선택');
      const key=['power','echo','ward','dew','vitality','speed','debt','blood','famine','fog','rage','stone'].find(k=>choices.includes(k));
      await click('claim:'+key);
    }else if(scene==='finish'){
      await shot('13 5층 체크포인트');break;
    }else throw Error(scene);
  }
  const end=await val(()=>[s.scene,s.floor,s.stats.rooms,s.bless.length,s.curse.length]);
  assert.deepEqual(end,['finish',5,24,12,12]);
  console.log(end,await val(()=>s.stats),seen);
  const jobs=await val(()=>s.jobs);assert.deepEqual(jobs,['blade',null,'flurry']);await p.reload();await click('record');assert.equal(await val(()=>s.floor),5);assert.deepEqual(await val(()=>s.jobs),jobs);
  await click('leaveRecord');await party.recruitParty(p,'easy');await party.depart(p);await enter(1);
  await room(['battle']);await p.waitForFunction(()=>s.fight.t>=17);
  await p.screenshot({path:'기획서용 화면/09 잿불의 성채 전투.png'});
  await party.returnToTitle(p);assert.equal(await val(()=>s.floor),1);
  await party.recruitParty(p,'easy');await party.depart(p);await enter(0);await room(['battle']);
  await p.waitForFunction(()=>s.fight.t>=12);
  await p.screenshot({path:'기획서용 화면/09 녹음의 회랑 전투.png'});
  await party.returnToTitle(p);
  await p.setViewportSize({width:1280,height:720});await click('help');await click('close');
  await party.recruitParty(p,'easy');await party.depart(p);await enter(1);await room(['battle']);
  await click('speed');await click('speed');await click('continue');
  assert.equal(await val(()=>s.scene),'map');
  assert.deepEqual(errors,[]);
  console.log('Offline game and checkpoint verified');
}
try{await run()}catch(e){console.error(e,errors);await p.screenshot({path:'tools/failure.jpg'});process.exitCode=1}finally{await b.close()}
})()
