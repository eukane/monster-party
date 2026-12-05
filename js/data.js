// 말판, 포켓몬, 체육관 데이터
import * as THREE from 'three';

export const KIND = {
  blue:{c:'#2f7ff0',t:'+3',name:'파랑 칸',d:'코인 3개를 받아요'},
  red:{c:'#ef3b50',t:'-3',name:'빨강 칸',d:'코인 3개를 잃어요'},
  grass:{c:'#27a84a',t:'풀숲',name:'풀숲',d:'야생 포켓몬이 나와요. 잡으면 도감 점수!'},
  shop:{c:'#f2a400',t:'상점',name:'상점',d:'멈추면 볼, 나무열매, 더블 주사위, 이상한사탕을 살 수 있어요'},
  trade:{c:'#8f5cf0',t:'교환',name:'교환소',d:'다른 사람과 포켓몬을 맞바꾸자고 제안해요. 거절당하면 코인 3을 줘요'},
  villain:{c:'#33323f',t:'말썽',name:'말썽단',d:'꼴찌가 두목이 되고, 이번 턴 미니게임은 두목 vs 나머지 셋'},
  luck:{c:'#ef5fc4',t:'?',name:'행운',d:'룰렛을 돌려 8가지 중 하나가 일어나요'},
  gym:{c:'conic-gradient(#5cbf3a,#3a8eea,#f6c90e,#f2742b,#6a5ae0,#5cbf3a)',t:'',name:'체육관',d:'빛기둥이 선 곳에서 코인 8을 내고 관장과 배틀! 이기면 배지. 약점 타입 포켓몬을 잡아 두면 유리해요'}
};

export const GYM = {
  2:{type:'풀',c:'#4fae2f',weak:['불꽃','얼음','독','비행','벌레']},
  9:{type:'물',c:'#2f80dd',weak:['풀','전기']},
  12:{type:'페어리',c:'#e77fca',weak:['독','강철']},
  15:{type:'전기',c:'#e8b800',weak:['땅']},
  18:{type:'에스퍼',c:'#e64a70',weak:['벌레','고스트','악']},
  21:{type:'불꽃',c:'#ee6a1f',weak:['물','땅','바위']},
  24:{type:'바위',c:'#a8955a',weak:['물','풀','격투','땅','강철']},
  29:{type:'드래곤',c:'#5d4dd6',weak:['얼음','드래곤','페어리']}
};
export const GYM_NODES = Object.keys(GYM).map(Number);
export const BADGE_PRICE = 20;

// 0~31 큰 고리, 32~35 지름길 A, 36~39 지름길 B
export const KINDS = ['blue','blue','gym','shop','blue','grass','blue','villain','grass','gym','trade','grass','gym','luck','blue','gym','grass','shop','gym','villain','blue','gym','trade','grass','gym','red','grass','luck','blue','gym','grass','red',
  'luck','red','villain','blue','blue','red','grass','blue'];

export const ZONES = [
  {name:'초원',from:0,to:6,g:'#7cc653'},
  {name:'해안',from:7,to:13,g:'#e9d38e'},
  {name:'도시',from:14,to:19,g:'#b8bccb'},
  {name:'화산',from:20,to:25,g:'#9f5a46'},
  {name:'용의 계곡',from:26,to:31,g:'#8f7bd0'}
];
export const zoneOf = i => i>=32 ? (i<36 ? 0 : 4) : ZONES.findIndex(z => i>=z.from && i<=z.to);
export const NEXT = i => {
  if (i<32){ const n=[(i+1)%32]; if(i===4) n.push(32); if(i===20) n.push(36); return n; }
  if (i===35) return [14]; if (i===39) return [27]; return [i+1];
};

export const POS = [];
for (let i=0;i<32;i++){
  const a = Math.PI/2 + i/32*Math.PI*2, c=Math.cos(a), s=Math.sin(a);
  const R = 13 + Math.sin(i*1.7)*0.55;
  POS.push(new THREE.Vector3(Math.sign(c)*Math.abs(c)**0.72*R, 0, Math.sign(s)*Math.abs(s)**0.72*R));
}
{ const chord = (a,b,k) => { for (let t=1;t<=4;t++){ const p=POS[a].clone().lerp(POS[b],t/5); p.multiplyScalar(0.8); POS[k+t-1]=p; } };
  chord(4,14,32); chord(20,27,36); }
