// 공용 이펙트 엔진: 입자(빛나는 것/연기), 충격파 고리, 번개, 광선, 베기 자국, 파편, 섬광, 화면 흔들림.
// 배틀·포획·미니게임·말판 어디서든 장면(scene)을 넘겨 만들어 쓴다.
import * as THREE from 'three';

const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.35, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
const VERT = `attribute float size; attribute vec4 rgba; varying vec4 vC; uniform float scale;
void main(){ vC = rgba; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size*scale/max(.1,-mv.z); gl_Position = projectionMatrix*mv; }`;
const FRAG = `uniform sampler2D map; varying vec4 vC; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC.rgb, vC.a*t.a); if (gl_FragColor.a < .01) discard; }`;

class Pool {
  constructor(scene, n, additive){
    this.n = n; this.live = 0;
    this.pos = new Float32Array(n*3); this.col = new Float32Array(n*4); this.sz = new Float32Array(n);
    this.v = new Float32Array(n*3); this.life = new Float32Array(n); this.max = new Float32Array(n);
    this.s0 = new Float32Array(n); this.s1 = new Float32Array(n); this.c0 = new Float32Array(n*3); this.c1 = new Float32Array(n*3);
    this.grav = new Float32Array(n); this.drag = new Float32Array(n); this.a0 = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('rgba', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.sz, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({vertexShader:VERT, fragmentShader:FRAG, uniforms:{map:{value:dot}, scale:{value:400}}, transparent:true, depthWrite:false,
      blending:additive ? THREE.AdditiveBlending : THREE.NormalBlending});
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = additive ? 5 : 4; this.g = g; scene.add(this.pts);
  }
  add(p, v, life, s0, s1, c0, c1, grav, drag, a0){
    if (this.live >= this.n) return; const i = this.live++;
    this.pos.set([p.x, p.y, p.z], i*3); this.v.set([v.x, v.y, v.z], i*3); this.life[i] = 0; this.max[i] = life;
    this.s0[i] = s0; this.s1[i] = s1; this.c0.set([c0.r, c0.g, c0.b], i*3); this.c1.set([c1.r, c1.g, c1.b], i*3); this.grav[i] = grav; this.drag[i] = drag; this.a0[i] = a0;
  }
  update(dt){
    let i = 0;
    while (i < this.live){
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]){ this.kill(i); continue; }
      const k = this.life[i]/this.max[i], d = Math.exp(-this.drag[i]*dt);
      this.v[i*3] *= d; this.v[i*3+1] = this.v[i*3+1]*d - this.grav[i]*dt; this.v[i*3+2] *= d;
      this.pos[i*3] += this.v[i*3]*dt; this.pos[i*3+1] += this.v[i*3+1]*dt; this.pos[i*3+2] += this.v[i*3+2]*dt;
      this.sz[i] = this.s0[i] + (this.s1[i] - this.s0[i])*k;
      for (let c = 0; c < 3; c++) this.col[i*4+c] = this.c0[i*3+c] + (this.c1[i*3+c] - this.c0[i*3+c])*k;
      this.col[i*4+3] = this.a0[i]*(k < .15 ? k/.15 : 1 - (k - .15)/.85);
      i++;
    }
    this.g.setDrawRange(0, this.live);
    for (const a of ['position','rgba','size']) this.g.attributes[a].needsUpdate = true;
  }
  kill(i){ const j = --this.live; if (i === j) return;
    for (const [arr, w] of [[this.pos,3],[this.v,3],[this.c0,3],[this.c1,3],[this.col,4]]) for (let c = 0; c < w; c++) arr[i*w+c] = arr[j*w+c];
    for (const arr of [this.life, this.max, this.s0, this.s1, this.sz, this.grav, this.drag, this.a0]) arr[i] = arr[j]; }
}

