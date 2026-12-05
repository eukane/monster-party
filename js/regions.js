// 지방(맵) 데이터. 방장이 고른 지방을 판 시작 때 모든 기기에 똑같이 적용한다.
// 이름·타입은 공식 한국어 표기 확인본 (관장·도시: 한국어 위키백과 관동지방 문서 등, 포켓몬: 한국어 도감 목록)
import {GYM, GYM_NODES, GYM_TEAM, POOLS, NIGHT_POOLS, EVENT_MONS, LEGENDS, MON, ZONES, TYPE_COLOR, effectiveness} from './data.js';
import {buildGraph} from './board.js';
import KANTO from './boards/kanto.js';
import JOHTO from './boards/johto.js';

const ALL_TYPES = Object.keys(TYPE_COLOR);
const weakOf = t => ALL_TYPES.filter(a => effectiveness(a, [t]) >= 2);

export const REGIONS = {
  kanto:{name:'관동지방', sub:'1세대 · 관장 8명', board:KANTO,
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
    // 말판의 마을 칸(회색시티 PEW 등)에 체육관 배치
    gyms:{
      PEW:{town:'회색시티', leader:'웅', skin:'brock', type:'바위', badge:'회색배지', ace:'onix', lead:['geodude']},
      CER:{town:'블루시티', leader:'이슬', skin:'misty', type:'물', badge:'블루배지', ace:'starmie', lead:['krabby','psyduck']},
      VER:{town:'갈색시티', leader:'마티스', skin:'surge', type:'전기', badge:'오렌지배지', ace:'raichu', lead:['voltorb','magnemite']},
      CEL:{town:'무지개시티', leader:'민화', skin:'erika', type:'풀', badge:'무지개배지', ace:'vileplume', lead:['exeggcute','paras']},
      SAF:{town:'노랑시티', leader:'초련', skin:'sabrina', type:'에스퍼', badge:'골드배지', ace:'alakazam', lead:['exeggcute']},
      CIN:{town:'홍련마을', leader:'강연', skin:'blaine', type:'불꽃', badge:'진홍색배지', ace:'arcanine', lead:['ponyta','vulpix','growlithe']},
      VIR:{town:'상록시티', leader:'비주기', skin:'giovanni', type:'땅', badge:'그린배지', ace:'rhydon', lead:['diglett']},
      FUC:{town:'연분홍시티', leader:'독수', skin:'koga', type:'독', badge:'핑크배지', ace:'weezing', lead:['grimer','venonat']}
    },
    pools:[
      {common:['caterpie','weedle','pidgey','rattata','spearow'], rare:['pikachu','clefairy'], rareRate:.22},
      {common:['poliwag','tentacool','psyduck','magikarp','krabby'], rare:['lapras','seel'], rareRate:.22},
      {common:['magnemite','voltorb','grimer','meowth'], rare:['porygon','eevee'], rareRate:.25},
      {common:['geodude','ponyta','vulpix','growlithe','diglett'], rare:['magmar','onix'], rareRate:.22},
      {common:['exeggcute','nidoranf','nidoranm','paras','venonat'], rare:['scyther','kangaskhan','dratini'], rareRate:.35}
    ],
    legends:['articuno','zapdos','moltres','mewtwo','mew'],
    events:{top:['mewtwo'], sub:['articuno','zapdos'], myth:['mew']}
  }  ,
  johto:{name:'성도지방', sub:'2세대 · 관장 8명 · 낮과 밤', board:JOHTO,
    zones:['연두·도라지 숲길','바닷가·소용돌이섬','금빛·인주 거리','얼음샛길·검은먹','분노의 호수·자연공원'],
    // 이름·타입: PokeAPI 한국어 표기 확인본
    mons:{
      hoothoot:{n:'부우부',t:['노말','비행']}, sentret:{n:'꼬리선',t:['노말']}, spinarak:{n:'페이검',t:['벌레','독']}, hoppip:{n:'통통코',t:['풀','비행']},
      mareep:{n:'메리프',t:['전기']}, togepi:{n:'토게피',t:['페어리']}, chinchou:{n:'초라기',t:['물','전기']}, marill:{n:'마릴',t:['물','페어리']},
      wooper:{n:'우파',t:['물','땅']}, corsola:{n:'코산호',t:['물','바위']}, horsea:{n:'쏘드라',t:['물']}, sunkern:{n:'해너츠',t:['풀']},
      aipom:{n:'에이팜',t:['노말']}, snubbull:{n:'블루',t:['페어리']}, girafarig:{n:'키링키',t:['노말','에스퍼']}, smeargle:{n:'루브도',t:['노말']},
      miltank:{n:'밀탱크',t:['노말']}, swinub:{n:'꾸꾸리',t:['얼음','땅']}, sneasel:{n:'포푸니',t:['악','얼음']}, phanpy:{n:'코코리',t:['땅']},
      delibird:{n:'딜리버드',t:['얼음','비행']}, larvitar:{n:'애버라스',t:['바위','땅']}, skarmory:{n:'무장조',t:['강철','비행']}, heracross:{n:'헤라크로스',t:['벌레','격투']},
      murkrow:{n:'니로우',t:['악','비행']}, misdreavus:{n:'무우마',t:['고스트']}, houndour:{n:'델빌',t:['악','불꽃']}, umbreon:{n:'블래키',t:['악']},
      noctowl:{n:'야부엉',t:['노말','비행']}, gastly:{n:'고오스',t:['고스트','독']}, stantler:{n:'노라키',t:['노말']}, teddiursa:{n:'깜지곰',t:['노말']},
      yanma:{n:'왕자리',t:['벌레','비행']}, slowpoke:{n:'야돈',t:['물','에스퍼']}, natu:{n:'네이티',t:['에스퍼','비행']}, remoraid:{n:'총어',t:['물']},
      qwilfish:{n:'침바루',t:['물','독']}, mantine:{n:'만타인',t:['물','비행']}, gyarados:{n:'갸라도스',t:['물','비행']},
      tentacool:{n:'왕눈해',t:['물','독']}, krabby:{n:'크랩',t:['물']}, magikarp:{n:'잉어킹',t:['물']}, eevee:{n:'이브이',t:['노말']}, seel:{n:'쥬쥬',t:['물']},
      pidgeotto:{n:'피죤',t:['노말','비행']}, scizor:{n:'핫삼',t:['벌레','강철']}, gengar:{n:'팬텀',t:['고스트','독']}, poliwrath:{n:'강챙이',t:['물','격투']},
      steelix:{n:'강철톤',t:['강철','땅']}, piloswine:{n:'메꾸리',t:['얼음','땅']}, kingdra:{n:'킹드라',t:['물','드래곤']}, primeape:{n:'성원숭',t:['격투']},
      hooh:{n:'칠색조',t:['불꽃','비행']}, raikou:{n:'라이코',t:['전기']}, entei:{n:'앤테이',t:['불꽃']}, celebi:{n:'세레비',t:['에스퍼','풀']}
    },
    // 체육관·관장·배지: 나무위키 '체육관 배지' 성도지방 목록, 포켓몬 위키 체육관 문서 확인본
    gyms:{
      VIO:{town:'도라지시티', leader:'비상', skin:'falkner', type:'비행', badge:'윙배지', ace:'pidgeotto', lead:['pidgey','hoothoot']},
      AZA:{town:'고동마을', leader:'호일', skin:'bugsy', type:'벌레', badge:'인섹트배지', ace:'scizor', lead:['spinarak','yanma']},
      GOL:{town:'금빛시티', leader:'꼭두', skin:'whitney', type:'노말', badge:'레귤러배지', ace:'miltank', lead:['clefairy','aipom']},
      ECR:{town:'인주시티', leader:'유빈', skin:'morty', type:'고스트', badge:'팬텀배지', ace:'gengar', lead:['gastly','haunter','misdreavus']},
      CIA:{town:'진청시티', leader:'사도', skin:'chuck', type:'격투', badge:'쇼크배지', ace:'poliwrath', lead:['primeape','machop']},
      OLI:{town:'담청시티', leader:'규리', skin:'jasmine', type:'강철', badge:'스틸배지', ace:'steelix', lead:['magnemite','skarmory']},
      MAH:{town:'황토마을', leader:'류옹', skin:'pryce', type:'얼음', badge:'아이스배지', ace:'piloswine', lead:['seel','swinub']},
      BLA:{town:'검은먹시티', leader:'이향', skin:'clair', type:'드래곤', badge:'라이징배지', ace:'kingdra', lead:['dratini','horsea']}
    },
    pools:[
      {common:['sentret','pidgey','hoppip','sunkern','mareep'], rare:['togepi','heracross'], rareRate:.22},
      {common:['tentacool','krabby','chinchou','marill','remoraid','qwilfish'], rare:['mantine','corsola','lapras'], rareRate:.22},
      {common:['aipom','snubbull','girafarig','stantler','natu'], rare:['smeargle','miltank','eevee'], rareRate:.25},
      {common:['swinub','delibird','phanpy','teddiursa'], rare:['sneasel','skarmory','larvitar'], rareRate:.25},
      {common:['wooper','magikarp','slowpoke','yanma','horsea'], rare:['heracross','gyarados'], rareRate:.3}
    ],
    nightPools:[
      {common:['hoothoot','spinarak','rattata','gastly'], rare:['noctowl','murkrow'], rareRate:.25},
      {common:['chinchou','tentacool','wooper','slowpoke'], rare:['lapras','mantine'], rareRate:.25},
      {common:['murkrow','gastly','houndour','misdreavus'], rare:['umbreon','haunter'], rareRate:.28},
      {common:['sneasel','swinub','teddiursa','delibird'], rare:['houndour','larvitar','skarmory'], rareRate:.28},
      {common:['wooper','slowpoke','hoothoot','misdreavus'], rare:['gyarados','umbreon'], rareRate:.3}
    ],
    legends:['hooh','raikou','entei','celebi'],
    events:{top:['hooh'], sub:['raikou','entei'], myth:['celebi']}
  }
};