export const TILE_Y = 0.32;

export const PLAYERS = [
  {name:'1P',mon:'파이리',file:'charmander',c:'#ff6a3d',key:'q'},
  {name:'2P',mon:'개구마르',file:'froakie',c:'#2f8cff',key:'p'},
  {name:'3P',mon:'이상해씨',file:'bulbasaur',c:'#22a85a',key:'z'},
  {name:'4P',mon:'미끄메라',file:'goomy',c:'#9b6bff',key:'m'}
];

export const MON = {
  rattata:{n:'꼬렛',t:['노말']}, pidgey:{n:'구구',t:['노말','비행']}, fletchling:{n:'화살꼬빈',t:['노말','비행']},
  caterpie:{n:'캐터피',t:['벌레']}, scatterbug:{n:'분이벌레',t:['벌레']}, nidoranf:{n:'니드런',t:['독']},
  bellsprout:{n:'모다피',t:['풀','독']}, skiddo:{n:'메이클',t:['풀']}, poliwag:{n:'발챙이',t:['물']},
  flabebe:{n:'플라베베',t:['페어리']}, magnemite:{n:'코일',t:['전기','강철']}, machop:{n:'알통몬',t:['격투']},
  diglett:{n:'디그다',t:['땅']}, geodude:{n:'꼬마돌',t:['바위','땅']},
  litleo:{n:'레오꼬',t:['불꽃','노말']}, lapras:{n:'라프라스',t:['물','얼음']}, clefairy:{n:'삐삐',t:['페어리']},
  bergmite:{n:'꽁어름',t:['얼음']}, haunter:{n:'고우스트',t:['고스트','독']}, honedge:{n:'단칼빙',t:['강철','고스트']},
  inkay:{n:'오케이징',t:['악','에스퍼']}, dedenne:{n:'데덴네',t:['전기','페어리']}, jynx:{n:'루주라',t:['얼음','에스퍼']},
  dratini:{n:'미뇽',t:['드래곤']},
  articuno:{n:'프리져',t:['얼음','비행']}, zapdos:{n:'썬더',t:['전기','비행']}, moltres:{n:'파이어',t:['불꽃','비행']},
  mewtwo:{n:'뮤츠',t:['에스퍼']}, xerneas:{n:'제르네아스',t:['페어리']}, yveltal:{n:'이벨타르',t:['악','비행']},
  zygarde_50:{n:'지가르데',t:['드래곤','땅']}
};
export const RARITY = {common:{label:'일반',pts:1,stars:1}, rare:{label:'희귀',pts:2,stars:2}, legend:{label:'전설',pts:5,stars:3}};
export const POOLS = [
  {common:['rattata','pidgey','fletchling','caterpie','scatterbug','nidoranf','skiddo'], rare:['litleo','clefairy'], rareRate:.22},
  {common:['poliwag','flabebe','pidgey','bellsprout'], rare:['lapras','bergmite','dedenne'], rareRate:.22},
  {common:['magnemite','rattata','machop','nidoranf'], rare:['haunter','honedge','inkay','dedenne'], rareRate:.25},
  {common:['diglett','geodude','machop'], rare:['litleo','haunter'], rareRate:.22},
  {common:['flabebe','bellsprout','geodude'], rare:['dratini','jynx','bergmite','clefairy','inkay'], rareRate:.45}
];
export const LEGENDS = ['articuno','zapdos','moltres','mewtwo','xerneas','yveltal','zygarde_50'];
export const MAXTURN = 15;
// 기본 자세와 대기 동작의 키 차이가 큰 모델 보정(대기 때 몸을 웅크리는 미뇽 등)
export const SIZE_FIX = {dratini:1.7};

export const TYPE_COLOR = {노말:'#a8a77a',불꽃:'#ee8130',물:'#6390f0',풀:'#7ac74c',전기:'#e0b800',얼음:'#76cfd0',격투:'#c22e28',독:'#a33ea1',땅:'#c9a650',비행:'#8f7fe0',에스퍼:'#f95587',벌레:'#a6b91a',바위:'#b6a136',고스트:'#735797',드래곤:'#6f35fc',악:'#705746',강철:'#8f8fae',페어리:'#d685ad'};

