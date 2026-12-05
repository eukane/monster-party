// 지방(맵) 데이터. 방장이 고른 지방을 판 시작 때 모든 기기에 똑같이 적용한다.
// 이름·타입은 공식 한국어 표기 확인본 (관장·도시: 한국어 위키백과 관동지방 문서 등, 포켓몬: 한국어 도감 목록)
import {POS, KINDS, NEXTS, ZONE_OF, OUT, BOARD, GYM, GYM_NODES, GYM_TEAM, POOLS, NIGHT_POOLS, EVENT_MONS, WEATHER_POOLS, LEGENDS, MON, ZONES, TYPE_COLOR, effectiveness} from './data.js';
import {buildGraph} from './board.js';
import {appendDW} from './distortion.js';
import KANTO from './boards/kanto.js';
import JOHTO from './boards/johto.js';
import HOENN from './boards/hoenn.js';
import SINNOH from './boards/sinnoh.js';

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
  }  ,
  hoenn:{name:'호연지방', sub:'3세대 · 관장 8명 · 쾌청과 호우', board:HOENN,
    zones:['미로·등화 숲길','호연 바닷길','보라·해안 도시','사막·굴뚝산 화산재','검방울 숲'],
    // 이름·타입: PokeAPI 한국어 표기 확인본
    mons:{
      zigzagoon:{n:'지그제구리',t:['노말']}, wurmple:{n:'개무소',t:['벌레']}, poochyena:{n:'포챠나',t:['악']}, lotad:{n:'연꽃몬',t:['물','풀']}, seedot:{n:'도토링',t:['풀']},
      ralts:{n:'랄토스',t:['에스퍼','페어리']}, shroomish:{n:'버섯꼬',t:['풀']}, wingull:{n:'갈모매',t:['물','비행']}, carvanha:{n:'샤프니아',t:['물','악']}, wailmer:{n:'고래왕자',t:['물']},
      corphish:{n:'가재군',t:['물']}, relicanth:{n:'시라칸',t:['물','바위']}, feebas:{n:'빈티나',t:['물']}, electrike:{n:'썬더라이',t:['전기']}, plusle:{n:'플러시',t:['전기']},
      minun:{n:'마이농',t:['전기']}, absol:{n:'앱솔',t:['악']}, numel:{n:'둔타',t:['불꽃','땅']}, slugma:{n:'마그마그',t:['불꽃']}, spoink:{n:'피그점프',t:['에스퍼']},
      trapinch:{n:'톱치',t:['땅']}, aron:{n:'가보리',t:['강철','바위']}, bagon:{n:'아공이',t:['드래곤']}, cacnea:{n:'선인왕',t:['풀']}, seviper:{n:'세비퍼',t:['독']},
      zangoose:{n:'쟝고',t:['노말']}, tropius:{n:'트로피우스',t:['풀','비행']}, beldum:{n:'메탕',t:['강철','에스퍼']}, swablu:{n:'파비코',t:['노말','비행']}, whismur:{n:'소곤룡',t:['노말']},
      makuhita:{n:'마크탕',t:['격투']}, nosepass:{n:'코코파스',t:['바위']}, torkoal:{n:'코터스',t:['불꽃']}, baltoy:{n:'오뚝군',t:['땅','에스퍼']}, luvdisc:{n:'사랑동이',t:['물']},
      gulpin:{n:'꼴깍몬',t:['독']}, roselia:{n:'로젤리아',t:['풀','독']}, surskit:{n:'비구술',t:['벌레','물']}, nincada:{n:'토중몬',t:['벌레','땅']}, hariyama:{n:'하리뭉',t:['격투']},
      manectric:{n:'썬더볼트',t:['전기']}, slaking:{n:'게을킹',t:['노말']}, vigoroth:{n:'발바로',t:['노말']}, altaria:{n:'파비코리',t:['드래곤','비행']}, lunatone:{n:'루나톤',t:['바위','에스퍼']},
      solrock:{n:'솔록',t:['바위','에스퍼']}, milotic:{n:'밀로틱',t:['물']}, meditite:{n:'요가랑',t:['격투','에스퍼']}, pelipper:{n:'패리퍼',t:['물','비행']}, whiscash:{n:'메깅',t:['물','땅']},
      sealeo:{n:'씨레오',t:['얼음','물']}, camerupt:{n:'폭타',t:['불꽃','땅']}, sharpedo:{n:'샤크니아',t:['물','악']},
      groudon:{n:'그란돈',t:['땅']}, kyogre:{n:'가이오가',t:['물']}, rayquaza:{n:'레쿠쟈',t:['드래곤','비행']}, regirock:{n:'레지락',t:['바위']}, regice:{n:'레지아이스',t:['얼음']},
      registeel:{n:'레지스틸',t:['강철']}, latias:{n:'라티아스',t:['드래곤','에스퍼']}, latios:{n:'라티오스',t:['드래곤','에스퍼']}, jirachi:{n:'지라치',t:['강철','에스퍼']},
      tentacool:{n:'왕눈해',t:['물','독']}, magikarp:{n:'잉어킹',t:['물']}, geodude:{n:'꼬마돌',t:['바위','땅']}, magnemite:{n:'코일',t:['전기','강철']}, marill:{n:'마릴',t:['물','페어리']}
    },
    // 관장·도시·배지: 포켓몬 위키 '호연리그' 표(루비·사파이어) 확인본. 루네체육관은 루비·사파이어 기준 윤진
    // 은송·풍&란은 맞는 인형 스킨이 없어 인형 없이 나온다
    gyms:{
      RUS:{town:'금탄도시', leader:'원규', skin:'roxanne', type:'바위', badge:'스톤배지', ace:'nosepass', lead:['geodude']},
      DEW:{town:'무로마을', leader:'철구', skin:'brawly', type:'격투', badge:'너클배지', ace:'hariyama', lead:['makuhita','meditite']},
      MAU:{town:'보라시티', leader:'암페어', skin:'wattson', type:'전기', badge:'다이나모배지', ace:'manectric', lead:['magnemite','electrike']},
      LAV:{town:'용암마을', leader:'민지', skin:'flannery', type:'불꽃', badge:'히트배지', ace:'torkoal', lead:['slugma','numel']},
      PET:{town:'등화도시', leader:'종길', skin:'norman', type:'노말', badge:'밸런스배지', ace:'slaking', lead:['vigoroth','zigzagoon']},
      FOR:{town:'검방울시티', leader:'은송', skin:'winona', type:'비행', badge:'페더배지', ace:'altaria', lead:['swablu','pelipper']},
      MOS:{town:'이끼시티', leader:'풍&란', skin:'tate', skin2:'liza', kid:true, type:'에스퍼', badge:'마인드배지', ace:'solrock', lead:['lunatone','spoink']},
      SOO:{town:'루네시티', leader:'윤진', skin:'wallace', type:'물', badge:'레인배지', ace:'milotic', lead:['luvdisc','whiscash','sealeo']}
    },
    pools:[
      {common:['zigzagoon','wurmple','poochyena','lotad','seedot','shroomish'], rare:['ralts','nincada'], rareRate:.22},
      {common:['wingull','tentacool','carvanha','wailmer','corphish','magikarp'], rare:['relicanth','feebas','luvdisc'], rareRate:.22},
      {common:['electrike','plusle','minun','whismur','gulpin'], rare:['absol','roselia'], rareRate:.25},
      {common:['numel','slugma','spoink','trapinch','baltoy'], rare:['aron','bagon'], rareRate:.25},
      {common:['shroomish','surskit','swablu','seviper','zangoose'], rare:['tropius','beldum'], rareRate:.3}
    ],
    // 날씨 구역에서 섞여 나오는 포켓몬
    weatherPools:{sun:['numel','slugma','torkoal','cacnea','trapinch'], rain:['lotad','wingull','corphish','surskit','marill']},
    legends:['groudon','kyogre','rayquaza','regirock','regice','registeel','latias','latios','jirachi'],
    events:{top:['groudon','kyogre','rayquaza'], sub:['regirock','regice','registeel','latias','latios'], myth:['jirachi']}
  }  ,
  sinnoh:{name:'신오지방', sub:'4세대 · 관장 8명 · 깨어진 세계', board:SINNOH,
    zones:['떡잎·영원 들판','신오 바닷가','축복·연고 도시','천관산 바위길','선단 눈길'],
    // 이름·타입: PokeAPI 한국어 표기 확인본
    mons:{
      starly:{n:'찌르꼬',t:['노말','비행']}, bidoof:{n:'비버니',t:['노말']}, kricketot:{n:'귀뚤뚜기',t:['벌레']}, shinx:{n:'꼬링크',t:['전기']}, budew:{n:'꼬몽울',t:['풀','독']},
      pachirisu:{n:'파치리스',t:['전기']}, buneary:{n:'이어롤',t:['노말']}, riolu:{n:'리오르',t:['격투']}, shellos_west:{n:'깝질무',t:['물']}, buizel:{n:'브이젤',t:['물']},
      finneon:{n:'형광어',t:['물']}, mantyke:{n:'타만타',t:['물','비행']}, lumineon:{n:'네오라이트',t:['물']}, floatzel:{n:'플로젤',t:['물']}, bronzor:{n:'동미러',t:['강철','에스퍼']},
      hippopotas:{n:'히포포타스',t:['땅']}, cranidos:{n:'두개도스',t:['바위']}, shieldon:{n:'방패톱스',t:['바위','강철']}, gible:{n:'딥상어동',t:['드래곤','땅']}, combee:{n:'세꿀버리',t:['벌레','비행']},
      cherubi:{n:'체리버',t:['풀']}, burmy_plant:{n:'도롱충이',t:['벌레']}, croagunk:{n:'삐딱구리',t:['독','격투']}, carnivine:{n:'무스틈니',t:['풀']}, drifloon:{n:'흔들풍손',t:['고스트','비행']},
      snover:{n:'눈쓰개',t:['풀','얼음']}, froslass:{n:'눈여아',t:['얼음','고스트']}, weavile:{n:'포푸니라',t:['악','얼음']}, turtwig:{n:'모부기',t:['풀']}, roserade:{n:'로즈레이드',t:['풀','독']},
      lucario:{n:'루카리오',t:['격투','강철']}, drifblim:{n:'둥실라이드',t:['고스트','비행']}, mismagius:{n:'무우마직',t:['고스트']}, bastiodon:{n:'바리톱스',t:['바위','강철']}, abomasnow:{n:'눈설왕',t:['풀','얼음']},
      luxray:{n:'렌트라',t:['전기']}, spiritomb:{n:'화강돌',t:['고스트','악']}, rotom:{n:'로토무',t:['전기','고스트']}, chatot:{n:'페라페',t:['노말','비행']}, glameow:{n:'나옹마',t:['노말']},
      stunky:{n:'스컹뿡',t:['독','악']}, machoke:{n:'근육몬',t:['격투']}, quagsire:{n:'누오',t:['물','땅']}, snorunt:{n:'눈꼬마',t:['얼음']}, zubat:{n:'주뱃',t:['독','비행']},
      geodude:{n:'꼬마돌',t:['바위','땅']}, onix:{n:'롱스톤',t:['바위','땅']}, meditite:{n:'요가랑',t:['격투','에스퍼']}, gyarados:{n:'갸라도스',t:['물','비행']}, haunter:{n:'고우스트',t:['고스트','독']},
      gengar:{n:'팬텀',t:['고스트','독']}, steelix:{n:'강철톤',t:['강철','땅']}, sneasel:{n:'포푸니',t:['악','얼음']}, raichu:{n:'라이츄',t:['전기']}, psyduck:{n:'고라파덕',t:['물']},
      magikarp:{n:'잉어킹',t:['물']}, swinub:{n:'꾸꾸리',t:['얼음','땅']}, misdreavus:{n:'무우마',t:['고스트']},
      dialga:{n:'디아루가',t:['강철','드래곤']}, palkia:{n:'펄기아',t:['물','드래곤']}, giratina:{n:'기라티나',t:['고스트','드래곤']}, giratina_origin:{n:'기라티나',t:['고스트','드래곤']},
      uxie:{n:'유크시',t:['에스퍼']}, mesprit:{n:'엠라이트',t:['에스퍼']}, azelf:{n:'아그놈',t:['에스퍼']}, heatran:{n:'히드런',t:['불꽃','강철']}, regigigas:{n:'레지기가스',t:['노말']},
      cresselia:{n:'크레세리아',t:['에스퍼']}, darkrai:{n:'다크라이',t:['악']}, shaymin:{n:'쉐이미',t:['풀']}
    },
    // 관장·도시·배지: 포켓몬 위키 '신오리그'(다이아몬드·펄) 표와 나무위키 '체육관 배지' 확인본. 멜리사 팀은 플라티나 기준
    gyms:{
      ORE:{town:'무쇠시티', leader:'강석', skin:'roark', type:'바위', badge:'콜배지', ace:'cranidos', lead:['geodude','onix']},
      ETE:{town:'영원시티', leader:'유채', skin:'gardenia', type:'풀', badge:'포리스트배지', ace:'roserade', lead:['cherubi','turtwig']},
      VEI:{town:'장막시티', leader:'자두', skin:'maylene', type:'격투', badge:'코블배지', ace:'lucario', lead:['meditite','machoke']},
      PAS:{town:'들판시티', leader:'맥실러', skin:'crasherwake', type:'물', badge:'펜배지', ace:'floatzel', lead:['gyarados','quagsire']},
      HEA:{town:'연고시티', leader:'멜리사', skin:'fantina', type:'고스트', badge:'레릭배지', ace:'mismagius', lead:['drifblim','gengar']},
      CAN:{town:'운하시티', leader:'동관', skin:'byron', type:'강철', badge:'마인배지', ace:'bastiodon', lead:['bronzor','steelix']},
      SNO:{town:'선단시티', leader:'무청', skin:'candice', type:'얼음', badge:'글레이셔배지', ace:'abomasnow', lead:['snover','sneasel']},
      SUN:{town:'물가시티', leader:'전진', skin:'volkner', type:'전기', badge:'비컨배지', ace:'luxray', lead:['raichu']}
    },
    pools:[
      {common:['starly','bidoof','kricketot','shinx','budew','combee','cherubi','burmy_plant'], rare:['buneary','pachirisu','riolu'], rareRate:.22},
      {common:['shellos_west','buizel','finneon','psyduck','magikarp','mantyke'], rare:['lumineon','gyarados'], rareRate:.22},
      {common:['glameow','stunky','chatot','drifloon','pachirisu'], rare:['rotom','misdreavus'], rareRate:.25},
      {common:['geodude','zubat','bronzor','hippopotas','machoke'], rare:['gible','cranidos','shieldon','riolu'], rareRate:.25},
      {common:['snover','sneasel','swinub','snorunt'], rare:['froslass','weavile'], rareRate:.3}
    ],
    legends:['dialga','palkia','giratina','uxie','mesprit','azelf','heatran','regigigas','cresselia','darkrai','shaymin'],
    events:{top:['dialga','palkia','giratina'], sub:['uxie','mesprit','azelf','heatran','regigigas','cresselia'], myth:['darkrai','shaymin']}
  }
};