const C = new THREE.Color(), C2 = new THREE.Color(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
const rr = (a, b) => a + Math.random()*(b - a);
const randDir = (out = new THREE.Vector3()) => { const u = Math.random()*2 - 1, t = Math.random()*Math.PI*2, s = Math.sqrt(1 - u*u); return out.set(s*Math.cos(t), u, s*Math.sin(t)); };

export class VFX {
  constructor(scene, cam){
    this.scene = scene; this.cam = cam;
    this.solid = new Pool(scene, 3000, false); this.glow = new Pool(scene, 2500, true); this.smoke = new Pool(scene, 1200, false);
    this.objs = []; this.shake = 0; this.shakeT = 0;
    this.light = new THREE.PointLight('#ffffff', 0, 12, 2); scene.add(this.light);
  }
  // 입자 한 무리
  emit(o){
    // 밝은 경기장에서도 보이도록 기본은 색이 칠해지는 입자, 빛나는 불꽃·반짝이는 glow:true면 더해지는 입자도 함께
    const pool = o.smoke ? this.smoke : this.solid, n = o.n || 10, also = !o.smoke && o.glow !== false;
    C.set(o.c0 || '#ffffff'); C2.set(o.c1 || o.c0 || '#ffffff');
    for (let k = 0; k < n; k++){
      const p = V.copy(o.at); if (o.box) p.add(randDir(V2).multiplyScalar(Math.random()*o.box));
      const v = V2.copy(o.v || {x:0, y:0, z:0});
      if (o.spread) v.add(randDir(new THREE.Vector3()).multiplyScalar(o.spread*rr(.4, 1)));
      const life = rr(o.life*.7, o.life*1.15), s0 = (o.s0 ?? .3)*rr(.7, 1.3)*1.5, s1 = (o.s1 ?? .1)*rr(.7, 1.3)*1.5;
      pool.add(p, v, life, s0, s1, C, C2, o.grav || 0, o.drag ?? 1.5, (o.a ?? 1)*(o.smoke ? 1 : .85));
      if (also && k % 2 === 0) this.glow.add(p, v, life*.8, s0*1.4, s1, C, C2, o.grav || 0, o.drag ?? 1.5, .5);
    }
  }
  // 한 점에서 다른 점으로 흐르는 줄기 (화염방사, 물대포 등)
  async stream(a, b, o){
    const dur = o.dur || .6, t0 = performance.now(), dir = b.clone().sub(a), len = dir.length(); dir.normalize();
    const speed = len/(o.travel || .35);
    while (performance.now() - t0 < dur*1000){
      this.emit({...o, at:a, v:dir.clone().multiplyScalar(speed*rr(.85, 1.1)), n:o.rate || 6, life:o.travel || .35});
      if (o.smokeC) this.emit({at:a, v:dir.clone().multiplyScalar(speed*.6), n:2, life:(o.travel || .35)*1.6, c0:o.smokeC, c1:o.smokeC, s0:.25, s1:.7, smoke:true, spread:.6, a:.45});
      await new Promise(r => requestAnimationFrame(r));
    }
  }
  // 날아가는 공 (그림자볼, 오물폭탄 등): 끝나면 resolve
  orb(a, b, o){
    const col = new THREE.Color(o.c0 || '#fff'), r = o.r || .22;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), new THREE.MeshBasicMaterial({color:col}));
    const h = new THREE.Mesh(new THREE.SphereGeometry(r*1.9, 18, 12), new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:.35, blending:THREE.AdditiveBlending, depthWrite:false}));
    m.add(h); this.scene.add(m); const t0 = performance.now(), dur = (o.dur || .5)*1000, arc = o.arc ?? .6;
    return new Promise(res => { const f = () => { const k = Math.min(1, (performance.now() - t0)/dur), e = k*k*(3 - 2*k);
      m.position.lerpVectors(a, b, e); m.position.y += Math.sin(k*Math.PI)*arc; h.scale.setScalar(1 + Math.sin(k*30)*.12);
      this.emit({at:m.position, n:o.trail || 3, life:.35, c0:o.c0, c1:o.c1 || o.c0, s0:r*2.2, s1:.02, spread:.3});
      if (k < 1) requestAnimationFrame(f); else { this.scene.remove(m); res(); } }; f(); });
  }
  // 퍼지는 고리 (충격파). face: 'up'은 바닥에 눕힘, 'cam'은 카메라를 봄
  ring(at, color, o = {}){
    const m = new THREE.Mesh(new THREE.RingGeometry(.62, 1, 48), new THREE.MeshBasicMaterial({color, transparent:true, opacity:.9, depthWrite:false, side:THREE.DoubleSide}));
    m.position.copy(at); if (o.face === 'up') m.rotation.x = -Math.PI/2; else m.lookAt(this.cam.position);
    this.scene.add(m); this.objs.push({m, t:0, d:o.dur || .45, f:(k, m) => { const s = (o.r0 ?? .2) + ((o.r1 ?? 2.2) - (o.r0 ?? .2))*(1 - (1 - k)**3); m.scale.setScalar(s); m.material.opacity = .9*(1 - k); }});
  }
  // 섬광 (주변을 순간 밝힘)
  flash(at, color, power = 6, dur = .25){ this.light.position.copy(at); this.light.color.set(color); this.light.intensity = power; this.lightT = {t:0, d:dur, p:power}; }
  shakeIt(amount = .25, dur = .35){ this.shake = Math.max(this.shake, amount); this.shakeD = dur; this.shakeT = 0; }
  // 번개: 지그재그 관 두 겹(심 + 빛)
  bolt(a, b, color = '#fff36b', o = {}){
    const pts = [], n = o.seg || 12, side = new THREE.Vector3();
    for (let k = 0; k <= n; k++){ const p = a.clone().lerp(b, k/n); if (k && k < n) p.add(randDir(side).multiplyScalar((o.jag ?? .35)*Math.sin(k/n*Math.PI))); pts.push(p); }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .1);
    const core = new THREE.Mesh(new THREE.TubeGeometry(curve, n*3, (o.w || .035)*1.8, 5), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    const glow = new THREE.Mesh(new THREE.TubeGeometry(curve, n*3, (o.w || .035)*6, 6), new THREE.MeshBasicMaterial({color, transparent:true, opacity:.45, depthWrite:false, blending:THREE.AdditiveBlending}));
    const g = new THREE.Group(); g.add(core, glow); this.scene.add(g);
    this.objs.push({m:g, t:0, d:o.dur || .16, f:(k, m) => { m.children.forEach(c => c.material.opacity = (c === glow ? .45 : 1)*(1 - k)*(Math.random() < .2 ? .3 : 1)); }, end:m => m.children.forEach(c => c.geometry.dispose())});
  }
  // 광선: 시작점에서 끝까지 뻗는 원기둥 + 회오리 입자
  beam(a, b, color, o = {}){
    const len = a.distanceTo(b), w = o.w || .22;
    const mk = (r, c, op) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 16, 1, true), new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:op, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide})); m.geometry.translate(0, .5, 0); m.geometry.rotateX(Math.PI/2); return m; };
    const g = new THREE.Group(); g.add(mk(w*.45, '#ffffff', 1), mk(w, color, .6), mk(w*1.9, color, .22)); g.position.copy(a); g.lookAt(b); this.scene.add(g);
    const dur = o.dur || .7;
    this.objs.push({m:g, t:0, d:dur, f:(k, m) => { const grow = Math.min(1, k/.18); m.scale.set(1 + Math.sin(k*60)*.06, 1 + Math.sin(k*60)*.06, len*grow); m.children.forEach((c, i) => c.material.opacity = [1, .6, .22][i]*(k > .75 ? (1 - k)/.25 : 1)); }});
  }
  // 베기 자국: 휘어진 빛 띠
  slash(at, color, o = {}){
    const m = new THREE.Mesh(new THREE.TorusGeometry(o.r || .7, .05, 6, 40, Math.PI*.85), new THREE.MeshBasicMaterial({color, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    const glow = new THREE.Mesh(new THREE.TorusGeometry(o.r || .7, .14, 6, 40, Math.PI*.85), new THREE.MeshBasicMaterial({color, transparent:true, opacity:.35, depthWrite:false, blending:THREE.AdditiveBlending}));
    const g = new THREE.Group(); g.add(m, glow); g.position.copy(at); g.lookAt(this.cam.position); g.rotateZ(o.rot ?? rr(-1, 1)); this.scene.add(g);
    this.objs.push({m:g, t:0, d:.32, f:(k, g) => { g.scale.setScalar(.6 + k*.7); g.children.forEach((c, i) => c.material.opacity = (i ? .35 : 1)*(1 - k)); }});
  }
  // 튀는 조각 (돌, 얼음, 잎)
  debris(at, o){
    const geo = o.geo || new THREE.TetrahedronGeometry(.08), n = o.n || 10;
    for (let k = 0; k < n; k++){
      const mat = o.mat || new THREE.MeshLambertMaterial({color:o.color || '#888', emissive:o.emissive || '#000', side:THREE.DoubleSide});
      const m = new THREE.Mesh(geo, mat); m.position.copy(at); if (o.box) m.position.add(randDir().multiplyScalar(Math.random()*o.box));
      const v = randDir().multiplyScalar(rr(.5, 1)*(o.speed || 4)); v.y = Math.abs(v.y)*(o.up ?? 1) + (o.lift || 1); if (o.v) v.add(o.v);
      const s = rr(.6, 1.4)*(o.scale || 1); m.scale.setScalar(s); this.scene.add(m);
      const spin = randDir().multiplyScalar(rr(4, 12));
      this.objs.push({m, t:0, d:o.life || .9, v, f:(k, m, dt, ob) => { ob.v.y -= (o.grav ?? 9)*dt; m.position.addScaledVector(ob.v, dt); if (m.position.y < (o.floor ?? 0)){ m.position.y = o.floor ?? 0; ob.v.multiplyScalar(.4); ob.v.y *= -.5; }
        m.rotation.x += spin.x*dt; m.rotation.y += spin.y*dt; m.scale.setScalar(s*(k > .7 ? (1 - k)/.3 : 1)); }});
    }
  }
  // 나선 (사이코키네시스 둘레, 매지컬샤인 등)
  spiral(at, color, o = {}){
    const n = o.n || 40, r = o.r || 1.1, h = o.h || 1.8;
    for (let k = 0; k < n; k++){ const a = k/n*Math.PI*6, p = at.clone().add(new THREE.Vector3(Math.cos(a)*r, k/n*h - .2, Math.sin(a)*r));
      this.emit({at:p, n:1, v:new THREE.Vector3(-Math.sin(a)*1.5, .6, Math.cos(a)*1.5), life:o.life || .7, c0:o.c0 || color, c1:o.c1 || color, s0:o.s0 || .35, s1:.05, drag:.5}); }
  }
  // 몸에 오래 머무는 메쉬 이펙트 직접 추가
  add(m, d, f, end){ this.scene.add(m); this.objs.push({m, t:0, d, f, end}); }
  update(dt){
    this.solid.update(dt); this.glow.update(dt); this.smoke.update(dt);
    for (let i = this.objs.length - 1; i >= 0; i--){ const o = this.objs[i]; o.t += dt; const k = Math.min(1, o.t/o.d); o.f(k, o.m, dt, o);
      if (k >= 1){ this.scene.remove(o.m); o.end && o.end(o.m); this.objs.splice(i, 1); } }
    if (this.lightT){ this.lightT.t += dt; const k = this.lightT.t/this.lightT.d; this.light.intensity = k >= 1 ? 0 : this.lightT.p*(1 - k); if (k >= 1) this.lightT = null; }
    this.solid.mat.uniforms.scale.value = this.glow.mat.uniforms.scale.value = this.smoke.mat.uniforms.scale.value = innerHeight*.6;
  }
  // 카메라 흔들림 오프셋
  shakeOffset(dt, out){
    if (this.shake <= 0) return out.set(0, 0, 0);
    this.shakeT += dt; const k = this.shakeT/(this.shakeD || .35); const a = this.shake*Math.max(0, 1 - k);
    if (k >= 1) this.shake = 0;
    return out.set((Math.random() - .5)*a, (Math.random() - .5)*a, (Math.random() - .5)*a*.5);
  }
}
