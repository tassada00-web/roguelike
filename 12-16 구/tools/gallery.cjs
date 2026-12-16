'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try{
    const p=await b.newPage({viewport:{width:1920,height:1080},offline:true});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve('거울의탑.html')).href);
    await p.addStyleTag({content:`
      .gallery{padding:26px 48px 0}
      .gallery-title{display:flex;align-items:center;gap:20px;margin-bottom:20px}
      .gallery-title span{color:#c8d4e4;letter-spacing:1px}
      .gallery-title b{font:600 21px Georgia;color:#e2c994}
      .folio{display:grid;grid-template-columns:repeat(4,1fr);gap:20px}
      .folio>article{background:#0b1221f5;border:1px solid #a78f68;position:relative;height:656px}
      .folio .face{height:414px;width:100%;position:relative}
      .folio .face:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 52%,#09121f42 69%,#0b1221)}
      .folio .job-model{width:154px;height:154px;position:absolute;right:3px;top:274px;filter:drop-shadow(1px 4px 6px #000c)}
      .folio .pathname{display:flex;align-items:center;gap:6px;position:absolute;top:372px;left:22px;color:var(--hue);font-size:18px;text-shadow:0 1px 4px #000}
      .folio h2{font-size:32px;line-height:1.3;color:#ffe5b1;margin:8px 22px 12px}
      .folio p{font-size:18px;line-height:1.55;color:#e4e8ef;margin:0 22px;height:69px}
      .folio footer{border-top:1px solid #af9b713d;margin:0 20px;padding-top:13px;color:var(--sub);font-size:16.5px}
      .folio footer b{display:block;margin-bottom:5px;font-size:15px;color:#beac8b}
      .folio footer span{color:#dfebfa;font-weight:600;white-space:nowrap;letter-spacing:-.7px}
      .folio footer i{padding:0 8px;color:#857151}
      #dust{display:none}
      .gallery .corners{z-index:8}
    `});
    const drawings=new Set();
    for(let i=0;i<3;i++){
      const name=await p.evaluate(i=>{
        const hero=T.heroes[i];
        document.querySelector('#hud').innerHTML=`<div class="brand">${emblem}<b>거울의탑</b></div><span class="split"></span><span class="mode">${icon('Crown',21)} 직업 도감</span>`;
        scene.innerHTML=`<div class="gallery"><div class="gallery-title"><h1>${hero.name}</h1><span>${hero.role}의 전직 경로</span><span class="rule"></span><b>0${i+1} / 03</b></div>
          <div class="folio">${Object.entries(T.paths[i]).map(([key,job])=>`<article class="${job.tone}">
            ${frame}${face(i,'',key)}${model(i,key)}
            <span class="pathname">${icon(job.icon,19)} ${job.name} 17점</span>
            <h2>${job.job}</h2><p>${job.steps[2]}</p>
            <footer><b>2차 특성</b><span>${Object.values(job.secondary).map(t=>t.name).join('<i>·</i>')}</span></footer>
          </article>`).join('')}</div></div>`;
        paintModels(scene);
        return hero.name;
      },i);
      await p.waitForTimeout(440);
      const slices=await p.evaluate(()=>[...document.querySelectorAll('canvas')].map(c=>{
        const a=c.getContext('2d').getImageData(0,0,320,320).data;
        return a.reduce((sum,x)=>sum+x,0);
      }));
      for(const n of slices){assert(n>100000);drawings.add(n)}
      assert(await p.locator('.folio footer span').evaluateAll(nodes=>nodes.every(el=>el.getBoundingClientRect().right<el.closest('article').getBoundingClientRect().right-5)));
      await p.screenshot({path:`기획서용 화면/16 ${name} 전직 도감.png`});
    }
    assert.equal(drawings.size,12);
    assert.deepEqual(errors,[]);
    console.log('12 unique advanced battle sprites rendered in three galleries.');
  }finally{await b.close()}
})();
