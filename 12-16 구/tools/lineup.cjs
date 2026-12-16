'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
  const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.resolve('거울의탑.html')).href);
  await p.addStyleTag({content:`
   #dust,#sky{display:none}#game{background:#0e1521}
   #hud{height:72px;padding:0 39px;gap:21px;background:#0b111b;box-shadow:none}
   #hud .brand{font-size:26px}#hud .brand svg{width:43px;height:48px}
   #hud .mode{font-size:20px;color:#e1d3b8}
   #hud small{margin-left:auto;color:#b6c1d2;font-size:16px}
   #stage{padding:22px 40px 26px;height:828px;display:grid;grid-template-columns:301px 1fr;gap:19px 32px}
   .base,.jobs article{position:relative;overflow:hidden;background:#070a12;box-shadow:inset 0 0 0 1px #83745d6b}
   .base:after,.jobs article:after{content:"";position:absolute;inset:0;border:1px solid #f9e2ae36}
   .base:after{border-color:#e7c589aa}
   .jobs{display:grid;position:relative;grid-template-columns:repeat(4,1fr);gap:14px}
   .jobs:before{content:"";position:absolute;height:6px;width:6px;background:#c2a26f;top:50%;left:-19px;transform:rotate(45deg)}
   .base .face,.jobs .face{position:absolute;inset:0}
   #stage h2{position:absolute;inset:auto 0 0;display:flex;align-items:baseline;gap:13px;padding:24px 16px 10px;font-size:23px;letter-spacing:-.5px;background:linear-gradient(transparent,#080c15cf 53%,#080c15);text-shadow:0 2px 4px #080c15}
   #stage h2 span{color:var(--hue,var(--gold));font:600 16px var(--sans);letter-spacing:0}
   #stage h2 span:last-child{margin-left:auto}
   #stage .base h2{font-size:25px}
  `});
  const pictures=await p.evaluate(async()=>{
   document.querySelector('#hud').innerHTML=`<div class="brand">${emblem}<b>거울의탑</b></div><span class="split"></span><span class="mode">기본 직업과 전직</span><small>장착한 스킬로 한 특성을 17점까지 올리면 해당 직업으로 전직할 수 있습니다.</small>`;
   scene.innerHTML=T.heroes.map((hero,i)=>`<article class="base">${face(i,'',null)}<h2>${hero.name}<span>${hero.role}</span></h2></article>
    <section class="jobs">${Object.entries(T.paths[i]).map(([key,job])=>`<article class="${job.tone}">${face(i,'',key)}<h2>${job.job}<span>${job.name}</span></h2></article>`).join('')}</section>`).join('');
   const portraits=[...scene.querySelectorAll('.face')],srcs=new Set();
   for(const el of portraits){
     const bg=getComputedStyle(el).backgroundImage;
     if(!bg.startsWith('url("data:image/webp;base64,'))throw Error('Missing portrait '+el.dataset.portrait);
     srcs.add(bg.slice(5,-2));
   }
   await Promise.all([...srcs].map(src=>{const img=new Image();img.src=src;return img.decode()}));
   await document.fonts.ready;
   return [portraits.length,srcs.size,[...scene.querySelectorAll('h2')].every(t=>t.scrollWidth===t.clientWidth&&t.getBoundingClientRect().bottom<=innerHeight)];
  });
  assert.deepEqual(pictures,[15,5,true]);assert.deepEqual(errors,[]);
  await p.screenshot({animations:'disabled',path:'기획서용 화면/17 기본 직업과 전직 일러스트.png'});
  console.log('All 15 portraits from 5 embedded illustrations verified offline');
 }finally{await browser.close()}
})();
