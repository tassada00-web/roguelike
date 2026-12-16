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
      #dust,#sky{display:none}#game{background:#0c1220}
      #hud{height:72px;padding:0 39px;gap:21px;background:#0b111b;box-shadow:none}
      #hud .brand{font-size:26px}#hud .brand svg{width:43px;height:48px}
      #hud .mode{font-size:20px;color:#e1d3b8}
      #hud small{margin-left:auto;color:#bdcce1;font-size:16px}
      #stage{padding:22px 40px 26px;height:828px;display:grid;grid-template-columns:301px 1fr;gap:19px 32px}
      #stage article{position:relative;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;border:1px solid #cfdef129;background:radial-gradient(ellipse 85% 95% at 50% 42%,#344359 0%,#192435 58%,#101826 98%)}
      #stage .base{border-color:#e7c589af;background:radial-gradient(ellipse 85% 95% at 50% 42%,#584a43 0%,#2d2b2d 58%,#141925 98%)}
      .jobs{display:grid;position:relative;grid-template-columns:repeat(4,1fr);gap:14px}
      .jobs:before{content:"";position:absolute;height:6px;width:6px;background:#c2a26f;top:50%;left:-19px;transform:rotate(45deg)}
      #stage canvas{width:192px;height:192px;position:absolute;top:2px;filter:drop-shadow(1px 4px 5px #0007)}
      #stage h2{width:100%;display:flex;align-items:baseline;justify-content:space-between;padding:9px 18px 10px;border-top:1px solid #c0d8f526;font-size:22px;letter-spacing:-.5px;background:#080e19ba}
      #stage h2 span{color:var(--hue,var(--gold));font:600 16px var(--sans);letter-spacing:0}
    `});
    const totals=await p.evaluate(async()=>{
      const sheets=[...document.querySelectorAll('img[id^="sd"]')];
      await Promise.all(sheets.map(img=>img.decode()));
      document.querySelector('#hud').innerHTML=`<div class="brand">${emblem}<b>거울의탑</b></div><span class="split"></span><span class="mode">전투 캐릭터</span><small>기본 직업 3종　·　전직 12종</small>`;
      const cell=(h,key)=>{
        const j=key&&T.paths[h][key],hero=T.heroes[h];
        return `<article class="${j?j.tone:'base'}"><canvas width="400" height="400" data-hero="${h}" data-key="${key||''}"></canvas><h2>${j?j.job:hero.name}<span>${j?j.name:hero.role}</span></h2></article>`;
      };
      scene.innerHTML=T.heroes.map((hero,h)=>cell(h,null)+'<section class="jobs">'+Object.keys(T.paths[h]).map(key=>cell(h,key)).join('')+'</section>').join('');
      const fingerprints=new Set();
      for(const canvas of scene.querySelectorAll('canvas')){
        const c=canvas.getContext('2d'),h=+canvas.dataset.hero,job=canvas.dataset.key||null;
        c.imageSmoothingQuality='high';c.translate(200,200);
        renderJobUnit(c,h,job,400);
        const pixels=c.getImageData(0,0,400,400).data;
        let area=0,sum=0;
        for(let i=0;i<pixels.length;i+=4){
          if(pixels[i+3]<80)continue;
          const x=i/4%400,y=Math.floor(i/1600);
          if(x<2||y<2||x>397||y>397)throw Error('Sprite outside bounds '+h+' '+job);
          area++;sum+=pixels[i]+pixels[i+1]*2+pixels[i+2]*3;
        }
        if(area<30000)throw Error('Empty sprite '+h+' '+job);
        fingerprints.add(sum);
      }
      await document.fonts.ready;
      return [sheets.length,fingerprints.size,[...scene.querySelectorAll('h2')].every(t=>t.scrollWidth===t.clientWidth&&t.getBoundingClientRect().bottom<=innerHeight)];
    });
    assert.deepEqual(totals,[5,15,true]);assert.deepEqual(errors,[]);
    await p.screenshot({animations:'disabled',path:'기획서용 화면/18 전투 캐릭터 15종.png'});
    console.log('Verified 15 distinct SD battle characters on 5 sheets');
  }finally{await browser.close()}
})();
