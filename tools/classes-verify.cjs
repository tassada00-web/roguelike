'use strict';
const {chromium}=require('playwright'),{pathToFileURL}=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  try{
    const p=await b.newPage({viewport:{width:1366,height:768},offline:true});
    const errors=[];p.on('pageerror',err=>errors.push(err.message));
    await p.goto(pathToFileURL(path.resolve('거울의탑.html')).href);
    const result=await p.evaluate(()=>{
      const seen=new Set(),painted=new Set(),fail=[];
      function hit(key){
        const el=document.querySelector(`[data-do="${key}"]`);
        if(!el||el.disabled)throw Error(key);
        el.click();
      }
      const base=()=>{s=T.start();s.owned=s.team.map((_,h)=>T.availableSkills(s,h));editing=null;draw()};
      // Expect the exact same sheet and source rectangle in the preview and the live arena.
      const previews=new Map(),paint=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        if(img.id?.startsWith('sd')){
          const rect=[img.id,...args.slice(0,4)].join('/');
          if(this.canvas.classList.contains('job-model'))previews.set(this.canvas.dataset.job,rect);
          if(this.canvas.id==='board')painted.add(rect);
        }
        return paint.call(this,img,...args);
      };
      const sheets=['base','dawn','ice','star','dusk'];
      for(let group=-1;group<4;group++){
        base();
        if(group>=0)for(let h=0;h<3;h++){
          const key=Object.keys(T.paths[h])[group],job=T.paths[h][key];
          hit('hero:'+h);hit('preview:'+key);
          if(document.querySelector('[data-do="confirmJob"]'))fail.push(key+' early');
          hit('close');
          for(const id of job.ids)if(!s.slots[h].includes(id)){if(!document.querySelector('[data-do="select:'+id+'"]'))hit('next');hit('select:'+id)}
          hit('job:'+key);
          if(!document.querySelector('#job-warning')||s.jobs[h])fail.push(key+' warning');
          const preview=document.querySelector('.job-art .face');
          const bg=getComputedStyle(preview).backgroundImage;
          hit('confirmJob');
          const title=document.querySelector('.hero-tabs .on .face');
          if(bg!==getComputedStyle(title).backgroundImage||title.dataset.portrait!==key)fail.push(key+' portrait');
          if(!document.querySelector('.masteries')||document.querySelector('.job-change'))fail.push(key+' panel');
          for(let i=0;i<10;i++)if(s.slots[h][i]!==null)hit(`unequip:${h}:${i}`);
          if(s.jobs[h]!==key||s.team[h].role!==job.job)fail.push(key+' lock');
          hit('auto');
          for(const el of document.querySelectorAll('.tile .tag-score,.tile-body b')){
            const box=el.getBoundingClientRect(),container=el.closest('.tile').getBoundingClientRect();
            if(box.right>container.right+1)fail.push(key+' '+el.innerText+' tile overflow');
          }
          for(const el of document.querySelectorAll('.mastery .tier,.spec-preview>div')){
            if(el.scrollWidth>el.clientWidth+1)fail.push(key+' '+el.innerText+' overflow');
          }
          seen.add(key);
        }
        if(group>=0)hit('roster');
        hit('depart');hit('route:1');
        while(['bless','curse'].includes(s.scene))hit('claim:'+s.choices[0]);
        document.querySelector('.node.battle.ready').click();
        for(let step=0;step<5;step++){updateBattle(T.tick(s));arenaView.draw(1)}
        for(const a of arenaView.actors.filter(a=>a.hero)){
          if(a.body.job!==s.jobs[a.i])fail.push(a.id+' arena');
          const sheet=sheets[group+1],frame=heroFrames[sheet][a.i];
          const rect=['sd'+sheet+'-art',...frame].join('/');
          if(!painted.has(rect))fail.push(a.id+' sprite '+sheet);
          if(group>=0&&previews.get(a.body.job)!==rect)fail.push(a.id+' preview '+sheet);
        }
      }
      return {previews:seen.size,arena:painted.size,fail};
    });
    console.log(result);
    assert.deepEqual(errors,[]);assert.deepEqual(result,{previews:12,arena:15,fail:[]});
  }finally{await b.close()}
})();