// 파트너 진화 계열: 단계별 모델, 타입, 기술, 능력
export const LINES = [
  {stages:[{n:'파이리',f:'charmander'},{n:'리자드',f:'charmeleon'},{n:'리자몽',f:'charizard'}],
   moves:[{n:'불꽃세례',t:'불꽃'},{n:'화염방사',t:'불꽃'},{n:'불대문자',t:'불꽃'}],
   ability:['', '지나가며 같은 칸 상대의 코인 2개를 뺏어요', '지나가며 같은 칸 상대의 코인 4개를 뺏어요']},
  {stages:[{n:'개구마르',f:'froakie'},{n:'개굴반장',f:'frogadier'},{n:'개굴닌자',f:'greninja'}],
   moves:[{n:'물대포',t:'물'},{n:'물의파동',t:'물'},{n:'하이드로펌프',t:'물'}],
   ability:['', '주사위 눈 +1칸 더 이동해요', '주사위 눈 +2칸 더 이동해요']},
  {stages:[{n:'이상해씨',f:'bulbasaur'},{n:'이상해풀',f:'ivysaur'},{n:'이상해꽃',f:'venusaur'}],
   moves:[{n:'덩굴채찍',t:'풀'},{n:'잎날가르기',t:'풀'},{n:'솔라빔',t:'풀'}],
   ability:['', '포획할 때 초록 띠가 넓어지고 잘 잡혀요', '포획할 때 초록 띠가 훨씬 넓어지고 더 잘 잡혀요']},
  {stages:[{n:'미끄메라',f:'goomy'},{n:'미끄네일',f:'sliggoo'},{n:'미끄래곤',f:'goodra'}],
   moves:[{n:'용의숨결',t:'드래곤'},{n:'용의파동',t:'드래곤'},{n:'역린',t:'드래곤'}],
   ability:['', '멈춘 칸에 점액을 남겨요. 다음에 멈춘 상대의 코인 3개가 내 것', '멈춘 칸에 점액을 남겨요. 다음에 멈춘 상대의 코인 5개가 내 것']}
];
export const EXP_NEED = [5, 12];          // 이 경험치에 1차, 최종 진화
export const EVO_PTS = [0, 2, 5];          // 진화 단계 점수
export const STAGE_H = [1.15, 1.45, 1.8];  // 단계별 키
export const MOVE_POWER = [30, 45, 65];

