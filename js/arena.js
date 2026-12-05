// 체육관 배틀 경기장: 타입마다 다른 꾸밈, 하늘, 조명, 떠다니는 입자. 경기장 카메라(컷·흔들림)도 여기서.
import * as THREE from 'three';
import {renderer, toon, prop} from './world.js';
import {VFX} from './vfx.js';

const THEME = {
  풀:{sky:['#bfe8ff','#e9f9e0'], ground:'#6fb84a', field:'#8fcf63', line:'#ffffff', wall:'#4f8f3a', accent:'#4fae2f', fog:'#d6f0d0', sun:'#fff2d6', hemi:['#f4fbff','#5d8a45'], amb:{c0:'#f4ffd0', c1:'#9be06a', rise:.25}},
  물:{sky:['#8fd6ff','#e6f7ff'], ground:'#e9dcb6', field:'#dff0fb', line:'#2f80dd', wall:'#2f80dd', accent:'#2f80dd', fog:'#cfeeff', sun:'#ffffff', hemi:['#ffffff','#7ab0d8'], amb:{c0:'#ffffff', c1:'#9fd8ff', rise:.5}},
  페어리:{sky:['#ffd1ea','#fff4fa'], ground:'#ffe0ef', field:'#fff0f7', line:'#e77fca', wall:'#f2a7d4', accent:'#e77fca', fog:'#ffe6f3', sun:'#fff0f8', hemi:['#ffffff','#d998bd'], amb:{c0:'#ffffff', c1:'#ff9ad5', rise:.3}},
  전기:{sky:['#1e2440','#3a4470'], ground:'#2c3146', field:'#3a3f58', line:'#ffd21c', wall:'#22263a', accent:'#e8b800', fog:'#2a3050', sun:'#e8ecff', hemi:['#bcc6ff','#2a2a3a'], amb:{c0:'#fff7b0', c1:'#ffd21c', rise:.2}},
  에스퍼:{sky:['#1b1238','#4a2a6e'], ground:'#2a1d47', field:'#3a2a5c', line:'#ff8ccf', wall:'#2a1d47', accent:'#e64a70', fog:'#2a1b44', sun:'#f0d8ff', hemi:['#d8c0ff','#2a1d3a'], amb:{c0:'#ffd6f0', c1:'#c78bff', rise:.15}},
  불꽃:{sky:['#2a0f0a','#7a2b14'], ground:'#3a2620', field:'#5a3a2e', line:'#ffb36b', wall:'#2e1a14', accent:'#ee6a1f', fog:'#4a1e12', sun:'#ffd2a0', hemi:['#ffc9a0','#3a1a10'], amb:{c0:'#fff0a0', c1:'#ff4a12', rise:1.1}},
  바위:{sky:['#f5d7a0','#fff2d8'], ground:'#cdb789', field:'#d9c79c', line:'#ffffff', wall:'#a8955a', accent:'#a8955a', fog:'#f0dfb8', sun:'#fff0d0', hemi:['#fff6e6','#9c8460'], amb:{c0:'#f5e6c0', c1:'#c9b07a', rise:.2, smoke:true}},
  드래곤:{sky:['#140f26','#3a2a66'], ground:'#26203a', field:'#332b4c', line:'#b9a2ff', wall:'#1e1830', accent:'#5d4dd6', fog:'#1e1838', sun:'#d8ccff', hemi:['#c8b8ff','#201a30'], amb:{c0:'#d9ccff', c1:'#6f35fc', rise:.3}}
};
export const ME = new THREE.Vector3(0, 0, 2.4), FOE = new THREE.Vector3(0, 0, -2.4);

