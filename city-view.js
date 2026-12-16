'use strict';

// City screens share the expedition's action dispatcher, icon set and portraits.
const TownView=(()=>{
  const roles=[
    ['#f1b192','전열에서 적의 공격을 받아 내며 동료를 지킵니다.'],
    ['#cebbff','원거리 주문으로 적을 얼리거나 무리 전체에 피해를 줍니다.'],
    ['#94dec2','먼 거리에서 빠른 화살로 약한 적을 추적합니다.'],
    ['#deb4f5','적의 후방에 침투해 기습과 독으로 표적을 처치합니다.'],
    ['#f7d27d','약해진 동료를 치유하고 보호막과 찬가로 전투를 돕습니다.']
  ];
  const spots=[
    ['training','별빛 수련원','레벨 특성','Sparkles',19,36],
    ['recruit','용병 길드','고용 · 편성','Swords',50,42],
    ['inn','달빛 주점','술과 이야기','Heart',82,36],
    ['market','특성 상점','구매 · 판매','Gem',19,72],
    ['quests','의뢰 게시판','도전 퀘스트','ScrollText',82,72]
  ];
  const signed=n=>n>0?'+'+n:String(n);
  const bond=id=>s.city.bonds[id];
  const heart=id=>'<span class="affinity '+(bond(id)<0?'negative':'')+'">'+icon('Heart',18)+' 호감도 '+signed(bond(id))+'</span>';
  const klass=u=>T.classNames[u.kind];
  const activeSlot=()=>Math.min(2,s.team.length);
  let selected=0,slotNo=1,guest=0,story=false;
  function portrait(person,css='',key=null){
    const {kind,art}=person,job=T.paths[kind][key];
    const attrs='data-portrait="'+(key||'base')+'"';
    if(art<0)return `<span class="face ${css} ${job?'skin-'+job.art:''}" ${attrs} style="--p:${kind*50}%"></span>`;
    const advanced=job&&kind>=3;
    const x=advanced?Object.keys(T.paths[kind]).indexOf(key)*50:art%4*100/3;
    const y=advanced?person.id>=5:art>=4;
    return `<span class="face extra-face ${css}" ${attrs}><i class="${advanced?kind===3?'rogue-skin':'priest-skin':''}" style="background-position:${x}% ${y?100:0}%"></i></span>`;
  }
  function pick(){
    const u=T.people[selected];
    return `<section class="town-pick">
      ${heading('주인공 선택','원정대를 이끌 한 사람을 고르세요. 주인공은 1번 자리에 고정됩니다.')}
      <div class="portraits">${T.people.map(p=>action('pick:'+p.id,
        `${portrait(p,'portrait')}${frame}<span class="pennant">${icon(p.icon,24)}</span>
        ${selected===p.id?'<span class="picked">'+icon('Check',21)+'</span>':''}
        <span class="person-name"><b>${p.name}</b> <small>${klass(p)} · ${p.gender}</small></span>`,
        'person '+(selected===p.id?'chosen':''),`style="--accent:${roles[p.kind][0]}" aria-pressed="${selected===p.id}"`)).join('')}</div>
      <div class="town-actions">${action('pickBack',icon('ChevronLeft')+'난이도','subbtn')}<div><b>${u.name}　·　${u.role}</b><p>${roles[u.kind][1]}</p></div>
      ${action('confirmMain','주인공 확정 '+icon('MoveRight',27),'primary')}</div></section>`;
  }
  function info(){
    const c=s.city;
    return `<div class="town-info">${icon('Sun',22)} ${c.day}일차 <span></span> ${s.team[0].name}　Lv. ${City.level(c)}
    <i data-tip="경험치 3마다 레벨이 오릅니다. 레벨 포인트는 총 4점까지 얻습니다.">경험치 ${c.xp%3} / 3</i><span></span>${icon('Sparkles',19)} ${City.points(c)} P</div>`;
  }
  function plaza(){
    const complete=City.ready(s);
    return `<section class="plaza">
      <div class="town-map">${spots.map(([id,name,desc,g,x,y])=>action('visit:'+id,
        `<i>${icon(g,30)}</i><span><b>${name}</b><small>${id==='quests'&&s.quest!==null?City.quests[s.quest].name:id==='training'?desc+' · '+City.points(s.city)+' P':desc}</small></span>`,
        'place '+id,`style="left:${x}%;top:${y}%"`)).join('')}
        <div class="plaza-caption"><small>거울탑 기슭</small><h1>루멘 광장</h1></div>
        ${action('tomorrow',icon('Moon',19)+'하루 보내기','subbtn tomorrow','data-tip="고용한 동료와 장비를 유지하고 내일의 용병 게시판을 확인합니다."')}
      </div>
      <div class="party-dock">
        <div class="dock-title"><b>${icon('Shield',20)} 원정대　${s.team.length} / 3</b>
        <span>인물을 선택하면 스킬과 전직을 설정합니다.</span>
        ${complete?action('swap',icon('MoveHorizontal',17)+' 2 · 3번 교대','dock-swap'):''}</div>
        <div class="dock-row">${[0,1,2].map(i=>{
          const u=s.team[i];
          return u?action('hero:'+i,`${face(i,'dock-face')}<span><small>${i+1}　${i?'용병':'주인공 '+icon('Lock',14)}</small>
            <b>${u.name} <em>${u.role}</em></b>${i?heart(u.id):'<small>기본 공격 '+u.atk+' · 장착 '+s.slots[i].filter(v=>v!==null).length+'</small>'}</span>${icon('Settings',22)}`,'dock-slot'):
            action('board:'+i,`${icon('Plus',30)}<span><small>${i+1}　빈자리</small><b>용병 고용</b></span>`,'dock-slot vacant');
        }).join('')}${action(complete?'visit:talent':'visit:recruit',(complete?'모험 준비':'용병 길드')+icon('MoveRight',28),'primary')}</div>
      </div></section>`;
  }
  function building(title,desc,body,footer=''){
    return `<section class="building"><div class="building-head">${action('visit:city',icon('ChevronLeft',19)+'광장','subbtn')}${heading(title,desc)}</div>
      ${body}<div class="building-foot">${footer}</div></section>`;
  }
  function board(){
    const u=s.team[slotNo],full=City.ready(s);
    const title=u?u.name+' 교체':(slotNo+1)+'번 용병 고용';
    const slots=[1,2].map(i=>action('slotPick:'+i,(i+1)+'번　'+(s.team[i]?.name||'빈자리'),slotNo===i?'subbtn selected':'subbtn',i>s.team.length?'disabled':'')).join('');
    return building('용병 길드',`오늘의 용병 4명 중 한 명을 선택하세요. 출발 전에는 고용비를 돌려받습니다.`,
      `<div class="guild-bar"><strong>${title}</strong>${slots}${u?action('dismiss:'+slotNo,'고용 해제','subbtn'):''}
        ${full?action('swap',icon('MoveHorizontal',18)+' 자리 교대','subbtn'):''}
        ${action('tomorrow',icon('Moon',18)+'하루 보내기','subbtn')}</div>
       <div class="candidates">${s.city.board.map(id=>{
          const p=T.people[id],index=s.team.findIndex(m=>m.id===id);
          const label=index>=0?(index+1)+'번 고용 중':u?u.name+' 대신 고용':'고용　'+City.fee+' G';
          return action('hire:'+id,`${portrait(p,'portrait')}${frame}<div class="candidate-info"><small>${icon(p.icon)} ${klass(p)} · ${p.gender}</small><h2>${p.name}</h2>${heart(id)}
            <p>체력 ${p.hp}　·　기본 공격 ${p.atk+1}</p></div><b>${label}</b>`,'candidate',index>=0?'disabled':'');
        }).join('')}</div>`,
        `<p>${icon('Info',20)} 계약은 한 번의 원정 동안 유지됩니다. 다시 만난 용병은 이전 호감도를 기억합니다.</p>`+
        action('visit:city',full?'편성 완료 '+icon('Check'):'광장으로','primary'));
  }
  function training(){
    const c=s.city,pts=City.points(c);
    return building('별빛 수련원','주인공의 레벨 포인트를 배분하세요. 출발 전에는 언제든 무료로 다시 설정할 수 있습니다.',
      `<div class="training-top">${face(0,'crop')}<div><h2>${s.team[0].name}　Lv. ${City.level(c)}</h2><p>경험치 ${c.xp%3} / 3　·　수문장 처치와 도전 완료로 획득</p></div><b>남은 포인트　${pts} P</b></div>
      <div class="lessons">${[['luck','Dices','뜻밖의 행운','시작 시 주인공에게 무작위 특성을 추가로 부여합니다.',0],['choice','Sparkles','가능성의 눈','모험 준비에서 고를 수 있는 재능 후보가 늘어납니다.',3]].map(([key,g,name,text,base])=>
        `<article class="lesson">${frame}${icon(g,44)}<h2>${name}</h2><p>${text}</p>
          <div class="rankbar">${action('train:'+key+':-1','−','subbtn',c[key]?'':'disabled')}
            ${[0,1,2].map(i=>`<b class="${i===c[key]?'active':''}">${base+i}개</b>`).join('')}
            ${action('train:'+key+':1','+','subbtn',!pts||c[key]===2?'disabled':'')}</div></article>`).join('')}</div>`,
      '<p>경험치 3마다 레벨 상승　·　레벨 포인트는 최대 4점까지 획득합니다.</p>'+action('visit:city','설정 완료 '+icon('Check'),'primary'));
  }
  function market(){
    return building('특성 상점',s.team[0].name+'의 영구 특성입니다. 구매한 효과는 매 원정에 적용되며, 판매하면 사라집니다.',
      `<div class="wares">${City.traits.map((t,i)=>{
        const owned=s.city.traits.includes(i);
        return `<article class="ware ${owned?'owned':''}">${frame}<small>${owned?'보유 중':'영구 특성'}</small>
        <i>${icon(t.icon,46)}</i><h2>${t.name}</h2><p>${t.text}</p>
        ${action((owned?'sell:':'purchase:')+i,owned?'판매　+'+Math.floor(t.cost/2)+' G':'구매　'+t.cost+' G','subbtn',!owned&&City.spendable(s)<t.cost?'disabled':'')}</article>`;
      }).join('')}</div>`,
      `<p>용병 고용비를 제외한 사용 가능 금화　${coins(City.spendable(s))}</p>`+action('visit:city','광장으로 '+icon('MoveRight'),'primary'));
  }
  function challenges(){
    return building('의뢰 게시판','이번 원정에서 도전할 퀘스트를 하나 고르세요. 보상은 조건을 달성한 뒤 귀환할 때 받습니다.',
      `<div class="wares quests">${City.quests.map((q,i)=>`<article class="ware ${s.quest===i?'owned':''}">${frame}
       <i>${icon(q.icon,49)}</i><h2>${q.name}</h2><strong>${q.desc}</strong><p>${q.hint}</p>
       <div class="pay">${coins(q.reward)}　·　경험치 +${q.xp}</div>${action('quest:'+i,s.quest===i?'수락 취소':'도전 수락','subbtn')}</article>`).join('')}</div>`,
      `<p>${s.quest===null?'의뢰 없이도 출발할 수 있습니다.':'수락한 의뢰　'+City.quests[s.quest].name}</p>`+action('visit:city','광장으로 '+icon('MoveRight'),'primary'));
  }
  function inn(){
    const u=s.team[guest];
    if(!u)return building('달빛 주점','함께 온 동료에게 술을 사거나 지난 이야기를 들어 보세요.',
      '<div class="empty-inn">'+icon('Heart',55)+'<h2>아직 동료가 없습니다.</h2>'+action('visit:recruit','용병 고용하기','primary')+'</div>');
    const id=u.id,c=s.city,bonus=City.bondBonus(bond(id)),drank=c.drinks.includes(id);
    return building('달빛 주점','술 한 잔은 하루에 한 사람당 한 번 대접할 수 있습니다.',
      `<div class="tavern">${frame}${face(guest,'tavern-face')}<div class="talk">
      <div class="tabs">${City.hired(s).map((m,i)=>action('guest:'+(i+1),m.name,guest===i+1?'on':'')).join('')}</div>
      <div class="bond-head"><h2>${u.name}</h2>${heart(id)}</div>
      <div class="bond-line"><b>${bonus<0?'불화':bonus?'시너지':'동행'}</b>　두 사람의 기본 공격 ${signed(bonus)}</div>
      <p>호감도 0 미만은 두 사람 모두 공격 −2, 2 이상은 +1, 5 이상은 +2입니다.</p>
      <blockquote>${story?'“'+u.story+'”':drank?'“오늘은 내가 말을 너무 많이 했나 봐. 한 잔 고마워.”':bond(id)<0?'“지난번 일은 아직 마음에 걸려. 잠시 얘기할까?”':'“다음 원정은 어디로 갈 생각이야? 같이 가면 좋겠어.”'}</blockquote>
      <div class="rounds">${action('drink:'+id,drank?'오늘 대접 완료':bond(id)>=10?'최고 호감도':'술 사주기　'+City.drinkPrice+' G · +2','subbtn',drank||bond(id)>=10||City.spendable(s)<City.drinkPrice?'disabled':'')}
      ${action('story',c.stories[id]?icon('BookOpen',18)+(story?'대화로':'과거 이야기'):icon('Lock',17)+'호감도 3에 개방','subbtn',c.stories[id]?'':'disabled')}</div></div></div>`,
      '<p>원정 완주 +2　·　전멸 −2　·　중도 귀환 −1　·　야영지 파티 +2</p>'+action('visit:city','광장으로 '+icon('MoveRight'),'primary'));
  }
  function talentPage(){
    const describe=t=>`<span data-tip="${t.text}">${t.name}</span>`;
    const extra=City.randomTraits(s).map(i=>describe(City.talents[i]));
    return building('시작 재능 선택',s.team[0].name+'에게 이번 원정 동안 적용할 재능을 하나 고르세요.',
      `<div class="talent-info">무작위 특성　<b>${extra.join(' · ')||'없음'}</b>　　영구 특성　<b>${s.city.traits.map(i=>describe(City.traits[i])).join(' · ')||'없음'}</b></div>
       <div class="choices">${City.choices(s).map(i=>{
         const t=City.talents[i];
         return action('talent:'+i,`${frame}<i>${icon(t.icon,45)}</i><h2>${t.name}</h2><p>${t.text}</p><strong>선택 ${icon('MoveRight',20)}</strong>`,'talent');
       }).join('')}</div>`,
      '<p>'+icon('ScrollText')+'　'+(City.quests[s.quest]?.desc||'수락한 도전 퀘스트가 없습니다.')+'</p>'+action('visit:quests','의뢰 게시판','subbtn'));
  }
  function questLine(){
    const q=City.quests[s.quest];
    return q?`<span class="quest-line" data-tip="${q.desc} · 보상 ${q.reward} G / 경험치 +${q.xp}">${icon('ScrollText',18)} ${q.name}　${q.progress(s)>=q.goal?'완료':q.progress(s)+' / '+q.goal}</span>`:'';
  }
  function effects(){
    if(!s.started)return '';
    return `<section class="journey"><div><b>${s.team[0].name}의 시작 특성</b> ${questLine()}</div>
      <p>${City.bonuses(s).map(t=>`<span data-tip="${t.text}">${icon(t.icon,18)} ${t.name}</span>`).join('')}</p>
      ${City.hired(s).map(u=>`<div>${u.name} ${heart(u.id)} <small>두 사람의 기본 공격 ${signed(u.bondAtk)}</small></div>`).join('')}
    </section>`;
  }
  function report(){
    const r=s.report;
    return r?`<p class="report">${questLine()}　경험치 +${r.xp}　·　의뢰 보상 +${r.reward} G　·　동료 호감도 ${signed(r.delta)}</p>`:'';
  }
  const pages={pick,city:plaza,recruit:board,training,market,quests:challenges,inn,talent:talentPage};
  function visit(name){
    if(!City.facilities.includes(name)||name==='talent'&&!City.ready(s))return;
    slotNo=activeSlot();guest=1;story=false;s.scene=name;
  }
  function handle(op,a,n,k){
    switch(op){
      case 'pick':selected=n;break;
      case 'pickBack':s=newGame();break;
      case 'confirmMain':s=City.start(s.difficulty,selected);break;
      case 'visit':visit(a);break;
      case 'board':visit('recruit');slotNo=Math.min(n,s.team.length);break;
      case 'tomorrow':City.rest(s);toast(s.city.day+'일차 · 새 용병 명단이 도착했습니다.');break;
      case 'slotPick':slotNo=n;break;
      case 'hire':if(City.hire(s,n,slotNo)){toast(T.people[n].name+' 합류');slotNo=activeSlot()}break;
      case 'dismiss':City.dismiss(s,n);slotNo=activeSlot();break;
      case 'swap':City.swap(s);break;
      case 'train':City.train(s,a,k);break;
      case 'quest':s.quest=s.quest===n?null:n;break;
      case 'purchase':case 'sell':City.trade(s,n,op==='sell');break;
      case 'guest':guest=n;story=false;break;
      case 'story':story=!story;break;
      case 'drink':if(City.drink(s,n)){story=false;toast(T.people[n].name+' · 호감도 +2')}break;
      case 'talent':City.chooseTalent(s,n);break;
      case 'party':if(City.party(s))toast('모닥불 파티 · 두 동료의 호감도 +2');break;
      default:return false;
    }
    return true;
  }
  return {portrait,pages,info,handle,questLine,report,effects};
})();
