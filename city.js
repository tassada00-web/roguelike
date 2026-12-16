'use strict';

// The campaign survives a return to town. Equipment, promotions, the quest
// and the expedition's temporary talents last only for the current contract.
const City = (T=>{
  const fee=10,drinkPrice=10,stipend=140;
  const traits=[
    {name:'검의 기억',icon:'Sword',text:'기본 공격 피해 +2',cost:55,atk:2},
    {name:'강철 심장',icon:'Heart',text:'최대 체력 +28',cost:45,hp:28},
    {name:'별의 수호',icon:'Shield',text:'매 전투 시작 시 보호막 +12',cost:60,shield:12},
    {name:'바람의 호흡',icon:'Waves',text:'기본 공격 간격 0.1초 단축',cost:65,haste:1}
  ];
  const talents=[
    {name:'불씨',icon:'Flame',text:'기본 공격 피해 +3',atk:3},
    {name:'산의 기운',icon:'Mountain',text:'최대 체력 +40',hp:40},
    {name:'수호의 맹세',icon:'ShieldHalf',text:'매 전투 시작 시 보호막 +18',shield:18},
    {name:'첫 번개',icon:'Zap',text:'기본 공격 간격 0.2초 단축',haste:2},
    {name:'길잡이',icon:'Compass',text:'원정 시작 시 금화 +50 G',gold:50},
    {name:'돌격',icon:'Swords',text:'기본 공격 피해 +2 · 체력 +16',atk:2,hp:16},
    {name:'별빛 걸음',icon:'Footprints',text:'공격 간격 0.1초 단축 · 보호막 +9',haste:1,shield:9},
    {name:'불굴',icon:'Crown',text:'최대 체력 +22 · 보호막 +10',hp:22,shield:10}
  ];
  const quests=[
    {name:'황금의 통로',icon:'Coins',desc:'황금의 통로에서 축복 2개 선택',hint:'1층에 황금의 통로가 열립니다.',goal:2,reward:60,xp:2,progress:s=>s.stats.golden||0},
    {name:'정예 사냥',icon:'Skull',desc:'정예 전투에서 2번 승리',hint:'각 층 중간 지점 이후에 정예가 나타납니다.',goal:2,reward:100,xp:3,progress:s=>s.stats.elite},
    {name:'성문 너머',icon:'Castle',desc:'수문장 2명 처치',hint:'각 층의 마지막 전투를 돌파하세요.',goal:2,reward:75,xp:2,progress:s=>s.stats.bosses||0}
  ];
  const facilities=['city','recruit','training','inn','market','quests','talent'];
  const level=c=>1+Math.floor(c.xp/3);
  const points=c=>Math.min(4,level(c))-c.luck-c.choice;
  const bondBonus=v=>v<0?-2:v>=5?2:v>=2?1:0;
  const gain=(c,id,n)=>{
    c.bonds[id]=Math.max(-5,Math.min(10,c.bonds[id]+n));
    if(c.bonds[id]>=3)c.stories[id]=true;
  };
  const hired=s=>s.team.slice(1);
  const ready=s=>s.team.length===3;
  const spendable=s=>s.gold-(3-s.team.length)*fee;
  const onTeam=(s,id)=>s.team.some(unit=>unit.id===id);
  function refresh(s){
    const c=s.city;
    // Recalculate from the base value. An inn visit or a slot swap must not
    // compound a previous bonus, resurrect anyone or wipe damage in a dungeon.
    const bonuses=hired(s).map(u=>bondBonus(c.bonds[u.id]));
    for(const [i,u] of s.team.entries()){
      u.bondAtk=i?bonuses[i-1]:bonuses.reduce((n,x)=>n+x,0);
      u.atk=T.people[u.id].atk+T.basicAttackBonus+u.bondAtk+(u.extraAtk||0);
    }
  }
  const jobsOf=list=>[...new Set(list.map(id=>T.people[id].kind))].sort().join();
  function rotate(s,previous=[]){
    const c=s.city;
    // Four different people and at least one changed class between boards.
    const pool=T.shuffle(T.people.filter(p=>!onTeam(s,p.id)).map(p=>p.id));
    const board=pool.splice(0,4);
    if(jobsOf(board)===jobsOf(previous)){
      const index=board.findIndex((_,i)=>pool.some(id=>jobsOf(board.with(i,id))!==jobsOf(previous)));
      if(index>=0)board[index]=pool.find(id=>jobsOf(board.with(index,id))!==jobsOf(previous));
    }
    c.board=board;c.drinks=[];
  }
  function morning(difficulty,c,gold=stipend){
    const s=T.start(difficulty,[c.main]);
    s.city=c;s.scene='city';s.gold=gold;
    s.quest=null;s.bench={};s.talentOrder=T.shuffle(talents.map((_,i)=>i));
    rotate(s,c.board);refresh(s);
    return s;
  }
  function start(difficulty,id){
    return morning(difficulty,{main:id,day:1,xp:0,luck:0,choice:0,traits:[],
      bonds:T.people.map(()=>0),stories:T.people.map(()=>false),board:[]});
  }
  function rest(s){
    if(!['city','recruit'].includes(s.scene))return false;
    s.city.day++;rotate(s,s.city.board);
    return true;
  }
  const fields=['team','owned','slots','jobs'];
  function hire(s,id,slot){
    if(s.scene!=='recruit'||![1,2].includes(slot)||slot>s.team.length||
      !s.city.board.includes(id)||onTeam(s,id))return false;
    if(s.team[slot])s.bench[s.team[slot].id]=Object.fromEntries(fields.map(key=>[key,s[key][slot]]));
    else{
      if(s.gold<fee)return false;
      s.gold-=fee;
    }
    const prev=s.bench[id],starter=T.start(s.difficulty,[id]);
    for(const key of fields)s[key][slot]=prev?prev[key]:starter[key][0];
    delete s.bench[id];refresh(s);return true;
  }
  function dismiss(s,h){
    if(s.scene!=='recruit'||![1,2].includes(h)||!s.team[h])return false;
    const id=s.team[h].id;
    s.bench[id]=Object.fromEntries(fields.map(key=>[key,s[key].splice(h,1)[0]]));
    s.gold+=fee;refresh(s);return true;
  }
  function swap(s){
    if(!['city','recruit'].includes(s.scene)||!ready(s))return false;
    for(const key of fields)[s[key][1],s[key][2]]=[s[key][2],s[key][1]];
    refresh(s);return true;
  }
  function train(s,key,n){
    const c=s.city;
    if(s.scene!=='training'||!['luck','choice'].includes(key)||![1,-1].includes(n)||
       c[key]+n<0||c[key]+n>2||(n>0&&points(c)<1))return false;
    c[key]+=n;return true;
  }
  function trade(s,id,sell=false){
    const t=traits[id],bag=s.city.traits;
    if(s.scene!=='market'||!t||bag.includes(id)!==sell)return false;
    if(sell){s.gold+=Math.floor(t.cost/2);bag.splice(bag.indexOf(id),1)}
    else{
      if(spendable(s)<t.cost)return false;
      s.gold-=t.cost;bag.push(id);
    }
    return true;
  }
  function drink(s,id){
    const c=s.city;
    if(s.scene!=='inn'||!hired(s).some(m=>m.id===id)||c.bonds[id]>=10||
       c.drinks.includes(id)||spendable(s)<drinkPrice)return false;
    s.gold-=drinkPrice;c.drinks.push(id);gain(c,id,2);refresh(s);return true;
  }
  function party(s){
    if(s.scene!=='event'||s.incident!=='rest')return false;
    for(const u of hired(s))gain(s.city,u.id,2);
    refresh(s);s.scene='map';return true;
  }
  const choices=s=>s.talentOrder.slice(0,3+s.city.choice);
  const randomTraits=s=>s.talentOrder.slice(5,5+s.city.luck);
  function chooseTalent(s,id){
    if(s.scene!=='talent'||!ready(s)||!choices(s).includes(id))return false;
    s.talent=id;s.routeOptions=s.quest===0?[0,4]:[0,1];s.scene='gate';return true;
  }
  const bonuses=s=>[
    ...s.city.traits.map(i=>traits[i]),
    ...randomTraits(s).map(i=>talents[i]),
    talents[s.talent]
  ];
  function launch(s,route){
    if(s.floor!==1||s.started||!choices(s).includes(s.talent)||!ready(s)||!T.enterRoute(s,route))return false;
    s.started=true;
    const main=s.team[0];
    for(const t of bonuses(s)){
      main.max+=t.hp||0;main.hp=main.max;
      main.extraAtk=(main.extraAtk||0)+(t.atk||0);
      main.extraShield=(main.extraShield||0)+(t.shield||0);
      main.interval-=t.haste||0;s.gold+=t.gold||0;
    }
    refresh(s);return true;
  }
  function settle(s){
    if(!s.started||s.report||!['finish','lost','retreat'].includes(s.scene))return;
    const c=s.city,quest=quests[s.quest],done=quest&&quest.progress(s)>=quest.goal;
    const won=s.scene==='finish',delta=won?2:s.scene==='lost'?-2:-1;
    const xp=(s.stats.bosses||0)+(done?quest.xp:0),reward=done?quest.reward:0;
    c.xp+=xp;s.gold+=reward;
    for(const u of hired(s))gain(c,u.id,delta);
    s.report={xp,reward,delta};
  }
  function returnHome(s){
    if(!s.report)return s;
    const c=s.city;c.day++;
    return morning(s.difficulty,c,Math.max(stipend,s.gold));
  }
  return {traits,talents,quests,bonuses,facilities,level,points,fee,drinkPrice,bondBonus,spendable,ready,onTeam,hired,
    start,rest,hire,dismiss,swap,train,trade,drink,party,choices,randomTraits,chooseTalent,launch,settle,returnHome};
})(typeof module!=='undefined'?require('./tower.js'):Tower);
if(typeof module!=='undefined')module.exports=City;
