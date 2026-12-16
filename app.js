'use strict';
const T=Tower, $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const checkpointKey='winter.demo.checkpoint.1';
let checkpoint=null,unfinished=null;
function saveFinish(){
  const {gold,stats,route,owned,bless,curse}=s;
  checkpoint={gold,route,owned,bless,curse,ids:s.team.map(u=>u.id),difficulty:s.difficulty,jobs:s.jobs.slice(),stats:{wins:stats.wins,events:stats.events}};
  try{localStorage.setItem(checkpointKey,JSON.stringify(checkpoint))}catch{}
}
function readFinish(){
  try{
    const data=JSON.parse(localStorage.getItem(checkpointKey));
    if(!data||![data.gold,data.stats.wins,data.stats.events].every(n=>Number.isSafeInteger(n)&&n>=0))return;
    if(!Number.isInteger(data.route)||!T.routes[data.route]||!Array.isArray(data.owned)||data.owned.length!==3||!data.owned.every(Array.isArray))return;
    // Old records predate difficulty selection and had one pair per floor.
    const legacy=data.difficulty===undefined;
    const difficulty=legacy?'normal':data.difficulty;
    if(!Object.hasOwn(T.difficulties,difficulty))return;
    for(const type of ['bless','curse']){
      const expected=legacy?4:12*(type==='bless'?1:T.difficulties[difficulty].curses);
      if(!Array.isArray(data[type])||data[type].length!==expected||!data[type].every(k=>T.pools[type].includes(k)))return;
    }
    const {gold,stats,route,owned,bless,curse}=data;
    const ids=data.ids||T.defaultIds;
    if(!Array.isArray(ids)||ids.length!==3||!ids.every(id=>Number.isInteger(id)&&T.people[id]))return;
    if(!Array.isArray(data.jobs)||data.jobs.length!==3||!data.jobs.every((k,i)=>k===null||Object.hasOwn(T.paths[T.people[ids[i]].kind],k)))return;
    checkpoint={ids,gold,stats,route,owned,bless,curse,difficulty,jobs:data.jobs};
  }catch{}
}
readFinish();
const campaignKey='mirror.lumen.campaign.1';
let saved=null,storageWarning=false;
function restoreCampaign(){
  try{
    const raw=localStorage.getItem(campaignKey);
    if(!raw)return;
    const state=JSON.parse(raw,(key,val)=>{
      if(typeof val==='string'&&/[<>"&]/.test(val))throw Error('Invalid save');
      return val;
    });
    const c=state.city;
    if(!c||!Object.hasOwn(T.difficulties,state.difficulty)||!state.team.length||
       state.team.length>3||c.main!==state.team[0].id||!Array.isArray(c.bonds)||
       !state.team.every((u,i)=>T.people[u.id]?.kind===u.kind&&state.slots[i].length===T.slotCount&&
         (!state.jobs[i]||Object.hasOwn(T.paths[u.kind],state.jobs[i]))))return;
    if(![...City.facilities,'gate','bless','curse','map','event','battle','gift','assign','finish','lost','retreat','shop','manage'].includes(state.scene))return;
    saved=state;
  }catch{storageWarning=true}
}
restoreCampaign();
function saveCampaign(){
  if(!s.city||unfinished||s.scene==='win')return;
  // Reopen loadout screens at their parent view. A battle resumes from deployment.
  const state={...s,scene:s.scene==='prep'?'city':s.scene};
  if(state.scene!=='battle')delete state.fight;
  saved=state;
  try{localStorage.setItem(campaignKey,JSON.stringify(state));storageWarning=false}catch{storageWarning=true}
}

const grid=$('#game'), scene=$('#stage'), popup=$('#pop'), tip=$('#tip');
const newGame=()=>({...T.start(),scene:'difficulty'});
const mode=()=>T.difficulties[s.difficulty];
const ritualLabel=()=>mode().curses?'축복 1개 · 저주 '+mode().curses+'개':'축복 1개 · 저주 없음';
let pendingJob=null,editing=null,inspecting=0,bagPage=0; let s=newGame(),overlay=null,tab='bag',selected=null,slot=null,speed=1,paused=false,sound=false,audio,drag=null,scale=1,toastTimer;
function fit(){
  scale=Math.min(innerWidth/1600,innerHeight/900);
  grid.style.transform=`translate(-50%,-50%) scale(${scale})`;
}
fit();
addEventListener('resize',fit);
function icon(name,size=22){
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${(GLYPHS[name]||GLYPHS.Gem).map(([tag,attrs])=>`<${tag} ${Object.entries(attrs).map(([k,v])=>`${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
}

const emblem=`<svg width="54" height="58" viewBox="0 0 64 64" fill="none" aria-hidden="true">
 <circle cx="32" cy="32" r="24" stroke="#dbc18d" stroke-width="1" stroke-dasharray="1 3"/>
 ${Array.from({length:6},(_,i)=>`<g transform="rotate(${60*i} 32 32)">
   <path d="M32 2V26M24 10L32 18L40 10M26 20L32 26L38 20" stroke="#b8e3ff" stroke-width="2" stroke-linecap="round"/>
   <path d="M32 0L35 6L32 10L29 6Z" fill="#fce0aa"/></g>`).join('')}
 <path d="M32 10L37 29L41 24V40L32 48L23 40V24L27 29Z" fill="#f8dfad" stroke="#171e2c" stroke-width="1.3"/>
 <path d="M32 23L34 38L32 41L30 38Z" fill="#152640"/></svg>`;
const frame='<i class="corners"></i><i class="corners bottom"></i>';
const action=(id,content,cls='',extra='')=>`<button type="button" data-do="${id}" class="${cls}" ${extra}>${content}</button>`;
const glyph=(id,name,title)=>action(id,icon(name,25),'glyph',`aria-label="${title}" data-tip="${title}"`);
const pic=(i,c='')=>`<span class="pic ${c}" style="--pos:${(i%4)*100/3}% ${Math.floor(i/4)*100/3}%"></span>`;

const face=(i,c='',key=s.jobs[i])=>TownView.portrait(s.team[i],c,key);
const model=(h,key)=>`<canvas class="job-model" width="320" height="320" data-hero="${h}" data-job="${key}" aria-label="${T.pathsFor(s,h)[key].job} 전투 외형"></canvas>`;
function paintModels(root){
  for(const el of root.querySelectorAll('.job-model')){
    const h=Number(el.dataset.hero),key=el.dataset.job;
    const u=s.team[h],img=heroSpriteSheet(u.kind,key,u.art);
    const paint=()=>{
      const c=el.getContext('2d');c.imageSmoothingQuality='high';
      c.save();c.translate(160,160);renderJobUnit(c,u.kind,key,294,u.art);c.restore();
    };
    if(img.naturalWidth)paint();else img.addEventListener('load',paint,{once:true});
  }
}
const health=(h,id='')=>`<div class="hp ${h.hp/h.max<.3?'low':''}" ${id?`id="${id}"`:''}><i style="width:${100*h.hp/h.max}%"></i></div>`;
const coins=(amount)=>`<span class="coins">${icon('Coins',23)} ${amount.toLocaleString()} <small>G</small></span>`;
const heading=(label,sub='')=>`<div class="heading"><h1>${label}</h1>${sub?`<p>${sub}</p>`:''}</div>`;
const cardTitle=(name)=>`<div class="title-line"><i></i><h2>${name}</h2><i></i></div>`;
const mapIcons={battle:'Swords',elite:'Skull',boss:'Crown',shop:'ShoppingBag',rest:'TentTree',event:'CircleQuestionMark',gift:'PackageOpen',bless:'Sun'};
const mapTips={battle:'자동 전투 · 금화 획득',elite:'강한 적 · 금화와 미보유 스킬 획득',boss:'수문장 처치 후 이번 층 마지막 선택',rest:'파티 부활 및 회복 또는 금화 획득',shop:'스킬 구매 및 장착',gift:'스킬 한 개 또는 금화 획득',event:'행운 또는 함정 · 행동 선택',bless:'이번 층 중간 선택'};

const cap=T.thresholds.at(-1);
const career=h=>T.pathsFor(s,h)[s.jobs[h]];
function leading(h){
  if(career(h))return career(h);
  const totals=T.heroTraits(s,h);
  const key=Object.keys(totals).sort((a,b)=>totals[b].points-totals[a].points)[0];
  return {...T.pathsFor(s,h)[key],points:totals[key].points};
}
const skillText=(id,h)=>{
  const [name,type,cd,,desc,n]=T.skills[id],p=T.traitFor(s,h,id);
  const interval=T.cooldown(id,T.levelsFor(s,h))/10;
  const timing=cd?`${interval}초마다`:'지속 효과';
  if(!p)return name+' · 공통 · '+timing+'\n'+desc+'\n직업 특성 점수에 영향을 주지 않습니다.';
  const used=s.slots[h].includes(id);
  const available=p.ids.filter(i=>s.slots[h].includes(i)).reduce((sum,i)=>sum+T.skills[i][5],0);
  const note=used?'합산 중':available<cap&&available+n>=cap?(s.jobs[h]?'장착 시 최고 단계':'장착 시 전직 가능'):'장착 시 합산';
  return `${name} · ${T.skillOwner(id)} 전용 · ${type} · ${timing}\n${desc}\n${p.name} +${n}점 · ${p.job||'2차 특성'} · ${note}`;
};
const skillTip=(id,h)=>`data-tip="${skillText(id,h)}"`;
const effTip=id=>`data-tip="${T.effects[id][0]}\n${T.effects[id][2]}"`;
const allCollected=()=>s.team.every((_,h)=>!T.availableSkills(s,h).length);
function toast(msg) {
  const t=$('#toast');t.textContent=msg;t.classList.add('on');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),1850);
}
function chime(f=530,d=.09,vol=.045,shape='sine'){
  if(!sound)return;
  try{
    if(!audio)audio=new AudioContext();
    if(audio.state==='suspended')audio.resume();
    const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    osc.type=shape;osc.frequency.value=f;
    gain.gain.setValueAtTime(vol,now);gain.gain.exponentialRampToValueAtTime(.0001,now+d);
    osc.connect(gain);gain.connect(audio.destination);osc.start();osc.stop(now+d);
  }catch{sound=false}
}
function hud(){
  const choosing=['difficulty','pick'].includes(s.scene),inTower=s.route!==null||s.floor>1;
  const showRecord=checkpoint&&s.scene==='difficulty';
  $('#hud').innerHTML=`<div class="brand">${emblem}<b>거울의탑</b></div>${choosing?'':`<span class="split"></span><span class="mode" data-tip="${ritualLabel()}">${icon('ShieldHalf',20)} ${mode().name}</span>`}
    ${inTower?`<div class="track">${[1,2,3,4,5].map(n=>`<span class="${n<s.floor?'over':n===s.floor?'current':''}">${n===5?icon('Flag',17):''}${n}층</span>`).join('<i></i>')}</div>`:''}
    ${s.city&&!inTower?TownView.info():''}
    <div class="util">${storageWarning?'<small class="negative">저장 불가</small>':''}${showRecord?action('record',icon('Flag',18)+' 5층 기록','linkbtn','style="margin:0 19px 0 0"'):''}${choosing?'':coins(s.gold)}<span class="split"></span>
    ${inTower&&!['shop','manage','finish','lost','retreat'].includes(s.scene)?glyph('traits','Gem','직업 특성과 전직'):''}${inTower?glyph('effects','BookOpen','축복과 저주'):''}
    ${glyph('help','CircleHelp','게임 안내')}${glyph('sound',sound?'Volume2':'VolumeX',sound?'소리 끄기':'소리 켜기')}
    ${glyph('full',document.fullscreenElement?'Minimize':'Maximize','전체 화면 전환')}${!choosing&&!s.report&&s.scene!=='finish'?glyph('reset','RotateCcw',s.city&&!s.started?'처음 화면':'원정 포기'):''}</div>`;
}

function tag(id,h){
  const n=T.skills[id][5];
  if(!n)return `<span class="tag-score common-skill">${icon('Gem',16)} 공통</span>`;
  if(h===undefined)return `<span class="tag-score">${icon('Gem',16)} ${T.skillOwner(id)} 전용 +${n}</span>`;
  const p=T.traitFor(s,h,id);
  return `<span class="tag-score ${p.tone}">${icon(p.icon,15)} ${p.name} +${n}</span>`;
}

const warning='전직을 확정하면 이번 원정이 끝날 때까지 직업을 변경하거나 되돌릴 수 없습니다.';
const meter=points=>`<div class="meter" aria-hidden="true">${Array.from({length:cap},(_,i)=>`<i class="${i<points?'lit':''}"></i>`).join('')}</div>`;
const skillList=ids=>ids.map(id=>`${T.skills[id][0]} +${T.skills[id][5]}`).join(' · ')||'장착한 스킬이 없습니다.';
function traitsPanel(h,inspect=false){
  if(s.jobs[h])return masteryPanel(h);
  const totals=T.heroTraits(s,h);
  return `<aside class="passives" aria-label="직업 특성" aria-live="polite">${frame}
    <div class="traits-heading"><h2>${s.team[h].name}의 전직</h2><span>17점 달성 시 전직 가능</span></div>
    ${Object.entries(T.pathsFor(s,h)).map(([key,p])=>{
      const {points,total,level,ids,maxed}=totals[key];
      const status=maxed?'전직 가능':`${cap-points}점 남음`;
      const desc=`${p.name} 합계 ${total}점 · ${status}\n${skillList(ids)}\n관련 스킬　${p.ids.map(id=>T.skills[id][0]).join(', ')}`;
      return `<section class="traitbox ${p.tone} ${level?'active':''} ${maxed?'readyjob':''}" data-trait="${key}" data-points="${points}" data-level="${level}">
        <div class="trait-top"><span class="path-title" data-tip="${desc}">${icon(p.icon,22)}<b>${p.name}</b>${icon('MoveRight',17)}<b class="nextjob">${p.job}</b></span>
          ${maxed&&!inspect?action('job:'+key,'전직하기','job-change',`aria-label="${p.job} 전직하기" aria-haspopup="dialog"`):inspect?`<strong>${status}</strong>`:action('preview:'+key,icon('Eye',15)+' 미리보기','peek',`aria-label="${p.job} 미리보기" aria-haspopup="dialog"`)}
          <span class="sum"><b>${points}</b> / ${cap}</span></div>${meter(points)}
        ${p.steps.map((text,j)=>`<div class="tier ${level>j?'earned':''} ${j===2?'signature':''}">${icon(j===2?'Crown':level>j?'Check':'Lock',15)}<b>${T.thresholds[j]}점</b><span>${text}</span></div>`).join('')}
      </section>`;
    }).join('')}
  </aside>`;
}
function masteryPanel(h){
  const job=career(h),totals=T.heroTraits(s,h);
  return `<aside class="passives masteries" aria-label="2차 특성" aria-live="polite">${frame}
   <div class="traits-heading"><h2>2차 특성</h2><span class="fixed-job">${icon('Lock',16)} 이번 원정 변경 불가</span></div>
   <div class="job-profile" data-tip="${job.job} · 전직 시 유지되는 효과\n${job.steps.join('\n')}">
     ${model(h,s.jobs[h])}
     <div><b>${job.job}</b><span>${icon('Crown',16)} ${job.steps[2]}</span></div>
   </div>
   ${Object.entries(job.secondary).map(([key,p])=>{
     const {points,total,level,ids}=totals[key];
     return `<section class="traitbox mastery ${p.tone} ${level?'active':''}" data-trait="${key}" data-points="${points}" data-level="${level}" data-tip="${p.name} 합계 ${total}점\n${skillList(ids)}\n관련 스킬　${p.ids.map(id=>T.skills[id][0]).join(', ')}">
       <div class="trait-top">${icon(p.icon,23)}<b>${p.name}</b><strong>${level?level+'단계':'잠김'}</strong><span class="sum"><b>${points}</b> / ${cap}</span></div>
       ${meter(points)}<div class="spec-effect">${p.label}</div>
       <div class="spec-levels">${p.values.map((v,i)=>`<span class="tier ${level>i?'earned':''} ${level===i+1?'applied':''}">${level===i+1?icon('Check',15):''}<b>${T.thresholds[i]}점</b> +${v}${p.unit}</span>`).join('')}</div>
     </section>`;
   }).join('')}
  </aside>`;
}
function promotionView(){
  const {h,key}=pendingJob,job=T.pathsFor(s,h)[key],next=T.heroTraits(s,h,key);
  const needs=cap-T.heroTraits(s,h)[key].points;
  return `<div class="job-art">${face(h,'',key)}<div class="model-badge">${model(h,key)}<span>전투 외형</span></div></div>
    <div class="job-choice">
      <div class="job-path">${icon('Crown',20)} ${s.team[h].name} <i></i> ${T.people[s.team[h].id].role} ${icon('MoveRight',19)} ${job.job}</div>
      <h2 id="job-title">${job.job} ${needs?'미리보기':'전직'}</h2>
      <div class="job-gains">${job.steps.map((effect,j)=>`<span>${icon(j===2?'Crown':'Check',17)} ${effect}</span>`).join('')}</div>
      <div class="spec-heading">2차 특성 <small>현재 장착 기준</small></div>
      <div class="spec-preview">${Object.entries(job.secondary).map(([stat,p])=>`<div class="${p.tone}">${icon(p.icon,18)}<b>${p.name}</b><span>${p.label}</span><strong>${next[stat].points}점</strong></div>`).join('')}</div>
      <div class="irreversible" id="job-warning">${icon('TriangleAlert',25)}<strong>${warning}</strong></div>
      <div class="job-actions">${action('close',needs?'닫기':'취소','subbtn')}${needs?`<span class="not-ready">${icon('Lock',17)} ${job.name} ${needs}점 더 필요</span>`:action('confirmJob',icon('Lock',20)+' 전직 확정','primary')}</div>
    </div>`;
}
function classLine(h,award){
  const p=award?T.traitFor(s,h,s.reward):leading(h);
  if(award&&!T.eligible(s,h,s.reward))return `<span class="traitshort">${T.skillOwner(s.reward)} 전용 스킬</span>`;
  if(award&&!p)return '<span class="traitshort">공통 · 모든 직업 사용 가능</span>';
  if(!award&&!s.jobs[h]&&!p.points)return basicAttack(h);
  if(award)return `<span class="traitshort">${tag(s.reward,h)} ${icon('MoveRight',18)} ${p.job||'2차 특성'}</span>`;
  const text=s.jobs[h]?p.steps[2]:`${p.name} ${p.points} / ${cap}　→　${p.job}`;
  return `<span class="traitshort"><span class="${p.tone}">${icon(s.jobs[h]?'Crown':p.icon,18)} ${text}</span></span>`;
}
function basicAttack(h){
  const unit=s.team[h];
  return `<span class="traitshort innate" data-tip="모든 직업의 공통 특성입니다. 장착 칸을 쓰지 않고 자동으로 발동합니다.">${icon('Sword',17)} 공통 · 기본 공격 +${T.basicAttackBonus}　${unit.atk} 피해 / ${unit.interval/10}초</span>`;
}
function skillStrip(h){
  return `<span class="strip">${s.slots[h].map(id=>id===null?'<i></i>':`<i ${skillTip(id,h)}>${pic(T.skillArt(id))}</i>`).join('')}</span>`;
}
function heroCard(unit,h,award=false){
  const taken=award&&!T.canReceive(s,h,s.reward);
  const label=award?(!T.eligible(s,h,s.reward)?'직업 불일치':taken?'이미 보유 중':'보관함에 받기'):s.scene==='shop'?'스킬 구매 및 장착':'스킬 설정';
  return action((award?'assign:':'hero:')+h,`${face(h,'portrait')}<span class="portrait-fade"></span>${frame}
     <span class="sigil"><span>${icon(career(h)?.icon||unit.icon,28)}</span></span>
     <span class="details"><span class="identity"><b>${unit.name}</b><span>${s.jobs[h]?icon('Crown',19):''}${unit.role}</span></span>
       <span class="vitals">${icon('Heart',16)} <b>${unit.hp}</b> / ${unit.max}<span>${icon('Sword',18)} ${unit.atk}</span></span>${health(unit)}
       ${classLine(h,award)}
       <span class="lineup"><span>장착 ${s.slots[h].filter(id=>id!==null).length} / ${T.slotCount}</span>${skillStrip(h)}</span>
     </span>
     <span class="hero-cta">${label} ${icon(taken?'Lock':'ChevronRight',20)}</span>`,
    `hero h${h} ${career(h)?'advanced':''} ${unit.hp?'':'injured'}`,`aria-label="${unit.name} ${label}" ${taken?'disabled':''}`);
}
function lineup(award=false){
  const merchant=s.scene==='shop',home=s.scene==='prep';
  const pageTitle=award?'스킬을 받을 캐릭터 선택':merchant?'떠돌이 상점':'원정대 편성';
  const intro=award?`${pic(T.skillArt(s.reward))} ${T.skills[s.reward][0]} ${tag(s.reward)}`:'';
  const hint=award?'선택한 캐릭터의 보관함에 추가됩니다.':merchant?'스킬을 구매할 캐릭터를 고르세요. 공통 스킬과 해당 직업 전용 스킬만 구매할 수 있습니다.':
    home?'공통 특성 · 기본 공격 +1이 적용되었습니다. 캐릭터를 눌러 스킬을 구매하고 장착하세요. 직업 특성 17점부터 전직할 수 있습니다.':
    '캐릭터를 눌러 보관함의 스킬을 장착하거나 교체하세요. 직업 특성 17점부터 전직할 수 있습니다.';
  return `<section class="party-page">
    <div class="roster-top"><h1>${pageTitle}</h1><span class="rule"></span>
     ${award?`<span class="prize" data-tip="${T.skills[s.reward][4]}">${intro}</span>`:''}</div>
    <div class="heroes">${s.team.map((unit,h)=>heroCard(unit,h,award)).join('')}</div>
    <div class="load-foot"><span class="hint">${icon('Info',21)}${hint}</span>
     ${award?'':action('depart',`${home?'탑 입장':merchant?'상점 나가기':'편성 완료'} ${icon('MoveRight',32)}`,'primary')}</div></section>`;
}
function heroTabs(h,inspect=false){
  return `<div class="hero-tabs">${s.team.map((unit,i)=>action(`${inspect?'inspect':'hero'}:${i}`,
    `${face(i,'tab-face')}<span>${unit.name}<small class="${s.jobs[i]?'advanced-role':''}">${s.jobs[i]?'전직 · ':''}${unit.role}</small></span>`,h===i?'on':'',`aria-pressed="${h===i}"`)).join('')}</div>`;
}
function tileBody(id,h){
  return `${pic(T.skillArt(id))}<span class="tile-body"><b>${T.skills[id][0]}</b>${tag(id,h)}</span>`;
}
function gear(h){
  const row=s.slots[h],count=row.filter(id=>id!==null).length;
  return `<section class="gear">${frame}<div class="bar">
    <h2>${icon('Swords',21)} 장착 슬롯 <small>${count} / ${T.slotCount}</small></h2>
    <span class="rule"></span>${basicAttack(h)}${action('auto',icon('WandSparkles',17)+' 자동 장착','subbtn',count===T.slotCount||!T.stored(s,h).length?'disabled':'')}</div>
    <div class="slots">${row.map((id,k)=>{
      const active=slot&&slot[1]===k,filled=id!==null;
      const contents=filled?tileBody(id,h):`<small class="slotno">${String(k+1).padStart(2,'0')}</small>${icon('Plus',24)}`;
      const attrs=`aria-label="${s.team[h].name} ${k+1}번 ${filled?T.skills[id][0]:'빈 슬롯'}" ${filled?`draggable="true" data-id="${id}" ${skillTip(id,h)}`:'data-tip="클릭한 뒤 보관함에서 스킬을 고르세요."'} `;
      return `<div class="socket">${action(`slot:${h}:${k}`,contents,`slot tile ${filled?'filled':''} ${active?'chosen':''} ${selected!==null?'target':''}`,attrs)}
        ${filled?action(`unequip:${h}:${k}`,icon('X',14),'unequip',`aria-label="${s.team[h].name} ${T.skills[id][0]} 해제" data-tip="보관함으로 이동"`):''}</div>`;
    }).join('')}</div></section>`;
}
function pack(h){
  const shop=tab==='shop';
  const stock=shop?T.availableSkills(s,h):T.stored(s,h);
  const canBuy=s.scene==='prep'||s.scene==='shop',pages=Math.max(1,Math.ceil(stock.length/10));
  bagPage=Math.min(pages-1,Math.max(0,bagPage));
  const pageButtons=pages===1?'':`${action('prev',icon('ChevronLeft',17),'pagebtn',bagPage?'':'disabled')}${bagPage+1} / ${pages}${action('next',icon('ChevronRight',17),'pagebtn',bagPage===pages-1?'disabled':'')}`;
  const budget=s.city&&!s.started?City.spendable(s):s.gold;
  const description=shop?`${s.team[h].name} 전용 구매`:'클릭 또는 드래그로 장착';
  return `<section class="pack">${frame}
    <div class="tabs">${action('bag',`${icon('Backpack',20)} 보관함 <small>${T.stored(s,h).length}</small>`,shop?'':'on')}
    ${canBuy?action('store',`${icon('ShoppingBag',19)} 스킬 상점`,shop?'on':''):''}
    <small>${pageButtons||description}</small></div>
    <div class="list ${shop?'stock':'storage'}">${Array.from({length:10},(_,i)=>{
      const id=stock[i+bagPage*10];
      if(id===undefined)return '<span class="blank-tile"></span>';
      const cost=T.price(s,h,id);
      const content=shop?`${pic(T.skillArt(id))}<span class="tile-body"><b>${T.skills[id][0]}</b>${tag(id,h)}${coins(cost)}</span>`:tileBody(id,h);
      return action((shop?'buy:':'select:')+id,content,`tile skillrow ${selected===id?'chosen':''}`,
        `${skillTip(id,h)} ${shop?(cost>budget?'disabled':''):`draggable="true" data-id="${id}"`}`);
    }).join('')}${!stock.length?`<span class="empty-note">${shop?'모든 스킬을 보유하고 있습니다.':'보관함이 비어 있습니다.'}</span>`:''}</div></section>`;
}
function loadout(){
  if(editing===null)return lineup();
  const h=editing,lead=leading(h);
  const hint=selected!==null?`<em>${T.skills[selected][0]}</em> 스킬과 교체할 슬롯을 선택하세요.`:
    slot?`<em>${slot[1]+1}번 슬롯</em>을 선택했습니다. 보관함이나 다른 슬롯에서 스킬을 고르세요.`:
    tab==='shop'&&s.city&&!s.started?`용병 고용비를 제외하고 ${City.spendable(s)} G 사용 가능 · 구매한 스킬은 이번 원정에만 적용됩니다.`:
    tab==='shop'?`구매한 스킬은 ${s.team[h].name}의 보관함에 들어갑니다. 금화는 원정대가 공유합니다.`:
    s.jobs[h]?`<em>${lead.job}</em> 전직 확정 · 장착한 스킬에 따라 2차 특성이 달라집니다. 각 특성에는 현재 단계의 수치가 적용됩니다.`:
    lead.points===cap?`<em>전직 가능</em> · ${warning}`:
    `<em>${lead.name} ${cap-lead.points}점</em>을 더 올리면 <em>${lead.job}</em>으로 전직할 수 있습니다. 특성 이름에 마우스를 올리면 관련 스킬이 보입니다.`;
  return `<div class="prep">
   <div class="roster"><div class="personal-head">
     ${action('roster',icon('ChevronLeft',21)+(s.city&&s.scene==='prep'?' 광장':' 원정대'),'subbtn')}${heroTabs(h)}</div>
     ${gear(h)}${pack(h)}</div>
   ${traitsPanel(h)}
   <div class="load-foot"><span class="hint">${icon('Info',21)}<span>${hint}</span></span>
   ${action('roster',`설정 완료 ${icon('Check',27)}`,'primary')}</div></div>`;
}
function difficultyPage(){
  const badges=['Heart','Shield','Swords','Flame','Skull'];
  return `<section class="difficulty">${heading('난이도 선택','모든 캐릭터에게 공통 특성인 기본 공격 +1을 부여합니다. 추가 스킬은 캐릭터마다 지급됩니다.')}
    <div class="modes">${Object.entries(T.difficulties).map(([key,d],i)=>
      action('difficulty:'+key,`${frame}<span class="seal">${icon(badges[i],46)}</span>
        <h2>${d.name}</h2><div class="pips" aria-hidden="true">${badges.map((_,j)=>`<i class="${j<=i?'lit':''}"></i>`).join('')}</div>
        <div class="starting">기본 공격 +${T.basicAttackBonus}<b>${d.extra?'추가 스킬 '+d.extra+'개':'추가 스킬 없음'}</b></div>
        <div class="cost">${icon('Sun',20)} 축복 1개 <b>${d.curses?'저주 '+d.curses+'개':'저주 없음'}</b></div>
        <span class="entry">선택 ${icon('ChevronRight',18)}</span>`,'mode-card '+key)).join('')}</div>
    ${saved?action('resume',icon('Play',19)+' 이어하기　'+saved.team[0].name+' · '+T.difficulties[saved.difficulty].name+' · '+saved.city.day+'일차','subbtn resume'):'<p>'+icon('Compass',21)+' 매 층 통로 입장 · 중간 지점 · 수문장 처치 후, 총 세 번 축복을 선택합니다.</p>'}</section>`;
}
function gate(){
  return `<section class="gate">${heading(s.floor+'층 통로 선택','통로 효과는 이번 층에만 적용됩니다. 입장 시 '+ritualLabel()+'.')}
    <div class="routes">${s.routeOptions.map(i=>{
      const r=T.routes[i];
      return action(`route:${i}`,`<div class="ground r${i}"></div><div class="gatefade"></div>${frame}
      <div class="destination"><span class="gem">${icon(r.icon,33)}</span><h2>${r.name}</h2>
      <p>${r.desc}</p><div class="trait">${icon(r.icon,21)}${r.effect}</div></div>
      <span class="enter">통로 진입 ${icon('MoveRight',24)}</span>`,`route r${i}`);
    }).join('')}</div>
    ${s.floor===1?action('back',icon('ChevronLeft',19)+(s.city?' 광장으로 돌아가기':' 편성으로 돌아가기'),'linkbtn'):action('manage',icon('Backpack',19)+' 스킬 관리','linkbtn')}</section>`;
}
function summary(){
  return `<div class="summary">${s.team.map((h,i)=>action(`manage:${i}`,
    `${face(i,'crop')}<div><b>${h.name}</b><span class="vital">${h.hp} / ${h.max}</span>${health(h)}<small class="map-class ${s.jobs[i]?'promoted':''}">${h.role}</small></div>
     ${skillStrip(i)}`,`mini ${h.hp?'':'down'}`,`aria-label="${h.name} 스킬 관리"`)).join('')}
    ${action('manage',icon('Backpack',23)+' 스킬 관리','subbtn')}</div>`;
}
function tokens(){
  return `<div class="tokens">${['bless','curse'].map(t=>action('effects',`${icon(t==='bless'?'Sun':'Skull',19)} ${T.names[t]} <b>${s[t].length}</b>`,t)).join('')}</div>`;
}
function mapPage(){
  const r=T.routes[s.route];
  const coords=(x,y)=>[105+x*244, [[],[246],[129,363],[80,246,412]][s.map[x].length][y]];
  let lines='',nodes='';
  for(const col of s.map)for(const {x,y,type,links} of col){
    const [a,b]=coords(x,y),done=s.path[x]===y,ready=T.reachable(s,x,y),here=done&&x===s.path.length-1;
    for(const i of links){
      const [c,d]=coords(x+1,i);
      lines+=`<path d="M${a} ${b} C${a+96} ${b},${c-96} ${d},${c} ${d}" class="${done&&s.path[x+1]===i?'visited':here?'open':''}"/>`;
    }
    nodes+=action(`go:${x}:${y}`,`<span>${icon(mapIcons[type],['boss','bless'].includes(type)?38:29)}</span>
       <strong>${type==='bless'&&mode().curses?'축복과 저주':T.names[type]}</strong>${done?`<small>${icon('Check',15)}</small>`:''}`,
      `node ${type} ${ready?'ready':here?'here':done?'done':x<s.path.length?'past':''}`,
      `style="left:${a}px;top:${b}px" data-tip="${mapTips[type]}${['boss','bless'].includes(type)?' · '+ritualLabel():''}" ${ready?'':'disabled'}`);
  }
  return `<section class="mapview">
    <div class="maphead"><h1>${icon(r.icon,32)} ${r.name}</h1>
      <span class="rule"></span><p>${r.effect}</p>${tokens()}</div>
    <div class="chart">${frame}<svg width="1430" height="500" fill="none">${lines}</svg>${nodes}</div>
    <div class="maphint">${TownView.questLine()}${icon('Compass',20)} ${s.path.length===0?'첫 번째 탐험 지점을 선택하세요.':s.path.length===5?'수문장 처치 후 이번 층 마지막 선택 · '+ritualLabel():'연결된 지점을 선택해 탐험을 이어가세요.'}</div>
    ${summary()}</section>`;
}

function choicePage(){
  const type=s.scene,gift=type==='gift',bless=type==='bless';
  const step={entry:'입장',middle:'중간 지점',boss:'수문장 처치'}[s.ritual?.stage];
  const title=gift?'봉인된 보물함':bless?'축복 선택':`저주 선택　${s.ritual.chosen.length+1} / ${mode().curses}`;
  const desc=gift?'스킬 하나를 가져가거나 금화를 챙기세요.':
    `${s.floor}층 · ${step}　|　${ritualLabel()}　|　선택한 효과는 원정이 끝날 때까지 누적됩니다.`;
  return `<section class="choosing ${type}">${heading(title,desc)}
    <div class="offers">${s.choices.map(id=>{
      const [name,img,text]=gift?[T.skills[id][0],T.skillArt(id),T.skills[id][4]]:T.effects[id];
      return action(`claim:${id}`,`${frame}<div class="roundart">${pic(img)}</div>${cardTitle(name)}
      <p>${text}${gift?tag(id):''}</p><span>${!gift&&T.count(s[type],id)?'보유 '+T.count(s[type],id)+'회 · ':''}선택 ${icon('ChevronRight',18)}</span>`,'offer');
    }).join('')||'<h2>이미 모든 스킬을 보유하고 있습니다.</h2>'}</div>
    ${gift?action('takegold',`${coins(55)} 획득`,'subbtn'):tokens()}</section>`;
}
function eventPage(){
  const ev=s.incident,[title,desc,a,b,c,d,img]=T.incidents[ev];
  const bad=['spikes','ash'].includes(ev);
  return `<section class="encounter ${bad?'bad':''}"><div class="eventcard ${s.city&&ev==='rest'?'party-camp':''}">${frame}
     <span class="seal">${icon(img,56)}</span><strong class="tag">${bad?'함정':ev==='rest'?'야영지':'행운'}</strong>
     ${cardTitle(title)}<p>${desc}</p>
     ${action('act:0',`<b>${a}</b><small>${ev==='fairy'&&allCollected()?'금화 60 G 획득':b}</small>${icon('ChevronRight')}`,'evchoice',ev==='ash'&&s.gold<18?'disabled':'')}
     ${action('act:1',`<b>${c}</b><small>${d}</small>${icon('ChevronRight')}`,'evchoice')}
     ${s.city&&ev==='rest'?action('party','<b>모닥불 파티</b><small>휴식 대신 동료 둘과 호감도 +2</small>'+icon('Heart'),'evchoice'):''}
     </div>${summary()}</section>`;
}
let arenaView=null;
function battlePage(){
  const b=s.fight;
  return `<section class="battle">
   <div class="field r${s.route}">
    <canvas id="board" aria-label="탑뷰 자동 전투 전장"></canvas>
    <div class="battlehead">
      <div class="zone-label"><h1>${icon(mapIcons[b.type],25)}${T.names[b.type]}</h1><span>${T.routes[s.route].name}</span></div>
      <div class="auto">${icon('Swords',21)} 자동 전투 <div class="time">${icon('Clock3',18)} <b id="clock">0.0초</b></div></div>
      ${action('pause',icon('Pause',21),'subbtn','aria-label="일시 정지"')}${action('speed',speed+'×','subbtn','aria-label="전투 배속"')}
    </div>
    <div id="pauseveil" hidden>일시 정지</div></div>
   <div class="combatfoot">${s.team.map((h,i)=>`<article class="monitor">
    <div class="battle-face">${face(i,'crop')}<small class="${s.jobs[i]?'promoted':''}">${h.role}</small></div><div class="readout"><div><b>${h.name}</b><span id="v${i}"></span></div>
    ${health(h,`mon${i}`)}<div class="cooldowns">${s.slots[i].map((id,k)=>id===null?'<span class="empty"></span>':`<span class="casting" ${skillTip(id,i)}>${pic(T.skillArt(id))}<small id="cd${i}${k}"></small></span>`).join('')}</div>
    </div></article>`).join('')}<div class="combatlog"><strong>${icon('ScrollText',20)}전투 기록</strong><div id="log"></div></div></div></section>`;
}
function results(){
  const b=s.fight;
  return `<div class="veil"><section class="dialog victory">${frame}<span class="seal">${icon('Swords',42)}</span>
     ${cardTitle('전투 승리')}<div class="loot">${coins(b.gold)}
      ${b.recovered?`<span class="green">체력 +${b.recovered}</span>`:''}
      ${b.reward!==undefined?`<span>스킬 획득 · ${T.skills[b.reward][0]}</span>`:''}</div>
     <table><thead><tr><th>원정대</th><th>준 피해</th><th>막은 피해</th><th>회복량</th><th>남은 체력</th></tr></thead>
      <tbody>${b.members.map((m,i)=>`<tr><td>${s.team[i].name}<small class="result-role">${s.team[i].role}</small></td><td>${m.hit}</td><td>${m.blocked}</td><td>${m.healing}</td><td>${s.team[i].hp}</td></tr>`).join('')}</tbody></table>
     ${action('continue',`${b.reward!==undefined?'받을 캐릭터 선택':b.type==='boss'?'축복 선택':'탐험 계속'} ${icon('MoveRight',26)}`,'primary')}</section></div>`;
}
function endPage(){
  const won=s.scene==='finish',retreat=s.scene==='retreat';
  return `<section class="end"><div class="summarycard ${s.report?'completed':''}" >${frame}
    <span class="seal">${icon(won?'Flag':'Skull',48)}</span>
    ${cardTitle(won?'5층 체크포인트':retreat?'중도 귀환':'원정 실패')}${TownView.report()||`<p>${won?'네 층의 수문장을 모두 쓰러뜨렸습니다. 이번 원정은 이곳에서 마칩니다.':`${s.floor}층에서 원정대가 쓰러졌습니다. 스킬 조합을 바꿔 다시 도전하세요.`}</p>`}
    <div class="score">${[['통과한 층',s.floor-1],['전투 승리',s.stats.wins],['사건',s.stats.events],['보유 스킬',s.owned.flat().length],['남은 금화',s.gold]].map(([k,n])=>`<span><small>${k}</small><b>${n}</b></span>`).join('')}</div>
    <div class="final-jobs">${s.team.map((h,i)=>`<span>${face(i,'result-face')}${h.name} <b>${career(i)?.job||T.people[h.id].role}</b></span>`).join('')}</div>
    ${effectList()}${unfinished?action('leaveRecord',icon('ChevronLeft')+' 돌아가기','primary'):s.report?action('returnHome',icon('Castle')+' 도시로 귀환','primary'):action('restart',icon('RotateCcw')+' 새 원정','primary')}</div></section>`;
}
function effectList(){
  return `<div class="effects">${['bless','curse'].map(t=>`<div class="${t}"><strong>${icon(t==='bless'?'Sun':'Skull')} ${T.names[t]}　${s[t].length}개</strong>
    ${[...new Set(s[t])].map(id=>`<div ${effTip(id)}>${pic(T.effects[id][1])}<span>${T.effects[id][0]}</span><b>×${T.count(s[t],id)}</b></div>`).join('')||'<p>아직 없습니다.</p>'}</div>`).join('')}</div>`;
}
function displayPopup(){
  tip.hidden=true;
  scene.inert=!!overlay;
  $('#hud').inert=scene.inert;
  if(!overlay){popup.innerHTML='';return}
  if(overlay==='promotion'){
    popup.innerHTML=`<div class="veil"><section class="dialog promote" role="alertdialog" aria-labelledby="job-title" aria-describedby="job-warning" aria-modal="true">${frame}${promotionView()}</section></div>`;
    paintModels(popup);
    popup.querySelector('[data-do="close"]').focus({preventScroll:true});return;
  }
  const info={
    help:['원정 안내',`<div class="guide">
      <p><b>도시와 편성</b>주인공을 정하고 용병 2명을 길드에서 고용하세요. 광장 아래 인물 카드를 누르면 스킬을 구매하고 장착할 수 있습니다. 주점과 야영지 파티에서 호감도를 올리세요.</p>
      <p><b>성장과 귀환</b>수련원에서 포인트를 쓰고 의뢰를 수락하세요. 귀환하면 계약과 원정 스킬은 초기화되고 주인공의 성장, 영구 특성, 호감도와 금화는 유지됩니다. 다음 원정 자금은 최소 140 G입니다.</p>
      <p><b>직업 특성과 전직</b>개인별 장착 슬롯은 10칸입니다. 5점과 11점에 효과를 얻고 17점부터 전직을 선택합니다. 확정한 직업은 이번 원정에서 변경할 수 없습니다. 이후 장착 점수는 2차 특성에 적용됩니다.</p>
      <p><b>탐험</b>층마다 통로를 새로 고릅니다. 같은 통로가 다시 나올 수 있습니다. 기본 공격은 공통이며 전용 스킬은 해당 직업만 사용합니다.</p>
      <p><b>자동 전투</b>전사는 적에게 접근하고 마법사와 궁수는 거리를 유지합니다. 늑대는 후열을 노립니다. 수문장의 붉은 원이 차오르면 범위 안의 아군만 피해를 받습니다.</p>
      <p><b>축복과 저주</b>매 층 입장, 중간, 수문장 처치 후에 축복을 하나 고릅니다. 이어서 난이도에 따라 저주를 0~3개 고릅니다. 효과는 원정 내내 누적됩니다.</p>

      <small>Space　전투 일시 정지　　Esc　창 닫기　　현재 모험 자동 저장 · 전투는 시작 시점부터 재개</small></div>`],
    traits:['직업 특성과 전직',overlay==='traits'?heroTabs(inspecting,true)+traitsPanel(inspecting,true):''], effects:['축복과 저주',effectList()+TownView.effects()+'<p>아이콘에 마우스를 올려 효과를 확인하세요.</p>'],
    replace:['새 주인공으로 시작할까요?','<p>저장된 주인공과 레벨, 호감도, 진행 중인 원정이 새 기록으로 교체됩니다.</p>'+action('replace','새로 시작','subbtn warn')],
    reset:s.city?(s.started?['원정을 그만둘까요?','<p>도시로 돌아가면 용병 계약과 이번 원정의 스킬이 종료됩니다. 동료 호감도가 1씩 감소합니다.</p>'+action('retreat','중도 귀환','subbtn warn')]:
      ['처음 화면으로 돌아갈까요?','<p>현재 기록은 이어하기로 다시 열 수 있습니다.</p>'+action('restart','처음 화면','subbtn')]):
      ['원정을 포기할까요?','<p>현재 원정의 스킬과 금화, 모든 탐험 기록이 초기화됩니다.</p>'+action('restart','원정 포기','subbtn warn')],

  }[overlay];
  popup.innerHTML=`<div class="veil"><section class="dialog popup-${overlay}" role="dialog" aria-label="${info[0]}" aria-modal="true">${frame}${glyph('close','X','닫기')}${overlay==='traits'?'':cardTitle(info[0])}${info[1]}</section></div>`;
  paintModels(popup);
  popup.querySelector('button').focus({preventScroll:true});
}
function draw(){
  tip.hidden=true;
  const previousTraits=new Map($$('#stage .traitbox').map(el=>[el.dataset.trait,el.dataset.points]));
  saveCampaign();
  const pages={...TownView.pages,retreat:endPage,difficulty:difficultyPage,prep:loadout,assign:()=>lineup(true),manage:loadout,shop:loadout,gate,map:mapPage,event:eventPage,gift:choicePage,bless:choicePage,curse:choicePage,battle:battlePage,lost:endPage,finish:endPage};
  grid.className='scene-'+s.scene+(City.facilities.includes(s.scene)?' town':'');
  $('#sky').className=s.route===null||s.scene==='finish'?'':`world r${s.route}`;
  const last=scene.dataset.scene;
  const scroll=$('.list')?.scrollTop||0;
  scene.innerHTML=pages[s.scene]();scene.dataset.scene=s.scene;
  if(last!==s.scene)scene.animate([{opacity:.15},{opacity:1}],{duration:250});
  else if($('.list'))$('.list').scrollTop=scroll;
  for(const el of $$('#stage .traitbox')){
    const old=previousTraits.get(el.dataset.trait);
    if(old===undefined||old===el.dataset.points)continue;
    el.animate([{backgroundColor:'rgba(245,206,142,.18)'},{backgroundColor:'transparent'}],{duration:520});
    el.querySelector('.sum b').animate([{opacity:.35},{opacity:1}],{duration:300});
  }
  paintModels(scene);
  hud();displayPopup();
  arenaView=s.scene==='battle'?new ArenaView($('#board'),$('#unit-art'),s):null;
  if(arenaView){updateBattle([]);arenaView.draw(0)}
}

function setHP(id,h){
  const el=$('#'+id);
  el.classList.toggle('low',h.hp/h.max<.3);
  el.firstElementChild.style.width=(100*h.hp/h.max)+'%';
}
function updateBattle(events){
  const b=s.fight;
  $('#clock').textContent=(b.t/10).toFixed(1)+'초';
  for(const [i,h] of s.team.entries()){
    const m=b.members[i];
    $('#v'+i).textContent=h.hp+' / '+h.max;
    setHP('mon'+i,h);
    m.cooldowns.forEach((due,k)=>{
      const el=$('#cd'+i+k);
      if(el)el.textContent=!h.hp?'–':due===null?'지속':due<=b.t?'준비':((due-b.t)/10).toFixed(1);
    });
  }
  $('#log').innerHTML=b.log.slice(0,3).map(v=>`<p class="${v.color}">${v.msg}</p>`).join('')||'<p>전투 시작</p>';
  arenaView.push(events);
  if(events.length&&speed<=2)chime(events[0].kind==='enemy'?99:240,.15,.022,'triangle');
}
let timing=0,previous=performance.now(),resultDelay=0;
function loop(now){
  const elapsed=Math.min(90,now-previous);previous=now;
  if(!document.hidden&&!overlay&&!paused){
    if(s.scene==='battle'){
      timing+=elapsed*speed;
      while(timing>=100&&s.scene==='battle'){
        timing-=100;const acts=T.tick(s);updateBattle(acts);
        if(s.scene!=='battle')resultDelay=560;
      }
      arenaView.draw(s.scene==='battle'?timing/100:1);
    }else if(resultDelay>0&&(s.scene==='win'||s.scene==='lost')){
      resultDelay-=elapsed;
      arenaView?.draw(1,(560-resultDelay)/100);
      if(resultDelay<=0){
        if(s.scene==='lost'){if(s.city)City.settle(s);draw()}
        else {hud();scene.insertAdjacentHTML('beforeend',results());chime(790,.44)}
      }
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
function clearSelection(){slot=null;selected=null}
function enter(){$('#toast').classList.remove('on');s.scene='gate';tab='bag';clearSelection()}
function place(id,h,k){
  T.equip(s,id,h,k);clearSelection();
  chime(820,.18);
}
function doAction(key){
  const [op,a,b]=key.split(':'),n=Number(a),k=Number(b);
  if(overlay==='promotion'&&!['close','confirmJob'].includes(op))return;
  if(overlay&&overlay!=='promotion'&&!['inspect','close','restart','retreat','replace'].includes(op))return;
  if(!['sound','pause','speed'].includes(op))chime();
  switch(op){
    case 'sound':sound=!sound;chime(675,.26);hud();tip.hidden=true;return;
    case 'full':tip.hidden=true;(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast('브라우저의 F11 키를 사용하세요.'));return;
    case 'inspect':inspecting=n;displayPopup();return; case 'traits':case 'effects':case 'help':case 'reset':overlay=op;displayPopup();return;
    case 'close':{
      const old=pendingJob;pendingJob=null;overlay=null;displayPopup();
      if(old)scene.querySelector('[data-do="'+old.op+':'+old.key+'"]')?.focus({preventScroll:true});
      return;
    }
    case 'difficulty':if(s.scene!=='difficulty'||!Object.hasOwn(T.difficulties,a))return;s=T.start(a);s.scene='pick';break;
    case 'confirmMain':
      if(saved){overlay='replace';displayPopup();return}
      TownView.handle('confirmMain');break;
    case 'replace':overlay=null;TownView.handle('confirmMain');break;
    case 'resume':
      if(!saved)return;
      s=saved;editing=null;tab=s.scene==='shop'?'shop':'bag';paused=false;speed=1;timing=resultDelay=0;
      if(City.facilities.includes(s.scene))TownView.handle('visit',s.scene);
      break;
    case 'retreat':overlay=null;paused=false;s.scene='retreat';City.settle(s);break;
    case 'returnHome':s=City.returnHome(s);paused=false;timing=resultDelay=0;speed=1;editing=null;tab='bag';clearSelection();break;
    case 'restart':editing=null;bagPage=inspecting=0;unfinished=null;s=newGame();speed=1;paused=false;timing=resultDelay=0;tab='bag';clearSelection();overlay=null;break;
    case 'record':unfinished=s;s={...T.start(checkpoint.difficulty,checkpoint.ids),...checkpoint,floor:5,scene:'finish'};break;
    case 'leaveRecord':s=unfinished;unfinished=null;break;
    case 'manage':
      s.returnScene=s.scene;s.scene='manage';editing=a===undefined?null:n;
      tab='bag';bagPage=0;clearSelection();break;
    case 'hero':
      if(s.scene==='city')s.scene='prep';
      if(editing===null)tab=s.scene==='shop'||(s.scene==='prep'&&!s.owned[n].length)?'shop':'bag';
      editing=n;bagPage=0;clearSelection();$('#toast').classList.remove('on');break;
    case 'roster':if(s.city&&s.scene==='prep')s.scene='city';editing=null;tab='bag';bagPage=0;clearSelection();$('#toast').classList.remove('on');break;
    case 'preview':case 'job':
      if(editing===null||s.jobs[editing]||!Object.hasOwn(T.pathsFor(s,editing),a))return;
      if(op==='job'&&!T.canPromote(s,editing,a))return;
      pendingJob={h:editing,key:a,op};overlay='promotion';$('#toast').classList.remove('on');displayPopup();return;
    case 'confirmJob':{
      if(overlay!=='promotion'||pendingJob?.op!=='job'||editing!==pendingJob.h)return;
      const {h,key}=pendingJob;pendingJob=null;overlay=null;
      if(T.promote(s,h,key)){
        clearSelection();toast(s.team[h].name+' · '+s.team[h].role+' 전직 완료');chime(880,.4);
        draw();$('.masteries')?.animate([{filter:'brightness(1.7)'},{filter:'brightness(1)'}],{duration:580});return;
      }
      toast('전직에 필요한 특성 점수를 확인하세요.');break;
    }
    case 'auto':T.autoEquip(s,editing);bagPage=0;clearSelection();tab='bag';break;
    case 'bag':case 'store':tab=op==='bag'?'bag':'shop';clearSelection();bagPage=0;break;
    case 'prev':bagPage--;break;
    case 'next':bagPage++;break;
    case 'buy':
      if(s.city&&!s.started&&City.spendable(s)<T.price(s,editing,n))return;
      if(T.buy(s,editing,n)){toast(s.team[editing].name+' 보관함 · '+T.skills[n][0]+' 구매 완료');chime(920,.24)}
      break;
    case 'unequip':
      T.unequip(s,n,k);tab='bag';clearSelection();break;
    case 'slot':
      if(selected!==null)place(selected,n,k);
      else if(slot&&slot[0]===n&&slot[1]===k){T.unequip(s,n,k);clearSelection()}
      else if(slot&&s.slots[slot[0]][slot[1]]!==null)place(s.slots[slot[0]][slot[1]],n,k);
      else{slot=[n,k];tab='bag'}break;
    case 'select':{
      const free=s.slots[editing].indexOf(null);
      if(slot)place(n,...slot);
      else if(free>=0)place(n,editing,free);
      else selected=selected===n?null:n;
      break;
    }
    case 'depart':
      editing=null;bagPage=0;clearSelection();
      if(s.scene==='prep')enter();
      else if(s.scene==='manage')s.scene=s.returnScene;
      else s.scene='map';
      break;
    case 'back':if(s.scene==='gate'&&s.floor===1)s.scene=s.city?'city':'prep';break;
    case 'route':if(s.city&&!s.started)City.launch(s,n);else T.enterRoute(s,n);break;
    case 'go':$('#toast').classList.remove('on');T.visit(s,n,k);tab=s.scene==='shop'?'shop':'bag';clearSelection();timing=0;paused=false;break;
    case 'act':{const msg=T.incident(s,n);if(msg)toast(msg);break}
    case 'takegold':s.gold+=55;toast('금화 55 G 획득');s.scene='map';break;
    case 'assign':{const id=s.reward;if(T.assignReward(s,n))toast(s.team[n].name+' 보관함 · '+T.skills[id][0]+' 획득');break} case 'claim':
      if(s.scene==='gift')T.offerReward(s,n);
      else {
        toast(T.names[s.scene]+' · '+T.effects[a][0]);
        T.choose(s,a);
        if(s.scene==='finish'){
          if(s.city)City.settle(s);
          saveFinish();
        }
      }
      break;
    case 'pause':if(s.scene!=='battle')return;
      paused=!paused;$('#pauseveil').hidden=!paused;
      $('[data-do="pause"]').innerHTML=icon(paused?'Play':'Pause');
      $('[data-do="pause"]').setAttribute('aria-label',paused?'재개':'일시 정지');return;
    case 'speed':speed=speed===4?1:speed*2;$('[data-do="speed"]').textContent=speed+'×';return;
    case 'continue':T.continueWin(s);break;
    default:if(!TownView.handle(op,a,n,k))return;
  }
  draw();
}
document.addEventListener('click',e=>{
  if(overlay&&e.target.classList.contains('veil'))return doAction('close');
  const el=e.target.closest('[data-do]');
  if(el&&!el.disabled)doAction(el.dataset.do);
});
document.addEventListener('keydown',e=>{
  if(overlay==='promotion'&&e.key==='Tab'){
    e.preventDefault();
    const buttons=popup.querySelectorAll('button');
    buttons[buttons.length>1&&document.activeElement===buttons[0]?1:0].focus();return;
  }
  if(e.key==='Escape'){
    if(overlay)doAction('close');
    else if(slot||selected!==null){clearSelection();draw()}
    else if(editing!==null)doAction('roster');else if(s.scene==='manage')doAction('depart');
    else if(s.scene==='pick')doAction('pickBack');
    else if(City.facilities.includes(s.scene)&&s.scene!=='city')doAction('visit:city');
  }else if(e.code==='Space'&&s.scene==='battle'&&!overlay){
    e.preventDefault();if(!e.repeat)doAction('pause');
  }
});
document.addEventListener('fullscreenchange',hud);
function slotPreview(target){
  const slotButton=target.closest('.socket')?.querySelector('.slot');
  if(!slotButton)return '';
  const [,h,k]=slotButton.dataset.do.split(':').map(Number);
  const id=selected??(slot?s.slots[slot[0]][slot[1]]:null);
  if(!target.closest('.unequip')&&id===null)return '';
  const preview={...s,team:s.team.map(h=>({...h})),jobs:s.jobs.slice(),slots:s.slots.map(row=>row.slice())};
  if(target.closest('.unequip'))T.unequip(preview,h,k);
  else T.equip(preview,id,h,k);
  const old=T.heroTraits(s,h),next=T.heroTraits(preview,h);
  return Object.keys(old).filter(key=>old[key].points!==next[key].points)
    .map(key=>`\n${T.treeFor(s,h)[key].name}  ${old[key].points} → ${next[key].points}점 · ${next[key].maxed&&!s.jobs[h]?T.pathsFor(s,h)[key].job+' 전직 가능':next[key].level?next[key].level+'단계':'잠김'}`).join('');
}
document.addEventListener('pointermove',e=>{
  const target=e.target.closest('[data-tip]');
  if(!target||drag!==null||e.pointerType==='touch'){tip.hidden=true;return}
  const text=target.dataset.tip+slotPreview(target);
  if(tip.textContent!==text)tip.textContent=text;
  tip.hidden=false;
  const rect=grid.getBoundingClientRect();
  tip.style.left=Math.max(12,Math.min(1588-tip.offsetWidth,(e.clientX-rect.left)/scale+18))+'px';
  tip.style.top=Math.max(12,Math.min(888-tip.offsetHeight,(e.clientY-rect.top)/scale+20))+'px';
});
grid.addEventListener('pointerleave',()=>tip.hidden=true);
document.addEventListener('dragstart',e=>{
  const source=e.target.closest('[data-id]');
  if(!source||overlay)return e.preventDefault();
  drag=Number(source.dataset.id);e.dataTransfer.setData('text/plain',String(drag));
  tip.hidden=true;grid.classList.add('drag');
});
document.addEventListener('dragover',e=>{
  if(drag!==null&&e.target.closest('.slot,.storage'))e.preventDefault();
});
document.addEventListener('drop',e=>{
  const dest=e.target.closest('.slot');
  if(drag===null||editing===null||(!dest&&!e.target.closest('.storage')))return;
  e.preventDefault();
  if(dest){
    const [,i,k]=dest.dataset.do.split(':').map(Number);
    if(s.slots[i][k]!==drag)place(drag,i,k);
  }else{
    const k=s.slots[editing].indexOf(drag);
    if(k>=0){T.unequip(s,editing,k);clearSelection()}
  }
  drag=null;grid.classList.remove('drag');draw();
});
document.addEventListener('dragend',()=>{drag=null;grid.classList.remove('drag')});
$('#dust').innerHTML=Array.from({length:44},(_,i)=>`<i style="left:${(i*73)%100}%;top:${(i*37)%100}%;animation-delay:-${i*.41}s"></i>`).join('');
draw();
