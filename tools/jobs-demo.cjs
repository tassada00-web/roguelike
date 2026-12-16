'use strict';
const {chromium}=require('playwright'),sharp=require('sharp'),path=require('path'),{pathToFileURL}=require('url');
const assert=require('node:assert/strict');
(async()=>{
const party=require('./party.cjs');
 const browser=await chromium.launch({channel:'chrome'});
 try{
   const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   const button=k=>p.locator(`[data-do="${k}"]`).first();
   const move=()=>p.mouse.move(0,0);
   async function click(k){await button(k).click({timeout:3000});await move()}
   await p.goto(pathToFileURL(path.resolve('거울의탑.html')).href);
   const frames=[],delay=[];
   const width=1152,height=648;
   async function frame(ms,png){
     const shot=await p.screenshot(png?{path:`기획서용 화면/${png}.png`}:{type:'jpeg',quality:97});
     frames.push(await sharp(shot).resize(width,height).removeAlpha().raw().toBuffer());delay.push(ms);
   }
   async function focus(k){
     await button(k).hover();
     await p.waitForTimeout(170);
     await frame(660);
   }
   await party.recruitParty(p,'child');
   // Demo with the necessary class-specific drops already in each bag.
   await p.evaluate(()=>{s.owned[0].push(17);s.owned[1].push(6,24,13,8);s.owned[2].push(29)});
   await click('hero:0');await click('select:17');await click('job:blade');await click('confirmJob');
   await click('hero:1');await click('select:6');await click('select:24');await p.waitForTimeout(520);
   await frame(920);
   await focus('select:13');await click('select:13');
   await p.waitForTimeout(550);await frame(850);
   await click('select:8');await p.waitForTimeout(620);await frame(1210,'01 전직 선택');
   assert.deepEqual(await p.evaluate(()=>s.jobs),['blade',null,null]);
   await focus('job:frost');await click('job:frost');await p.waitForTimeout(310);
   await frame(2130,'01 세레나 전직 확인');
   await focus('confirmJob');await click('confirmJob');await p.waitForTimeout(710);
   await frame(1590,'01 세레나 서리 여왕 전직');
   await click('unequip:1:5');await p.waitForTimeout(650);await frame(1320);
   assert.deepEqual(await p.evaluate(()=>s.jobs),['blade','frost',null]);
   await click('hero:2');await click('select:29');await click('job:flurry');await p.waitForTimeout(280);await frame(900);
   await click('confirmJob');await p.waitForTimeout(750);await frame(1080,'01 린 폭풍 궁수 전직');
   await click('roster');await p.waitForTimeout(490);await frame(1850,'01 전직 후 원정대');
   assert.deepEqual(await p.evaluate(()=>s.jobs),['blade','frost','flurry']);
   assert.deepEqual(errors,[]);
   await sharp(Buffer.concat(frames),{raw:{width,height:height*frames.length,pageHeight:height,channels:3}})
     .gif({effort:4,loop:0,delay,dither:.42,interFrameMaxError:5}).toFile('기획서용 화면/15 직업 전직 시연.gif');
   console.log('Jobs verified, frames',frames.length,delay.reduce((a,b)=>a+b,0));
 }finally{await browser.close()}
})();
