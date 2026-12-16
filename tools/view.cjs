const {chromium}=require('playwright');
const {pathToFileURL}=require('url');
const path=require('path');
(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true});
 try {
 const p=await b.newPage({viewport:{width:1600,height:900}});
 p.on('pageerror',e=>console.log('ERROR',e.message));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text())});
 await p.goto(pathToFileURL(path.resolve('index.html')).href);
 const click=async x=>{await p.locator('[data-do="'+x+'"]').click({timeout:2200});};
 const shoot=async n=>{await p.mouse.move(0,0);await p.waitForTimeout(390);await p.screenshot({path:'tools/'+n+'.jpg',quality:86});};
 await shoot('home');
 if(process.argv[2])for(const step of process.argv.slice(2)) {
 if(step.startsWith('@'))await shoot(step.slice(1));
 else if(step.startsWith('!'))await p.evaluate(step.slice(1));
 else await click(step);
 }
 } finally{await b.close()}
})();
