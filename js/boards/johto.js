// 성도지방 말판. 좌표(x: 서→동, z: 북→남)는 실제 성도 지도 배치를 따름
// 고리: 연두마을 → 무궁시티 → 고동마을 → 금빛시티 → (자연공원) → 인주시티 → 황토마을 → 검은먹시티 → 연두마을
// 안쪽: 도라지시티를 지나는 길, 인주시티에서 담청시티·진청시티로 도는 바닷길, 황토마을 위 분노의 호수 한 바퀴
// 기믹: 3턴마다 낮과 밤이 바뀐다(밤에는 다른 포켓몬이 나오고 마을에 불이 켜진다)
import {decorateJohto} from './johto_decor.js';
export default {
  decorate:decorateJohto,
  key:'johto', scale:.8, spacing:2.6, seed:23, start:'NEW', center:[0, 0, 0], nightCycle:true,
  points:{
    NEW:{at:[20, 13], zone:0, town:'연두마을', houses:3},
    CHE:{at:[6, 18], zone:1, town:'무궁시티', center:true},
    VIO:{at:[5, 1], zone:0, gym:true, town:'도라지시티'},
    AZA:{at:[-9, 19], zone:0, gym:true, town:'고동마을'},
    GOL:{at:[-16, 6], zone:2, gym:true, town:'금빛시티', houses:5},
    ECR:{at:[-5, -13], zone:2, gym:true, town:'인주시티'},
    OLI:{at:[-23, -9], zone:1, gym:true, town:'담청시티'},
    CIA:{at:[-28, 19], zone:1, gym:true, town:'진청시티'},
    MAH:{at:[11, -16], zone:3, gym:true, town:'황토마을'},
    BLA:{at:[23, -12], zone:3, gym:true, town:'검은먹시티'}
  },
  edges:[
    {from:'NEW', to:'CHE', via:[[13, 17.5]], zone:0, label:'29번도로'},
    {from:'CHE', to:'AZA', via:[[-1, 19.5]], zone:0, label:'33번도로', note:'고동마을로'},
    {from:'CHE', to:'VIO', via:[[7.5, 9]], zone:0, label:'30·31번도로', note:'도라지시티로'},
    {from:'VIO', to:'ECR', via:[[1, -7]], zone:2, label:'36·37번도로', note:'인주시티 직행'},
    {from:'VIO', to:'AZA', via:[[-2, 7], [-6, 13]], zone:0, label:'32번도로', note:'연결동굴을 지나 고동마을로'},
    {from:'AZA', to:'GOL', via:[[-16, 15]], zone:0, label:'34번도로'},
    {from:'GOL', to:'ECR', via:[[-13, -3], [-9, -9]], zone:4, label:'자연공원', spread:.95},
    {from:'ECR', to:'MAH', via:[[3, -14.5]], zone:3, label:'42번도로', note:'황토마을로'},
    {from:'ECR', to:'OLI', via:[[-15, -15]], zone:1, label:'38·39번도로', note:'담청시티로'},
    {from:'OLI', to:'CIA', via:[[-28, -1], [-31, 9]], zone:1, label:'40·41번수로', sea:true},
    {from:'CIA', to:'CHE', via:[[-20, 27], [-6, 29.5], [8, 26.5]], zone:1, label:'소용돌이섬 수로', sea:true},
    {from:'MAH', to:'MAH', via:[[8.5, -22], [6.5, -28.5], [12.5, -33], [19, -28.5], [15.5, -21.5]], zone:4, label:'분노의 호수', note:'풀숲이 많아요', spread:.95},
    {from:'MAH', to:'BLA', via:[[18, -15.5]], zone:3, label:'44번도로', note:'얼음샛길을 지나 검은먹시티로'},
    {from:'BLA', to:'NEW', via:[[25.5, -3], [23.5, 6]], zone:3, label:'45·46번도로'}
  ],
  place:{shop:[[14, 16], [-13, 9], [-20, -10], [16, -17]], trade:[[-6, -12], [24, 2]], flute:[]},
  quota:{grass:19, luck:8, red:8, villain:3},
  grassZone:[1, .3, .3, .7, 1],
  land:[[0, 0, 15], [-13, 4, 10], [-12, -12, 9], [12, -10, 11], [21, -2, 8], [14, 15, 7], [-9, 18, 6], [-23, -8, 6], [-28, 19, 5], [12, -26, 10]],
  hills:[
    {at:[12.5, -25.5], r:5.2, h:-2.6},              // 분노의 호수(움푹 → 물)
    {at:[2, -24], r:5, h:4.2, rock:true},          // 절구산
    {at:[28, -20], r:7, h:5.5, rock:true, snow:true}, // 검은먹 뒤 설산
    {at:[17, -24], r:4, h:3.2, rock:true, snow:true},
    {at:[-31, 23], r:3, h:2}
  ],
  zoneLook:[
    {g:'#86c95b', road:'#d9b98a'},   // 숲길
    {g:'#b7d97a', road:'#e7d2a2'},   // 바닷가
    {g:'#b9b3a0', road:'#cbbfa8'},   // 거리(옛 도시 느낌)
    {g:'#e6eef2', road:'#c5ced6'},   // 얼음샛길(눈)
    {g:'#6fbf6a', road:'#cdb07a'}    // 분노의 호수·자연공원
  ],
  // 지방별 자연물(구역 순서대로)
  nature:[
    {big:['tree_oak','tree_default','tree_detailed','tree_fat','tree_pineRoundA'], bs:[2.2, 3.1], small:['plant_bush','plant_bushLarge','mushroom_redGroup','stump_round','flower_redA','flower_yellowA','grass_large'], ss:[1.4, 2.1], dens:.85},
    {big:['tree_palmTall','tree_palmBend','tree_palmShort','tree_default'], bs:[2.3, 3.0], small:['rock_smallA','rock_smallC','plant_bush','canoe','grass_large','flower_yellowC'], ss:[1.4, 2.0], dens:.5},
    {big:['t_tree-high-round','tree_cone','tree_fat'], bs:[1.2, 2.2], small:['t_lantern','t_hedge','plant_bushDetailed','flower_purpleB','t_stall-bench'], ss:[1.1, 1.4], dens:.45},
    {big:['tree_pineTallA_detailed','tree_pineRoundA','tree_cone','rock_tallA'], bs:[2.2, 3.2], small:['rock_largeA','rock_smallC','stump_old','log'], ss:[1.5, 2.3], dens:.75},
    {big:['tree_fat','tree_oak','tree_detailed'], bs:[2.3, 3.2], small:['plant_bushLarge','plant_bushTriangle','grass_large','grass_leafs','flower_redC','flower_purpleA','lily_large'], ss:[1.5, 2.3], dens:.9}
  ],
  // 말판 위에 사는 포켓몬(장식)
  actors:[
    {file:'gyarados', at:[12.5, -25.5], h:3.2, red:true, motion:'leap'},
    {file:'hooh', at:[-6.5, -20.5], h:2.6, motion:'circle', r:3.6, y:9.5}
  ]
};
