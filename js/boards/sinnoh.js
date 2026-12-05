// 신오지방 말판. 좌표(x: 서→동, z: 북→남)는 실제 신오 지도 배치를 따름
// 이름: 마을·체육관·배지는 포켓몬 위키(신오리그 표)와 나무위키(체육관 배지) 확인본, 도로 번호는 실제 연결 기준
// 가운데를 천관산이 남북으로 가르고, 꼭대기에 창기둥이 있다
// 고리: 축복시티 → 꽃향기마을 → 영원시티 → (천관산 211번도로) → 봉신마을 → 신수마을 → 장막시티 → 호숫가 갈림길
//        → 들판시티 → 연고시티 → (천관산 208·207번도로) → 무쇠시티 → 축복시티
// 갈림길: 축복시티→운하시티(218번수로), 영원시티→선단시티(216·217번 눈길), 연고시티→신수마을(209번도로), 호숫가→물가시티(222번도로)
// 기믹: 기라티나가 나타나면 깨어진 세계로 통하는 틈이 열린다(events.js·distortion.js)
import {decorateSinnoh} from './sinnoh_decor.js';
export default {
  decorate:decorateSinnoh,
  key:'sinnoh', scale:.8, spacing:2.55, seed:44, start:'TWI', center:[0, 0, 0], distortion:true,
  points:{
    TWI:{at:[-25, 27], zone:0, town:'떡잎마을', houses:3},
    SAN:{at:[-13, 28], zone:1, town:'잔모래마을', houses:3},
    JUB:{at:[-16, 15], zone:2, town:'축복시티', center:true, houses:6},
    CAN:{at:[-33, 7], zone:1, gym:true, town:'운하시티', houses:4},
    FLO:{at:[-22, 0], zone:0, town:'꽃향기마을', houses:3},
    ETE:{at:[-13, -11], zone:0, gym:true, town:'영원시티', houses:4},
    SNO:{at:[-5, -31], zone:4, gym:true, town:'선단시티', houses:4},
    CEL:{at:[5, -15], zone:3, town:'봉신마을', houses:3},
    ORE:{at:[-6, 13], zone:3, gym:true, town:'무쇠시티', houses:4},
    HEA:{at:[7, 11], zone:2, gym:true, town:'연고시티', center:true, houses:5},
    SOL:{at:[15, -4], zone:0, town:'신수마을', houses:3},
    VEI:{at:[27, -12], zone:3, gym:true, town:'장막시티', houses:5},
    VAL:{at:[27, 5], zone:0},
    PAS:{at:[18, 20], zone:1, gym:true, town:'들판시티', houses:4},
    SUN:{at:[35, 22], zone:1, gym:true, town:'물가시티', houses:4}
  },
  edges:[
    {from:'TWI', to:'SAN', via:[[-19, 29]], zone:0, label:'201번도로'},
    {from:'SAN', to:'JUB', via:[[-14, 21.5]], zone:0, label:'202번도로'},
    {from:'JUB', to:'FLO', via:[[-21, 8]], zone:0, label:'204번도로', note:'꽃향기마을로'},
    {from:'JUB', to:'CAN', via:[[-25, 18], [-33, 15]], zone:1, label:'218번수로', note:'운하시티로', sea:true},
    {from:'CAN', to:'FLO', via:[[-31, 0], [-27, -3]], zone:1, label:'운하 북쪽 해안길'},
    {from:'FLO', to:'ETE', via:[[-20, -7]], zone:0, label:'205번도로', note:'숲을 지나요', spread:.95},
    {from:'ETE', to:'CEL', via:[[-5, -14], [0, -15]], zone:3, label:'211번도로', note:'천관산을 넘어요'},
    {from:'ETE', to:'SNO', via:[[-11, -20], [-9, -27]], zone:4, label:'216·217번도로', note:'눈보라 길 · 선단시티로'},
    {from:'SNO', to:'CEL', via:[[1, -29], [4, -22]], zone:4, label:'천관산 북쪽 길'},
    {from:'CEL', to:'SOL', via:[[11, -11]], zone:0, label:'210번도로'},
    {from:'SOL', to:'VEI', via:[[21, -9]], zone:0, label:'215번도로'},
    {from:'VEI', to:'VAL', via:[[30, -3]], zone:0, label:'214번도로'},
    {from:'VAL', to:'PAS', via:[[23, 12]], zone:1, label:'213번도로', note:'들판시티로'},
    {from:'VAL', to:'SUN', via:[[33, 10], [36, 16]], zone:1, label:'222번도로', note:'물가시티로'},
    {from:'SUN', to:'TWI', via:[[30, 30], [14, 34], [-4, 35], [-20, 35.5], [-28, 32]], zone:1, label:'남쪽 바닷길', sea:true},
    {from:'PAS', to:'HEA', via:[[12, 17]], zone:0, label:'212번도로'},
    {from:'HEA', to:'SOL', via:[[12, 4]], zone:0, label:'209번도로', note:'신수마을로 지름길'},
    {from:'HEA', to:'ORE', via:[[3, 13], [-2, 13]], zone:3, label:'208·207번도로', note:'천관산을 넘어요'},
    {from:'ORE', to:'JUB', via:[[-11, 14.5]], zone:2, label:'203번도로'}
  ],
  place:{shop:[[-18, 11], [8, 7], [25, -6], [-30, 3]], trade:[[-20, -4], [14, 0]], flute:[]},
  quota:{grass:19, luck:8, red:7, villain:3},
  grassZone:[1, .35, .35, .6, 1],
  land:[[-24, 4, 10], [-14, -10, 9], [-6, 12, 9], [7, 10, 8], [14, -6, 9], [26, -8, 7], [27, 6, 6], [20, 19, 6], [35, 21, 5], [-22, 26, 6], [-6, -28, 8], [4, -18, 7], [-33, 7, 5], [-13, 27, 4], [0, -2, 8], [0, -12, 7], [0, 8, 7], [0, 17, 5], [-2, -22, 7], [20, 2, 8], [-20, 18, 7], [-28, 12, 5], [32, 14, 5], [40, -4, 5], [-6, -2, 6]],
  hills:[
    {at:[0, -2], r:5.2, h:7.2, rock:true, snow:true},      // 천관산 꼭대기(창기둥)
    {at:[0, -10], r:4.2, h:5, rock:true, snow:true},
    {at:[-1, 6], r:4.2, h:4.6, rock:true},
    {at:[0, 18], r:3.6, h:3.2, rock:true},
    {at:[-3, -21], r:4.4, h:4.2, rock:true, snow:true},
    {at:[3, -24], r:3.6, h:3.6, rock:true, snow:true},
    {at:[40, -4], r:4, h:5, rock:true}                     // 하드마운틴 쪽 바위산(장식)
  ],
  zoneLook:[
    {g:'#8fd062', road:'#dcbd8c'},   // 들판·숲
    {g:'#c8dd8a', road:'#e6d4a6'},   // 바닷가
    {g:'#b9bec8', road:'#cfcac2'},   // 도시
    {g:'#a99f90', road:'#c8b9a0'},   // 산·바위
    {g:'#e9f0f6', road:'#c9d3de'}    // 눈
  ],
  nature:[
    {big:['tree_oak','tree_default','tree_detailed','tree_fat'], bs:[2.2, 3.1], small:['flower_redA','flower_yellowA','flower_purpleA','flower_redC','plant_bush','grass_large'], ss:[1.4, 2.1], dens:.85},
    {big:['tree_palmTall','tree_palmShort','tree_default'], bs:[2.2, 3.0], small:['rock_smallA','rock_smallC','plant_bush','canoe','grass_large'], ss:[1.4, 2.0], dens:.55},
    {big:['t_tree-high-round','tree_default','tree_fat'], bs:[1.2, 2.0], small:['t_lantern','t_hedge','plant_bushDetailed','flower_purpleB','t_stall-bench'], ss:[1.1, 1.4], dens:.45},
    {big:['rock_tallA','rock_tallE','stone_tallB','tree_pineRoundA'], bs:[2.0, 3.0], small:['rock_largeA','rock_smallA','log','stump_round'], ss:[1.4, 2.2], dens:.55},
    {big:['tree_pineTallA_detailed','tree_pineRoundA','tree_cone'], bs:[2.4, 3.4], small:['rock_smallA','stump_round','log'], ss:[1.4, 2.0], dens:.8}
  ],
  actors:[
    {file:'starly', at:[-20, 2], h:1.3, motion:'circle', r:4, y:6},
    {file:'drifloon', at:[14, 0], h:1.1, motion:'circle', r:2.5, y:4}
  ]
};
