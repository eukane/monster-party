// 호연지방 말판. 좌표(x: 서→동, z: 북→남)는 실제 호연 지도 배치를 따름. 이름은 PokeAPI 한국어 표기 확인본
// 고리: 미로마을 → 고도마을 → 등화도시 → 금탄도시 → 용암마을 → 검방울시티 → 해안시티 → (수로) 이끼시티 → 루네시티 → 잿빛도시 → 미로마을
// 안쪽: 고도마을에서 보라시티를 거쳐 북쪽으로, 등화도시에서 무로마을을 거치는 남서쪽 바닷길
// 기믹: 라운드마다 그란돈의 쾌청 / 가이오가의 호우 구역이 맵 위를 옮겨 다닌다
import {decorateHoenn} from './hoenn_decor.js';
export default {
  decorate:decorateHoenn,
  key:'hoenn', scale:.8, spacing:2.55, seed:31, start:'LIT', center:[0, 0, 0], weather:true,
  points:{
    LIT:{at:[-8, 21], zone:0, town:'미로마을', houses:3},
    OLD:{at:[-8, 10], zone:0, town:'고도마을'},
    PET:{at:[-20, 8], zone:0, gym:true, town:'등화도시'},
    RUS:{at:[-22, -8], zone:0, gym:true, town:'금탄도시', houses:5},
    DEW:{at:[-24, 25], zone:1, gym:true, town:'무로마을'},
    SLA:{at:[5, 21], zone:1, town:'잿빛도시', center:true, houses:4},
    MAU:{at:[1, 2], zone:2, gym:true, town:'보라시티', houses:4},
    LAV:{at:[-7, -11], zone:3, gym:true, town:'용암마을'},
    FOR:{at:[12, -16], zone:4, gym:true, town:'검방울시티'},
    LIL:{at:[24, -6], zone:2, town:'해안시티', center:true, houses:4},
    MOS:{at:[27, 9], zone:1, gym:true, town:'이끼시티'},
    SOO:{at:[17, 24], zone:1, gym:true, town:'루네시티'}
  },
  edges:[
    {from:'LIT', to:'OLD', via:[[-9, 15.5]], zone:0, label:'101번도로'},
    {from:'OLD', to:'PET', via:[[-14, 10.5]], zone:0, label:'102번도로', note:'등화도시로'},
    {from:'OLD', to:'MAU', via:[[-4, 5]], zone:2, label:'110번도로', note:'보라시티로'},
    {from:'PET', to:'RUS', via:[[-25, 2], [-24, -3]], zone:0, label:'등화숲', note:'풀숲이 많아요', spread:.95},
    {from:'PET', to:'DEW', via:[[-28, 14], [-28, 21]], zone:1, label:'105·106번수로', note:'무로마을로', sea:true},
    {from:'DEW', to:'SLA', via:[[-16, 29], [-4, 29.5], [4, 27.5]], zone:1, label:'107~109번수로', sea:true},
    {from:'RUS', to:'LAV', via:[[-19, -16], [-12, -17]], zone:3, label:'바위 동굴 길'},
    {from:'MAU', to:'LAV', via:[[-1, -6]], zone:3, label:'111·112번도로', note:'사막을 지나 용암마을로'},
    {from:'MAU', to:'FOR', via:[[9, -2], [12, -9]], zone:4, label:'118·119번도로', note:'검방울시티로'},
    {from:'LAV', to:'FOR', via:[[0, -18], [6, -20]], zone:4, label:'113번도로', note:'화산재 길'},
    {from:'LAV', to:'MAU', via:[[-3.5, -3]], zone:3, label:'로프웨이', note:'보라시티로 빠르게 내려가요', spread:1.7},
    {from:'FOR', to:'LIL', via:[[19, -15]], zone:4, label:'120·121번도로'},
    {from:'LIL', to:'MOS', via:[[30, -1]], zone:1, label:'124번수로', sea:true},
    {from:'MOS', to:'SOO', via:[[26, 18]], zone:1, label:'126·127번수로', sea:true},
    {from:'SOO', to:'SLA', via:[[11, 24.5]], zone:1, label:'130·131번수로', sea:true},
    {from:'SLA', to:'LIT', via:[[-1, 22.5]], zone:0, label:'103번도로'}
  ],
  place:{shop:[[-12, 10], [2, -2], [20, -12], [6, 19]], trade:[[-22, -2], [10, 0]], flute:[]},
  quota:{grass:18, luck:8, red:7, villain:3},
  grassZone:[1, .3, .4, .6, 1],
  land:[[-12, 6, 13], [-20, -4, 8], [-6, -12, 9], [6, -8, 10], [14, -14, 8], [22, -8, 6], [-8, 20, 5], [5, 20, 6], [-24, 25, 4.2], [27, 9, 5], [17, 24, 5.5]],
  hills:[
    {at:[-3, -21], r:6.5, h:5.8, rock:true, volcano:true},   // 굴뚝산
    {at:[-18, -18], r:5, h:3.6, rock:true},
    {at:[17, 24], r:5.5, h:2.6, rock:true, ring:true},       // 루네시티 분화구 테두리
    {at:[33, 22], r:2.4, h:9.5, rock:true, pillar:true}      // 하늘기둥 섬
  ],
  zoneLook:[
    {g:'#86c95b', road:'#d9b98a'},   // 숲길
    {g:'#c6dc86', road:'#e8d6a8'},   // 바닷가·섬
    {g:'#b8bcc4', road:'#cfcac0'},   // 도시
    {g:'#d9c48a', road:'#c9b48a'},   // 사막·화산재
    {g:'#6fbf6a', road:'#cdb07a'}    // 검방울 숲
  ],
  nature:[
    {big:['tree_oak','tree_default','tree_detailed','tree_fat'], bs:[2.2, 3.1], small:['plant_bush','plant_bushLarge','mushroom_redGroup','stump_round','flower_redA','flower_yellowA','grass_large'], ss:[1.4, 2.1], dens:.85},
    {big:['tree_palmTall','tree_palmDetailedTall','tree_palmBend','tree_palmShort'], bs:[2.3, 3.2], small:['rock_smallA','rock_smallC','plant_bush','canoe','grass_large','flower_yellowC'], ss:[1.4, 2.0], dens:.6},
    {big:['t_tree-high-round','tree_default','tree_fat'], bs:[1.2, 2.0], small:['t_lantern','t_hedge','plant_bushDetailed','flower_purpleB','t_stall-bench'], ss:[1.1, 1.4], dens:.45},
    {big:['cactus_tall','rock_tallA','rock_tallE','stone_tallB'], bs:[2.0, 3.0], small:['rock_largeA','rock_smallA','cactus_tall','log'], ss:[1.4, 2.2], dens:.5},
    {big:['tree_fat','tree_oak','tree_detailed','tree_pineRoundA'], bs:[2.6, 3.6], small:['plant_bushLarge','plant_bushTriangle','grass_large','grass_leafs','flower_redC','flower_purpleA'], ss:[1.5, 2.3], dens:.95}
  ],
  actors:[
    {file:'wailmer', at:[22, 28], h:2.2, motion:'leap'},
    {file:'rayquaza', at:[33, 22], h:3.2, motion:'circle', r:3.4, y:11}
  ]
};