// 공격 타입별 상성 (6세대 이후 전체 표): 2배, 반감, 무효
const CHART = {
  노말:{2:[], h:['바위','강철'], z:['고스트']},
  불꽃:{2:['풀','얼음','벌레','강철'], h:['불꽃','물','바위','드래곤'], z:[]},
  물:{2:['불꽃','땅','바위'], h:['물','풀','드래곤'], z:[]},
  풀:{2:['물','땅','바위'], h:['불꽃','풀','독','비행','벌레','드래곤','강철'], z:[]},
  전기:{2:['물','비행'], h:['전기','풀','드래곤'], z:['땅']},
  얼음:{2:['풀','땅','비행','드래곤'], h:['불꽃','물','얼음','강철'], z:[]},
  격투:{2:['노말','얼음','바위','악','강철'], h:['독','비행','에스퍼','벌레','페어리'], z:['고스트']},
  독:{2:['풀','페어리'], h:['독','땅','바위','고스트'], z:['강철']},
  땅:{2:['불꽃','전기','독','바위','강철'], h:['풀','벌레'], z:['비행']},
  비행:{2:['풀','격투','벌레'], h:['전기','바위','강철'], z:[]},
  에스퍼:{2:['격투','독'], h:['에스퍼','강철'], z:['악']},
  벌레:{2:['풀','에스퍼','악'], h:['불꽃','격투','독','비행','고스트','강철','페어리'], z:[]},
  바위:{2:['불꽃','얼음','비행','벌레'], h:['격투','땅','강철'], z:[]},
  고스트:{2:['에스퍼','고스트'], h:['악'], z:['노말']},
  드래곤:{2:['드래곤'], h:['강철'], z:['페어리']},
  악:{2:['에스퍼','고스트'], h:['격투','악','페어리'], z:[]},
  강철:{2:['얼음','바위','페어리'], h:['불꽃','물','전기','강철'], z:[]},
  페어리:{2:['격투','드래곤','악'], h:['불꽃','독','강철'], z:[]}
};
export function effectiveness(atk, defTypes){
  const c = CHART[atk]; let m = 1; if (!c) return 1;
  for (const d of defTypes){ if (c.z.includes(d)) m *= 0; else if (c[2].includes(d)) m *= 2; else if (c.h.includes(d)) m *= .5; }
  return m;
}
// 배틀용 타입별 기술 (공식 한국어 이름). 약한 기술 / 센 기술
export const TYPE_MOVES = {
  노말:['몸통박치기','누르기'], 불꽃:['불꽃세례','화염방사'], 물:['물대포','파도타기'], 풀:['덩굴채찍','잎날가르기'],
  전기:['전기쇼크','10만볼트'], 얼음:['얼음뭉치','냉동빔'], 격투:['바위깨기','깨트리다'], 독:['독침','오물폭탄'],
  땅:['진흙뿌리기','지진'], 비행:['쪼기','에어슬래시'], 에스퍼:['염동력','사이코키네시스'], 벌레:['벌레먹음','시저크로스'],
  바위:['돌떨구기','스톤샤워'], 고스트:['핥기','섀도볼'], 드래곤:['용의숨결','용의파동'], 악:['물기','악의파동'],
  강철:['메탈크로우','러스터캐논'], 페어리:['요정의바람','매지컬샤인']
};
export const BATTLE = {
  weak:40, strong:80, partner:[40, 70, 95],          // 기술 위력
  partnerHp:[90, 110, 135], monHp:{common:70, rare:95, legend:130},
  fee:8, maxRounds:10
};
// 관장 포켓몬: 체육관 타입마다 [선봉, 에이스(배지가 많아지면)]
export const GYM_TEAM = {
  2:{lead:['skiddo','bellsprout'], ace:'bellsprout'}, 9:{lead:['poliwag'], ace:'lapras'}, 12:{lead:['flabebe','clefairy'], ace:'xerneas'},
  15:{lead:['magnemite'], ace:'zapdos'}, 18:{lead:['inkay','jynx'], ace:'mewtwo'}, 21:{lead:['litleo'], ace:'moltres'},
  24:{lead:['geodude','diglett'], ace:'geodude'}, 29:{lead:['dratini'], ace:'zygarde_50'}
};
export const WILD_HP = {common:100, rare:150, legend:240};

// 상점 아이템
export const ITEMS = {
  superball:{n:'슈퍼볼', p:5, d:'포획 띠 +20%, 잡힐 확률 +15%', when:'포획할 때 고르기', c:'#2f6fe0'},
  hyperball:{n:'하이퍼볼', p:10, d:'포획 띠 +40%, 잡힐 확률 +30%', when:'포획할 때 고르기', c:'#f2b400'},
  berry:{n:'나무열매', p:4, d:'배틀 중에 주면 원이 느려지고 잘 잡혀요 (+10%)', when:'배틀 중', c:'#e0466a'},
  dice2:{n:'더블 주사위', p:6, d:'주사위 블록 2개를 쳐서 합만큼 이동해요', when:'주사위 치기 전', c:'#ff9d3a'},
  candy:{n:'이상한사탕', p:8, d:'바로 경험치 +2', when:'주사위 치기 전', c:'#5ac8fa'}
};
export const BAG_MAX = 3;

// 비밀 보너스 상: 게임 시작 때 3개를 몰래 뽑아요
export const AWARDS = [
  {k:'mini', n:'미니게임왕', d:'미니게임 1등을 가장 많이 한 사람', u:'번'},
  {k:'catch', n:'포획왕', d:'포켓몬을 가장 많이 잡은 사람', u:'마리'},
  {k:'red', n:'불운의 아이콘', d:'빨강 칸에 가장 많이 멈춘 사람', u:'번'},
  {k:'spent', n:'큰손', d:'코인을 가장 많이 쓴 사람', u:'코인'},
  {k:'steps', n:'걷기왕', d:'가장 많이 걸은 사람', u:'칸'},
  {k:'coins', n:'부자', d:'마지막에 코인이 가장 많은 사람', u:'코인'},
  {k:'super', n:'상성 박사', d:'효과가 굉장한 공격을 가장 많이 한 사람', u:'번'},
  {k:'join', n:'끼어들기 장인', d:'끼어들기를 가장 많이 한 사람', u:'번'}
];
export const BONUS_PTS = 5;