export const REGION_KEYS = () => Object.keys(REGIONS);
let current = null;
export const currentRegion = () => current;
export function applyRegion(key){
  const R = REGIONS[key] || REGIONS.kanto; current = REGIONS[key] ? key : 'kanto';
  const B = buildGraph(R.board);
  Object.assign(MON, R.mons);
  for (const k of Object.keys(GYM)) delete GYM[k]; for (const k of Object.keys(GYM_TEAM)) delete GYM_TEAM[k];
  GYM_NODES.length = 0;
  for (const [pk, g] of Object.entries(R.gyms)){ const n = B.jId[pk]; GYM_NODES.push(n);
    GYM[n] = {type:g.type, c:TYPE_COLOR[g.type], weak:weakOf(g.type), town:g.town, leader:g.leader, skin:g.skin, badge:g.badge, ace:g.ace, key:pk};
    GYM_TEAM[n] = {lead:g.lead, ace:g.ace, sig:true}; }
  POOLS.splice(0, POOLS.length, ...JSON.parse(JSON.stringify(R.pools))); LEGENDS.splice(0, LEGENDS.length, ...R.legends);
  NIGHT_POOLS.splice(0, NIGHT_POOLS.length, ...JSON.parse(JSON.stringify(R.nightPools || [])));
  for (const k of ['top', 'sub', 'myth']) EVENT_MONS[k] = [...((R.events || {})[k] || [])];
  ZONES.forEach((z, k) => Object.assign(z, {name:R.zones[k]}, R.board.zoneLook[k]));
  return B;
}
