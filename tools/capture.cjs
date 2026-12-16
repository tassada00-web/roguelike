(async()=>{
const {chromium}=require('playwright'),sharp=require('sharp'),path=require('path'),{pathToFileURL}=require('url');
const browser=await chromium.launch({channel:'chrome'});
try{
 const p=await browser.newPage({viewport:{width:1920,height:1080},offline:true});
 await p.addInitScript(()=>{let seed=3;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)});
 await p.addInitScript(()=>{
   const raf=window.requestAnimationFrame.bind(window), start=Element.prototype.animate;
   let handler, animations=new Set();
   window.requestAnimationFrame=fn=>fn.name==='loop'?(handler=fn,0):raf(fn);
   Element.prototype.animate=function(...args){
     const a=start.apply(this,args);
     if(window.recording){a.pause();a.currentTime=0;animations.add(a)}
     return a;
   };
   window.step=()=>{
     for(const a of animations){
       a.currentTime+=50;
       if(a.currentTime>=a.effect.getTiming().duration){a.finish();animations.delete(a)}
     }
     handler(previous+50);
   };
 });
 const click=async k=>{await p.locator(`[data-do="${k}"]`).first().click();await p.mouse.move(0,0)};
 const visit=async names=>{const k=await p.evaluate(names=>{
    const col=s.map[s.path.length].filter(a=>T.reachable(s,a.x,a.y));
    const nd=names.map(t=>col.find(n=>n.type===t)).find(Boolean)||col[0];
    return 'go:'+nd.x+':'+nd.y;
 },names);await click(k)};
 const url=pathToFileURL(path.resolve('거울의탑.html')).href;
 await p.goto(url);
 for(let i=0;i<12;i++){
  if(i){await click('reset');await click('restart')}
  await click('hero:0');await click('select:9');await click('job:blade');await click('confirmJob');
  await click('hero:1');await click('select:8');await click('job:element');await click('confirmJob');
  await click('unequip:1:3');await click('unequip:1:2');
  await click('hero:2');await click('select:8');await click('job:flurry');await click('confirmJob');await click('unequip:2:3');
  await click('roster');await click('depart');await click('route:1');await visit(['event']);
  if(await p.evaluate(()=>['spikes','ash'].includes(s.incident)))break;
 }
 await p.waitForTimeout(470);
 console.log(await p.evaluate(()=>s.incident));
 if(await p.evaluate(()=>['spikes','ash'].includes(s.incident)))await p.screenshot({path:'기획서용 화면/05 함정 사건.png'});
 await click('act:1');
 await visit(['shop','gift']);if(await p.evaluate(()=>s.scene==='gift'))await click('takegold');else await click('depart');
 await visit(['bless']);await p.locator('.offer').first().click();await p.mouse.move(0,0);
 await p.waitForTimeout(2200);await p.screenshot({path:'기획서용 화면/12 경로 탐험.png'});
 await visit(['rest']);await click('act:0');
 await visit(['shop','event']);if(await p.evaluate(()=>s.scene==='event'))await click('act:1');else await click('depart');
 const width=960,height=540;
 await p.setViewportSize({width,height});await p.waitForTimeout(2100);await visit(['boss']);
 await p.addStyleTag({content:'* {transition:none!important} #dust {display:none}'});
 await p.waitForTimeout(380);
 await p.evaluate(()=>window.recording=true);
 const frames=[];
 for(let i=0;i<220;i++){
  await p.evaluate(()=>window.step());
  frames.push(await p.screenshot({type:'jpeg',quality:94}));
  if(await p.locator('[data-do="continue"]').count())break;
 }
 console.log(frames.length);
 const pixels=[];
 for(const f of frames)pixels.push(await sharp(f).removeAlpha().raw().toBuffer());
 const delay=frames.map((_,i)=>i===frames.length-1?1250:50);
 const out='기획서용 화면/14 자동 전투 시연.gif';
 await sharp(Buffer.concat(pixels),{raw:{width,height:height*pixels.length,pageHeight:height,channels:3}}).gif({effort:2,loop:0,delay,dither:.36,interFrameMaxError:7,interPaletteMaxError:10}).toFile(out);
 const m=await sharp(out,{animated:true}).metadata();
 console.log(m.pages,m.pageHeight,m.delay.reduce((x,y)=>x+y,0));
}finally{await browser.close()}
})()