function fieldTex(t, type){
  const W = 512, H = 768, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  g.fillStyle = t.field; g.fillRect(0, 0, W, H);
  // 결 무늬
  g.globalAlpha = .08; for (let k = 0; k < 14; k++){ g.fillStyle = k % 2 ? '#000' : '#fff'; g.fillRect(0, k*H/14, W, H/14); } g.globalAlpha = 1;
  g.strokeStyle = t.line; g.lineWidth = 10; g.strokeRect(24, 24, W - 48, H - 48);
  g.beginPath(); g.moveTo(24, H/2); g.lineTo(W - 24, H/2); g.stroke();
  g.beginPath(); g.arc(W/2, H/2, 92, 0, 7); g.stroke();
  // 가운데 몬스터볼 무늬
  g.beginPath(); g.arc(W/2, H/2, 58, Math.PI, 0); g.fillStyle = t.accent; g.fill();
  g.beginPath(); g.arc(W/2, H/2, 58, 0, Math.PI); g.fillStyle = '#ffffff'; g.fill();
  g.lineWidth = 8; g.strokeStyle = '#1d1a26'; g.beginPath(); g.arc(W/2, H/2, 58, 0, 7); g.stroke(); g.beginPath(); g.moveTo(W/2 - 58, H/2); g.lineTo(W/2 + 58, H/2); g.stroke();
  g.beginPath(); g.arc(W/2, H/2, 16, 0, 7); g.fillStyle = '#fff'; g.fill(); g.stroke();
  // 양쪽 서는 자리
  for (const y of [H*.2, H*.8]){ g.strokeStyle = t.line; g.lineWidth = 6; g.beginPath(); g.arc(W/2, y, 60, 0, 7); g.stroke(); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; return tex;
}
function skyDome(t){
  const m = new THREE.ShaderMaterial({side:THREE.BackSide, depthWrite:false, uniforms:{a:{value:new THREE.Color(t.sky[0])}, b:{value:new THREE.Color(t.sky[1])}},
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 a; uniform vec3 b; varying vec3 vP; void main(){ float k = smoothstep(-.1,.6,vP.y); gl_FragColor = vec4(mix(b,a,k),1.); }'});
  return new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), m);
}
// 흐르는 물/용암 바닥
function flowPlane(w, h, c1, c2, emissive){
  const m = new THREE.ShaderMaterial({transparent:!emissive, uniforms:{t:{value:0}, c1:{value:new THREE.Color(c1)}, c2:{value:new THREE.Color(c2)}},
    vertexShader:'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:`uniform float t; uniform vec3 c1; uniform vec3 c2; varying vec2 vU;
      float n(vec2 p){ return sin(p.x)*sin(p.y); }
      void main(){ vec2 p = vU*vec2(${(w*1.2).toFixed(1)}, ${(h*1.2).toFixed(1)});
        float v = n(p + vec2(t*.9, t*.4)) + .6*n(p*1.9 - vec2(t*.6, -t*.7)) + .35*n(p*3.7 + vec2(-t, t*.5));
        float k = smoothstep(-.6, 1.2, v); vec3 col = mix(c1, c2, k);
        ${emissive ? 'col += pow(k,4.)*.6;' : 'col += smoothstep(.95,1.3,v)*.5;'}
        gl_FragColor = vec4(col, ${emissive ? '1.' : '.88'}); }`});
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.rotation.x = -Math.PI/2; return p;
}

const cache = {};
export function getArena(type){ return cache[type] ||= buildArena(type); }

function buildArena(type){
  const t = THEME[type] || THEME['풀'];
  const sc = new THREE.Scene(); sc.add(skyDome(t)); sc.fog = new THREE.Fog(t.fog, 26, 70);
  sc.add(new THREE.HemisphereLight(t.hemi[0], t.hemi[1], 1.05));
  const sun = new THREE.DirectionalLight(t.sun, 2.1); sun.position.set(5, 12, 7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {left:-10, right:10, top:10, bottom:-10, near:1, far:40}); sun.shadow.bias = -.0004; sc.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshLambertMaterial({color:t.ground})); ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; sc.add(ground);
  // 경기장 바닥(살짝 솟은 판 + 테두리)
  const base = new THREE.Mesh(new THREE.BoxGeometry(8.6, .3, 12.6), toon(t.wall)); base.position.y = .0; base.receiveShadow = true; base.castShadow = true; sc.add(base);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(8, 12), new THREE.MeshLambertMaterial({map:fieldTex(t, type)})); field.rotation.x = -Math.PI/2; field.position.y = .16; field.receiveShadow = true; sc.add(field);
  const upd = [];
  const place = (name, x, z, s = 1, ry = 0, y = 0) => { const p = prop(name); p.position.set(x, y, z); p.scale.setScalar(s); p.rotation.y = ry; sc.add(p); return p; };
  // 관중석: 뒤쪽과 양옆을 감싸는 계단
  const seatA = toon(t.wall), seatB = toon(t.accent), stair = new THREE.Group();
  for (let row = 0; row < 4; row++){ const R = 11 + row*1.3, n = 30 + row*4;
    for (let k = 0; k < n; k++){ const a0 = -Math.PI*.95 + k/n*Math.PI*1.9, len = R*Math.PI*1.9/n*.94;
      if (Math.abs(a0 - Math.PI/2) < .42) continue; // 카메라 쪽은 비움
      const b = new THREE.Mesh(new THREE.BoxGeometry(len, .55 + row*.55, 1.2), (k + row) % 5 ? seatA : seatB);
      b.position.set(Math.cos(a0)*R, (.55 + row*.55)/2, Math.sin(a0)*R); b.rotation.y = -a0 + Math.PI/2; b.castShadow = row < 1; b.receiveShadow = true; stair.add(b); } }
  sc.add(stair);
  // 깃발과 조명탑
  for (const [x, z] of [[-6, -7.5], [6, -7.5], [-7.5, 0], [7.5, 0]]){
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 5.2, 10), toon('#d9dde8')); pole.position.set(x, 2.6, z); pole.castShadow = true; sc.add(pole);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(.9, .45, .3), new THREE.MeshBasicMaterial({color:'#fffbe6'})); lamp.position.set(x, 5.3, z); lamp.lookAt(0, 0, 0); sc.add(lamp);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 6, 24, 1, true), new THREE.MeshBasicMaterial({color:'#fff6d0', transparent:true, opacity:.06, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide}));
    cone.position.set(x*.6, 2.6, z*.6); cone.lookAt(x, 5.3, z); cone.rotateX(Math.PI/2); sc.add(cone);
  }
  for (const [x, z, ry] of [[-4.6, -6.9, 0], [4.6, -6.9, 0], [-4.6, 6.9, Math.PI], [4.6, 6.9, Math.PI]]) place(type === '풀' || type === '바위' ? 't_banner-green' : 't_banner-red', x, z, 2.4, ry);
  // 타입별 꾸밈
  const theme = THEMES[type]; if (theme) theme({sc, place, upd, t});
  const cam = new THREE.PerspectiveCamera(45, 1, .1, 200);
  const fx = new VFX(sc, cam);
  // 떠다니는 분위기 입자
  let ambT = 0;
  upd.push((dt, time) => { ambT += dt; if (ambT > .07){ ambT = 0;
    const p = new THREE.Vector3((Math.random() - .5)*22, t.amb.smoke ? .2 : Math.random()*3, (Math.random() - .5)*22);
    fx.emit({at:p, v:new THREE.Vector3((Math.random() - .5)*.3, t.amb.rise, (Math.random() - .5)*.3), n:1, life:3.5, c0:t.amb.c0, c1:t.amb.c1, s0:t.amb.smoke ? .6 : .09, s1:t.amb.smoke ? 1.6 : .04, drag:.1, smoke:!!t.amb.smoke, a:t.amb.smoke ? .25 : 1}); } });
  return {sc, cam, fx, upd, theme:t};
}

/* ---------- 타입별 꾸밈 ---------- */
const THEMES = {
  풀({sc, place}){
    for (let k = 0; k < 16; k++){ const a = k/16*Math.PI*2, r = 17 + (k % 3); place(['tree_oak','tree_default','tree_detailed','tree_fat'][k % 4], Math.cos(a)*r, Math.sin(a)*r, 3 + (k % 3)*.4, a); }
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++){ place('t_hedge', s*5.4, -5 + k*2, 1.6, Math.PI/2); }
    for (let k = 0; k < 60; k++){ const x = (Math.random() < .5 ? -1 : 1)*(4.8 + Math.random()*4), z = (Math.random() - .5)*16; place(['flower_redA','flower_yellowA','flower_purpleA','plant_bush','grass_large'][k % 5], x, z, 1.4 + Math.random(), Math.random()*6); }
  },
  물({sc, place, upd}){
    for (const s of [-1, 1]){ const w = flowPlane(5, 13, '#2a7fd8', '#8fe0ff', false); w.position.set(s*7, .05, 0); sc.add(w); upd.push((dt, time) => w.material.uniforms.t.value = time);
      const rim = new THREE.Mesh(new THREE.BoxGeometry(5.4, .25, 13.4), toon('#f4f8ff')); rim.position.set(s*7, -.05, 0); sc.add(rim);
      for (let k = 0; k < 6; k++) place(k % 2 ? 'lily_large' : 'lily_small', s*(5.5 + Math.random()*3), -5 + k*2 + Math.random(), 1.6, Math.random()*6, .07); }
    for (let k = 0; k < 10; k++){ const a = k/10*Math.PI*2, r = 18; place(['tree_palmTall','tree_palmBend','tree_palmDetailedTall'][k % 3], Math.cos(a)*r, Math.sin(a)*r, 3.2, a); }
    place('t_fountain-round', 0, -9.5, 2.2);
  },
  페어리({sc, place, upd}){
    for (let k = 0; k < 90; k++){ const x = (Math.random() < .5 ? -1 : 1)*(4.6 + Math.random()*5), z = (Math.random() - .5)*18; place(k % 3 ? 'flower_redA' : 'flower_purpleA', x, z, 1.5 + Math.random()*.8, Math.random()*6); }
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) place('statue_ring', x, z, 2.2, Math.atan2(x, z));
    const hearts = [];
    for (let k = 0; k < 10; k++){ const m = new THREE.Mesh(new THREE.OctahedronGeometry(.25), new THREE.MeshBasicMaterial({color:'#ffb3dc', transparent:true, opacity:.85})); m.position.set((Math.random() - .5)*16, 3 + Math.random()*3, -6 - Math.random()*6); sc.add(m); hearts.push(m); }
    upd.push((dt, time) => hearts.forEach((m, k) => { m.rotation.y += dt; m.position.y += Math.sin(time + k)*dt*.3; }));
  },
  전기({sc, place, upd}){
    const tops = [];
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++){ const x = s*5.6, z = -4 + k*4;
      const pyl = new THREE.Mesh(new THREE.CylinderGeometry(.18, .3, 3.2, 8), toon('#5a6078')); pyl.position.set(x, 1.6, z); pyl.castShadow = true; sc.add(pyl);
      const coil = new THREE.Mesh(new THREE.TorusGeometry(.32, .08, 8, 20), new THREE.MeshBasicMaterial({color:'#ffe066'})); coil.position.set(x, 3.3, z); coil.rotation.x = Math.PI/2; sc.add(coil);
      const top = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 10), new THREE.MeshBasicMaterial({color:'#fff7b0'})); top.position.set(x, 3.5, z); sc.add(top); tops.push(top); }
    // 바닥 네온 줄
    for (const s of [-1, 1]){ const n = new THREE.Mesh(new THREE.BoxGeometry(.08, .04, 12.4), new THREE.MeshBasicMaterial({color:'#ffd21c'})); n.position.set(s*4.35, .17, 0); sc.add(n); }
    let t = 0; upd.push((dt, time, fx) => { t += dt; if (t > 1.6 && fx){ t = Math.random(); const a = tops[Math.floor(Math.random()*tops.length)], b = tops[Math.floor(Math.random()*tops.length)]; if (a !== b && Math.abs(a.position.x - b.position.x) < 1) fx.bolt(a.position, b.position, '#fff36b', {w:.02, jag:.3, dur:.12}); } });
  },
  에스퍼({sc, place, upd}){
    for (const [x, z] of [[-6, -5], [6, -5], [-6, 2], [6, 2]]) place('statue_column', x, z, 2.4);
    const cr = [];
    for (let k = 0; k < 14; k++){ const m = new THREE.Mesh(new THREE.OctahedronGeometry(.3 + Math.random()*.3), new THREE.MeshLambertMaterial({color:'#d9a6ff', emissive:'#7a2a9e', transparent:true, opacity:.9}));
      const a = k/14*Math.PI*2; m.position.set(Math.cos(a)*(7 + k % 3), 2.5 + Math.random()*3, Math.sin(a)*(7 + k % 3) - 1); m.scale.y = 1.8; sc.add(m); cr.push(m); }
    const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({length:600}, () => (Math.random() - .5)*160).map((v, i) => i % 3 === 1 ? Math.abs(v)*.5 + 10 : v), 3)), new THREE.PointsMaterial({color:'#ffffff', size:.35, fog:false}));
    sc.add(stars);
    upd.push((dt, time) => cr.forEach((m, k) => { m.rotation.y += dt*(.5 + k % 3*.2); m.position.y += Math.sin(time*1.2 + k)*dt*.4; }));
  },
  불꽃({sc, place, upd}){
    for (const s of [-1, 1]){ const l = flowPlane(4, 14, '#7a1500', '#ffb300', true); l.position.set(s*6.6, .04, 0); sc.add(l); upd.push((dt, time) => l.material.uniforms.t.value = time*.5);
      for (let k = 0; k < 5; k++) place(k % 2 ? 'rock_tallA' : 'rock_largeC', s*(9 + Math.random()*2), -6 + k*3, 2 + Math.random(), Math.random()*6); }
    for (const [x, z] of [[-4.6, -6.2], [4.6, -6.2], [-4.6, 6.2], [4.6, 6.2]]){ place('campfire_stones', x, z, 1.8); const f = new THREE.PointLight('#ff8a3a', 6, 6, 2); f.position.set(x, 1, z); sc.add(f); upd.push((dt, time) => f.intensity = 5 + Math.sin(time*13 + x)*1.5); }
  },
  바위({sc, place}){
    for (let k = 0; k < 18; k++){ const a = k/18*Math.PI*2, r = 9 + (k % 4)*2; place(['rock_largeA','rock_largeC','rock_largeE','rock_tallE','rock_tallG','stone_tallB'][k % 6], Math.cos(a)*r, Math.sin(a)*r, 2.4 + (k % 3)*.8, a); }
    for (const [x, z] of [[-5.6, -5], [5.6, -5], [-5.6, 4], [5.6, 4]]) place('statue_columnDamaged', x, z, 2.2, Math.random()*6);
  },
  드래곤({sc, place, upd}){
    for (const [x, z] of [[-6, -6], [6, -6], [-7, 0], [7, 0], [-6, 6], [6, 6]]) place('statue_obelisk', x, z, 2.6);
    for (const [x, z] of [[-4.8, -6.4], [4.8, -6.4]]) place('t_pillar-stone', x, z, 2.2);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(9, .12, 8, 80), new THREE.MeshBasicMaterial({color:'#8f6bff', transparent:true, opacity:.5, blending:THREE.AdditiveBlending, depthWrite:false})); ring.rotation.x = Math.PI/2; ring.position.y = 6; sc.add(ring);
    upd.push((dt, time) => { ring.rotation.z += dt*.15; ring.material.opacity = .35 + Math.sin(time*2)*.15; });
  }
};

/* ---------- 경기장 카메라 ---------- */
export class ArenaCam {
  constructor(cam, fx){ this.cam = cam; this.fx = fx; this.pos = new THREE.Vector3(0, 6, 14); this.at = new THREE.Vector3(); this.goalP = this.pos.clone(); this.goalA = new THREE.Vector3(); this.k = 3; this.orbit = null; this.sh = new THREE.Vector3(); }
  portrait(){ return innerWidth < innerHeight*.9; }
  set(p, a, k = 3, cut = false){ this.goalP.copy(p); this.goalA.copy(a); this.k = k; this.orbit = null; if (cut){ this.pos.copy(p); this.at.copy(a); } }
  // 화면 비율에 맞춰 center를 size만큼 담는 거리로 dir 방향에 카메라를 둔다
  frame(center, size, dir, k = 3, cut = false){
    const v = THREE.MathUtils.degToRad(this.cam.fov)/2, h = Math.atan(Math.tan(v)*this.cam.aspect), half = Math.min(v, h);
    const dist = (size/2)/Math.tan(half)*1.08;
    this.set(center.clone().add(dir.clone().normalize().multiplyScalar(dist)), center, k, cut);
  }
  // 기본: 내 포켓몬 뒤 비스듬히, 둘 다 보이게
  idle(hMe, hFoe, cut){ const c = new THREE.Vector3(-.15, .55 + hFoe*.25, -.6); this.frame(c, 4.2 + Math.max(hMe, hFoe)*.6, new THREE.Vector3(.5, .45, 1), 2.6, cut); }
  // 내 포켓몬을 앞쪽 옆에서(얼굴이 보이게)
  onMe(h){ this.frame(ME.clone().setY(.16 + h*.5), h*1.7 + .9, new THREE.Vector3(.75, .28, -1), 5, true); }
  onFoe(h){ this.frame(FOE.clone().setY(.16 + h*.5), h*1.7 + .9, new THREE.Vector3(-.7, .28, 1), 5, true); }
  // 옆에서 둘 다
  wide(){ const pt = this.portrait(); this.frame(new THREE.Vector3(.35, .75, -.3), pt ? 4.6 : 5.6, pt ? new THREE.Vector3(.62, .5, 1) : new THREE.Vector3(1, .42, .45), 2.6); }
  spin(){ this.orbit = {a:-.5, r:12, y:4.5}; }
  update(dt){
    if (this.orbit){ this.orbit.a += dt*.35; this.goalP.set(Math.sin(this.orbit.a)*this.orbit.r, this.orbit.y, Math.cos(this.orbit.a)*this.orbit.r); this.goalA.set(0, .8, 0); }
    const kk = 1 - Math.exp(-dt*this.k); this.pos.lerp(this.goalP, kk); this.at.lerp(this.goalA, kk);
    this.fx.shakeOffset(dt, this.sh);
    this.cam.position.copy(this.pos).add(this.sh); this.cam.lookAt(this.at.clone().add(this.sh.clone().multiplyScalar(.5)));
  }
  resize(){ this.cam.aspect = innerWidth/innerHeight; this.cam.fov = this.portrait() ? 58 : 45; this.cam.updateProjectionMatrix(); }
}
export const arenaRender = (a, dt, time) => { for (const f of a.upd) f(dt, time, a.fx); a.fx.update(dt); renderer.render(a.sc, a.cam); };