export const REGION_KEYS = () => Object.keys(REGIONS);
let current = null;
export const currentRegion = () => current;
export function applyRegion(key){
  const R = REGIONS[key] || REGIONS.kanto; current = REGIONS[key] ? key : 'kanto';
  BOARD.dw = null;
  const B = buildGraph(R.board);
  if (R.board.distortion) appendDW(B, POS, KINDS, NEXTS, ZONE_OF, OUT);   // 깨어진 세계 칸
  Object.assign(MON, R.mons);
  for (const k of Object.keys(GYM)) delete GYM[k]; for (const k of Object.keys(GYM_TEAM)) delete GYM_TEAM[k];
  GYM_NODES.length = 0;
  for (const [pk, g] of Object.entries(R.gyms)){ const n = B.jId[pk]; GYM_NODES.push(n);
    GYM[n] = {type:g.type, c:TYPE_COLOR[g.type], weak:weakOf(g.type), town:g.town, leader:g.leader, skin:g.skin, skin2:g.skin2, kid:g.kid, badge:g.badge, ace:g.ace, key:pk};
    GYM_TEAM[n] = {lead:g.lead, ace:g.ace, sig:true}; }
  POOLS.splice(0, POOLS.length, ...JSON.parse(JSON.stringify(R.pools))); LEGENDS.splice(0, LEGENDS.length, ...R.legends);
  NIGHT_POOLS.splice(0, NIGHT_POOLS.length, ...JSON.parse(JSON.stringify(R.nightPools || [])));
  WEATHER_POOLS.sun = [...((R.weatherPools || {}).sun || [])]; WEATHER_POOLS.rain = [...((R.weatherPools || {}).rain || [])];
  for (const k of ['top', 'sub', 'myth']) EVENT_MONS[k] = [...((R.events || {})[k] || [])];
  ZONES.forEach((z, k) => Object.assign(z, {name:R.zones[k]}, R.board.zoneLook[k]));
  return B;
}
