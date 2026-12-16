'use strict';
// Draw only from the 100 ms simulation and its interpolation fraction.

// Source rectangles include a transparent gutter, since the art is not evenly spaced.
// Each row is Kyle, Serena and Lyn, with the same class key as the unchanged portrait.
const heroFrames={
  base:[[24,18,639,687],[756,27,641,682],[1487,10,682,695]],
  dawn:[[46,5,553,712],[765,0,609,717],[1471,3,693,708]],
  ice:[[23,16,603,696],[726,24,660,689],[1461,9,688,704]],
  star:[[14,17,607,690],[719,33,700,677],[1501,7,670,701]],
  dusk:[[54,11,654,709],[739,9,667,711],[1476,0,690,718]]
};
function heroSheetKey(h,job){
  return job?Tower.paths[h][job].art:'base';
}
function heroSpriteSheet(h,job,art=-1){
  if(art>=0)return document.getElementById('sdguild-art');
  return document.getElementById('sd'+heroSheetKey(h,job)+'-art');
}

// Reuse one crop and one scale for the arena, class preview, and character sheets.
function renderJobUnit(c,h,job,size,art=-1){
  const img=heroSpriteSheet(h,job,art);
  if(!img.naturalWidth)return;
  const [x,y,w,height]=art<0?heroFrames[heroSheetKey(h,job)][h]:
    [Math.floor(art%4*img.naturalWidth/4),art<4?0:444,443,443];
  const scale=size*.95/height;
  c.drawImage(img,x,y,w,height,-w*scale/2,-height*scale/2,w*scale,height*scale);
}

