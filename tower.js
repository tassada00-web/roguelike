/* Game rules. Combat runs in 100 ms steps, independent of rendering and replay speed. */
'use strict';
const Tower = (() => {
  const heroes = [
    {name:'카일', role:'수호 전사', icon:'Shield', hp:220, atk:9, interval:16},
    {name:'세레나', role:'비전 마법사', icon:'Sparkles', hp:136, atk:15, interval:19},
    {name:'린', role:'바람 궁수', icon:'BowArrow', hp:152, atk:10, interval:12}
  ];

  // An immutable person ID identifies a companion across contracts. Only their
  // class selects rules, never the slot they happen to occupy on this trip.
  const classes=[...heroes,
    {role:'그림자 도적',icon:'VenetianMask',hp:164,atk:11,interval:11},
    {role:'빛의 사제',icon:'Sun',hp:148,atk:10,interval:18}
  ];
  const classNames=['전사','마법사','궁수','도적','사제'];
  const people=[
    ['카일',0,-1,'북문을 지키던 날, 마지막 마차를 보내느라 성문 밖에 혼자 남았어. 이 붉은 목도리는 그 마차의 아이가 보내온 거야.'],
    ['루시안',1,1,'도서관에서 지워진 별자리를 찾다가 내 스승의 필체를 봤어. 탑에 오르면 그 빈칸이 보인다더군.'],
    ['로웬',2,2,'내 고향에선 숲을 떠나는 날 나무 한 그루를 심어. 내가 돌아오면 동생보다 키가 클까?'],
    ['카인',3,4,'한때 왕실의 편지를 훔쳤어. 읽지도 않고 돌려줬지. 봉투에 돌아가신 어머니의 이름이 있었거든.'],
    ['유안',4,6,'처음으로 기도를 외우던 날 성당에 불이 났어. 나를 구한 건 신전 밖에서 자던 걸인이었지. 그 뒤로 문을 잠그지 않아.'],
    ['레아',0,0,'광산이 무너졌을 때 방패로 천장을 받쳤어. 마지막 광부가 내 이름을 불러 준 덕분에 버틸 수 있었지.'],
    ['세레나',1,-2,'이 초록 보석 속에는 고향의 봄이 하루치 담겨 있어요. 긴 겨울이 끝나는 날, 광장에서 풀어 놓고 싶어요.'],
    ['린',2,-3,'길을 잃은 나를 집까지 데려다준 건 한쪽 눈이 먼 흰 여우였어. 그래서 난 눈밭에 남은 발자국을 절대 밟지 않아.'],
    ['시엘',3,5,'극단에서 그림자 인형을 만들던 시절이 있었어요. 그때 배운 걸음으로 지금은 추격자를 따돌리죠.'],
    ['엘리아',4,7,'종탑 아래에 작은 약방을 열고 싶어요. 어린 시절 어머니의 약값을 대신 내 준 분을 거기서 다시 만날 것 같거든요.']
  ].map(([name,kind,art,story],id)=>({...classes[kind],name,id,kind,art,story,gender:id<5?'남':'여'}));
  const defaultIds=[0,6,7];
  const thresholds=[5,11,17],cap=thresholds.at(-1);
  // A skill grants its points to one branch of the wearer's own job tree.
  const branch=(name,job,icon,tone,ids,first,second,signature)=>({name,job,icon,tone,ids,steps:[first,second,signature]});
  const paths=[
    {
      blade:branch('검술','검성','Swords','ember',[0,15,16,17],
        '기본 공격 피해 +12%','기본 공격 간격 15% 단축','세 번째 기본 공격마다 3연격'),
      wall:branch('수호','철벽 기사','Shield','jade',[1,18,19],
        '전투 시작 시 자신에게 보호막 15','자신이 받는 피해 20% 감소','동료가 받을 피해의 절반을 대신 받음'),
      rune:branch('룬검','마검사','WandSparkles','ice',[20,21,22],
        '공격 스킬 피해 +15%','스킬 재사용 시간 15% 단축','공격 스킬 사용 시 모든 적에게 룬 피해 18'),
      fury:branch('투지','광전사','Flame','golden',[9,14,23],
        '기본 공격 피해 +15%','자신이 준 피해의 15%만큼 체력 회복','주는 피해 +50%, 받는 피해 +25%')
    },{
      element:branch('원소','대마법사','Sparkles','violet',[2,5,8],
        '공격 스킬 피해 +15%','스킬 재사용 시간 15% 단축','공격 스킬이 60% 위력으로 한 번 더 적중'),
      frost:branch('빙결','서리 여왕','Snowflake','ice',[6,13,24],
        '전투 시작 시 자신에게 보호막 10','모든 적의 첫 공격 1초 지연','3초마다 모든 적의 이동과 공격을 1초간 봉쇄'),
      grace:branch('신성','대사제','HeartPulse','jade',[7,11,25],
        '전투 시작 시 아군 전원에게 보호막 6','회복 및 보호막 스킬 효과 +20%','3초마다 생존한 아군 전원의 체력 18 회복'),
      bolt:branch('마탄','마탄술사','Zap','golden',[26,27,28],
        '기본 공격 피해 +15%','기본 공격 간격 20% 단축','기본 공격마다 모든 적에게 마탄 피해 10')
    },{
      flurry:branch('속사','폭풍 궁수','BowArrow','golden',[3,10,29],
        '기본 공격 피해 +10%','기본 공격 간격 20% 단축','기본 공격마다 화살 한 발 추가 발사'),
      aim:branch('조준','신궁','Crosshair','ice',[30,31,32],
        '사거리 +20%','공격 스킬 피해 +15%','기본 사거리 75%보다 먼 적에게 피해 +60%'),
      forest:branch('자연','숲의 파수꾼','Trees','jade',[4,33,34],
        '전투 시작 시 자신에게 보호막 12','승리 시 자신의 체력 15 회복','기본 공격마다 가장 위급한 아군에 보호막 8'),
      hunt:branch('추적','그림자 사냥꾼','Eye','violet',[35,36,37],
        '스킬 재사용 시간 10% 단축','기본 공격이 사거리 내 최저 체력 적을 추적','체력 50% 이하인 적에게 주는 피해 2배')
    },{
      ambush:branch('기습','암살자','Moon','violet',[38,39,40],
        '기본 공격 피해 +15%','기본 공격 간격 20% 단축','새 표적에게 첫 기본 공격 시 3배 피해'),
      poison:branch('맹독','독술사','Skull','jade',[41,42,43],
        '공격 스킬 피해 +15%','스킬 재사용 시간 15% 단축','기본 공격 적중 시 3초간 매초 독 피해 12'),
      mirage:branch('환영','환영술사','VenetianMask','ice',[44,45,46],
        '전투 시작 시 자신에게 보호막 14','받는 피해 20% 감소','세 번째 피격마다 피해 회피')
    },{
      mend:branch('치유','치유사','HeartPulse','jade',[47,48,49],
        '회복 및 보호막 스킬 효과 +15%','스킬 재사용 시간 15% 단축','3초마다 가장 위급한 아군 체력 36 회복'),
      hymn:branch('찬가','찬가사제','Sun','golden',[50,51,52],
        '전투 시작 시 아군 전원에게 보호막 7','아군 전원 기본 공격 피해 +10%','3초마다 생존 아군 전원에게 보호막 12'),
      judge:branch('심판','심문관','Zap','ember',[53,54,55],
        '공격 스킬 피해 +15%','스킬 재사용 시간 15% 단축','기본 공격마다 표적의 다음 공격 0.5초 지연')
    }
  ];
  const pathsFor=(s,h)=>paths[s.team[h]?.kind];
  // Shared combat patterns have different names, stats and owners. Only the
  // skill ID is stored in inventory. The pattern also selects its artwork.
  function technique(move,name,cd,price,points,value){
    const [type,desc]={
      0:['공격','가까운 적에게 피해 '+value],
      2:['공격','가까운 적에게 원거리 피해 '+value],
      3:['공격','사거리 내 체력이 가장 낮은 적에게 피해 '+value],
      4:['회복','가장 위급한 아군의 체력 '+value+' 회복'],
      5:['공격','모든 적에게 피해 '+value],
      6:['제어','피해 '+value+' 및 다음 공격 1초 지연'],
      7:['회복','생존한 아군 모두 체력 '+value+' 회복'],
      8:['공격','적 전체에 '+value+', 가까운 적에게 14 추가 피해'],
      11:['방어','모든 아군에게 보호막 '+value],
      14:['공격','피해 '+value+', 대상 체력이 절반 이하면 '+(value*2)]
    }[move];
    return [name,type,cd,price,desc,points,move,value];
  }
  // name, category, interval in seconds, shop price, description, points, pattern, strength
  const skills = [
    ['화염 베기','공격',4,40,'가까운 적에게 피해 32',5],
    ['강철 방패','방어',5,45,'선두 아군에게 보호막 24',5],
    ['비전의 창','공격',5,40,'가까운 적에게 피해 43',4],
    ['빛의 화살','공격',3,40,'사거리 내 체력이 가장 낮은 적에게 피해 24',6],
    ['새싹의 숨결','회복',5,50,'가장 위급한 아군의 체력 21 회복',4],
    ['불꽃 폭발','공격',6,55,'모든 적에게 피해 26',7],
    ['서리 가시','제어',6,55,'피해 32 및 다음 공격 1초 지연',6],
    ['성역','회복',6,70,'생존한 아군 모두 체력 20 회복',8],
    ['연쇄 번개','공격',5,65,'적 전체에 24, 가까운 적에게 14 추가 피해',6],
    ['흡혈의 송곳니','흡혈',4,60,'피해 26 및 자신의 체력 15 회복',6],
    ['바람 걸음','지속',0,50,'자신의 기본 공격 간격 45% 감소',5],
    ['수호 결계','방어',7,65,'모든 아군에게 보호막 15',6],
    ['생명의 루비','회복',5,30,'자신의 체력 12 회복 및 보호막 8',0],
    ['서리 파동','공격',6,40,'모든 적에게 피해 20',6],
    ['결정타','공격',4,50,'피해 22, 대상 체력이 절반 이하면 44',6],
    // Warrior
    technique(0,'이단 베기',3,35,6,25),
    technique(0,'쾌검',2,30,5,16),
    technique(5,'회전 참격',6,40,6,24),
    technique(6,'방패 강타',5,35,6,23),
    technique(11,'전열 방어',7,40,6,14),
    technique(2,'룬 찌르기',4,35,5,31),
    technique(5,'폭발 각인',6,45,6,25),
    technique(8,'뇌전검',6,40,6,20),
    technique(5,'분노의 함성',5,35,5,18),
    // Mage
    technique(2,'얼음 송곳',3,30,5,25),
    technique(4,'빛의 기도',6,40,5,26),
    technique(3,'추적 마탄',3,35,6,26),
    technique(2,'섬광탄',4,35,5,35),
    technique(8,'분열 마탄',5,45,6,18),
    // Archer
    technique(8,'갈래 화살',5,45,6,19),
    technique(2,'정밀 사격',5,40,5,45),
    technique(5,'관통 사격',6,45,6,28),
    technique(14,'급소 저격',5,35,6,31),
    technique(11,'가시 울타리',6,35,6,12),
    technique(7,'숲의 노래',7,45,7,19),
    technique(6,'속박 화살',5,40,6,24),
    technique(3,'매의 추적',4,35,5,34),
    technique(14,'최후의 화살',4,45,6,24),
    // Rogue
    technique(0,'기습 베기',3,35,6,26),
    technique(14,'암영 일격',5,40,6,32),
    technique(3,'은빛 비수',4,40,5,30),
    technique(6,'마비 독침',4,40,6,28),
    technique(5,'독안개',6,45,6,24),
    technique(2,'맹독 표창',4,35,5,32),
    technique(11,'환영 장막',6,40,6,12),
    technique(8,'그림자 분신',5,40,6,18),
    technique(0,'잔상 베기',3,35,5,27),
    // Priest
    technique(4,'치유의 손길',4,35,6,23),
    technique(7,'새벽 기도',6,45,6,17),
    technique(4,'구원의 빛',6,45,5,38),
    technique(11,'빛의 방벽',6,45,6,15),
    technique(7,'생명의 찬가',7,45,6,20),
    technique(11,'은빛 가호',5,40,5,10),
    technique(6,'침묵의 인장',4,35,6,28),
    technique(8,'벼락 심판',6,50,6,23),
    technique(3,'속죄의 광휘',4,40,5,31)
  ];


  const skillArt=id=>skills[id][6]??id;
  const commonSkills=[12];
  const catalogs=paths.map(tree=>[...Object.values(tree).flatMap(p=>p.ids),...commonSkills]);
  const canUse=(kind,id)=>catalogs[kind]?.includes(id)??false;
  const eligible=(s,h,id)=>canUse(s.team[h]?.kind,id);
  const canReceive=(s,h,id)=>eligible(s,h,id)&&!s.owned[h].includes(id);
  const availableSkills=(s,h)=>catalogs[s.team[h].kind].filter(id=>canReceive(s,h,id));
  const skillOwner=id=>commonSkills.includes(id)?'공통':classNames[catalogs.findIndex(list=>list.includes(id))];

  const mastery=(name,stat,label,values,icon,tone,unit='%')=>({name,stat,label,values,icon,tone,unit});
  const basic=name=>mastery(name,'basicPower','기본 공격 피해',[10,20,35],'Sword','ember');
  const speed=name=>mastery(name,'haste','기본 공격 간격 단축',[6,12,20],'Zap','golden');
  const spell=name=>mastery(name,'spellPower','공격 스킬 피해',[8,16,28],'Sparkles','violet');
  const focus=name=>mastery(name,'recast','스킬 재사용 시간 단축',[6,12,20],'Clock3','ice');
  const guard=name=>mastery(name,'guard','전투 시작 시 자신의 보호막',[8,18,32],'Shield','ice','');
  const resist=name=>mastery(name,'resist','자신이 받는 피해 감소',[6,12,20],'ShieldHalf','jade');
  const restore=name=>mastery(name,'restore','회복 및 보호막 스킬 효과',[10,25,45],'HeartPulse','jade');
  const reachUp=name=>mastery(name,'reachUp','사거리',[8,16,25],'Crosshair','golden');
  const secondary={
    ambush:[basic('약점 간파'),speed('신속'),guard('기척 은폐')],
    poison:[spell('독성 강화'),focus('연금술'),speed('경공')],
    mirage:[resist('그림자 갑옷'),basic('잔상'),guard('은신')],
    mend:[restore('기원'),guard('신념'),focus('명상')],
    hymn:[restore('화음'),resist('수호'),speed('지휘')],
    judge:[spell('성화'),focus('묵상'),basic('낙인')],
    blade:[mastery('잔영검','combo','3연격 추가 타격 피해',[15,35,60],'Swords','ember'),speed('쾌검'),guard('심안')],
    wall:[mastery('불굴','intercept','대신 받는 피해 감소',[20,40,65],'Castle','ice'),guard('철옹성'),restore('수호의 맹세')],
    rune:[mastery('룬 공명','burst','룬 폭발 추가 피해',[4,9,16],'WandSparkles','ice',''),spell('마력 주입'),focus('각인 순환')],
    fury:[mastery('피의 갈증','drain','피해 흡혈 비율',[3,6,10],'Flame','ember','%p'),basic('야성'),resist('고통 내성')],
    element:[mastery('이중 영창','repeat','두 번째 주문 위력',[10,20,35],'Sparkles','violet','%p'),spell('원소 폭주'),focus('마력 순환')],
    frost:[mastery('절대 영도','freeze','빙결 지속 시간',[.2,.4,.7],'Snowflake','ice','초'),spell('얼음 파편'),guard('얼음 갑옷')],
    grace:[mastery('축성','prayer','3초마다 기도 회복량',[4,8,15],'Sun','golden',''),restore('은총'),focus('성가')],
    bolt:[mastery('마탄 증폭','barrage','마탄 한 발당 추가 피해',[3,6,10],'Zap','golden',''),speed('연속 발사'),reachUp('탄도 계산')],
    flurry:[mastery('돌풍','gust','추가 화살 피해',[15,30,50],'BowArrow','golden'),speed('순풍'),basic('관통 사격')],
    aim:[mastery('매의 눈','snipe','원거리 추가 피해율',[10,25,45],'Crosshair','ice','%p'),reachUp('천리안'),basic('정밀 사격')],
    forest:[mastery('나무껍질','bark','기본 공격 시 아군 보호막',[2,5,9],'Trees','jade',''),restore('생명의 샘'),speed('숲의 바람')],
    hunt:[mastery('죽음의 표식','execute','피해 2배가 되는 적 체력 기준',[5,10,15],'Eye','violet','%p'),basic('기습'),focus('그림자 걸음')]
  };
  // A job keeps its core techniques. Distribute the other three branches
  // across its specialties, leaving common skills out of promotion points.
  const sheets=['dawn','ice','star','dusk'];
  for(const tree of paths)Object.entries(tree).forEach(([key,p],index)=>{
    p.art=sheets[index];
    const other=Object.values(tree).filter(branch=>branch!==p).flatMap(branch=>branch.ids);
    const ids=[p.ids.slice(),[],[]];
    other.forEach((id,i)=>ids[1+i%2].push(id));
    p.secondary=Object.fromEntries(secondary[key].map((spec,j)=>[spec.stat,{...spec,ids:ids[j]}]));
  });
  const treeFor=(s,h,job=s.jobs[h])=>job?pathsFor(s,h)[job].secondary:pathsFor(s,h);
  const traitFor=(s,h,id)=>Object.values(treeFor(s,h)).find(p=>p.ids.includes(id));
  function heroTraits(s,h,job=s.jobs[h]){
    const tree=treeFor(s,h,job);
    return Object.fromEntries(Object.entries(tree).map(([key,p])=>{
      const ids=s.slots[h].filter(id=>id!==null&&p.ids.includes(id));
      const total=ids.reduce((sum,id)=>sum+skills[id][5],0);
      const points=Math.min(total,cap),maxed=points>=cap;
      // Seventeen points unlock the decision. Only confirmation grants the signature.
      const level=thresholds.filter(n=>points>=n&&(job||n<cap)).length;
      return [key,{points,total,maxed,level,ids}];
    }));
  }
  function canPromote(s,h,key){
    return ['prep','manage','shop'].includes(s.scene)&&!!pathsFor(s,h)&&!s.jobs[h]&&
      Object.hasOwn(pathsFor(s,h),key)&&heroTraits(s,h)[key].maxed;
  }
  function promote(s,h,key){
    if(!canPromote(s,h,key))return false;
    s.jobs[h]=key;s.team[h].role=pathsFor(s,h)[key].job;return true;
  }
  function unequip(s,h,k){
    if(!s.slots[h]||!Number.isInteger(k)||k<0||k>=slotCount)return false;
    s.slots[h][k]=null;return true;
  }
  function price(s,h,id){return skills[id][3]}
  function levelsFor(s,h){
    const job=s.jobs[h],totals=heroTraits(s,h);
    if(!job)return Object.fromEntries(Object.entries(totals).map(([key,t])=>[key,t.level]));
    const profile={[job]:3};
    for(const [stat,row] of Object.entries(totals)){
      profile[stat]=pathsFor(s,h)[job].secondary[stat].values[row.level-1]||0;
    }
    return profile;
  }
  function cooldown(id,levels){
    const factor=levels.rune>=2||levels.element>=2||levels.poison>=2||levels.mend>=2||levels.judge>=2?.85:levels.hunt>=1?.90:1;
    return Math.round(skills[id][2]*10*factor*(1-(levels.recast||0)/100));
  }
  const routes = [
    {name:'녹음의 회랑',icon:'Trees',desc:'오래된 성소를 집어삼킨 숲. 이끼 낀 돌 틈에서 치유의 샘이 솟는다.', effect:'전투 승리 시 생존자 체력 8 회복',enemy:0,heal:8},
    {name:'잿불의 성채',icon:'Flame',desc:'불길에 잠긴 옛 왕국의 폐허. 용암 아래 잠든 금맥을 골렘들이 지킨다.',effect:'적 공격력 +10% · 승리 보상 +18 G',enemy:1,attack:.10,gold:18},
    {name:'빙하의 성소',icon:'Snowflake',desc:'얼어붙은 폭포 너머, 푸른 결정이 원정대를 감싸는 얼음 갑옷을 빚어낸다.',effect:'전투 시작 시 아군 모두 보호막 12 획득',enemy:0,shield:12},
    {name:'달빛 천문대',icon:'Moon',desc:'별의 궤적이 빛나는 천구 아래, 달빛을 따라 움직이는 자의 발걸음이 빨라진다.',effect:'아군 기본 공격 간격 12% 감소',enemy:1,interval:.88},
    {name:'황금의 통로',icon:'Coins',desc:'잊힌 조폐국의 금빛 문이 열렸다. 회랑 너머에서 금화 부딪히는 소리가 들린다.',effect:'승리 보상 +25 G',enemy:1,gold:25}
  ];
  const difficulties={
    child:{name:'어린이',extra:3,curses:0},
    easy:{name:'쉬움',extra:2,curses:1},
    normal:{name:'보통',extra:0,curses:1},
    hard:{name:'어려움',extra:0,curses:2},
    veryHard:{name:'아주 어려움',extra:0,curses:3}
  };
  const pools={bless:['power','ward','vitality','dew','speed','echo'],curse:['rage','stone','famine','debt','blood','fog']};
  const effects = {
    power:['태양의 각인',13,'아군이 주는 모든 피해가 16% 증가합니다.'],
    ward:['별빛의 가호',11,'전투 시작 시 아군 모두 보호막을 17 얻습니다.'],
    vitality:['루비 심장',12,'아군 최대 체력이 32 증가하고 생존자는 체력을 32 회복합니다.'],
    dew:['숲의 숨결',4,'전투에서 승리할 때마다 생존자의 체력을 14 회복합니다.'],
    speed:['순풍의 깃',10,'아군의 기본 공격 간격이 18% 감소합니다.'],
    echo:['천둥의 메아리',8,'3초마다 번개가 모든 적에게 12 피해를 줍니다.'],
    rage:['핏빛 맹세',9,'모든 적의 공격력이 13% 증가합니다.'],
    stone:['가시 갑주',15,'모든 적의 최대 체력이 15% 증가합니다.'],
    famine:['시든 잎',4,'아군이 받는 회복 효과가 30% 감소합니다.'],
    debt:['탐욕의 대가',14,'즉시 금화를 최대 40 G 잃고 이후 승리 보상이 10 G 감소합니다.'],
    blood:['한파의 낙인',12,'아군 최대 체력이 18 감소합니다. 최대 체력은 1보다 낮아지지 않습니다.'],
    fog:['얼어붙은 시간',6,'전투마다 첫 스킬이 1.5초 늦게 발동합니다. 지속 스킬은 제외됩니다.']
  };
  const names = {battle:'전투',elite:'정예 전투',boss:'수문장',event:'사건',shop:'상점',rest:'야영지',gift:'보물',bless:'축복',curse:'저주'};
  const shuffle = array => {
    const a = array.slice();
    for (let i=a.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  };
  const slotCount=10;
  // The common basic attack is innate and never occupies an equipment slot.
  const basicAttackBonus=1;
  const starter=[[0,1,15],[2,25,5],[3,10,30],[38,41,44],[47,53,50]];
  function start(difficulty='normal',ids=defaultIds){
    const {extra}=difficulties[difficulty];
    const party=ids.map(id=>people[id]);
    const owned=party.map(person=>starter[person.kind].slice(0,extra));
    return {
      difficulty,scene:'prep',floor:1,route:null,routeOptions:[0,1],gold:120,jobs:party.map(()=>null),
      owned,slots:owned.map(ids=>[...ids,...Array(slotCount-extra).fill(null)]),
      team:party.map(h=>({...h,max:h.hp,atk:h.atk+basicAttackBonus})),bless:[],curse:[],path:[],stats:{wins:0,elite:0,events:0,rooms:0,healed:0,blocked:0}
    };
  }
  const count=(list,key)=>list.reduce((n,id)=>n+(id===key),0);
  const stored = (s,h) => s.owned[h].filter(id=>!s.slots[h].includes(id));
  function equip(s,id,h,k){
    const row=s.slots[h];
    if(!row||!eligible(s,h,id)||!s.owned[h].includes(id)||!Number.isInteger(k)||k<0||k>=slotCount)return false;
    const origin=row.indexOf(id);
    if(origin===k)return unequip(s,h,k);
    if(origin>=0)row[origin]=row[k];
    row[k]=id;
    return true;
  }
  function autoEquip(s,h){
    const row=s.slots[h];
    for(const id of stored(s,h)){
      const k=row.indexOf(null);
      if(k<0)break;
      equip(s,id,h,k);
    }
  }
  function buy(s,h,id){
    if(!canReceive(s,h,id)||s.gold<price(s,h,id))return false;
    s.gold-=price(s,h,id);s.owned[h].push(id);return true;
  }
  function offerReward(s,id){
    if(!s.team.some((_,h)=>canReceive(s,h,id)))return;
    s.reward=id;s.scene='assign';
  }
  function assignReward(s,h){
    if(s.scene!=='assign'||!canReceive(s,h,s.reward))return false;
    s.owned[h].push(s.reward);delete s.reward;s.scene='map';return true;
  }
  function makeMap(s){
    s.path=[];s.scene='map';
    const cols = [
      shuffle(['battle','event']),shuffle(['battle','gift','shop']),['bless'],
      shuffle(['rest','elite']),shuffle(['battle','event','shop']),['boss']
    ];
    s.map = cols.map((col,x)=>col.map((type,y)=>({
      type,x,y,links:(cols[x+1]||[]).map((_,i)=>i).filter(i=>col.length!==2||Math.abs(y*2-i)<=1)
    })));
  }
  const reachable=(s,x,y)=>x===s.path.length && (x===0||s.map[x-1][s.path[x-1]].links.includes(y));
  const nextSkills=s=>shuffle([...new Set(s.team.flatMap((_,h)=>availableSkills(s,h)))]);
  function enterRoute(s,id){
    if(s.scene!=='gate'||!s.routeOptions.includes(id))return false;
    s.route=id;
    makeMap(s);
    offer(s,'entry');
    return true;
  }
  function offer(s,stage){
    s.ritual={stage,chosen:[]};
    s.scene='bless';
    s.choices=shuffle(pools.bless).slice(0,3);
  }
  function choose(s,key) {
    if(!['bless','curse'].includes(s.scene)||!s.choices.includes(key))return;
    const {stage,chosen}=s.ritual;
    if(s.scene==='curse')chosen.push(key);
    if(s.scene==='bless'&&s.route===4)s.stats.golden=(s.stats.golden||0)+1;
    s[s.scene].push(key);
    if(key==='debt') s.gold=Math.max(0,s.gold-40);
    if(key==='vitality'||key==='blood')for(const unit of s.team){
      unit.max=Math.max(1,unit.max+(key==='vitality'?32:-18));
      unit.hp=Math.min(unit.max,unit.hp+(key==='vitality'&&unit.hp>0?32:0));
    }
    // A new ritual can stack earlier effects. Its own curses must be distinct.
    if(chosen.length<difficulties[s.difficulty].curses){
      s.scene='curse';
      s.choices=shuffle(pools.curse.filter(id=>!chosen.includes(id))).slice(0,3);
      return;
    }
    delete s.ritual;
    delete s.choices;
    if(stage!=='boss'){s.scene='map';return}
    s.floor++;
    if(s.floor===5){s.scene='finish';return}
    recover(s,38,true);
    const ids=shuffle(routes.map((_,i)=>i));
    // Change at least one candidate while allowing the last route to reappear.
    if(ids.slice(0,2).every(id=>s.routeOptions.includes(id)))ids[1]=ids[2];
    s.routeOptions=ids.slice(0,2);
    s.route=null;s.path=[];delete s.map;
    s.scene='gate';
  }
  function heal(s,h,n) {
    if(h.hp<=0)return 0;
    const gain=Math.min(h.max-h.hp,Math.round(n*.7**count(s.curse,'famine')));
    h.hp+=gain;s.stats.healed+=gain;
    return gain;
  }
  function recover(s,n,revive=false) {
    for(const h of s.team){
      if(!h.hp&&revive)h.hp=1;
      heal(s,h,n);
    }
  }
  const incidents = {
    spring:['별빛이 고인 샘','무너진 제단에 맑은 물이 고여 있다. 물속에서 금화 몇 닢이 반짝인다.','물을 마신다','생존자 체력 32 회복','바닥을 살핀다','금화 32 G 획득','Sparkles'],
    spikes:['가시 돋친 보물함','보물함을 여는 순간 발판이 움직인다. 가시가 솟기 전에 손을 뻗을 수 있을까?','보물을 낚아챈다','전원 체력 16 소모 · 68 G 획득','우회한다','피해 없이 통과','TriangleAlert'],
    ash:['검은 재의 돌풍','뜨거운 재가 통로를 막았다. 석상에 금화를 바치면 잠시 바람이 멎을 것 같다.','금화를 바친다','금화 18 G 소모','전사가 앞장선다','선두 체력 21 소모','Flame'],
    fairy:['길 잃은 정령','작은 정령이 손짓한다. 시선을 따라가니 버려진 가방과 봉인된 두루마리가 보인다.','봉인을 푼다','미보유 스킬 1개 획득','가방을 챙긴다','금화 44 G 획득','Gem'],
    rest:['잊힌 야영지','아직 온기가 남은 모닥불이 있다. 수문장을 만나기 전에 잠시 숨을 고른다.','모닥불 곁에서 쉰다','쓰러진 동료 부활 · 전원 체력 55 회복','주변을 수색한다','금화 50 G 획득','TentTree']
  };
  function incident(s,choice){
    let note='';
    const payHp=(u,v)=>{if(u.hp>0)u.hp=Math.max(1,u.hp-v)};
    const gain=v=>{s.gold+=v;note='금화 '+v+' G 획득'};
    const rest=(v,revive)=>{const before=s.stats.healed;recover(s,v,revive);note='파티 체력 '+(s.stats.healed-before)+' 회복'};
    switch(s.incident){
      case 'spring':choice?gain(32):rest(32,false);break;
      case 'spikes':if(!choice){s.team.forEach(h=>payHp(h,16));gain(68)}else note='함정을 피했습니다';break;
      case 'ash':if(!choice){if(s.gold<18)return;s.gold-=18;note='금화 18 G 소모'}else{payHp(s.team.find(h=>h.hp),21);note='선두가 재를 막았습니다'}break;
      case 'fairy':if(choice)gain(44);else{const id=nextSkills(s)[0];if(id===undefined)gain(60);else{offerReward(s,id);return ''}}break;
      case 'rest':choice?gain(50):rest(55,true);break;
    }
    s.scene='map';return note;
  }
  function visit(s,x,y) {
    if(s.scene!=='map'||!reachable(s,x,y))return;
    s.path.push(y);s.stats.rooms++;
    const {type}=s.map[x][y];
    if(type==='bless')offer(s,'middle');
    else if(['battle','boss','elite'].includes(type))beginBattle(s,type);
    else if(type==='gift'){
      s.scene=type;s.choices=nextSkills(s).slice(0,3);
    }else if(type==='shop')s.scene=type;
    else {
      const pool=['spikes','spring','fairy','ash'];
      if(type==='event')s.stats.events++;
      s.incident=type==='rest'?'rest':shuffle(pool.filter(e=>e!==s.incident))[0];s.scene='event';
    }
  }
// Coordinates are in arena pixels. One tick is a tenth of a second.
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
  function deploy(x,y,radius,pace,range,team){
    return {x,y,px:x,py:y,radius,pace,range,team,face:team==='hero'?1:-1,target:-1,travel:0};
  }
  function reach(a,b){return a.range+b.radius}
  function nearest(unit,list,prior){
    let best=-1,score=Infinity;
    for(const i of list){
      const d=distance(unit,prior[i])-(i===unit.target?52:0);
      if(d<score){score=d;best=i}
    }
    return best;
  }
  function movement(s,alive,live){
    const {members:us,enemies:foes,t}=s.fight;
    const players=alive.map(i=>us[i]),monsters=live.map(i=>foes[i]),units=players.concat(monsters);
    const zones=monsters.filter(m=>m.cast).map(m=>m.cast);
    function steer(u,opponent,advance,side=0,pace=u.pace){
      const d=distance(opponent,u)||1,dx=(opponent.x-u.x)/d,dy=(opponent.y-u.y)/d;
      const m=Math.min(1,pace/(Math.hypot(advance,side)||1));
      u.vx=(dx*advance-dy*side)*m;
      u.vy=(dy*advance+dx*side)*m;
      if(Math.abs(dx)>.12)u.face=dx>0?1:-1;
    }
    for(const i of alive){
      const u=us[i];
      u.target=s.team[i].kind===3?live.at(-1):nearest(u,live,foes);
      const enemy=foes[u.target],d=distance(u,enemy),r=reach(u,enemy);
      if(u.melee){
        steer(u,enemy,Math.max(0,d-r+12));
      }else{
        // Keep the two ranged allies on different sides of the engagement.
        const lane=u.lane+55*Math.sin(t*.15+i*Math.PI);
        const advance=d>r-30?d-r+30:d<r*.68?d-r*.68:0;
        steer(u,enemy,advance,clamp((lane-u.y)*.2,-9,9)*(enemy.x>=u.x?1:-1));
      }
      for(const z of zones){
        if(distance(u,z)<z.radius+26){
          // Step out of the marked ground, even while waiting for a cooldown.
          const vx=u.x-z.x,vy=u.y-z.y;
          const away=Math.hypot(vx,vy)>5?z:{x:u.x+1,y:u.y+(u.y>350?1:-1)};
          steer(u,away,-u.pace);
          if((u.y<190&&u.vy<0)||(u.y>510&&u.vy>0))u.vx=u.x<z.x?-u.pace:u.pace;
        }
      }
    }
    for(const i of live){
      const e=foes[i];
      if(e.frozenUntil>t){e.vx=e.vy=0;continue}
      const flank=e.kind===0&&(i===1||e.count%3===2);
      e.target=flank?alive.at(-1):nearest(e,alive,us);
      const h=us[e.target],d=distance(e,h),r=reach(e,h);
      const side=i===1? -1:1;
      // Approach on separate arcs. Wolves can circle around a blocking ally.
      const blocked=units.some(v=>v!==h&&v!==e&&distance(e,v)<e.radius+v.radius+21&&distance(h,v)<d-22);
      const arc=blocked&&d>r?side*e.pace*1.1:e.kind===2&&d<r+32?Math.cos((t-14)*.135)*8:
        live.length>1&&d>r+130?side*e.pace*.32:0;
      steer(e,h,e.cast?0:Math.max(0,d-r+10),e.cast?0:arc);
    }
    function bound(u){
      u.x=clamp(u.x,74+u.radius,1526-u.radius);
      u.y=clamp(u.y,125+u.radius,586-u.radius);
    }
    for(const u of units){
      u.px=u.x;u.py=u.y;u.x+=u.vx;u.y+=u.vy;bound(u);
    }
    // Resolve contacts after everyone has chosen a velocity for this tick.
    for(let pass=0;pass<4;pass++)for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){
      const a=units[i],b=units[j],margin=a.team===b.team?32:11;
      const d=distance(a,b),push=a.radius+b.radius+margin-d;
      if(push<=0)continue;
      const nx=d?(a.x-b.x)/d:1,ny=d?(a.y-b.y)/d:0;
      const w=a.cast?0:b.cast?1:.5;
      a.x+=nx*push*w;a.y+=ny*push*w;b.x-=nx*push*(1-w);b.y-=ny*push*(1-w);
      bound(a);bound(b);
    }
    for(const u of units)u.travel+=Math.hypot(u.x-u.px,u.y-u.py);
  }

  function beginBattle(s,type){
    const f=s.floor, boss=type==='boss',elite=type==='elite';
    const route=routes[s.route],kind=route.enemy;
    const stacks=Object.fromEntries(Object.entries(pools).flatMap(([type,ids])=>ids.map(id=>[id,count(s[type],id)])));
    const levels=s.team.map((_,i)=>levelsFor(s,i));
    const allies=levels.filter((_,i)=>s.team[i].hp);
    const blessing=allies.reduce((n,p)=>n+(p.grace>=1?6:0)+(p.hymn>=1?7:0),0);
    const build=(kind,hp,atk,interval,first)=>({
      kind,name:['수정 늑대','잿불 골렘',['황혼의 기사','달그림자 기사','심연의 기사','겨울의 군주'][f-1]][kind],
      hp:Math.round(hp*(kind===2?1.78:1.45)*(1+.15*stacks.stone)), atk:Math.round(atk*(1+(route.attack||0)+.13*stacks.rage)), interval,due:first,count:0
    });
    const common=(a,b=0)=>build(a,(67+f*29+(a?18:0))*(elite?1.3:1),7+f*2+a*3+(elite?3:0),a?23:17,12+5*b);
    const enemies=boss?[build(2,245+f*105,14+f*4,20,15)] : [common(kind),common(elite?1-kind:kind,1)];
    if(boss&&f>=3)enemies.push(common(kind,1));
    enemies.forEach((e,i)=>{
      e.max=e.hp;e.due+=10*allies.filter(p=>p.frost>=2).length;
      const base=[[49,25,83],[55,14,89],[63,18,98]][e.kind];
      Object.assign(e,deploy(i?1320:1170,enemies.length===1?336:i?473:221,...base,'enemy'));
    });
    // Deploy by combat role while retaining slot indices for inventory and HUD.
    const bodies=[[48,22,89],[45,16,394],[45,17,462],[42,28,96],[44,16,418]];
    const positions=[[450,332],[246,195],[195,480]];
    const orderByRole=s.team.map((_,i)=>i).sort((a,b)=>bodies[s.team[a].kind][2]-bodies[s.team[b].kind][2]);
    const members=s.team.map((unit,i)=>{
      let order=0;
      const rank=orderByRole.indexOf(i),p=levels[i],melee=[0,3].includes(unit.kind);
      const u=deploy(...positions[rank],...bodies[unit.kind],'hero');
      u.melee=melee;u.lane=[332,236,446][rank];u.dodges=0;u.seen=[];
      const attackRate=p.blade>=2?.85:p.flurry>=2||p.bolt>=2||p.ambush>=2?.8:1;
      const shield=17*stacks.ward+(route.shield||0)+blessing+(unit.extraShield||0)+(p.mirage>=1?14:0)+(p.wall>=1?15:0)+(p.frost>=1?10:0)+(p.forest>=1?12:0)+(p.guard||0);
      return {...u,due:6+4*i,shield,hit:0,healing:0,blocked:0,attacks:0,
        job:s.jobs[i],baseRange:u.range,range:u.range*(p.aim>=1?1.2:1)*(1+(p.reachUp||0)/100),
        interval:Math.max(1,Math.round(unit.interval*(route.interval||1)*.82**stacks.speed*(s.slots[i].includes(10)?.55:1)*attackRate*(1-(p.haste||0)/100))),
        cooldowns:s.slots[i].map(id=>!eligible(s,i,id)||!skills[id][2]?null:10+i*4+(order++)*6+15*stacks.fog)
      };
    });
    s.scene='battle';
    const gold=Math.max(0,({battle:28,boss:65,elite:52})[type]+(route.gold||0)-10*stacks.debt);
    s.fight={type,t:0,enemies,members,levels,stacks,shots:[],log:[],gold};
  }
  function tick(s) {
    if(s.scene!=='battle')return [];
    const b=s.fight,t=++b.t,events=[],levels=b.levels;
    const living=()=>b.enemies.filter(e=>e.hp>0);
    const alive=()=>s.team.map((h,i)=>i).filter(i=>s.team[i].hp>0);
    const weakest=()=>alive().sort((a,b)=>s.team[a].hp/s.team[a].max-s.team[b].hp/s.team[b].max)[0];
    const record=(msg,color)=>{b.log.unshift({msg,color});b.log.length=Math.min(10,b.log.length)};
    const {members:us,enemies:foes}=b;
    const livingIds=()=>foes.map((e,i)=>i).filter(i=>foes[i].hp>0);
    function delay(e,ticks){
      e.due=Math.max(t,e.due)+ticks;
      if(e.cast)e.cast.end=e.due;
    }
    for(const i of alive())if(levels[i].frost===3&&t%30===0){
      const duration=10+Math.round((levels[i].freeze||0)*10);
      for(const e of living()){e.frozenUntil=t+duration;delay(e,duration)}
      record('서리 여왕 · 혹한','ice');
    }
    movement(s,alive(),livingIds());
    function damage(i,e,amt,icon,ranged){
      if(!e?.hp)return;
      const actual=Math.min(amt,e.hp);
      b.members[i].hit+=actual;e.hp-=actual;
      if(!e.hp)delete e.cast;
      if(icon===6)delay(e,10);
      if(icon===9&&s.team[i].hp)support(i,i,15,false,icon);
      if(levels[i].fury>=2&&s.team[i].hp&&icon!=='echo')support(i,i,Math.round(actual*(.15+(levels[i].drain||0)/100)),false,'fury');
      events.push({src:'h'+i,dst:'e'+foes.indexOf(e),amt,kind:'dmg',icon,ranged});
    }
    function strike(i,e,base,icon,delayTicks=0){
      if(!e?.hp)return;
      const p=levels[i],a=us[i],d=distance(a,e),j=foes.indexOf(e);
      const skill=typeof icon==='number';
      let power=1+.16*b.stacks.power;
      if(icon===null){
        power*=1+(p.basicPower||0)/100;
        if(p.blade>=1)power*=1.12;
        if(p.flurry>=1)power*=1.1;
        if(p.bolt>=1||p.fury>=1||p.ambush>=1)power*=1.15;
        if(p.ambush===3&&!a.seen.includes(j)){a.seen.push(j);power*=3}
        if(p.poison===3){e.venom={from:i,end:t+30,next:e.venom?.next??t+10}}
        if(p.judge===3)delay(e,5);
        power*=1+.1*alive().filter(k=>levels[k].hymn>=2).length;
      }
      if(skill)power*=1+(p.spellPower||0)/100;
      if(skill&&(p.rune>=1||p.element>=1||p.aim>=2||p.poison>=1||p.judge>=1))power*=1.15;
      if(icon!=='echo'){
        if(p.fury===3)power*=1.5;
        if(p.aim===3&&d>a.baseRange*.75)power*=1.6+(p.snipe||0)/100;
        if(p.hunt===3&&e.hp<=e.max*(.5+(p.execute||0)/100))power*=2;
      }
      const amt=Math.round(base*power);
      const ranged=icon!=='echo'&&(!a.melee||d>reach(a,e)||[2,3,5,6,8,13,'rune'].includes(icon));
      if(!ranged){damage(i,e,amt,icon,false);return}
      const flight=Math.max(2,Math.round(d/100));
      function launch(value,visual,wait){
        b.shots.push({i,j,x:a.x,y:a.y,amt:value,icon:visual,start:t+wait,end:t+wait+flight});
      }
      launch(amt,icon,delayTicks);
      if(skill&&p.element===3)launch(Math.round(amt*(.6+(p.repeat||0)/100)),'element',2);
      events.push({src:'h'+i,dst:'e'+j,kind:'cast',icon});
    }
    b.shots=b.shots.filter(p=>{
      const e=foes[p.j];
      if(!e.hp)return false;
      if(t<p.end)return true;
      damage(p.i,e,p.amt,p.icon,true);return false;
    });
    function support(i,k,n,shield,id) {
      const u=b.members[k];
      if(typeof id==='number')n=Math.round(n*(levels[i].grace>=2?1.2:levels[i].mend>=1?1.15:1)*(1+(levels[i].restore||0)/100));
      const amt=shield?Math.max(0,Math.min(60-u.shield,n)):heal(s,s.team[k],n);
      if(shield)u.shield+=amt;else b.members[i].healing+=amt;
      if(amt)events.push({src:'h'+i,dst:'h'+k,amt,kind:shield?'shield':'heal',icon:id});
    }
    for(const i of alive()){
      if(!living().length)break;
      const h=s.team[i],m=b.members[i],p=levels[i];
      const target=()=>h.kind===3?living().at(-1):foes[nearest(m,livingIds(),foes)];
      if(p.mend===3&&t%30===0)support(i,weakest(),36,false,'mend');
      if(p.hymn===3&&t%30===0)alive().forEach(k=>support(i,k,12,true,'hymn'));
      const canAttack=e=>e&&distance(m,e)<=reach(m,e);
      if(p.grace===3&&t%30===0){
        alive().forEach(k=>support(i,k,18+(p.prayer||0),false,'grace'));record('대사제 · 치유의 기도','green');
      }
      const victim=p.hunt>=2?living().filter(canAttack).sort((a,b)=>a.hp-b.hp)[0]:target();
      if(m.due<=t&&canAttack(victim)){
        m.due=t+m.interval;strike(i,victim,h.atk,null);m.attacks++;
        if(p.blade===3&&m.attacks%3===0){
          for(let n=0;n<2&&canAttack(target());n++)strike(i,target(),h.atk*(1+(p.combo||0)/100),null);
          record('검성 · 3연격','gold');
        }
        if(p.flurry===3){
          strike(i,victim,h.atk*(1+(p.gust||0)/100),null,1);record('폭풍 궁수 · 연속 사격','gold');
        }
        if(p.bolt===3){
          living().forEach(e=>strike(i,e,10+(p.barrage||0),'bolt',1));record('마탄술사 · 마탄 난사','gold');
        }
        if(p.forest===3){
          support(i,weakest(),8+(p.bark||0),true,'forest');record('숲의 파수꾼 · 가시 방패','green');
        }
      }
      m.cooldowns.forEach((due,j)=>{
        if(due===null||due>t||!living().length)return;
        const skillId=s.slots[i][j],sk=skills[skillId],id=skillArt(skillId),value=sk[7],enemy=target();
        // Ranged magic can be cast during the approach. Other attacks need the
        // owner's normal reach. AoE skills affect every foe after acquiring a target.
        const rangedSkill=[2,3,5,6,8,13].includes(id);
        const inRange=e=>distance(m,e)<=(rangedSkill?Math.max(m.range,470):m.range)+e.radius;
        const offensive=![1,4,7,11,12].includes(id);
        if(offensive&&!inRange(enemy))return;
        m.cooldowns[j]=t+cooldown(skillId,p);
        record(h.name+' · '+sk[0],'gold');
        switch(id){
          case 0:strike(i,enemy,value??32,id);break;
          case 1:support(i,alive()[0],24,true,id);break;
          case 2:strike(i,enemy,value??43,id);break;
          case 3:strike(i,living().filter(inRange).sort((a,b)=>a.hp-b.hp)[0],value??24,id);break;
          case 4:support(i,weakest(),value??21,false,id);break;
          case 5:living().forEach(e=>strike(i,e,value??26,id));break;
          case 6:strike(i,enemy,value??32,id);break;
          case 7:alive().forEach(k=>support(i,k,value??20,false,id));break;
          case 8:living().forEach(e=>strike(i,e,(value??24)+(e===enemy?14:0),id));break;
          case 9:strike(i,enemy,26,id);break;
          case 11:alive().forEach(k=>support(i,k,value??15,true,id));break;
          case 12:support(i,i,12,false,id);support(i,i,8,true,id);break;
          case 13:living().forEach(e=>strike(i,e,20,id));break;
          case 14:strike(i,enemy,(value??22)*(enemy.hp*2<=enemy.max?2:1),id);break;
        }
        if(offensive&&p.rune===3){
          living().forEach(e=>strike(i,e,18+(p.burst||0),'rune'));record('마검사 · 룬 폭발','gold');
        }
        if(offensive&&p.element===3)record('대마법사 · 이중 주문','gold');
      });
    }
    for(const e of living())if(e.venom?.next<=t){
      damage(e.venom.from,e,12,'poison',false);
      e.venom.next+=10;
      if(e.venom.next>e.venom.end)delete e.venom;
    }
    if(b.stacks.echo&&t%30===0)living().forEach(e=>strike(alive()[0],e,12*b.stacks.echo,'echo'));
    for(const e of living()){
      if(e.due>t||!alive().length)continue;
      const idx=foes.indexOf(e),a=us[e.target];
      const aoe=!!e.cast;
      if(!aoe){
        if(!s.team[e.target]?.hp||distance(e,a)>reach(e,a))continue;
        e.count++;
        if(e.kind===2&&e.count%3===2){
          e.cast={x:a.x,y:a.y,radius:193,start:t,end:t+10};
          e.due=t+10;
          record('수문장 · 암흑 파동 예고','red');
          continue;
        }
      }
      e.due=t+e.interval;
      const targets=aoe?alive().filter(i=>distance(us[i],e.cast)<=e.cast.radius):[e.target];
      if(aoe){
        events.push({kind:'wave',src:'e'+idx,...e.cast});
        delete e.cast;
        record(targets.length?'암흑 파동 · '+targets.length+'명 피격':'암흑 파동 회피','red');
      }
      function wound(i,raw){
        const h=s.team[i],u=us[i],p=levels[i];
        if(p.mirage===3&&++u.dodges%3===0){record(h.name+' · 환영 회피','green');return}
        const amount=Math.round(raw*(p.wall>=2||p.mirage>=2?.8:1)*(p.fury===3?1.25:1)*(1-(p.resist||0)/100)),absorb=Math.min(amount,u.shield);
        u.shield-=absorb;u.blocked+=absorb;s.stats.blocked+=absorb;
        h.hp=Math.max(0,h.hp-amount+absorb);
        events.push({src:'e'+idx,dst:'h'+i,kind:'enemy',amt:amount-absorb,icon:aoe?'wave':null});
        if(!h.hp)record(h.name+' 쓰러짐','red');
      }
      for(const i of targets){
        let raw=Math.round(e.atk*(aoe?.74:1));
        const guard=alive().find(k=>k!==i&&levels[k].wall===3);
        if(guard!==undefined){
          const share=Math.floor(raw/2);
          wound(guard,share*(1-(levels[guard].intercept||0)/100));raw-=share;record('철벽 기사 · 피해 분담','green');
        }
        wound(i,raw);
      }
    }
    if(!alive().length)s.scene='lost';
    else if(!living().length){
      s.scene='win';s.gold+=b.gold;s.stats.wins++;
      if(b.type==='elite')s.stats.elite++;
      if(b.type==='boss')s.stats.bosses=(s.stats.bosses||0)+1;
      const before=s.stats.healed;
      s.team.forEach((unit,i)=>heal(s,unit,(routes[s.route].heal||0)+14*b.stacks.dew+(levels[i].forest>=2?15:0)));
      b.recovered=s.stats.healed-before;
      b.reward=b.type==='elite'?nextSkills(s)[0]:undefined;
      // The player chooses the recipient on the reward screen.
    }
    return events;
  }
  function continueWin(s){
    if(s.scene!=='win')return;
    if(s.fight.reward!==undefined)offerReward(s,s.fight.reward); else if(s.fight.type==='boss')offer(s,'boss');
    else s.scene='map';
  }
  return {people,defaultIds,classes,classNames,eligible,pathsFor,shuffle,heroes,basicAttackBonus,skills,skillArt,skillOwner,canUse,canReceive,availableSkills,paths,traitFor,treeFor,canPromote,thresholds,levelsFor,promote,unequip,slotCount,heroTraits,stored,offerReward,assignReward,price,cooldown,routes,effects,names,incidents,difficulties,pools,count,start,equip,autoEquip,buy,enterRoute,makeMap,reachable,visit,choose,incident,tick,continueWin};
})();
if(typeof module!=='undefined')module.exports=Tower;
