// 미니게임 장소: 게임마다 다른 무대. 높이 0.4의 바닥 위에서 게임이 진행된다(기존 좌표 그대로).
import * as THREE from 'three';
import {toon, prop} from './world.js';
import {VFX} from './vfx.js';
import {skyDome, flowPlane, groundTex} from './arena.js';

export const SPOTS = [[-2.1,.55],[-.72,1.15],[.72,1.15],[2.1,.55]];
export const PAL = ['#ff6a3d','#2f8cff','#22a85a','#9b6bff'];
const cache = {};
export function getVenue(key){ return cache[key] ||= BUILD[key](); }

function base(o){
  const sc = new THREE.Scene(); sc.add(skyDome({sky:o.sky})); sc.fog = new THREE.Fog(o.fog, o.fogNear || 24, o.fogFar || 70);
  sc.add(new THREE.HemisphereLight(o.hemi[0], o.hemi[1], o.hemiI || 1.05));
  const sun = new THREE.DirectionalLight(o.sun, o.sunI || 2); sun.position.set(...(o.sunPos || [6, 12, 8])); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left:-11, right:11, top:11, bottom:-11, near:1, far:50}); sun.shadow.bias = -.0004; sc.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshLambertMaterial({map:groundTex(o.ground, o.ground2)})); ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; sc.add(ground);
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 200), fx = new VFX(sc, cam), upd = [];
  const place = (name, x, z, s = 1, ry = 0, y = 0) => { const p = prop(name); p.position.set(x, y, z); p.scale.setScalar(s); p.rotation.y = ry; sc.add(p); return p; };
  if (o.amb){ let t = 0; upd.push(dt => { t += dt; if (t > (o.amb.every || .1)){ t = 0; fx.emit({at:new THREE.Vector3((Math.random() - .5)*18, o.amb.y ?? Math.random()*3, (Math.random() - .5)*14 - 2), v:new THREE.Vector3(o.amb.vx ?? (Math.random() - .5)*.3, o.amb.rise, (Math.random() - .5)*.3), n:1, life:o.amb.life || 3.5, c0:o.amb.c0, c1:o.amb.c1, s0:o.amb.s || .08, s1:.03, drag:.1, smoke:!!o.amb.smoke, a:o.amb.a ?? 1, glow:!o.amb.smoke}); } }); }
  return {sc, cam, fx, upd, place};
}
// 나무판 무늬 원판
function plankTex(c1, c2){
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = c1; g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 16; k++){ g.fillStyle = k % 2 ? c2 : c1; g.fillRect(0, k*32, 512, 31); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, k*32 + 30, 512, 2);
    for (let j = 0; j < 3; j++){ g.fillRect(((k*137 + j*173) % 512), k*32, 2, 31); } }
  for (let k = 0; k < 300; k++){ g.fillStyle = `rgba(80,40,10,${Math.random()*.12})`; g.fillRect(Math.random()*512, Math.random()*512, 20 + Math.random()*40, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function pads(sc){ return PAL.map((c, k) => { const pad = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .06, 32), toon(c)); pad.position.set(SPOTS[k][0], .43, SPOTS[k][1]); pad.receiveShadow = true; sc.add(pad);
  const glow = new THREE.Mesh(new THREE.RingGeometry(.64, .8, 40), new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:.55, depthWrite:false})); glow.rotation.x = -Math.PI/2; glow.position.set(SPOTS[k][0], .425, SPOTS[k][1]); sc.add(glow); return pad; }); }
function textBoard(w, h){
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512*h/w); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map:tex, toneMapped:false}));
  m.userData.draw = fn => { fn(c.getContext('2d'), c.width, c.height); tex.needsUpdate = true; }; return m;
}

