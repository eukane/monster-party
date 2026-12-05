// 지방(맵) 데이터. 방장이 고른 지방을 판 시작 때 모든 기기에 똑같이 적용한다.
// 이름·타입은 공식 한국어 표기 확인본 (관장·도시: 한국어 위키백과 관동지방 문서 등, 포켓몬: 한국어 도감 목록)
import {GYM, GYM_NODES, GYM_TEAM, POOLS, LEGENDS, MON, ZONES, TYPE_COLOR, effectiveness} from './data.js';

const ALL_TYPES = Object.keys(TYPE_COLOR);
const weakOf = t => ALL_TYPES.filter(a => effectiveness(a, [t]) >= 2);

// 처음 지방(무지개 지방)의 값을 그대로 보관
const BASE = {
  gym:JSON.parse(JSON.stringify(GYM)), team:JSON.parse(JSON.stringify(GYM_TEAM)), pools:JSON.parse(JSON.stringify(POOLS)), legends:[...LEGENDS], zones:ZONES.map(z => z.name)
};

export const REGIONS = {
  rainbow:{name:'무지개 지방', sub:'오리지널 맵'},
  kanto:{name:'관동지방', sub:'1세대 · 관장 8명',
    zones:['상록숲','블루·갈색 해안','무지개·노랑 도심','홍련섬','사파리존'],
    mons:{
      weedle:{n:'뿔충이',t:['벌레','독']}, spearow:{n:'깨비참',t:['노말','비행']}, pikachu:{n:'피카츄',t:['전기']}, tentacool:{n:'왕눈해',t:['물','독']},
      psyduck:{n:'고라파덕',t:['물']}, magikarp:{n:'잉어킹',t:['물']}, krabby:{n:'크랩',t:['물']}, seel:{n:'쥬쥬',t:['물']},
      voltorb:{n:'찌리리공',t:['전기']}, grimer:{n:'질퍽이',t:['독']}, meowth:{n:'나옹',t:['노말']}, porygon:{n:'폴리곤',t:['노말']}, eevee:{n:'이브이',t:['노말']},
      ponyta:{n:'포니타',t:['불꽃']}, vulpix:{n:'식스테일',t:['불꽃']}, growlithe:{n:'가디',t:['불꽃']}, magmar:{n:'마그마',t:['불꽃']},
      exeggcute:{n:'아라리',t:['풀','에스퍼']}, nidoranm:{n:'니드런♂',t:['독']}, paras:{n:'파라스',t:['벌레','풀']}, venonat:{n:'콘팡',t:['벌레','독']},
      scyther:{n:'스라크',t:['벌레','비행']}, kangaskhan:{n:'캥카',t:['노말']}, mew:{n:'뮤',t:['에스퍼']},
      onix:{n:'롱스톤',t:['바위','땅']}, starmie:{n:'아쿠스타',t:['물','에스퍼']}, raichu:{n:'라이츄',t:['전기']}, vileplume:{n:'라플레시아',t:['풀','독']},
      weezing:{n:'또도가스',t:['독']}, alakazam:{n:'후딘',t:['에스퍼']}, arcanine:{n:'윈디',t:['불꽃']}, rhydon:{n:'코뿌리',t:['땅','바위']}
    },
    // 말판 체육관 자리(2,9,12,15,18,21,24,29)에 관동 체육관 배치
    gyms:{
      2:{town:'회색시티', leader:'웅', skin:'brock', type:'바위', badge:'회색배지', ace:'onix', lead:['geodude']},
      9:{town:'블루시티', leader:'이슬', skin:'misty', type:'물', badge:'블루배지', ace:'starmie', lead:['krabby','psyduck']},
      12:{town:'갈색시티', leader:'마티스', skin:'surge', type:'전기', badge:'오렌지배지', ace:'raichu', lead:['voltorb','magnemite']},
      15:{town:'무지개시티', leader:'민화', skin:'erika', type:'풀', badge:'무지개배지', ace:'vileplume', lead:['exeggcute','paras']},
      18:{town:'노랑시티', leader:'초련', skin:'sabrina', type:'에스퍼', badge:'골드배지', ace:'alakazam', lead:['exeggcute']},
      21:{town:'홍련마을', leader:'강연', skin:'blaine', type:'불꽃', badge:'진홍색배지', ace:'arcanine', lead:['ponyta','vulpix','growlithe']},
      24:{town:'상록시티', leader:'비주기', skin:'giovanni', type:'땅', badge:'그린배지', ace:'rhydon', lead:['diglett']},
      29:{town:'연분홍시티', leader:'독수', skin:'koga', type:'독', badge:'핑크배지', ace:'weezing', lead:['grimer','venonat']}
    },
    pools:[
      {common:['caterpie','weedle','pidgey','rattata','spearow'], rare:['pikachu','clefairy'], rareRate:.22},
      {common:['poliwag','tentacool','psyduck','magikarp','krabby'], rare:['lapras','seel'], rareRate:.22},
      {common:['magnemite','voltorb','grimer','meowth'], rare:['porygon','eevee'], rareRate:.25},
      {common:['geodude','ponyta','vulpix','growlithe','diglett'], rare:['magmar','onix'], rareRate:.22},
      {common:['exeggcute','nidoranf','nidoranm','paras','venonat'], rare:['scyther','kangaskhan','dratini'], rareRate:.35}
    ],
    legends:['articuno','zapdos','moltres','mewtwo','mew']
  }
};

export function applyRegion(key){
  const R = REGIONS[key] && REGIONS[key].gyms ? REGIONS[key] : null;
  // 먼저 처음 값으로 되돌림
  for (const n of GYM_NODES){ for (const k of Object.keys(GYM[n])) delete GYM[n][k]; Object.assign(GYM[n], JSON.parse(JSON.stringify(BASE.gym[n]))); GYM_TEAM[n] = JSON.parse(JSON.stringify(BASE.team[n])); }
  POOLS.splice(0, POOLS.length, ...JSON.parse(JSON.stringify(BASE.pools))); LEGENDS.splice(0, LEGENDS.length, ...BASE.legends);
  ZONES.forEach((z, k) => z.name = BASE.zones[k]);
  if (!R) return;
  Object.assign(MON, R.mons);
  for (const n of GYM_NODES){ const g = R.gyms[n];
    Object.assign(GYM[n], {type:g.type, c:TYPE_COLOR[g.type], weak:weakOf(g.type), town:g.town, leader:g.leader, skin:g.skin, badge:g.badge, ace:g.ace});
    GYM_TEAM[n] = {lead:g.lead, ace:g.ace, sig:true}; }
  POOLS.splice(0, POOLS.length, ...JSON.parse(JSON.stringify(R.pools))); LEGENDS.splice(0, LEGENDS.length, ...R.legends);
  ZONES.forEach((z, k) => z.name = R.zones[k]);
}