class ArenaView{
  constructor(canvas,art,s){
    this.b=s.fight;this.art=art;
    const scale=innerWidth>=1800?1.25:1;
    canvas.width=1600*scale;canvas.height=608*scale;
    this.c=canvas.getContext('2d');this.c.scale(scale,scale);
    this.c.imageSmoothingQuality='high';
    this.effects=[];
    this.actors=[...this.b.members,...this.b.enemies].map((body,n)=>{
      const hero=n<3,i=hero?n:n-3,unit=hero?s.team[i]:body,big=!hero&&unit.kind===2;
      return {id:(hero?'h':'e')+i,i,hero,body,unit,big,kind:hero?i:unit.kind,
        size:big?164:hero?123:unit.kind===0?122:137,accent:hero?'#64efcf':big?'#ff628a':'#ff7561',
        x:body.x,y:body.y,walk:0,travel:0,lastMove:0,swing:-10,hit:-10,dead:unit.hp?null:-10};
    });
    this.byId=Object.fromEntries(this.actors.map(a=>[a.id,a]));
  }
  push(events){
    const t=this.b.t-1;
    for(const a of this.actors){
      a.travel=a.walk;a.walk=a.body.travel;
      if(!a.unit.hp&&a.dead===null)a.dead=t;
      if(a.walk-a.travel>2)a.lastMove=t;
    }
    for(const ev of events){
      const src=this.byId[ev.src],dst=this.byId[ev.dst];
      if(ev.kind==='wave'){this.effects.push({...ev,born:t,life:6});continue}
      const angle=Math.atan2(dst.body.y-src.body.y,dst.body.x-src.body.x);
      if(!ev.ranged&&ev.icon!=='wave'&&ev.icon!=='echo'){
        src.swing=t;src.direction=angle;src.dash=ev.kind==='dmg'||ev.kind==='enemy'?23:7;
      }
      if(ev.kind==='cast')continue;
      const positive=ev.kind==='heal'||ev.kind==='shield';
      if(!positive)dst.hit=t;
      const color=ev.kind==='shield'?'#8bdfff':ev.kind==='heal'?'#77ffab':ev.kind==='enemy'?'#ff917c':this.color(ev.icon,src.i);
      for(const prev of this.effects)if(prev.dst===ev.dst&&t-prev.born<4)prev.stack++;
      this.effects.push({...ev,born:t,life:8,angle,color,positive,stack:0,offset:dst.size*.55,
        x:dst.body.x,y:dst.body.y-15});
    }
  }
  color(id,i){
    const palette=['#ff7732','#9bc5ff','#35ffc5','#ffe774','#72ff74','#ff612a','#6ad9ff','#fff2a3','#df83ff','#ff5f77','#eee','#52ecff','#ff8ad0','#ffbf58','#df82ff'];
    return ({element:'#c791fc',bolt:'#fff289',rune:'#5ee6ff'})[id]||palette[id]||(id==='echo'?'#d997ff':['#ffe3a4','#5dffdc','#ffd470'][i]);
  }
  glow(x,y,r,shade){
    const c=this.c,g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,shade);g.addColorStop(1,shade.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  }
  ring(x,y,rx,ry,color,width=2,fill=''){
    const c=this.c;c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*Math.PI);
    if(fill){c.fillStyle=fill;c.fill()}
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  text(str,x,y,color,size=18,weight=700){
    const c=this.c;
    c.font=`${weight} ${size}px "Noto Sans KR","Malgun Gothic",sans-serif`;
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.lineWidth=4;
    c.strokeStyle='#070916e6';c.strokeText(str,x,y);c.fillStyle=color;c.fillText(str,x,y);
  }
  ground(a,t){
    const c=this.c,u=a.body;
    if(!a.unit.hp)return;
    c.save(); c.translate(a.x,a.y+a.size*.27);
    const r=a.size*.43;
    this.ring(0,0,r,r*.5,'#060812c0',6,'#04091095');
    this.ring(0,0,r,r*.5,a.accent,3,a.accent+'25');
    this.ring(0,0,r*.92,r*.45,a.accent+'99',1);
    if(u.job){
      c.save();c.setLineDash([13,9,2,9]);c.lineDashOffset=t*1.65;
      this.ring(0,0,r+6,r*.5+4,'#ffda85',2);c.restore();
    }
    if(t-a.lastMove<=2){
      const dir=Math.atan2(u.y-u.py,u.x-u.px);
      for(let j=0;j<4;j++){
        const f=((t+j*1.75)%7)/7;
        this.glow(-Math.cos(dir)*f*72,Math.sin(j*31)*12-Math.sin(dir)*f*72,17*(1-f)+2,'#dfc89b6b');
      }
    }
    c.restore();
  }
  warning(a,t){
    const c=this.c,z=a.body.cast;if(!z||!a.unit.hp)return;
    const f=Math.max(0,Math.min(1,(t-z.start+1)/(z.end-z.start)));
    c.save();
    this.ring(z.x,z.y,z.radius,z.radius,'#ff614f',3,'#ff332530');
    this.ring(z.x,z.y,z.radius*f,z.radius*f,'#ffac6b',2,'#ff603b42');
    c.setLineDash([8,9]);this.ring(z.x,z.y,z.radius-9,z.radius-9,'#ffba8e',2);
    c.restore();
  }
  actor(a,t,f){
    const c=this.c,u=a.body,size=a.size;
    const lift=t-a.lastMove<2?Math.abs(Math.sin((a.travel+(a.walk-a.travel)*f)*.069))*6:0;
    const age=t-a.swing,impact=t-a.hit;
    const thrust=age>=0&&age<4?Math.sin(Math.PI*Math.sqrt(age/4))*a.dash:0;
    const angle=a.direction||0;
    c.save();c.translate(a.x+Math.cos(angle)*thrust,a.y-size*.11+Math.sin(angle)*thrust-lift);
    if(a.dead!==null)c.globalAlpha=Math.max(0,1-(t-a.dead)/5);
    if(!c.globalAlpha){c.restore();return}
    if(u.shield>0&&a.unit.hp){
      this.ring(0,0,size*.55,size*.55,'#73ceffd9',2,'#46bdff20');
      this.ring(0,0,size*.52,size*.52,'#a6edff77',1);
    }
    if(u.frozenUntil>this.b.t){
      this.ring(0,0,size*.57,size*.57,'#abeaff',3,'#7fdaff57');
      this.text('빙결',0,size*.36,'#b5f8ff',19);
      c.filter='brightness(1.2) hue-rotate(165deg)';
    }
    c.scale(u.face*(a.hero?1:-1),1);
    if(impact>=0&&impact<1.75)c.filter='brightness(1.7)';
    if(a.hero)renderJobUnit(c,a.unit.kind,u.job,size,a.unit.art);
    else if(this.art.naturalWidth){
      const width=this.art.naturalWidth/3,height=this.art.naturalHeight/2;
      c.drawImage(this.art,width*a.kind,height,width,height,-size/2,-size/2,size,size);
    }
    c.restore();
  }
  labels(actors){
    const c=this.c,occupied=[];
    for(const a of actors){
      if(a.dead!==null)continue;
      const {body:u,unit:h}=a,width=a.big?160:113;
      const baseY=Math.max(68,a.y-a.size*.63-40);
      let best=Infinity,x=a.x,y=baseY;
      for(const offset of [0,-32,32,-66,66,-113,113])for(const dy of [0,-36,36,-71]){
        const cx=a.x+offset,cy=baseY+dy;
        if(cy<60||cx<width/2+10||cx>1590-width/2)continue;
        let cost=Math.abs(offset)+Math.abs(dy)*1.4;
        if(occupied.some(r=>Math.abs(r.x-cx)<(r.w+width)/2+4&&Math.abs(r.y-cy)<39))cost+=500;
        for(const other of actors)if(other.unit.hp&&Math.abs(other.x-cx)<width*.45+other.size*.33&&Math.abs(other.y-other.size*.13-cy-17)<other.size*.43+15)cost+=160;
        if(cost<best){best=cost;x=cx;y=cy}
      }
      occupied.push({x,y,w:width});
      c.save();c.translate(x,y);
      if(Math.abs(x-a.x)>42||Math.abs(y-baseY)>20){
        c.strokeStyle=a.accent;c.lineWidth=1;c.beginPath();c.moveTo(0,32);c.lineTo(a.x-x,baseY-y+44);c.stroke();
      }
      c.fillStyle='#060c16d6';c.beginPath();c.roundRect(-width/2,0,width,34,5);c.fill();
      this.text(h.name+(u.shield?'  ◆'+u.shield:''),0,12,a.big?'#ffe2c2':u.shield?'#b4e6ff':'#fff9e9',16,650);
      c.fillStyle='#4c464c';c.fillRect(-width/2+5,23,width-10,6);
      c.fillStyle=a.accent;c.fillRect(-width/2+5,23,(width-10)*h.hp/h.max,6);
      c.restore();
    }
  }
  projectile(p,t){
    const c=this.c,dst=this.byId['e'+p.j],f=Math.min(1,Math.max(0,(t-p.start+1)/(p.end-p.start)));
    const x=p.x+(dst.x-p.x)*f,y=p.y+(dst.y-p.y)*f-12;
    const color=this.color(p.icon,p.i);
    c.save();c.translate(x,y);c.rotate(Math.atan2(dst.y-p.y,dst.x-p.x));
    c.globalCompositeOperation='lighter';
    const l=60+f*60,tail=c.createLinearGradient(-l,0,0,0);
    tail.addColorStop(0,color+'00');tail.addColorStop(1,color);
    c.fillStyle=tail;c.beginPath();c.moveTo(-l,0);c.lineTo(0,-5);c.lineTo(0,5);c.fill();
    this.glow(0,0,23,color);
    c.strokeStyle='#fff';c.lineWidth=2.5;c.beginPath();c.moveTo(-l*.55,0);c.lineTo(0,0);c.stroke();
    if(this.actors[p.i].unit.kind===2||p.icon===3){
      c.fillStyle='#ffffdd';c.beginPath();c.moveTo(14,0);c.lineTo(-8,-7);c.lineTo(-4,0);c.lineTo(-8,7);c.fill();
    }else this.ring(0,0,9,7,color,3,'#ffffff');
    for(let k=1;k<=6;k++)this.glow(-k*14,Math.sin(k*34+t)*7,5,color+'d5');
    c.restore();
  }

