// 관동지방 말판. 좌표(x: 서→동, z: 북→남)는 실제 관동 지도 배치를 따름(scale 배로 줄여 씀)
// 고리: 태초마을 → 상록시티 → 회색시티 → 달맞이산 → 블루시티 → 보라타운 → 갈색시티 → 연분홍시티 → (수로) → 홍련섬 → 태초마을
// 안쪽: 무지개시티·노랑시티를 지나는 도심 길. 잠만보가 16번도로나 12번도로 중 한 곳을 막고 잔다.
import {decorateKanto} from './kanto_decor.js';
export default {
  decorate:decorateKanto,
  key:'kanto', scale:.8, spacing:2.35, seed:11, start:'PAL', center:[0, 0, 0],
  points:{
    PAL:{at:[-9, 19], zone:0, town:'태초마을'},
    VIR:{at:[-17, 9], zone:0, gym:true, town:'상록시티'},
    W1:{at:[-18.5, -1], zone:0},
    PEW:{at:[-15, -12], zone:0, gym:true, town:'회색시티'},
    CER:{at:[5, -21], zone:1, gym:true, town:'블루시티'},
    LAV:{at:[16, -12], zone:1, town:'보라타운'},
    CEL:{at:[-8, -3], zone:2, gym:true, town:'무지개시티'},
    SAF:{at:[3.5, -3], zone:2, gym:true, town:'노랑시티'},
    VER:{at:[15, 9], zone:1, gym:true, town:'갈색시티'},
    FUC:{at:[4, 18], zone:4, gym:true, town:'연분홍시티'},
    CIN:{at:[-22, 26], zone:3, gym:true, town:'홍련섬'}
  },
  edges:[
    {from:'PAL', to:'VIR', via:[[-14, 15.5]], zone:0, label:'1번도로'},
    {from:'VIR', to:'W1', via:[[-21, 5]], zone:0, label:'2번도로', note:'평범한 길'},
    {from:'VIR', to:'W1', via:[[-13, 6.5], [-15.5, 2.6]], zone:0, label:'상록숲', note:'풀숲이 많아요', spread:.92},
    {from:'W1', to:'PEW', via:[[-20, -7]], zone:0, label:'회색시티 길'},
    {from:'W1', to:'CEL', via:[[-13.5, -3]], zone:2, label:'16번도로', note:'무지개시티로 가는 지름길'},
    {from:'PEW', to:'CER', via:[[-11, -19], [-4, -23.5], [0, -23.5]], zone:0, label:'달맞이산'},
    {from:'CER', to:'LAV', via:[[11, -19]], zone:1, label:'9번도로', note:'보라타운으로'},
    {from:'CER', to:'SAF', via:[[5.5, -12]], zone:2, label:'5번도로', note:'노랑시티 직행'},
    {from:'CEL', to:'SAF', via:[[-2, -5]], zone:2, label:'7번도로'},
    {from:'LAV', to:'SAF', via:[[10, -6.5]], zone:2, label:'8번도로', note:'노랑시티로'},
    {from:'LAV', to:'VER', via:[[20.5, -5], [20.5, 3]], zone:1, label:'12번도로', note:'바닷가 길'},
    {from:'SAF', to:'VER', via:[[9, 4]], zone:2, label:'6번도로'},
    {from:'VER', to:'FUC', via:[[19, 16], [12, 21]], zone:1, label:'13번도로', note:'바닷가로 돌아가요'},
    {from:'VER', to:'FUC', via:[[9, 12]], zone:4, label:'사파리존', note:'풀숲이 많아요', spread:.92},
    {from:'FUC', to:'CIN', via:[[-1, 24.5], [-9, 28], [-16, 28.5]], zone:3, label:'20번수로', sea:true},
    {from:'CIN', to:'PAL', via:[[-16, 22.5]], zone:3, label:'21번수로', sea:true}
  ],
  gates:[{key:'r16', from:'W1', to:'CEL', name:'16번도로'}, {key:'r12', from:'LAV', to:'VER', name:'12번도로'}],
  place:{shop:[[-13, 16], [9, -19.5], [12, 5]], trade:[[-3, -4.5], [-5, 26]], flute:[[13, -15], [-20, 3]]},
  quota:{grass:18, luck:8, red:7, villain:3},
  grassZone:[1, .5, .25, .45, 1],
  // 땅 모양: 길 주변(바닷길 제외) + 덩어리들. 나머지는 바다
  land:[[0, -2, 19], [-15, -6, 10], [15, -8, 10], [0, -21, 9], [-8, -27, 8], [18, -18, 8], [-9, 21, 5.5], [12, 15, 8], [-23, 27, 5.2]],
  hills:[
    {at:[-8, -30], r:8, h:6.5, rock:true},          // 달맞이산
    {at:[-25, -15], r:6, h:3.4, rock:true},         // 회색시티 바위 언덕
    {at:[26, -20], r:6, h:2.8},
    {at:[-24, 29], r:3.6, h:4.2, volcano:true}      // 홍련섬 화산
  ],
  zoneLook:[
    {g:'#7cc653', road:'#d9b98a'},   // 상록숲
    {g:'#a9d36c', road:'#e7d2a2'},   // 해안
    {g:'#a7b0a2', road:'#c9c7c0'},   // 도심
    {g:'#9a6a4f', road:'#b9a58c'},   // 홍련섬
    {g:'#6fbf5a', road:'#d4b47c'}    // 사파리존
  ]
};