const BUILD = {
  // 줄넘기 공원: 햇살 좋은 잔디 마당, 알통몬 둘이 줄을 돌린다
  rope(){
    const V = base({sky:['#6fc3ff','#eaf8ff'], fog:'#d8eefa', hemi:['#f4fbff','#5d8a45'], sun:'#fff2d6', ground:'#86cc5c', ground2:'#6ab348', amb:{c0:'#ffffff', c1:'#fff3b0', rise:.25, every:.12}});
    const {sc, place} = V;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.4, .4, 4.2), new THREE.MeshLambertMaterial({map:plankTex('#e2b878', '#d6aa6a')})); deck.position.y = .2; deck.receiveShadow = true; deck.castShadow = true; sc.add(deck);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(10.7, .26, 4.5), toon('#ffffff')); edge.position.y = .1; sc.add(edge);
    for (const [x, c] of [[-1.8, PAL[0]], [-.6, PAL[1]], [.6, PAL[2]], [1.8, PAL[3]]]){ const m = new THREE.Mesh(new THREE.CircleGeometry(.5, 32), toon(c)); m.rotation.x = -Math.PI/2; m.position.set(x, .41, 0); sc.add(m); }
    for (let k = 0; k < 14; k++){ const a = k/14*Math.PI*2; place(['tree_oak','tree_default','tree_detailed','tree_fat','plant_bushLarge'][k % 5], Math.cos(a)*13, Math.sin(a)*10 - 2, 3, a); }
    for (let k = 0; k < 40; k++){ const x = (Math.random() - .5)*20, z = -3.4 - Math.random()*6; place(['flower_redA','flower_yellowA','flower_purpleA'][k % 3], x, z, 1.6, k); }
    place('t_banner-red', -5.6, -2.4, 2.2); place('t_banner-green', 5.6, -2.4, 2.2);
    return V;
  },
  // 스모 씨름판: 흙 원판과 새끼줄 테두리, 네 기둥과 지붕
  sumo(){
    const V = base({sky:['#ffb36b','#fff0d6'], fog:'#f6d6b0', hemi:['#fff0e0','#7a5a3a'], sun:'#fff0d0', sunI:2.2, ground:'#cfa772', ground2:'#b88d58', amb:{c0:'#fff6e0', c1:'#e8c890', rise:.2, every:.14}});
    const {sc, place} = V;
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.8, .4, 48), toon('#d8b07a')); mound.position.y = .2; mound.receiveShadow = true; mound.castShadow = true; sc.add(mound);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.3, .12, 10, 64), toon('#e8dcb8')); ring.rotation.x = Math.PI/2; ring.position.y = .43; sc.add(ring);
    for (let k = 0; k < 2; k++){ const l = new THREE.Mesh(new THREE.BoxGeometry(.6, .03, .08), toon('#ffffff')); l.position.set(k ? .5 : -.5, .41, 0); l.rotation.y = Math.PI/2; sc.add(l); }
    for (const [x, z, c] of [[-3.6, -3.6, '#2f8cff'], [3.6, -3.6, '#ffffff'], [3.6, 3.6, '#ef3b50'], [-3.6, 3.6, '#1d1a26']]){ const post = new THREE.Mesh(new THREE.CylinderGeometry(.12, .14, 3.4, 10), toon('#6a4a32')); post.position.set(x, 1.7, z); post.castShadow = true; sc.add(post);
      const tassel = new THREE.Mesh(new THREE.ConeGeometry(.3, .8, 12), toon(c)); tassel.position.set(x, 3.5, z); tassel.rotation.x = Math.PI; sc.add(tassel); }
    for (let k = 0; k < 10; k++){ const a = k/10*Math.PI*2; place(['tree_cone','tree_pineRoundA','t_lantern'][k % 3], Math.cos(a)*11, Math.sin(a)*9 - 1, k % 3 === 2 ? 1.8 : 3, a); }
    return V;
  },
  // 시상대: 밤하늘 불꽃놀이, 1~4등 단상
  podium(){
    const V = base({sky:['#0b1030','#3a2a6e'], fog:'#1c1a44', hemi:['#c8d0ff','#2a2040'], hemiI:1.4, sun:'#fff0d8', sunI:2, sunPos:[3, 10, 9], ground:'#3a3466', ground2:'#2a2550', fogNear:22, fogFar:60});
    const {sc, upd, fx} = V;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(6, 6.3, .4, 48), toon('#f4efe2')); deck.position.y = .2; deck.receiveShadow = true; sc.add(deck);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(6.1, .1, 8, 64), toon('#ffcb05')); rim.rotation.x = Math.PI/2; rim.position.y = .41; sc.add(rim);
    const SPOT = [[0, 1.5, '#ffd34d'], [-1.75, 1.05, '#cfd8e6'], [1.75, .75, '#e0a070'], [-3.4, .4, '#9aa0b8']];
    const blocks = SPOT.map(([x, h, c], k) => { const b = new THREE.Mesh(new THREE.BoxGeometry(1.55, h, 1.5), toon(c)); b.position.set(x, .4 + h/2, 0); b.castShadow = b.receiveShadow = true; sc.add(b);
      const n = textBoard(1.1, .8); n.position.set(x, .4 + h/2, .76); n.userData.draw((g, w, hh) => { g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, hh); g.fillStyle = '#1d1a26'; g.font = `${hh*.8}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`${k + 1}`, w/2, hh*.55); }); n.material.transparent = true; sc.add(n);
      return {x, top:.4 + h}; });
    for (const x of [-5, 5]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.1, .12, 5, 10), toon('#d9dde8')); p.position.set(x, 2.5, -2.5); sc.add(p);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 5.4, 24, 1, true), new THREE.MeshBasicMaterial({color:'#fff6d0', transparent:true, opacity:.08, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide})); cone.position.set(x*.55, 2.6, -1.2); cone.lookAt(x, 5, -2.5); cone.rotateX(Math.PI/2); sc.add(cone); }
    // 불꽃놀이
    let t = 0; const cols = ['#ffcb05','#ff6a3d','#2f8cff','#22a85a','#ff7ad9','#9b6bff'];
    upd.push(dt => { t -= dt; if (t > 0) return; t = .5 + Math.random()*.6; const p = new THREE.Vector3((Math.random() - .5)*16, 7 + Math.random()*4, -8 - Math.random()*6), c = cols[Math.floor(Math.random()*cols.length)];
      fx.emit({at:p, n:60, spread:5, life:1.4, grav:1.2, drag:1.2, c0:'#ffffff', c1:c, s0:.4, s1:.1}); fx.flash(p, c, 3, .4); });
    return {...V, blocks};
  },
  // 석양의 결투장: 나무 원판 무대, 울타리, 수레, 바람에 날리는 먼지
  signal(){
    const V = base({sky:['#ff7b42','#ffe0a8'], fog:'#f3b47a', hemi:['#ffe2c4','#7a4a2a'], hemiI:.95, sun:'#ffb070', sunI:2.6, sunPos:[-12, 6, 4], ground:'#d9ad72', ground2:'#b88a52',
      amb:{c0:'#f0d0a0', c1:'#c89a62', rise:.05, vx:1.2, y:.3, s:.5, smoke:true, a:.35, every:.08, life:4}});
    const {sc, place} = V;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, .4, 48), new THREE.MeshLambertMaterial({map:plankTex('#a8743f', '#9a6835')})); deck.position.y = .2; deck.receiveShadow = true; deck.castShadow = true; sc.add(deck);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.7, .1, 8, 64), toon('#5a3a1e')); rim.rotation.x = Math.PI/2; rim.position.y = .41; sc.add(rim);
    for (let k = 0; k < 22; k++){ const a = k/22*Math.PI*2; if (Math.sin(a) > .55) continue; place('fence_simple', Math.cos(a)*7.4, Math.sin(a)*7.4, 1.8, -a + Math.PI/2); }
    place('t_cart', -6.2, -4.4, 2, .6); place('log_stack', 6.4, -4, 2, -.4); place('t_stall-red', 0, -10, 2.4); place('tent_detailedOpen', -9, -7, 2.4, .5); place('tent_detailedOpen', 9, -7, 2.4, -.5);
    for (const [x, z, s] of [[-11, -2, 3], [11, -1, 3.4], [-8, -12, 4], [8, -12, 3.6], [0, -16, 5]]) place(x % 2 ? 'rock_largeA' : 'rock_tallG', x, z, s, x);
    for (const [x, z] of [[-5.6, -2.6], [5.6, -2.6]]) { place('t_lantern', x, z, 1.7); const l = new THREE.PointLight('#ffb35a', 4, 6, 2); l.position.set(x, 1.6, z); sc.add(l); }
    // 심판 자리: 그루터기
    const podium = place('stump_round', 0, -1.1, 3.2);
    return {...V, pads:pads(sc), podium, refY:1.0};
  },
  // 레이스 트랙: 관중석, 결승 아치, 출발 문
  race(){
    const V = base({sky:['#7fc8ff','#e8f7ff'], fog:'#d8eefa', hemi:['#f4fbff','#5d8a45'], sun:'#fff2d6', ground:'#79c050', ground2:'#5fa83e', amb:{c0:'#ffffff', c1:'#d6f5a0', rise:.2, every:.15}});
    const {sc, place} = V;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(6.6, .4, 9.6), toon('#c9a26a')); deck.position.set(0, .2, -.4); deck.receiveShadow = true; sc.add(deck);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(6.9, .3, 9.9), toon('#f4f4f4')); edge.position.set(0, .12, -.4); sc.add(edge);
    // 결승 아치 (Z0 + LEN = 3.0)
    for (const x of [-3.1, 3.1]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, 3, 12), toon('#ffffff')); p.position.set(x, 1.9, 3.0); p.castShadow = true; sc.add(p); }
    const board = textBoard(6.4, .9); board.position.set(0, 3.25, 3.0); board.rotation.y = Math.PI; sc.add(board);
    board.userData.draw((g, w, h) => { for (let k = 0; k < 32; k++) for (let j = 0; j < 4; j++){ g.fillStyle = (k + j) % 2 ? '#1d1a26' : '#ffffff'; g.fillRect(k*w/32, j*h/4, w/32, h/4); }
      g.fillStyle = '#ffcb05'; g.fillRect(w*.32, 0, w*.36, h); g.fillStyle = '#1d1a26'; g.font = `${h*.7}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('결승', w/2, h*.55); });
    const back = board.clone(); back.rotation.y = 0; sc.add(back);
    // 양옆 관중석
    for (const s of [-1, 1]) for (let row = 0; row < 4; row++){ const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, .5 + row*.5, 11), toon(row % 2 ? '#3f6fb5' : '#e85d4a')); b.position.set(s*(4.6 + row*1.1), (.5 + row*.5)/2, -.4); b.castShadow = row === 0; b.receiveShadow = true; sc.add(b); }
    for (let k = 0; k < 9; k++) for (const s of [-1, 1]){ const f = new THREE.Mesh(new THREE.ConeGeometry(.2, .5, 3), toon(PAL[k % 4])); f.position.set(s*8.4, 2.6, -5 + k*1.2); f.rotation.x = Math.PI; sc.add(f); }
    for (let k = 0; k < 12; k++){ const a = k/12*Math.PI*2; place(['tree_oak','tree_default','tree_detailed','tree_fat'][k % 4], Math.cos(a)*16, Math.sin(a)*16 - 2, 3 + (k % 3)*.4, a); }
    return V;
  },
  // 달밤 정원: 등불, 반딧불, 커다란 시계판
  timer(){
    const V = base({sky:['#0b1230','#2c3f7a'], fog:'#1c2a55', hemi:['#9fb4ff','#1a2040'], hemiI:1.25, sun:'#c8d6ff', sunI:1.4, sunPos:[-6, 12, 6], ground:'#2f5a3a', ground2:'#24472e',
      amb:{c0:'#f6ffa0', c1:'#9fe05a', rise:.08, every:.12, s:.12, life:4.5}, fogNear:20, fogFar:60});
    const {sc, place, upd} = V;
    const deck = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.9, .4, 48), toon('#d9d4c8')); deck.position.y = .2; deck.receiveShadow = true; sc.add(deck);
    const inlay = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.6, 64), new THREE.MeshBasicMaterial({color:'#ffd86b'})); inlay.rotation.x = -Math.PI/2; inlay.position.y = .41; sc.add(inlay);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(3, 32, 20), new THREE.MeshBasicMaterial({color:'#fff6d8', fog:false})); moon.position.set(-18, 24, -60); sc.add(moon);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(5.5, 32, 20), new THREE.MeshBasicMaterial({color:'#fff2b0', transparent:true, opacity:.18, fog:false, depthWrite:false})); halo.position.copy(moon.position); sc.add(halo);
    const lights = [];
    for (let k = 0; k < 8; k++){ const a = Math.PI*1.1 + k/7*Math.PI*.8, x = Math.cos(a)*7, z = Math.sin(a)*7; place('t_lantern', x, z, 1.8); const l = new THREE.PointLight('#ffc46b', 5, 7, 2); l.position.set(x, 1.7, z); sc.add(l); lights.push(l); }
    upd.push((dt, time) => lights.forEach((l, k) => l.intensity = 4.4 + Math.sin(time*5 + k*1.7)*.7));
    for (let k = 0; k < 10; k++){ const a = k/10*Math.PI*2; place(['tree_pineRoundA','tree_cone','tree_pineTallA_detailed'][k % 3], Math.cos(a)*15, Math.sin(a)*15 - 3, 3.4, a); }
    // 큰 시계판 (뒤쪽)
    const frame = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, .3, 48), toon('#8a5a2b')); frame.rotation.x = Math.PI/2; frame.position.set(0, 3.6, -5.2); sc.add(frame);
    const clock = textBoard(3.6, 3.6); clock.position.set(0, 3.6, -5.04); sc.add(clock);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.18, .22, 3.6, 12), toon('#6a4220')); post.position.set(0, 1.8, -5.3); sc.add(post);
    const drawClock = text => clock.userData.draw((g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#fffbea'; g.beginPath(); g.arc(w/2, h/2, w/2 - 4, 0, 7); g.fill();
      g.strokeStyle = '#3a2a18'; g.lineWidth = 6; for (let k = 0; k < 12; k++){ const a = k/12*Math.PI*2; g.beginPath(); g.moveTo(w/2 + Math.cos(a)*w*.42, h/2 + Math.sin(a)*h*.42); g.lineTo(w/2 + Math.cos(a)*w*.47, h/2 + Math.sin(a)*h*.47); g.stroke(); }
      g.fillStyle = text === '?' ? '#7a5aa8' : '#1d1a26'; g.font = `${text.length > 3 ? w*.24 : w*.34}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w/2, h/2 + 6); });
    drawClock('3.00');
    return {...V, pads:pads(sc), drawClock};
  },
  // 진흙 늪 줄다리기: 두 나무 발판 사이에 진흙 웅덩이
  tug(){
    const V = base({sky:['#8fc6e8','#eef8ff'], fog:'#cfe4ee', hemi:['#f4fbff','#5d6a45'], sun:'#fff2d6', ground:'#6aa84a', ground2:'#4f8a36', amb:{c0:'#ffffff', c1:'#cde8a0', rise:.15, every:.15}});
    const {sc, place, upd} = V;
    const tex = plankTex('#a8743f', '#9a6835');
    for (const s of [-1, 1]){ const d = new THREE.Mesh(new THREE.BoxGeometry(3.6, .4, 3.4), new THREE.MeshLambertMaterial({map:tex})); d.position.set(s*3.0, .2, 0); d.receiveShadow = true; d.castShadow = true; sc.add(d);
      for (const z of [-1.5, 1.5]){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1.2, 8), toon('#6a4220')); p.position.set(s*1.3, .6, z); sc.add(p); } }
    const mud = flowPlane(2.4, 6, '#4a3020', '#7a5232', false); mud.position.set(0, .12, 0); sc.add(mud); upd.push((dt, time) => mud.material.uniforms.t.value = time*.4);
    const mudWall = new THREE.Mesh(new THREE.BoxGeometry(2.4, .3, 6.2), toon('#3a2416')); mudWall.position.set(0, -.02, 0); sc.add(mudWall);
    for (let k = 0; k < 14; k++) place(k % 3 ? 'grass_large' : 'mushroom_tanGroup', (Math.random() - .5)*2.2, (Math.random() < .5 ? -1 : 1)*(3.2 + Math.random()), 1.8, Math.random()*6);
    for (let k = 0; k < 12; k++){ const a = k/12*Math.PI*2; place(['tree_oak','tree_default','tree_tall','plant_bushLarge'][k % 4], Math.cos(a)*13, Math.sin(a)*11 - 2, 3, a); }
    place('t_banner-red', -4.6, -1.8, 2.2, Math.PI/2); place('t_banner-green', 4.6, -1.8, 2.2, -Math.PI/2);
    return V;
  }
};