  effect(e,t){
    const c=this.c,p=Math.max(0,(t-e.born)/e.life);
    c.save();c.translate(e.x,e.y);c.globalAlpha=Math.min(1,(1-p)*3);
    if(e.kind==='wave'){
      this.ring(0,0,e.radius,e.radius,'#ff886b',3,'#fa55794a');
      this.ring(0,0,e.radius*Math.sqrt(p),e.radius*Math.sqrt(p),'#fff3d0',6,'#ffa4c445');
    }else{
      if(p<.61){
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=(1-p/.61)*.83;
        const r=29+Math.sqrt(p)*55;
        this.glow(0,0,r,e.color+'b0');
        if(e.positive){
          this.ring(0,0,r,r,e.color,4);
          c.fillStyle=e.color;
          for(let k=-1;k<=1;k++){
            const y=12-100*p+Math.sin(k*4)*21;
            c.fillRect(k*41-3,y-10,6,20);c.fillRect(k*41-10,y-3,20,6);
          }
        }else{
          c.rotate(e.angle);
          if(!e.ranged&&e.icon!=='wave'&&e.icon!=='echo'){
            c.beginPath();c.arc(-105,0,133,-.72,.77);c.quadraticCurveTo(116,18,0,-87);
            c.fillStyle=e.color;c.fill();c.strokeStyle='#fff8cd';c.lineWidth=2;c.stroke();
          }
          for(let j=0;j<11;j++){
            c.rotate(2.4);const x=r*(.57+Math.cos(j*19.8)*.35);
            c.fillStyle=j%3===0?'#fff':e.color;
            c.beginPath();c.moveTo(x,-2);c.lineTo(x+34,0);c.lineTo(x,3);c.fill();
          }
        }
        c.restore();
      }
      const side=e.positive?-1:e.kind==='enemy'?-1:1;
      this.text(e.amt?(e.positive?'+':'')+e.amt:'방어',side*(e.offset+p*16),-4-e.stack*23-58*p,e.color,e.icon!==null?27:23,900);
    }
    c.restore();
  }
  draw(f,extra=0){
    const t=Math.max(0,this.b.t-1+f+extra),c=this.c;
    c.clearRect(0,0,1600,608);
    const actors=this.actors.filter(a=>a.dead===null||t-a.dead<5);
    for(const a of actors){
      const u=a.body;
      a.x=u.px+(u.x-u.px)*f;a.y=u.py+(u.y-u.py)*f;
    }
    actors.sort((a,b)=>a.y-b.y);
    for(const a of actors)this.warning(a,t);
    for(const a of actors)this.ground(a,t);
    for(const a of actors)this.actor(a,t,f);
    for(const p of this.b.shots)if(t>=p.start-1)this.projectile(p,t);
    this.effects=this.effects.filter(e=>t-e.born<e.life);
    for(const e of this.effects)this.effect(e,t);
    this.labels(actors);
  }
}
