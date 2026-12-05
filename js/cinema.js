// 이벤트 연출(애니메이션식 장면): 전용 무대를 짓고, 카메라 컷을 여러 번 나눠 이야기처럼 보여 준다.
// 예) 뮤츠가 실험 캡슐을 깨고 나옴, 라이코가 동굴에서 기어 나와 울부짖음, 비주기가 아지트에서 페르시온을 쓰다듬다 일어남
import * as THREE from 'three';
import {renderer, toon, prop} from './world.js';
import {VFX} from './vfx.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {makeTrainer} from './mcskin.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = k => k < .5 ? 2*k*k : 1 - (-2*k + 2)**2/2;
const lamb = o => new THREE.MeshLambertMaterial(o);
const glowM = (c, o = .8) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false});
function canvasTex(w, h, draw){ const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

/* ---------- 무대 도구 ---------- */
function makeCtx(){
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, innerWidth/innerHeight, .05, 400);
  cam.fov = cam.aspect < .9 ? 55 : 42; cam.updateProjectionMatrix();
  const fx = new VFX(sc, cam), upd = [], actors = [];
  const ctx = {sc, cam, fx, upd, actors, t:0,
    add(o){ sc.add(o); return o; },
    box(w, h, d, c, x, y, z, mat){ const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || toon(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; sc.add(m); return m; },
    cyl(r1, r2, h, c, x, y, z, seg = 24, mat){ const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), mat || toon(c)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; sc.add(m); return m; },
    prop(name, x, y, z, s = 1, ry = 0){ const p = prop(name); p.position.set(x, y, z); p.scale.setScalar(s); p.rotation.y = ry; sc.add(p); return p; },
    sky(top, bot){ const m = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), new THREE.ShaderMaterial({side:THREE.BackSide, depthWrite:false, fog:false, uniforms:{a:{value:new THREE.Color(top)}, b:{value:new THREE.Color(bot)}},
      vertexShader:'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'uniform vec3 a; uniform vec3 b; varying vec3 p; void main(){ gl_FragColor = vec4(mix(b, a, smoothstep(-.1, .6, p.y)), 1.); }'})); sc.add(m); return m; },
    light(hs, hg, hi, sc1, si, pos = V(4, 9, 6), shadow = true){ const h = new THREE.HemisphereLight(hs, hg, hi); sc.add(h); const d = new THREE.DirectionalLight(sc1, si); d.position.copy(pos); if (shadow){ d.castShadow = true; d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, {left:-12, right:12, top:12, bottom:-12, near:.5, far:40}); } sc.add(d); return {h, d}; },
    ground(c, size = 80){ const g = new THREE.Mesh(new THREE.CircleGeometry(size, 48), lamb({color:c})); g.rotation.x = -Math.PI/2; g.receiveShadow = true; sc.add(g); return g; },
    async mon(file, h){ const gl = await fetchMonSafe(file); const a = new Actor(gl, h); sc.add(a.wrap); actors.push(a); return a; },
    async doll(skin, h = 1.8){ const d = await makeTrainer(skin, h); sc.add(d.root); upd.push(dt => d.update(dt)); return d; }
  };
  return ctx;
}
// 화면 위 글자: 마지막 컷에서 사선 띠 제목
function hud(on, cls){ const el = document.getElementById('cutin'); if (on){ el.className = 'on bars'; } else { el.className = ''; } return el; }
function showTitle(o){ const el = document.getElementById('cutin');
  el.style.setProperty('--c1', o.c1); el.style.setProperty('--c2', o.c2);
  el.querySelector('.ciTitle').textContent = o.title; el.querySelector('.ciSub').textContent = o.sub || ''; el.querySelector('.ciTag').textContent = o.tag || '이벤트 발생!'; el.querySelector('.ciIcon').textContent = o.icon || '!';
  el.classList.add('go'); }


// 창기둥 무대: 둥근 돌바닥과 부서진 돌기둥들(돌기둥 목록을 돌려준다)
function spearPillar(c){
  c.cyl(7, 7.4, .6, '#a8a096', 0, -.3, 0, 32); c.cyl(3.6, 3.6, .62, '#d8d2c8', 0, -.28, 0, 32);
  const cols = [];
  for (let k = 0; k < 10; k++){ const a = k/10*Math.PI*2, h = [5, 3, 5, 2, 5, 4, 5, 2.4, 5, 3.6][k]; const m = c.cyl(.4, .45, h, '#d8d2c8', Math.cos(a)*6, h/2, Math.sin(a)*6 - 1, 12); cols.push(m); }
  return cols;
}
// 하늘이 찢어진 자국(세로로 벌어지는 보라색 틈)
function makeTear(){
  const g = new THREE.Group(), cv = document.createElement('canvas'); cv.width = 64; cv.height = 256; const x = cv.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(200,120,255,0)'); gr.addColorStop(.35, 'rgba(120,40,180,.9)'); gr.addColorStop(.5, 'rgba(10,0,20,1)'); gr.addColorStop(.65, 'rgba(120,40,180,.9)'); gr.addColorStop(1, 'rgba(200,120,255,0)');
  x.fillStyle = gr; x.beginPath(); x.moveTo(32, 0); for (let k = 1; k < 10; k++) x.lineTo(32 + (k % 2 ? 26 : 12), k*25); x.lineTo(32, 256); for (let k = 9; k > 0; k--) x.lineTo(32 - (k % 2 ? 26 : 12), k*25); x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 12), new THREE.MeshBasicMaterial({map:t, transparent:true, side:THREE.DoubleSide, depthWrite:false, fog:false})); g.add(m);
  const h = new THREE.Mesh(new THREE.PlaneGeometry(7, 14), new THREE.MeshBasicMaterial({map:t, transparent:true, opacity:.35, blending:THREE.AdditiveBlending, side:THREE.DoubleSide, depthWrite:false, fog:false})); g.add(h);
  g.userData.tick = t2 => { h.material.opacity = .25 + Math.sin(t2*4)*.12; m.scale.x = 1 + Math.sin(t2*3)*.05; };
  return g;
}
/* ---------- 재생기 ---------- */
// scene: async (ctx, data) => ({shots:[{d, from, to, look, lookTo, enter, tick}], title:{...}})
export async function playCinema(G, Sound, key, data){
  const make = SCENES[key]; if (!make) return;
  const ctx = makeCtx(); const S = await make(ctx, data, Sound);
  const hadHud = document.body.classList.contains('inBattle'); document.body.classList.add('inBattle');
  const el = hud(true); let skip = false; const onTap = () => { skip = true; }; el.style.pointerEvents = 'auto'; el.addEventListener('pointerdown', onTap);
  Sound && Sound.play('fx_beam', {vol:.5});
  const SH = V(0, 0, 0), look = V();
  for (let i = 0; i < S.shots.length; i++){
    const sh = S.shots[i], last = i === S.shots.length - 1; let T = 0;
    sh.enter && sh.enter(ctx);
    if (last) showTitle(S.title);
    await new Promise(res => {
      G.cutinRender = (dt, time) => {
        T += dt; ctx.t += dt; const k = Math.min(1, T/sh.d), e = ease(k);
        for (const a of ctx.actors) a.update(dt); for (const f of ctx.upd) f(dt, time, ctx); ctx.fx.update(dt);
        sh.tick && sh.tick(dt, k, T, ctx);
        ctx.cam.position.copy(sh.from).lerp(sh.to || sh.from, e); look.copy(sh.look).lerp(sh.lookTo || sh.look, e); ctx.cam.lookAt(look);
        if (sh.roll) ctx.cam.rotation.z += sh.roll*(1 - e);
        const s = ctx.fx.shakeOffset(dt, SH); ctx.cam.position.add(s); renderer.render(ctx.sc, ctx.cam); ctx.cam.position.sub(s);
        if (T >= sh.d || (skip && !last) || (skip && last && T > .4)){ G.cutinRender = null; res(); }
      };
    });
    if (skip && !last){ i = S.shots.length - 2; skip = false; }
  }
  el.removeEventListener('pointerdown', onTap); el.style.pointerEvents = '';
  el.classList.add('out'); await new Promise(r => setTimeout(r, 360)); hud(false);
  if (!hadHud) document.body.classList.remove('inBattle');
  ctx.sc.traverse(o => { if (o.geometry) o.geometry.dispose(); });
}

/* ================= 장면들 ================= */
const SCENES = {
  /* 뮤츠: 실험 캡슐 안에서 눈을 뜨고, 유리를 깨고 나온다 */
  async mewtwo(c, d, Sound){
    c.sc.fog = new THREE.Fog('#05080f', 8, 30); c.sky('#0a1220', '#02040a');
    const L = c.light('#8fb8ff', '#101820', .7, '#bcd4ff', 1.2, V(2, 8, 5));
    const alarm = new THREE.PointLight('#ff2a2a', 0, 14); alarm.position.set(0, 4.5, 1); c.add(alarm);
    const floorT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#2a3038'; g.fillRect(0, 0, w, w); g.strokeStyle = '#1a1e24'; g.lineWidth = 4; for (let k = 0; k <= 4; k++){ g.beginPath(); g.moveTo(k*64, 0); g.lineTo(k*64, w); g.moveTo(0, k*64); g.lineTo(w, k*64); g.stroke(); } }); floorT.wrapS = floorT.wrapT = THREE.RepeatWrapping; floorT.repeat.set(10, 10);
    const fl = c.ground('#ffffff', 30); fl.material.map = floorT;
    // 뒷벽 화면들, 배관
    c.box(16, 6, .4, '#1c2330', 0, 3, -4);
    for (let k = 0; k < 5; k++){ const s = c.box(1.6, 1, .1, '', -4.6 + k*2.3, 3.6, -3.75, glowM(k % 2 ? '#3aff9a' : '#3ab8ff', .55)); c.upd.push((dt, t) => s.material.opacity = .35 + Math.abs(Math.sin(t*3 + k))*.4); }
    for (const x of [-3.2, 3.2]){ c.cyl(.18, .18, 6, '#6a7788', x, 3, -2.6); c.cyl(.18, .18, 4, '#6a7788', x*.6, 5.6, -2.6).rotation.z = Math.PI/2; }
    // 캡슐
    const metal = toon('#9aa6b8');
    c.cyl(1.5, 1.7, .6, '', 0, .3, 0, 32, metal); c.cyl(1.5, 1.4, .5, '', 0, 4.05, 0, 32, metal);
    const liquid = c.cyl(1.18, 1.18, 3.2, '', 0, 2.2, 0, 32, new THREE.MeshLambertMaterial({color:'#38e8a0', transparent:true, opacity:.32, emissive:'#0a6a40'}));
    const glass = c.cyl(1.25, 1.25, 3.3, '', 0, 2.2, 0, 40, new THREE.MeshPhongMaterial({color:'#bfefff', transparent:true, opacity:.22, shininess:120, specular:'#ffffff'}));
    glass.castShadow = false; liquid.castShadow = false;
    const cracks = new THREE.Group(); c.add(cracks);
    const m = await c.mon(d.mon, 2.2); m.wrap.position.set(0, .75, 0); m.wrap.rotation.y = 0; m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    const aura = new THREE.Mesh(new THREE.SphereGeometry(1.1, 24, 16), glowM('#b86bff', 0)); aura.position.set(0, 1.9, 0); c.add(aura);
    c.upd.push(() => { m.wrap.position.y = (m.wrap.userData.free ? m.wrap.position.y : .75 + Math.sin(c.t*1.4)*.08); if (!glass.visible) return; if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*1.6, .9, (Math.random() - .5)*1.6), v:V(0, 1.4, 0), n:1, life:1.6, c0:'#e6fff4', c1:'#8fffd0', s0:.06, s1:.02}); });
    const crack = () => { const pts = []; let x = (Math.random() - .5)*1.6, y = 1 + Math.random()*2.4; for (let k = 0; k < 5; k++){ pts.push(V(x, y, 1.27)); x += (Math.random() - .5)*.5; y += (Math.random() - .5)*.6; } cracks.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({color:'#ffffff'}))); };
    return {title:d.title, shots:[
      {d:2.4, from:V(0, 2.2, 9.5), to:V(0, 2.2, 6.5), look:V(0, 2.0, 0), tick:(dt, k) => { alarm.intensity = k > .55 ? 6 + Math.sin(c.t*14)*5 : 0; }},
      {d:1.8, from:V(.4, 2.5, 2.4), to:V(.2, 2.45, 2.0), look:V(0, 2.4, 0), tick:(dt, k, T) => { alarm.intensity = 6 + Math.sin(c.t*14)*5; if (T > .8 && !c.eyes){ c.eyes = 1; m.play(m.has('battleidle') ? 'battleidle' : 'idle'); aura.material.opacity = .35; c.fx.flash(V(0, 2.4, 1), '#c88bff', 9, .4); Sound && Sound.play('fx_psy'); } aura.material.opacity *= .98; }},
      {d:1.4, from:V(-2.2, 1.8, 4.2), to:V(-2.0, 1.9, 3.8), look:V(0, 2.2, 0), tick:(dt, k) => { alarm.intensity = 6 + Math.sin(c.t*14)*5; if (Math.random() < .16){ crack(); c.fx.shakeIt(.06, .15); Sound && Math.random() < .5 && Sound.play('hit_light', {vol:.6}); } }},
      {d:1.6, from:V(0, 1.6, 6.5), to:V(0, 1.4, 7.4), look:V(0, 1.8, 0), enter:() => { glass.visible = false; liquid.visible = false; cracks.visible = false; Sound && Sound.play('fx_ko'); c.fx.shakeIt(.35, .5); c.fx.flash(V(0, 2, 1.5), '#ffffff', 14, .3);
          c.fx.debris(V(0, 2.2, 0), {n:40, geo:new THREE.TetrahedronGeometry(.12), mat:new THREE.MeshPhongMaterial({color:'#cff4ff', transparent:true, opacity:.7, shininess:120}), speed:6, lift:3, grav:9, life:1.4, scale:1.4});
          c.fx.emit({at:V(0, 1.2, 0), n:90, spread:3, v:V(0, 2, 0), life:1, grav:7, c0:'#c8fff0', c1:'#38e8a0', s0:.16, s1:.05}); m.wrap.userData.free = true; },
        tick:(dt, k) => { alarm.intensity = 6 + Math.sin(c.t*14)*5; m.wrap.position.y = .75 - .6*Math.min(1, k*1.6); }},
      {d:2.8, from:V(1.6, .5, 3.6), to:V(1.2, .6, 3.0), look:V(0, 1.9, 0), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_psy', {rate:.7}); c.fx.ring(V(0, .2, 0), '#b86bff', {face:'up', r1:5, dur:.6}); },
        tick:() => { alarm.intensity = 6 + Math.sin(c.t*14)*5; if (Math.random() < .6) c.fx.emit({at:V((Math.random() - .5)*1.4, .3 + Math.random()*2.4, (Math.random() - .5)*1.4), v:V(0, 1, 0), n:1, life:.8, c0:'#ffffff', c1:'#b86bff', s0:.14, s1:.02, glow:true}); }}
    ]};
  },

  /* 칠색조: 노을 진 방울탑 위에 무지개가 걸리고, 날아와 내려앉는다 */
  async hooh(c, d, Sound){
    c.sc.fog = new THREE.Fog('#f2a07a', 30, 120); c.sky('#ffb07a', '#ffe2b0'); c.light('#ffe0c0', '#6a4a3a', 1.0, '#ffd09a', 1.8, V(-8, 6, -10));
    c.ground('#8a7a5a', 120);
    // 방울탑 꼭대기 몇 층
    let w = 3.2, y = 0; const wall = toon('#e7c56a'), roof = toon('#b0402f');
    for (let f = 0; f < 4; f++){ const b = new THREE.Mesh(new THREE.BoxGeometry(w, 1.2, w), wall); b.position.set(0, y + .6, 0); b.castShadow = true; c.add(b);
      const e = new THREE.Mesh(new THREE.CylinderGeometry(w*.45, w*1.0, .4, 4), roof); e.rotation.y = Math.PI/4; e.position.set(0, y + 1.35, 0); e.castShadow = true; c.add(e); y += 1.55; w *= .86; }
    const topY = y; c.cyl(.05, .08, 1.6, '#d9b23a', 0, topY + .8, 0);
    // 무지개
    const rb = new THREE.Mesh(new THREE.TorusGeometry(26, 1.6, 8, 64, Math.PI), new THREE.MeshBasicMaterial({map:canvasTex(8, 64, (g, w, h) => { ['#ff4a4a', '#ff9d3a', '#ffe04a', '#5fd35a', '#4aa8ff', '#6a5aff', '#b05aff'].forEach((col, k) => { g.fillStyle = col; g.fillRect(0, k*h/7, w, h/7); }); }), transparent:true, opacity:0, depthWrite:false, fog:false}));
    rb.position.set(0, -4, -45); c.add(rb);
    const m = await c.mon(d.mon, 3.0); m.wrap.visible = false;
    const path = new THREE.CatmullRomCurve3([V(-30, 22, -40), V(-12, 16, -20), V(8, 11, -8), V(5, topY + 4, 4), V(0, topY + .9, 0)]);
    return {title:d.title, shots:[
      {d:2.4, from:V(4, 1.5, 12), to:V(3, 4, 10), look:V(0, 3, 0), lookTo:V(0, topY, 0)},
      {d:2.6, from:V(-2, topY - 1, 10), to:V(-3, topY, 12), look:V(0, topY + 4, -20), enter:() => { m.wrap.visible = true; m.play('walk'); Sound && Sound.play('sparkle'); },
        tick:(dt, k) => { rb.material.opacity = Math.min(.75, k*1.2); const p = path.getPointAt(Math.min(.8, k*.8)); m.wrap.position.copy(p); m.faceTo(path.getPointAt(Math.min(1, k*.8 + .02))); if (Math.random() < .7) c.fx.emit({at:p.clone(), n:1, life:1, c0:'#ffe680', c1:'#ff6a2a', s0:.3, s1:.05, glow:true}); }},
      {d:3.0, from:V(5.2, topY + 1.6, 8), to:V(4.2, topY + 1.8, 6.6), look:V(0, topY + 2.2, 0), enter:() => { m.wrap.position.set(0, topY + .9, 0); m.wrap.rotation.y = .3; m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_fire'); c.fx.ring(V(0, topY + 1, 0), '#ffb03a', {face:'up', r1:6, dur:.7}); },
        tick:() => { rb.material.opacity = .75; if (Math.random() < .9) c.fx.emit({at:V((Math.random() - .5)*3, topY + 1 + Math.random()*2.5, (Math.random() - .5)*2), v:V(0, 1.6, 0), n:1, life:.9, c0:'#fff2a0', c1:'#ff4a12', s0:.2, s1:.03, glow:true}); }}
    ]};
  },

  /* 떠도는 전설: 산 동굴에서 기어 나와 벼랑 끝에서 울부짖는다(번개·불기둥) — 새 포켓몬은 먹구름을 뚫고 나온다 */
  async beast(c, d, Sound){
    const fire = d.style === 'fire', ice = d.style === 'ice', bird = d.bird;
    c.sc.fog = new THREE.Fog(fire ? '#2a0e08' : ice ? '#8fa8c0' : '#0c1020', 12, 60); c.sky(fire ? '#3a120a' : ice ? '#a8c0d8' : '#141a34', fire ? '#140604' : ice ? '#e6f0f8' : '#04060e');
    const L = c.light(fire ? '#ffb08a' : '#a8b8ff', '#2a2638', 1.15, fire ? '#ff8a4a' : '#c8d4ff', 1.3, V(-5, 9, 6));
    c.ground(fire ? '#3a2a24' : ice ? '#e8f0f4' : '#2a2e3a', 80);
    const flash = new THREE.PointLight(fire ? '#ff6a1a' : '#e8e0ff', 0, 60); flash.position.set(-4, 14, -10); c.add(flash);
    const m = await c.mon(d.mon, 2.6);
    if (!bird){
      // 바위산과 동굴 입구
      for (const [x, z, s, nm] of [[-3.5, -6, 5, 'rock_tallA'], [3.8, -6.5, 5.5, 'rock_tallE'], [0, -9, 7, 'rock_largeE'], [-6, -9, 6, 'rock_tallG'], [6.5, -9, 6, 'rock_largeA'], [-1.8, -5.5, 3.6, 'rock_largeC'], [2, -5.2, 3.2, 'rock_largeC']]) c.prop(nm, x, 0, z, s, x);
      const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.9, 32, 0, Math.PI), new THREE.MeshBasicMaterial({color:'#05040a'})); mouth.position.set(0, 0, -4.6); c.add(mouth);
      const eyes = [-1, 1].map(s => { const e = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({color:fire ? '#ffcf4a' : '#9ff0ff'})); e.position.set(s*.28, 1.05, -4.5); e.visible = false; c.add(e); return e; });
      m.wrap.position.set(0, 0, -6.5); m.wrap.rotation.y = 0; m.wrap.visible = false;
      // 벼랑 끝 바위
      c.prop('rock_largeA', 0, -.2, 1.6, 3.2, 0);
      return {title:d.title, shots:[
        {d:2.0, from:V(0, 3, 14), to:V(0, 2.6, 11), look:V(0, 2.2, -6), tick:(dt, k) => { flash.intensity *= .85; if (Math.random() < .03){ flash.intensity = 40; c.fx.bolt(V((Math.random() - .5)*10, 16, -14), V((Math.random() - .5)*6, 3, -12), fire ? '#ffb03a' : '#e8e0ff'); Sound && Sound.play(fire ? 'fx_fire' : 'fx_zap', {vol:.5}); } }},
        {d:1.5, from:V(0, 1.1, -1.6), to:V(0, 1.05, -2.2), look:V(0, 1.0, -4.6), tick:(dt, k, T) => { flash.intensity *= .85; eyes.forEach(e => e.visible = T > .6); }},
        {d:2.4, from:V(2.8, .9, 2.4), to:V(2.2, 1.1, 1.8), look:V(0, 1.2, -3), enter:() => { eyes.forEach(e => e.visible = false); m.wrap.visible = true; m.play('walk'); Sound && Sound.play('hit_heavy', {vol:.6}); },
          tick:(dt, k) => { flash.intensity *= .85; m.wrap.position.z = -6.5 + k*7.6; m.wrap.position.y = Math.max(0, (k - .7)*1.6); if (Math.random() < .3) c.fx.emit({at:m.wrap.position.clone().setY(.2), n:1, spread:.8, life:.8, smoke:true, c0:'#8a8078', c1:'#3a3430', s0:.4, s1:1, a:.5}); }},
        {d:2.8, from:V(2.6, 1.0, 7.2), to:V(2.0, 1.2, 6.2), look:V(0, 1.7, 1), enter:() => { m.wrap.position.set(0, .5, 1.2); m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play(fire ? 'fx_fire' : 'fx_zap'); c.fx.shakeIt(.25, .6);
            if (fire){ c.fx.emit({at:V(0, .6, -7), n:120, spread:3, v:V(0, 9, 0), life:1.6, grav:6, c0:'#fff2a0', c1:'#ff4a12', s0:.4, s1:.06, glow:true}); } else { flash.intensity = 60; c.fx.bolt(V(-2, 18, -8), V(-.5, 2, -3), ice ? '#ffffff' : '#fff36b', {width:2}); } },
          tick:() => { flash.intensity *= .9; if (ice && Math.random() < .9) c.fx.emit({at:V((Math.random() - .5)*12, 8, (Math.random() - .5)*8), v:V(-1.5, -3, 0), n:1, life:2, c0:'#ffffff', c1:'#dff4ff', s0:.08, s1:.06}); if (fire && Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*10, 0, -6 + (Math.random() - .5)*4), v:V(0, 2, 0), n:1, life:1.2, c0:'#ffcf4a', c1:'#ff3a0a', s0:.2, s1:.04, glow:true}); }}
      ]};
    }
    // 새: 먹구름을 뚫고 튀어나온다
    const clouds = new THREE.Group(); c.add(clouds);
    for (let k = 0; k < 40; k++){ const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), toon(ice ? '#e8eef6' : '#3a3e52', {transparent:true, opacity:.95})); p.position.set((Math.random() - .5)*24, 8 + Math.random()*3, -6 - Math.random()*10); p.scale.setScalar(1.8 + Math.random()*2.2); clouds.add(p); }
    m.wrap.position.set(0, 10, -12); m.wrap.visible = true;
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 2, 12), to:V(0, 3, 10), look:V(0, 9, -8), tick:() => { flash.intensity *= .85; clouds.rotation.y += .002; if (Math.random() < .05){ flash.intensity = 50; c.fx.bolt(V((Math.random() - .5)*12, 10, -10), V((Math.random() - .5)*8, 0, -8), ice ? '#ffffff' : '#fff36b'); Sound && Sound.play('fx_zap', {vol:.5}); } if (ice && Math.random() < .9) c.fx.emit({at:V((Math.random() - .5)*14, 9, (Math.random() - .5)*10), v:V(-2, -4, 0), n:1, life:2, c0:'#ffffff', c1:'#dff4ff', s0:.08, s1:.06}); }},
      {d:2.0, from:V(2, 5, 6), to:V(1, 5.5, 4), look:V(0, 7, -2), enter:() => { m.play('walk'); Sound && Sound.play('fx_wind'); },
        tick:(dt, k) => { flash.intensity *= .85; m.wrap.position.set(0, 10 - k*4, -12 + k*12); m.wrap.rotation.y = 0; if (Math.random() < .6) c.fx.emit({at:m.wrap.position.clone(), n:1, life:.8, c0:'#ffffff', c1:ice ? '#bfeaff' : '#fff36b', s0:.25, s1:.03, glow:true}); }},
      {d:2.8, from:V(2.2, 5.4, 4.6), to:V(1.8, 5.6, 3.8), look:V(0, 6.6, 0), enter:() => { m.wrap.position.set(0, 5.4, 0); m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play(ice ? 'fx_ice' : 'fx_zap'); flash.intensity = 60; c.fx.shakeIt(.2, .5); c.fx.ring(V(0, 6.2, 0), ice ? '#bfeaff' : '#fff36b', {r1:6, dur:.6}); },
        tick:() => { flash.intensity *= .9; if (Math.random() < .8) c.fx.emit({at:V((Math.random() - .5)*3, 5 + Math.random()*3, (Math.random() - .5)*2), n:1, life:.7, c0:'#ffffff', c1:ice ? '#bfeaff' : '#fff36b', s0:.18, s1:.02, glow:true}); }}
    ]};
  },

  /* 환상 포켓몬: 햇살 드는 숲 공터에서 방울(뮤) / 사당(세레비)에서 나타난다 */
  async myth(c, d, Sound){
    const cel = d.mon === 'celebi';
    c.sc.fog = new THREE.Fog('#cfe8c0', 14, 50); c.sky('#9fd8ff', '#e8f8e0'); c.light('#fff8e0', '#4a7a3a', 1.1, '#fff2c0', 1.8, V(-3, 10, 2));
    c.ground('#6fbf5a', 60);
    for (let k = 0; k < 26; k++){ const a = k/26*Math.PI*2 + Math.random()*.2, r = 7 + Math.random()*6; c.prop(['tree_oak', 'tree_detailed', 'tree_fat', 'tree_default'][k % 4], Math.cos(a)*r, 0, Math.sin(a)*r - 2, 2.6 + Math.random(), a); }
    for (let k = 0; k < 30; k++){ const a = Math.random()*Math.PI*2, r = 1.5 + Math.random()*5; c.prop(['flower_redA', 'flower_yellowA', 'flower_purpleA', 'grass_large'][k % 4], Math.cos(a)*r, 0, Math.sin(a)*r, 1.5, a); }
    // 빛줄기
    for (let k = 0; k < 4; k++){ const ray = new THREE.Mesh(new THREE.CylinderGeometry(.4, 1.6, 14, 16, 1, true), glowM('#fff6c8', .12)); ray.position.set(-2 + k*1.4, 6, -1 + k*.5); ray.rotation.z = .35; c.add(ray); }
    const m = await c.mon(d.mon, 1.4);
    let shrine = null, bubble = null;
    if (cel){ shrine = new THREE.Group(); const w = toon('#8a5a32'); const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, .9, 1), w); base.position.y = .45; shrine.add(base); const rf = new THREE.Mesh(new THREE.ConeGeometry(1.1, .6, 4), toon('#5a3b22')); rf.rotation.y = Math.PI/4; rf.position.y = 1.2; shrine.add(rf); shrine.position.set(0, 0, -2.2); shrine.scale.setScalar(.75); c.add(shrine);
      m.wrap.position.set(0, .6, -2.2); m.wrap.scale.setScalar(.01); }
    else { bubble = new THREE.Mesh(new THREE.SphereGeometry(.95, 32, 20), new THREE.MeshPhongMaterial({color:'#ffd6f0', transparent:true, opacity:.28, shininess:140, specular:'#ffffff'})); c.add(bubble); m.wrap.position.set(-4, 2.4, -3); }
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 1.4, 8), to:V(0, 1.6, 6), look:V(0, 1.4, -1), tick:(dt, k) => { if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*8, Math.random()*4, (Math.random() - .5)*6), v:V(0, .3, 0), n:1, life:2, c0:'#ffffff', c1:'#fff6a0', s0:.08, s1:.02, glow:true});
          if (bubble){ m.wrap.position.set(-4 + k*4, 2.4 + Math.sin(k*6)*.3, -3 + k*3); bubble.position.copy(m.wrap.position).add(V(0, .6, 0)); } else if (k > .5 && Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*1.4, .3, -1.4 + (Math.random() - .5)), v:V(0, 2, 0), n:1, life:1, c0:'#e0ffd0', c1:'#5fd35a', s0:.12, s1:.03, glow:true}); }},
      {d:2.0, from:V(1.2, 1.6, 3.2), to:V(.8, 1.7, 2.6), look:V(0, 1.4, 0), enter:() => { if (bubble){ bubble.visible = false; c.fx.emit({at:m.wrap.position.clone().add(V(0, .6, 0)), n:40, spread:1.6, life:.6, c0:'#ffffff', c1:'#ffd6f0', s0:.15, s1:.02, glow:true}); Sound && Sound.play('fx_ballopen'); m.wrap.position.set(0, 1, 0); }
          else { c.fx.flash(V(0, 1.2, -1), '#c8ffb0', 9, .4); Sound && Sound.play('sparkle'); } },
        tick:(dt, k) => { if (cel){ m.wrap.scale.setScalar(Math.min(1, k*2)); m.wrap.position.set(Math.sin(k*8)*.4, .6 + k*.8, -2.2 + k*2.6); if (Math.random() < .8) c.fx.emit({at:m.wrap.position.clone(), n:1, life:1, c0:'#e0ffd0', c1:'#5fd35a', s0:.14, s1:.03, glow:true}); }
          else { m.wrap.rotation.x = k*Math.PI*2; m.wrap.position.y = 1 + Math.sin(k*Math.PI)*.6; } }},
      {d:2.6, from:V(1.8, 1.5, 4.6), to:V(1.3, 1.6, 3.9), look:V(0, 1.4, 0), enter:() => { m.wrap.rotation.x = 0; m.wrap.scale.setScalar(1); m.wrap.position.set(0, cel ? 1.4 : 1.1, .4); m.wrap.rotation.y = 0; m.play('glad', true); Sound && Sound.play('sparkle'); },
        tick:() => { m.wrap.position.y = (cel ? 1.4 : 1.1) + Math.sin(c.t*2.5)*.12; if (Math.random() < .7) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*1.6, Math.random()*1.4, (Math.random() - .5))), n:1, life:.9, c0:'#ffffff', c1:cel ? '#9fff9f' : '#ff9ad5', s0:.12, s1:.02, glow:true}); }}
    ]};
  },

  /* 로켓단: 아지트에서 보스가 페르시온을 쓰다듬다가 돌아서 손짓하자 단원들이 뛰쳐나간다 */
  async rocket(c, d, Sound){
    c.sc.fog = new THREE.Fog('#0a0808', 10, 30); c.sky('#0a0808', '#000000'); c.light('#ffb0a0', '#100808', .55, '#ffd8c0', 1.1, V(3, 6, 6));
    const lamp = new THREE.SpotLight('#ffe2b0', 40, 16, .5, .6); lamp.position.set(0, 6, 2); lamp.target.position.set(0, 0, -1); c.add(lamp); c.add(lamp.target);
    const fl = c.ground('#2a1a1a', 30);
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(4, 14), lamb({color:'#8a1a1a'})); carpet.rotation.x = -Math.PI/2; carpet.position.set(0, .01, 2); c.add(carpet);
    const wall = c.box(16, 7, .4, '#241818', 0, 3.5, -4);
    const R = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({map:canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#d61f1f'; g.font = 'bold 230px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', w/2, h/2 + 10); }), transparent:true}));
    R.position.set(0, 4.2, -3.78); c.add(R);
    for (const x of [-5, 5]){ c.cyl(.35, .4, 7, '#3a2a2a', x, 3.5, -3.2); c.prop('t_banner-red', x*.62, 0, -3.5, 2.6, 0); }
    // 의자와 보스, 페르시온
    const chair = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, .3, 1.1), toon('#5a1414')); seat.position.y = .75; chair.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.9, .25), toon('#5a1414')); back.position.set(0, 1.6, -.5); chair.add(back);
    for (const x of [-.55, .55]) for (const z of [-.45, .45]){ const lg = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .75, 8), toon('#2a2020')); lg.position.set(x, .37, z); chair.add(lg); }
    chair.position.set(0, 0, -1.2); chair.rotation.y = Math.PI; c.add(chair); // 처음엔 등을 보임
    const boss = await c.doll(d.skin || 'skins/boss.png', 1.9); chair.add(boss.root); boss.root.position.set(0, .35, -.05); boss.play('stroke');
    const per = await c.mon('persian', 1.1); per.wrap.position.set(-1.1, 0, -1.4); per.wrap.rotation.y = .8; per.play('idle');
    const grunts = [];
    for (const x of [-1.5, 1.5]){ const g = await c.doll('skins/rocket.png', 1.75); g.root.position.set(x, 0, -.6); g.root.visible = false; grunts.push(g); }
    return {title:d.title, shots:[
      {d:2.4, from:V(-2.6, 2.2, 5.5), to:V(-1.6, 1.9, 3.8), look:V(-.4, 1.2, -1.2)},
      {d:1.8, from:V(-2.9, 1.35, 1.2), to:V(-2.6, 1.3, .8), look:V(-.8, .85, -1.3), enter:() => { per.play('glad', true); Sound && Sound.play('select', {rate:.6}); }},
      {d:1.8, from:V(0, 1.9, 2.4), to:V(0, 1.85, 1.6), look:V(0, 1.75, -1.2), enter:() => { boss.play('sit'); },
        tick:(dt, k) => { chair.rotation.y = Math.PI*(1 - ease(Math.min(1, k*1.4))); }},
      {d:2.8, from:V(0, 1.2, 5.2), to:V(0, 1.3, 6.2), look:V(0, 1.4, -1), enter:() => { chair.rotation.y = 0; boss.play('point'); Sound && Sound.play('fx_ko'); grunts.forEach(g => { g.root.visible = true; g.play('walk'); }); },
        tick:(dt, k) => { grunts.forEach((g, i) => { const s = i ? 1 : -1; g.root.position.set(s*(1.5 + k*1.6), 0, -.6 + k*5.2); g.root.rotation.y = Math.atan2(s*1.6, 5.2); }); if (Math.random() < .3) c.fx.emit({at:V((Math.random() - .5)*3, .2, -1 + k*8), n:1, life:.8, smoke:true, c0:'#5a5560', c1:'#1a1820', s0:.4, s1:1, a:.4}); }}
    ]};
  },

  /* 뮤의 변신 장난: 두 포켓몬 사이에서 뮤가 빛나면 방울에 갇혀 자리가 휙 바뀐다 */
  async prank(c, d, Sound){
    c.sky('#ffc8ea', '#fff0fa'); c.light('#ffffff', '#c890b0', 1.1, '#fff0f8', 1.6, V(3, 8, 6)); c.ground('#f0c8e0', 40);
    const stage = new THREE.Mesh(new THREE.CylinderGeometry(4, 4.3, .3, 48), toon('#ffffff')); stage.position.y = .15; c.add(stage);
    const A = await c.mon(d.monA, 1.4), B = await c.mon(d.monB, 1.4), M = await c.mon('mew', 1.0);
    A.wrap.position.set(-1.8, .3, 0); B.wrap.position.set(1.8, .3, 0); A.wrap.rotation.y = Math.PI/2; B.wrap.rotation.y = -Math.PI/2; M.wrap.position.set(0, 1.6, .4);
    const bub = [A, B].map(a => { const b = new THREE.Mesh(new THREE.SphereGeometry(1.0, 24, 16), new THREE.MeshPhongMaterial({color:'#ffd6f0', transparent:true, opacity:0, shininess:140})); c.add(b); return b; });
    return {title:d.title, shots:[
      {d:1.8, from:V(0, 1.6, 6.5), to:V(0, 1.7, 5.5), look:V(0, 1, 0), tick:() => { M.wrap.position.y = 1.6 + Math.sin(c.t*3)*.15; }},
      {d:1.4, from:V(.5, 1.8, 2.2), to:V(.4, 1.8, 1.9), look:V(0, 1.6, .4), enter:() => { M.play('glad', true); Sound && Sound.play('sparkle'); c.fx.flash(V(0, 1.6, 1), '#ff9ad5', 9, .4); }},
      {d:2.0, from:V(0, 1.8, 6), to:V(0, 2.2, 6.4), look:V(0, 1, 0), enter:() => { Sound && Sound.play('fx_psy'); },
        tick:(dt, k) => { bub.forEach((b, i) => { b.material.opacity = Math.min(.45, k*2); b.position.copy((i ? B : A).wrap.position).add(V(0, .6, 0)); });
          const u = Math.max(0, (k - .3)/.7), e = ease(u); A.wrap.position.set(-1.8 + 3.6*e, .3 + Math.sin(e*Math.PI)*1.4, Math.sin(e*Math.PI)*1.2); B.wrap.position.set(1.8 - 3.6*e, .3 + Math.sin(e*Math.PI)*1.4, -Math.sin(e*Math.PI)*1.2);
          M.wrap.rotation.x = k*Math.PI*4; if (Math.random() < .7) c.fx.emit({at:V((Math.random() - .5)*4, .5 + Math.random()*2, (Math.random() - .5)*2), n:1, life:.8, c0:'#ffffff', c1:'#ff9ad5', s0:.14, s1:.02, glow:true}); }},
      {d:2.4, from:V(-.6, 1.4, 4.6), to:V(-.4, 1.5, 4.0), look:V(0, 1.2, 0), enter:() => { M.wrap.rotation.x = 0; bub.forEach(b => b.visible = false); c.fx.emit({at:V(0, 1, 0), n:60, spread:4, life:.6, c0:'#ffffff', c1:'#ffd6f0', s0:.15, s1:.02, glow:true}); Sound && Sound.play('fx_ballopen'); A.play('damage', true); B.play('damage', true); M.play('glad', true); },
        tick:() => { M.wrap.position.y = 1.6 + Math.sin(c.t*3)*.15; }}
    ]};
  },

  /* 세레비의 시간 여행: 하늘에 큰 시계가 나타나 바늘이 거꾸로 돈다 */
  async timetravel(c, d, Sound){
    c.sc.fog = new THREE.Fog('#bfe8c0', 14, 60); c.sky('#7fd8b0', '#e6fff0'); c.light('#f0fff0', '#3a7a4a', 1.1, '#e8ffe0', 1.6, V(-3, 9, 4)); c.ground('#5fae58', 60);
    for (let k = 0; k < 22; k++){ const a = k/22*Math.PI*2, r = 7 + Math.random()*5; c.prop(['tree_oak', 'tree_detailed', 'tree_fat'][k % 3], Math.cos(a)*r, 0, Math.sin(a)*r - 3, 2.8 + Math.random(), a); }
    const M = await c.mon('celebi', 1.3); M.wrap.position.set(0, 1.4, 0);
    const face = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.MeshBasicMaterial({map:canvasTex(512, 512, (g, w) => { g.fillStyle = 'rgba(240,255,240,.85)'; g.beginPath(); g.arc(w/2, w/2, w/2 - 6, 0, 7); g.fill(); g.strokeStyle = '#2f8a4a'; g.lineWidth = 12; g.stroke();
      g.fillStyle = '#2f8a4a'; g.font = '44px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let n = 1; n <= 12; n++){ const a = n/12*Math.PI*2 - Math.PI/2; g.fillText(n, w/2 + Math.cos(a)*200, w/2 + Math.sin(a)*200); } }), transparent:true, opacity:0, depthWrite:false}));
    face.position.set(0, 6.5, -6); c.add(face);
    const hand = (len, wd, col) => { const h = new THREE.Mesh(new THREE.PlaneGeometry(wd, len), new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0})); h.geometry.translate(0, len/2, 0); h.position.set(0, 6.5, -5.95); c.add(h); return h; };
    const hm = hand(2.4, .22, '#1f5a2f'), hh = hand(1.6, .3, '#1f5a2f');
    return {title:d.title, shots:[
      {d:1.6, from:V(1, 1.6, 3.2), to:V(.8, 1.6, 2.8), look:V(0, 1.5, 0), enter:() => { M.play('glad', true); Sound && Sound.play('sparkle'); }, tick:() => { M.wrap.position.y = 1.4 + Math.sin(c.t*2.5)*.12; }},
      {d:2.8, from:V(0, 2, 8), to:V(0, 3, 9), look:V(0, 5, -6), enter:() => { Sound && Sound.play('fx_psy', {rate:.6}); },
        tick:(dt, k) => { [face, hm, hh].forEach(o => o.material.opacity = Math.min(.95, k*2)); hm.rotation.z += dt*(6 + k*14); hh.rotation.z += dt*(1 + k*3); M.wrap.rotation.y += dt*8;
          if (Math.random() < .5) c.fx.ring(V(0, 6.5, -5.9), '#9fff9f', {r0:.5, r1:5, dur:.6}); if (Math.random() < .8) c.fx.emit({at:V((Math.random() - .5)*8, Math.random()*6, (Math.random() - .5)*4), v:V(0, .6, 0), n:1, life:1, c0:'#ffffff', c1:'#5fd35a', s0:.12, s1:.02, glow:true}); }},
      {d:2.2, from:V(.8, 1.5, 3.4), to:V(.6, 1.6, 2.9), look:V(0, 1.5, 0), enter:() => { M.wrap.rotation.y = 0; M.play('glad', true); c.fx.flash(V(0, 2, 1), '#c8ffb0', 10, .4); },
        tick:() => { M.wrap.position.y = 1.4 + Math.sin(c.t*2.5)*.12; hm.rotation.z += .2; }}
    ]};
  },

  /* 로켓단 자루를 되찾음: 자루를 열자 코인이 솟구치고, 숨어 보던 단원이 허둥지둥 도망 */
  async loot(c, d, Sound){
    c.sky('#9fd8ff', '#f0fbff'); c.light('#ffffff', '#6a8a5a', 1.1, '#fff4e0', 1.8, V(4, 9, 6)); c.ground('#8ccf5c', 40);
    for (const [x, z, n] of [[-4, -3, 'tree_oak'], [4.5, -4, 'tree_fat'], [2.6, -1.6, 'rock_largeA']]) c.prop(n, x, 0, z, 2.6, x);
    const P = await c.mon(d.mon, 1.3); P.wrap.position.set(-.8, 0, .4); P.wrap.rotation.y = .9;
    const sack = new THREE.Group(); const sb = new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 12), toon('#8a6a4a')); sb.position.y = .42; sack.add(sb); sack.position.set(.4, 0, .4); c.add(sack);
    const R = new THREE.Mesh(new THREE.PlaneGeometry(.4, .4), new THREE.MeshBasicMaterial({map:canvasTex(64, 64, (g) => { g.fillStyle = '#d61f1f'; g.font = 'bold 56px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R', 32, 34); }), transparent:true})); R.position.set(.4, .45, .83); c.add(R);
    const grunt = await c.doll('skins/rocket.png', 1.7); grunt.root.position.set(2.4, 0, -2.2); grunt.root.rotation.y = -.6;
    return {title:d.title, shots:[
      {d:1.6, from:V(0, 1.4, 4.2), to:V(0, 1.3, 3.6), look:V(0, .6, .2)},
      {d:2.0, from:V(.2, 1.2, 2.6), to:V(.1, 1.6, 3.2), look:V(.4, .8, .4), enter:() => { sack.visible = false; R.visible = false; P.play('glad', true); Sound && Sound.play('coins'); c.fx.emit({at:V(.4, .5, .4), n:90, spread:1.2, v:V(0, 6, 0), life:1.4, grav:8, c0:'#fff3a0', c1:'#ffb300', s0:.2, s1:.16}); }},
      {d:2.4, from:V(1.2, 1.3, 2.6), to:V(1.0, 1.3, 2.2), look:V(2.6, 1.0, -2.6), enter:() => { grunt.play('sad'); }, tick:(dt, k) => { if (k > .45){ grunt.play('walk'); grunt.root.rotation.y = Math.PI*.8; grunt.root.position.x += dt*3; grunt.root.position.z -= dt*3; } }}
    ]};
  },

  /* 그란돈: 갈라진 땅 아래 마그마가 끓고, 용암을 가르며 솟아올라 햇살을 부른다 */
  async groudon(c, d, Sound){
    c.sc.fog = new THREE.Fog('#2a0a04', 10, 50); c.sky('#5a1608', '#1a0402'); const L = c.light('#ffb080', '#200804', .8, '#ff9a5a', 1.2, V(-4, 10, 6));
    const lavaT = canvasTex(256, 256, (g, w) => { g.fillStyle = '#ff5a10'; g.fillRect(0, 0, w, w); for (let k = 0; k < 300; k++){ g.fillStyle = `rgba(${200 + Math.random()*55|0},${Math.random()*120|0},0,.6)`; g.beginPath(); g.arc(Math.random()*w, Math.random()*w, 4 + Math.random()*18, 0, 7); g.fill(); } }); lavaT.wrapS = lavaT.wrapT = THREE.RepeatWrapping; lavaT.repeat.set(6, 6);
    const lava = new THREE.Mesh(new THREE.CircleGeometry(60, 48), new THREE.MeshBasicMaterial({map:lavaT})); lava.rotation.x = -Math.PI/2; lava.position.y = -.2; c.add(lava);
    for (let k = 0; k < 18; k++){ const a = Math.PI + Math.random()*Math.PI, r = 7 + Math.random()*14; c.prop(['rock_largeA', 'rock_tallA', 'rock_largeE', 'rock_tallG'][k % 4], Math.cos(a)*r, -.3, Math.sin(a)*r - 4, 3 + Math.random()*3, a).traverse(o => { if (o.isMesh) o.material = toon('#3a2a24'); }); }
    const heat = new THREE.PointLight('#ff6a1a', 30, 30); heat.position.set(0, 2, 0); c.add(heat);
    const m = await c.mon(d.mon, 3.6); m.wrap.position.set(0, -4.5, -1); m.wrap.rotation.y = 0;
    const bubbles = () => { if (Math.random() < .6) c.fx.emit({at:V((Math.random() - .5)*12, -.1, -3 + (Math.random() - .5)*8), v:V(0, 2.5, 0), n:1, life:.8, grav:5, c0:'#fff2a0', c1:'#ff4a12', s0:.25, s1:.06, glow:true}); };
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 3, 13), to:V(0, 2.4, 10), look:V(0, 0, -2), tick:(dt) => { lavaT.offset.x += dt*.03; bubbles(); heat.intensity = 30 + Math.sin(c.t*4)*8; }},
      {d:1.6, from:V(2, 1, 4), to:V(1.6, .9, 3.4), look:V(0, 0, -1), enter:() => { Sound && Sound.play('hit_heavy'); }, tick:() => { lavaT.offset.x += .002; bubbles(); bubbles(); c.fx.shakeIt(.08, .2); }},
      {d:2.4, from:V(0, 1.2, 9), to:V(0, 1.8, 10.5), look:V(0, 2.2, -1), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_fire'); c.fx.shakeIt(.4, .8); },
        tick:(dt, k) => { lavaT.offset.x += .002; m.wrap.position.y = -4.5 + 4.5*ease(Math.min(1, k*1.3)); for (let n = 0; n < 3; n++) c.fx.emit({at:V((Math.random() - .5)*4, 0, -1 + (Math.random() - .5)*3), v:V((Math.random() - .5)*3, 6 + Math.random()*4, (Math.random() - .5)*3), n:1, life:1.1, grav:9, c0:'#fff2a0', c1:'#ff3a0a', s0:.3, s1:.08, glow:true}); }},
      {d:2.8, from:V(3, .6, 7.5), to:V(2.2, .8, 6.6), look:V(0, 3, -1), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); c.fx.flash(V(0, 8, 0), '#fff6c0', 30, .6); Sound && Sound.play('fx_boom'); L.h.intensity = 2.2; L.d.intensity = 3; },
        tick:() => { bubbles(); L.h.intensity += (1.3 - L.h.intensity)*.02; if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*10, 6, (Math.random() - .5)*6), v:V(0, -2, 0), n:1, life:1.2, c0:'#fff6c0', c1:'#ffb03a', s0:.12, s1:.02, glow:true}); }}
    ]};
  },

  /* 가이오가: 폭풍 치는 밤바다 밑에서 붉은 문양이 빛나고, 바다를 가르며 떠오른다 */
  async kyogre(c, d, Sound){
    c.sc.fog = new THREE.Fog('#1c2e52', 12, 70); c.sky('#2a4478', '#0c1830'); const L = c.light('#a8c4ff', '#16244a', 1.3, '#c8dcff', 1.2, V(-4, 10, 6));
    const flash = new THREE.PointLight('#e8e0ff', 0, 80); flash.position.set(-6, 16, -14); c.add(flash);
    const seaG = new THREE.PlaneGeometry(120, 120, 80, 80); seaG.rotateX(-Math.PI/2); const sea = new THREE.Mesh(seaG, new THREE.MeshPhongMaterial({color:'#1d5a96', shininess:90, specular:'#bfdcff', transparent:true, opacity:.9})); c.add(sea);
    const sp = seaG.attributes.position, s0 = Float32Array.from(sp.array);
    c.upd.push((dt, t) => { for (let k = 0; k < sp.count; k++){ const x = s0[k*3], z = s0[k*3 + 2]; sp.setY(k, Math.sin(x*.3 + t*1.6)*.35 + Math.cos(z*.25 + t*1.2)*.35); } sp.needsUpdate = true; });
    const markT = canvasTex(256, 256, (g, w) => { g.strokeStyle = '#ff4a6a'; g.lineCap = 'round'; g.shadowColor = '#ff2a4a'; g.shadowBlur = 16; g.lineWidth = 14;
      g.beginPath(); g.moveTo(40, 128); g.bezierCurveTo(70, 60, 186, 60, 216, 128); g.stroke(); g.beginPath(); g.moveTo(60, 160); g.bezierCurveTo(100, 210, 156, 210, 196, 160); g.stroke();
      g.lineWidth = 10; for (const sx of [-1, 1]){ g.beginPath(); g.moveTo(128 + sx*30, 110); g.lineTo(128 + sx*70, 100); g.lineTo(128 + sx*95, 140); g.stroke(); } g.beginPath(); g.arc(128, 128, 18, 0, 7); g.stroke(); });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({map:markT, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, depthTest:false})); glow.rotation.x = -Math.PI/2; glow.position.set(0, -.2, -1); glow.renderOrder = 5; c.add(glow);
    const m = await c.mon(d.mon, 3.4); m.wrap.position.set(0, -5, -1);
    const rain = () => { for (let n = 0; n < 5; n++) c.fx.emit({at:V((Math.random() - .5)*14, 8, (Math.random() - .5)*10), v:V(-1, -16, 0), n:1, life:.6, c0:'#e6f4ff', c1:'#8fc4ff', s0:.06, s1:.06}); };
    const storm = () => { flash.intensity *= .85; if (Math.random() < .03){ flash.intensity = 60; c.fx.bolt(V((Math.random() - .5)*16, 18, -16), V((Math.random() - .5)*10, 0, -14), '#e8e0ff'); Sound && Sound.play('fx_zap', {vol:.4}); } };
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 3, 14), to:V(0, 2.5, 11), look:V(0, 1, -4), tick:() => { rain(); storm(); }},
      {d:1.8, from:V(0, 5, 4), to:V(0, 4.4, 3.2), look:V(0, 0, -1), tick:(dt, k) => { rain(); storm(); glow.material.opacity = Math.min(.8, k); glow.scale.setScalar(1 + Math.sin(c.t*6)*.06); }},
      {d:2.4, from:V(0, 1.4, 9), to:V(0, 2, 11), look:V(0, 2, -1), enter:() => { Sound && Sound.play('fx_water'); c.fx.shakeIt(.35, .7); glow.visible = false; m.play(m.has('roar') ? 'roar' : 'glad', true); },
        tick:(dt, k) => { rain(); storm(); m.wrap.position.y = -5 + 5.4*ease(Math.min(1, k*1.3)); for (let n = 0; n < 4; n++) c.fx.emit({at:V((Math.random() - .5)*5, .2, -1 + (Math.random() - .5)*3), v:V((Math.random() - .5)*4, 5 + Math.random()*5, (Math.random() - .5)*4), n:1, life:1, grav:9, c0:'#ffffff', c1:'#8fc4ff', s0:.3, s1:.1}); }},
      {d:2.8, from:V(3.2, .8, 7), to:V(2.4, 1, 6), look:V(0, 2.4, -1), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); flash.intensity = 80; Sound && Sound.play('fx_boom'); },
        tick:() => { rain(); rain(); storm(); }}
    ]};
  },

  /* 레쿠쟈: 구름 위 하늘기둥 꼭대기에 똬리를 틀고 있다가 깨어나 포효하고 급강하 */
  async rayquaza(c, d, Sound){
    c.sc.fog = new THREE.Fog('#bfe0ff', 20, 90); c.sky('#2a6ad8', '#d8f0ff'); c.light('#ffffff', '#6a8ab8', 1.1, '#fff4e0', 1.8, V(4, 12, 6));
    const clouds = new THREE.Group(); c.add(clouds);
    for (let k = 0; k < 60; k++){ const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), toon('#ffffff')); const a = Math.random()*Math.PI*2, r = 4 + Math.random()*30; p.position.set(Math.cos(a)*r, -7.5 + Math.random()*1.2, Math.sin(a)*r); p.scale.setScalar(2.2 + Math.random()*2.5); clouds.add(p); }
    const stone = toon('#a89a86'), dark = toon('#7a6e60');
    for (let k = 0; k < 6; k++){ const t = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 2, 12), k % 2 ? stone : dark); t.position.y = -2 - k*2; t.castShadow = true; c.add(t); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.4, .4, 12), stone); top.position.y = -.9; c.add(top);
    for (let k = 0; k < 8; k++){ const b = new THREE.Mesh(new THREE.BoxGeometry(.5, 1, .5), dark); const a = k/8*Math.PI*2; b.position.set(Math.cos(a)*3.3, -.3, Math.sin(a)*3.3); c.add(b); }
    const m = await c.mon(d.mon, 3.2); m.wrap.position.set(0, -.7, 0); m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    return {title:d.title, shots:[
      {d:2.4, from:V(10, -2.5, 12), to:V(7, 1.5, 9), look:V(0, -4, 0), lookTo:V(0, 0, 0), tick:() => { clouds.rotation.y += .0015; }},
      {d:1.8, from:V(2, .6, 3), to:V(1.6, .6, 2.6), look:V(0, .4, 0), tick:(dt, k, T) => { clouds.rotation.y += .0015; if (T > 1 && !c.woke){ c.woke = 1; m.play(m.has('battleidle') ? 'battleidle' : 'idle'); c.fx.flash(V(0, 1, 1), '#fff36b', 10, .4); Sound && Sound.play('fx_beam'); } }},
      {d:2.2, from:V(0, 1.2, 8), to:V(0, 1.8, 9), look:V(0, 1.6, 0), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_wind'); c.fx.shakeIt(.3, .6); c.fx.ring(V(0, 1, 0), '#8fff6a', {r1:8, dur:.7}); },
        tick:() => { clouds.rotation.y += .003; if (Math.random() < .8) c.fx.emit({at:V((Math.random() - .5)*4, Math.random()*4, (Math.random() - .5)*3), v:V(0, 2, 0), n:1, life:.8, c0:'#ffffff', c1:'#6aff8a', s0:.16, s1:.02, glow:true}); }},
      {d:2.6, from:V(1.5, 1.5, 7), to:V(1.2, 1.8, 6), look:V(0, 1.5, 2), enter:() => { m.play('walk'); Sound && Sound.play('fx_wind', {rate:.7}); },
        tick:(dt, k) => { m.wrap.position.set(0, -.7 + k*2, k*6); m.wrap.rotation.x = k*.3; if (Math.random() < .9) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*2, 1, -1)), n:1, life:.6, c0:'#ffffff', c1:'#6aff8a', s0:.2, s1:.02, glow:true}); }}
    ]};
  },

  /* 레지: 점자가 새겨진 고대 석실에서 점들이 하나씩 빛나고 벽이 열리며 걸어 나온다 */
  async regi(c, d, Sound){
    const col = {regirock:'#ffb03a', regice:'#9feaff', registeel:'#ff4a6a'}[d.mon] || '#ffb03a';
    c.sc.fog = new THREE.Fog('#0e0a08', 8, 30); c.sky('#1a1410', '#050302'); c.light('#d8c8a8', '#2a2018', 1, '#ffe8c0', 1, V(2, 8, 6)); for (const sx of [-1, 1]){ const t = new THREE.PointLight('#ff9a4a', 10, 9); t.position.set(sx*2.6, 3.2, -2.8); c.add(t); c.box(.18, .6, .18, '#3a2a1a', sx*2.6, 2.7, -3.5); }
    const fl = c.ground('#4a3e32', 30);
    const wall = c.box(14, 7, .6, '#5a4a3a', 0, 3.5, -4); const door = c.box(3.4, 4.2, .4, '#6a5a48', 0, 2.1, -3.6);
    const dots = [];
    for (let k = 0; k < 24; k++){ const dm = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), glowM(col, 0)); const row = Math.floor(k/8), cc = k % 8; dm.position.set(-1.75 + cc*.5, 5.9 - row*.5, -3.62); c.add(dm); dots.push(dm); }
    const eyesLight = new THREE.PointLight(col, 0, 10); eyesLight.position.set(0, 2.4, -2); c.add(eyesLight);
    const m = await c.mon(d.mon, 2.8); m.wrap.position.set(0, 0, -6); m.wrap.visible = false;
    return {title:d.title, shots:[
      {d:2.4, from:V(0, 2.4, 9), to:V(0, 2.4, 7), look:V(0, 3, -4), tick:(dt, k) => { dots.forEach((dm, i) => dm.material.opacity = k*24 > i ? .9 : 0); if (Math.random() < .2) Sound && Sound.play('tick', {vol:.3, rate:.6}); }},
      {d:2.0, from:V(-2, 1.6, 4.5), to:V(-1.6, 1.6, 4), look:V(0, 2, -3.6), enter:() => { Sound && Sound.play('hit_heavy'); c.fx.shakeIt(.25, 1.2); },
        tick:(dt, k) => { door.position.y = 2.1 - k*4.4; if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*3.4, .1, -3.4), v:V(0, 1, .6), n:1, life:1, smoke:true, c0:'#8a7a6a', c1:'#4a3e32', s0:.4, s1:1, a:.5}); }},
      {d:2.2, from:V(0, 1.4, 5), to:V(0, 1.5, 4.2), look:V(0, 1.6, -3), enter:() => { m.wrap.visible = true; m.play('walk'); eyesLight.intensity = 8; },
        tick:(dt, k) => { m.wrap.position.z = -4.6 + k*3.8; eyesLight.position.z = m.wrap.position.z + 1; if (k > .3 && Math.random() < .3){ c.fx.shakeIt(.12, .15); } }},
      {d:2.6, from:V(2, .6, 5), to:V(1.6, .8, 4.2), look:V(0, 2, -1), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play(d.mon === 'regice' ? 'fx_ice' : d.mon === 'registeel' ? 'fx_metal' : 'fx_rock'); c.fx.flash(V(0, 2, 0), col, 12, .4); },
        tick:() => { if (Math.random() < .7) c.fx.emit({at:V((Math.random() - .5)*3, Math.random()*3, -1 + (Math.random() - .5)*2), v:V(0, 1, 0), n:1, life:.9, c0:'#ffffff', c1:col, s0:.14, s1:.02, glow:true}); }}
    ]};
  },

  /* 라티아스·라티오스: 노을 진 바다 위를 낮게 날며 물보라를 일으킨다 */
  async lati(c, d, Sound){
    c.sc.fog = new THREE.Fog('#ffb88a', 20, 90); c.sky('#ff9a6a', '#ffe0b0'); c.light('#ffe8d0', '#6a4a5a', 1.1, '#ffc890', 1.6, V(-8, 6, -10));
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshPhongMaterial({color:'#3a6a9a', shininess:120, specular:'#ffd0a0'})); sea.rotation.x = -Math.PI/2; c.add(sea);
    const sun = new THREE.Mesh(new THREE.SphereGeometry(6, 24, 16), new THREE.MeshBasicMaterial({color:'#fff0c0', fog:false})); sun.position.set(-20, 6, -90); c.add(sun);
    const m = await c.mon(d.mon, 2.2); m.play('walk');
    const wake = () => { if (Math.random() < .9) c.fx.emit({at:m.wrap.position.clone().setY(.1), v:V((Math.random() - .5)*2, 2.5, 0), n:2, spread:.6, life:.7, grav:7, c0:'#ffffff', c1:'#a8d8ff', s0:.18, s1:.05}); };
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 2, 10), to:V(0, 2.2, 9), look:V(0, 1.5, -20), tick:(dt, k) => { m.wrap.position.set(-6 + k*3, 1.2, -40 + k*30); m.wrap.rotation.y = .1; wake(); }},
      {d:1.4, from:V(1.6, 1.2, 3), to:V(1.6, 1.2, 3), look:V(0, 1.2, 0), tick:(dt, k) => { m.wrap.position.set(-.6, 1.1, -8 + k*16); m.wrap.rotation.y = 0; wake(); }, enter:() => { Sound && Sound.play('fx_wind'); }},
      {d:2.0, from:V(5, 1.4, 0), to:V(5, 1.6, -8), look:V(0, 1.2, 0), lookTo:V(0, 1.2, -8), tick:(dt, k) => { m.wrap.position.set(0, 1.2 + Math.sin(k*6)*.2, -k*8); m.wrap.rotation.y = Math.PI; wake(); }},
      {d:2.6, from:V(1.4, 1.6, -5), to:V(1.1, 1.7, -5.8), look:V(0, 1.5, -9), enter:() => { m.wrap.position.set(0, 1.4, -9); m.wrap.rotation.y = 0; m.play('glad', true); Sound && Sound.play('sparkle'); },
        tick:() => { m.wrap.position.y = 1.4 + Math.sin(c.t*2.4)*.15; if (Math.random() < .5) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*2, Math.random(), (Math.random() - .5))), n:1, life:.8, c0:'#ffffff', c1:d.mon === 'latias' ? '#ff8ab0' : '#8ab0ff', s0:.12, s1:.02, glow:true}); }}
    ]};
  },

  /* 지라치: 천년혜성이 지나가는 밤, 바위 위 빛나는 고치에서 깨어난다 */
  async jirachi(c, d, Sound){
    c.sc.fog = new THREE.Fog('#0a1030', 15, 70); c.sky('#0a1440', '#1a2a5a'); c.light('#a8b8ff', '#1a2040', .8, '#d8e0ff', .9, V(-3, 10, 4));
    c.ground('#2a4a3a', 60);
    const starsG = new THREE.BufferGeometry(), pts = []; for (let k = 0; k < 500; k++){ const a = Math.random()*Math.PI*2, e = .1 + Math.random()*1.3; pts.push(Math.cos(a)*Math.cos(e)*150, Math.sin(e)*150, Math.sin(a)*Math.cos(e)*150); } starsG.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); c.add(new THREE.Points(starsG, new THREE.PointsMaterial({color:'#ffffff', size:1.5, sizeAttenuation:false, fog:false})));
    const comet = new THREE.Group(); const head = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 12), new THREE.MeshBasicMaterial({color:'#fff8d8', fog:false})); comet.add(head);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.2, 22, 16, 1, true), new THREE.MeshBasicMaterial({color:'#bfe0ff', transparent:true, opacity:.35, blending:THREE.AdditiveBlending, depthWrite:false, fog:false})); tail.rotation.z = Math.PI/2; tail.position.x = 11; comet.add(tail); comet.position.set(60, 40, -100); c.add(comet);
    c.prop('rock_largeA', 0, 0, 0, 2.6, 0).traverse(o => { if (o.isMesh) o.material = toon('#8a8f99'); });
    const cocoon = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 16), new THREE.MeshPhongMaterial({color:'#fff4b0', emissive:'#c8a020', emissiveIntensity:.4, transparent:true, opacity:.85, shininess:120})); cocoon.position.set(0, 1.6, 0); c.add(cocoon);
    const m = await c.mon(d.mon, 1.2); m.wrap.position.set(0, 1.2, 0); m.wrap.scale.setScalar(.01); m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    return {title:d.title, shots:[
      {d:2.6, from:V(0, 1.6, 9), to:V(0, 2.2, 8), look:V(0, 8, -20), tick:(dt, k) => { comet.position.set(60 - k*110, 40 - k*8, -100); }},
      {d:1.8, from:V(1.8, 2.2, 6), to:V(1.5, 2.1, 5.2), look:V(0, 1.4, 0), tick:(dt, k) => { cocoon.material.emissiveIntensity = .4 + k*1.2 + Math.sin(c.t*10)*.2; if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*1.2, 1.6 + (Math.random() - .5)*1.2, (Math.random() - .5)), n:1, life:.8, c0:'#ffffff', c1:'#ffe680', s0:.12, s1:.02, glow:true}); }},
      {d:2.8, from:V(1.6, 1.6, 4), to:V(1.2, 1.7, 3.3), look:V(0, 1.6, 0), enter:() => { cocoon.visible = false; c.fx.flash(V(0, 1.6, 1), '#fff6c0', 12, .5); c.fx.emit({at:V(0, 1.6, 0), n:60, spread:2.5, life:.8, c0:'#ffffff', c1:'#ffe680', s0:.16, s1:.02, glow:true}); Sound && Sound.play('sparkle'); m.wrap.scale.setScalar(1); m.play('glad', true); },
        tick:() => { m.wrap.position.y = 1.4 + Math.sin(c.t*2)*.12; if (Math.random() < .6) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*1.4, Math.random()*1.2, (Math.random() - .5))), n:1, life:.9, c0:'#ffffff', c1:'#ffe680', s0:.1, s1:.02, glow:true}); }}
    ]};
  },

  /* 지라치의 소원: 별비가 쏟아지고 내 포켓몬이 빛에 싸여 하늘로 떠올라 사라진다 */
  async wish(c, d, Sound){
    c.sc.fog = new THREE.Fog('#0a1030', 15, 70); c.sky('#0a1440', '#2a3a7a'); c.light('#c8d0ff', '#1a2040', 1, '#e8ecff', 1, V(-3, 10, 4)); c.ground('#2a4a3a', 60);
    const J = await c.mon('jirachi', 1.1), P = await c.mon(d.monA, 1.4); J.wrap.position.set(.9, 2.2, -.4); P.wrap.position.set(-.4, 0, 0); P.wrap.rotation.y = .5;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 14, 24, 1, true), glowM('#fff6c0', 0)); pillar.position.set(-.4, 7, 0); c.add(pillar);
    return {title:d.title, shots:[
      {d:1.8, from:V(.4, 2.3, 4.6), to:V(.4, 2.3, 4), look:V(.9, 2.1, -.4), enter:() => { J.play('glad', true); Sound && Sound.play('sparkle'); }, tick:() => { J.wrap.position.y = 2.2 + Math.sin(c.t*2.5)*.12; }},
      {d:2.4, from:V(0, 1.6, 6), to:V(0, 2.2, 7), look:V(0, 2, 0), tick:(dt, k) => { for (let n = 0; n < 3; n++) c.fx.emit({at:V((Math.random() - .5)*10, 9, (Math.random() - .5)*6), v:V(-1, -7, 0), n:1, life:1.3, c0:'#ffffff', c1:'#ffe680', s0:.14, s1:.03, glow:true}); pillar.material.opacity = k*.5; }},
      {d:2.6, from:V(1.4, 1.4, 4.6), to:V(1.2, 2.4, 5.4), look:V(-.4, 1.4, 0), lookTo:V(-.4, 4, 0), enter:() => { P.play('glad', true); Sound && Sound.play('fx_beam'); },
        tick:(dt, k) => { P.wrap.position.y = k*k*6; P.wrap.scale.setScalar(Math.max(.01, 1 - k*.8)); pillar.material.opacity = .5 + Math.sin(c.t*8)*.1; if (Math.random() < .8) c.fx.emit({at:P.wrap.position.clone().add(V((Math.random() - .5), .5, (Math.random() - .5))), n:1, life:.8, c0:'#ffffff', c1:'#fff3a0', s0:.14, s1:.02, glow:true}); }}
    ]};
  },

  /* 기라티나: 하늘이 갈라지며 틈에서 거꾸로 기어 나와 몸을 뒤집고 포효한다 */
  async giratina(c, d, Sound){
    c.sc.fog = new THREE.Fog('#3a2a4a', 14, 70); const sky = c.sky('#2a1a3a', '#8a7a9a'); const L = c.light('#d8c8f0', '#2a1a3a', .9, '#e0d0ff', 1.1, V(-4, 10, 6));
    c.ground('#6a6478', 60);
    for (let k = 0; k < 14; k++){ const a = k/14*Math.PI*2, r = 9 + Math.random()*8; c.prop(['rock_tallA','rock_largeA','stone_tallB'][k % 3], Math.cos(a)*r, 0, Math.sin(a)*r - 6, 2.5 + Math.random()*2, a).traverse(o => { if (o.isMesh) o.material = toon('#4a4456'); }); }
    const tear = makeTear(); tear.position.set(0, 7, -6); tear.scale.set(.05, 1, 1); c.add(tear);
    const m = await c.mon(d.mon || 'giratina', 3.4); m.wrap.position.set(0, 12, -6); m.wrap.rotation.z = Math.PI; m.wrap.visible = false; m.play(m.has('flyidle') ? 'flyidle' : 'idle');
    const motes = () => { if (Math.random() < .7) c.fx.emit({at:V((Math.random() - .5)*14, Math.random()*8, -6 + (Math.random() - .5)*6), v:V(0, 1, 0), n:1, life:1.2, c0:'#ffffff', c1:'#b06aff', s0:.1, s1:.02, glow:true}); };
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 2, 12), to:V(0, 2.4, 10), look:V(0, 5, -6), tick:(dt, k) => { motes(); if (k > .4){ tear.scale.x = Math.min(1, (k - .4)*2.2); if (!c.torn){ c.torn = 1; Sound && Sound.play('fx_wind'); c.fx.shakeIt(.2, .6); } } }},
      {d:2.4, from:V(2.5, 4, 4), to:V(2, 4.6, 3), look:V(0, 8, -6), enter:() => { m.wrap.visible = true; }, tick:(dt, k) => { motes(); tear.userData.tick(c.t); m.wrap.position.y = 12 - k*6; }},
      {d:2.0, from:V(0, 1.4, 9), to:V(0, 1.8, 10.5), look:V(0, 4, -6), enter:() => { Sound && Sound.play('hit_heavy'); c.fx.shakeIt(.4, .8); },
        tick:(dt, k) => { motes(); tear.userData.tick(c.t); m.wrap.rotation.z = Math.PI*(1 - ease(Math.min(1, k*1.4))); m.wrap.position.y = 6 - 4*ease(k); }},
      {d:2.6, from:V(3.5, 1, 7), to:V(2.6, 1.3, 6), look:V(0, 3.6, -6), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_boom'); c.fx.flash(V(0, 4, -5), '#c9a8ff', 20, .5); c.fx.ring(V(0, 3, -6), '#b06aff', {r1:9, dur:.8}); },
        tick:() => { motes(); motes(); tear.userData.tick(c.t); m.wrap.position.y = 2 + Math.sin(c.t*1.6)*.2; }}
    ]};
  },

  /* 틈에 빨려 들어감: 보라색 소용돌이 터널을 빙글빙글 떨어진다 */
  async warp(c, d, Sound){
    c.sc.fog = new THREE.Fog('#1a0a2a', 4, 40); c.sky('#1a0a2a', '#3a1a5a'); c.light('#d8c8ff', '#1a0a2a', 1, '#e0d0ff', .8, V(0, 6, 4), false);
    const rings = []; for (let k = 0; k < 24; k++){ const r = new THREE.Mesh(new THREE.TorusGeometry(3 + Math.sin(k)*.4, .08, 6, 40), new THREE.MeshBasicMaterial({color:k % 2 ? '#b06aff' : '#6a2ab0', transparent:true, opacity:.8, blending:THREE.AdditiveBlending, depthWrite:false})); r.position.z = -k*2.2; c.add(r); rings.push(r); }
    const m = await c.mon(d.mon, 1.3); m.wrap.position.set(0, 0, -4); m.play('damage', true);
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 0, 2), to:V(0, 0, 1.6), look:V(0, 0, -10), tick:(dt) => { rings.forEach((r, k) => { r.position.z += dt*14; if (r.position.z > 3) r.position.z -= 24*2.2; r.rotation.z += dt*(k % 2 ? 1.2 : -.9); }); m.wrap.rotation.z += dt*4; m.wrap.rotation.y += dt*2; c.fx.emit({at:V((Math.random() - .5)*5, (Math.random() - .5)*5, -12), v:V(0, 0, 18), n:1, life:.8, c0:'#ffffff', c1:'#b06aff', s0:.12, s1:.03, glow:true}); }},
      {d:2.4, from:V(2.4, .8, -.4), to:V(2.1, .6, -.8), look:V(0, 0, -4), enter:() => { Sound && Sound.play('fx_wind'); }, tick:(dt) => { rings.forEach((r, k) => { r.position.z += dt*20; if (r.position.z > 3) r.position.z -= 24*2.2; r.rotation.z += dt*1.5; }); m.wrap.rotation.z += dt*3; }},
      {d:2.2, from:V(0, 0, 1), to:V(0, 0, -6), look:V(0, 0, -14), enter:() => { c.fx.flash(V(0, 0, -8), '#ffffff', 30, .6); Sound && Sound.play('fx_beam'); }, tick:(dt) => { rings.forEach(r => r.material.opacity *= .95); }}
    ]};
  },

  /* 백금옥: 칸 위에 떠 있던 황금 구슬이 내 포켓몬 앞으로 내려온다 */
  async orb(c, d, Sound){
    c.sc.fog = new THREE.Fog('#2a1a40', 10, 50); c.sky('#120a24', '#5a3a6e'); c.light('#c8b4f0', '#2a1a3a', .9, '#e0d0ff', 1, V(-3, 8, 5));
    c.cyl(3, 2.6, .6, '#6e6878', 0, -.3, 0);
    const orbM = new THREE.Mesh(new THREE.SphereGeometry(.24, 24, 16), new THREE.MeshPhongMaterial({color:'#ffd65a', emissive:'#a07a00', emissiveIntensity:.7, shininess:140, specular:'#ffffff'})); orbM.position.set(0, 3, 1.4); c.add(orbM);
    const glow = new THREE.PointLight('#ffd65a', 8, 8); glow.position.copy(orbM.position); c.add(glow);
    const m = await c.mon(d.mon, 1.4); m.wrap.position.set(0, 0, .6);
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 2.8, 4.6), to:V(0, 2.9, 4), look:V(0, 3, 1.4), tick:() => { orbM.rotation.y += .03; if (Math.random() < .5) c.fx.emit({at:orbM.position.clone().add(V((Math.random() - .5), (Math.random() - .5), 0)), n:1, life:.6, c0:'#ffffff', c1:'#ffd65a', s0:.1, s1:.02, glow:true}); }},
      {d:2.4, from:V(1.6, 1.2, 3.6), to:V(1.3, 1.3, 3.2), look:V(0, 1.2, 0), enter:() => { m.play('glad', true); Sound && Sound.play('sparkle'); }, tick:(dt, k) => { orbM.position.y = 3 - k*1.2; glow.position.copy(orbM.position); orbM.rotation.y += .05; }},
      {d:2.2, from:V(0, 1.2, 4), to:V(0, 1.4, 4.6), look:V(0, 1.3, 0), enter:() => { c.fx.flash(orbM.position.clone(), '#ffe680', 10, .4); c.fx.ring(orbM.position.clone(), '#ffe680', {r1:4, dur:.6}); }, tick:() => { orbM.rotation.y += .05; }}
    ]};
  },

  /* 디아루가: 창기둥 위에서 포효하자 주변의 시간이 멈춰 잿빛으로 굳는다 */
  async dialga(c, d, Sound){
    c.sc.fog = new THREE.Fog('#3a4a6a', 12, 60); c.sky('#1a2a4a', '#8aa0c8'); const L = c.light('#c8d8ff', '#2a3048', 1, '#e8f0ff', 1.4, V(-4, 10, 6));
    const pillar = spearPillar(c);
    const leaves = [...Array(40)].map(() => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(.08), new THREE.MeshBasicMaterial({color:'#dfe8ff'})); m.position.set((Math.random() - .5)*12, Math.random()*6, (Math.random() - .5)*8); c.add(m); return m; });
    const m = await c.mon(d.mon || 'dialga', 3.4); m.wrap.position.set(0, .2, -1);
    let frozen = false;
    const drift = dt => { if (!frozen) leaves.forEach(l => { l.position.y -= dt*.8; l.position.x += dt*.4; if (l.position.y < 0) l.position.y = 6; }); };
    const gray = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({color:'#8a8f9a', transparent:true, opacity:0, side:THREE.BackSide, depthWrite:false})); c.add(gray);
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 1.2, 12), to:V(0, 2, 9.5), look:V(0, 2.4, -1), tick:(dt) => drift(dt)},
      {d:1.8, from:V(-1.4, 3, 2.6), to:V(-1.2, 3, 2.2), look:V(0, 3.4, -1), enter:() => { m.play('battleidle'); }, tick:(dt, k) => { drift(dt); if (Math.random() < .6) c.fx.emit({at:V(0, 2.8, -.2), n:1, spread:.4, life:.6, c0:'#ffffff', c1:'#6a9aff', s0:.12, s1:.02, glow:true}); }},
      {d:2.6, from:V(0, .9, 8.4), to:V(0, 1.2, 7.4), look:V(0, 2.8, -1), enter:() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_boom'); c.fx.ring(V(0, 3, -1), '#6a9aff', {r1:14, dur:1}); c.fx.flash(V(0, 3, 0), '#bfd4ff', 18, .5); frozen = true; },
        tick:(dt, k) => { gray.material.opacity = Math.min(.45, k*.9); L.h.intensity = 1 - k*.4; if (k > .7 && !c.tickt){ c.tickt = 1; Sound && Sound.play('tick', {rate:.5}); } }}
    ]};
  },

  /* 펄기아: 공간이 일그러져 기둥들이 휘어지고 그 사이로 걸어 나온다 */
  async palkia(c, d, Sound){
    c.sc.fog = new THREE.Fog('#4a3050', 12, 60); c.sky('#2a1a3a', '#d8a0c8'); c.light('#ffd8f0', '#3a2040', 1, '#fff0f8', 1.4, V(4, 10, 6));
    const cols = spearPillar(c);
    const m = await c.mon(d.mon || 'palkia', 3.4); m.wrap.position.set(0, .2, -6); m.wrap.visible = false;
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(2.4, 32, 20), new THREE.MeshPhongMaterial({color:'#ffb0e0', transparent:true, opacity:.3, shininess:120, side:THREE.DoubleSide, depthWrite:false})); bubble.position.set(0, 2.4, -3); bubble.scale.setScalar(.01); c.add(bubble);
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 2, 11), to:V(0, 2.2, 9), look:V(0, 2.4, -3), tick:(dt, k) => { cols.forEach((o, i) => { o.rotation.z = Math.sin(c.t*3 + i)*k*.25; o.scale.y = 1 + Math.sin(c.t*4 + i)*k*.15; }); }},
      {d:2.2, from:V(.8, 2, 3.4), to:V(.6, 2.2, 2.8), look:V(0, 2.2, -3), enter:() => { Sound && Sound.play('fx_water'); m.wrap.visible = true; m.wrap.position.set(0, .4, -3); m.play('idle'); }, tick:(dt, k) => { bubble.scale.setScalar(Math.max(.01, k)); bubble.rotation.y += dt; m.wrap.scale.setScalar(.25 + k*.5); cols.forEach((o, i) => { o.rotation.z = Math.sin(c.t*3 + i)*.25; }); }},
      {d:2.6, from:V(.6, 1, 3.8), to:V(.5, 1.2, 3.2), look:V(0, 2.6, -2), enter:() => { m.wrap.visible = true; m.wrap.scale.setScalar(1); bubble.visible = false; m.play('walk'); c.fx.flash(V(0, 2.4, -3), '#ffd0f0', 20, .5); Sound && Sound.play('fx_boom'); },
        tick:(dt, k) => { m.wrap.position.z = -3 + Math.min(1, k*1.6)*1.2; if (k > .62 && !c.r){ c.r = 1; m.play(m.has('roar') ? 'roar' : 'glad', true); c.fx.ring(V(0, 3, -2), '#ff8ad8', {r1:12, dur:.8}); c.fx.shakeIt(.3, .6); } cols.forEach((o, i) => { o.rotation.z *= .95; }); }}
    ]};
  },

  /* 호수의 수호신: 고요한 호수 한가운데에서 빛이 솟고 물방울과 함께 떠오른다 */
  async lake(c, d, Sound){
    const col = {uxie:'#ffe680', mesprit:'#ff8ad8', azelf:'#6aa8ff'}[d.mon] || '#ffffff';
    c.sc.fog = new THREE.Fog('#a8c8e0', 14, 70); c.sky('#5a9ae0', '#e0f0ff'); c.light('#ffffff', '#5a7a9a', 1.1, '#fff4e0', 1.5, V(-4, 9, 6));
    c.ground('#7ab45a', 60);
    const w = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshPhongMaterial({color:'#3f8fd0', shininess:100, specular:'#e8f4ff', transparent:true, opacity:.92})); w.rotation.x = -Math.PI/2; w.position.y = .05; c.add(w);
    for (let k = 0; k < 16; k++){ const a = k/16*Math.PI*2; if (Math.sin(a) > .5) continue; c.prop(['tree_pineRoundA','tree_default','tree_oak'][k % 3], Math.cos(a)*13, 0, Math.sin(a)*13, 2.2 + Math.random(), a); }
    const glow = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false})); glow.rotation.x = -Math.PI/2; glow.position.y = .08; c.add(glow);
    const m = await c.mon(d.mon, 1.4); m.wrap.position.set(0, -1.6, 0); m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 3, 13), to:V(0, 2.6, 11), look:V(0, 0, 0), tick:(dt, k) => { glow.material.opacity = k*.8; glow.scale.setScalar(1 + Math.sin(c.t*5)*.08); }},
      {d:2.4, from:V(1.4, .6, 3.6), to:V(1.2, .9, 3.2), look:V(0, .8, 0), enter:() => { Sound && Sound.play('fx_water'); c.fx.ring(V(0, .1, 0), '#ffffff', {face:'up', r1:4, dur:.8}); },
        tick:(dt, k) => { m.wrap.position.y = -1.6 + 2.3*ease(k); for (let n = 0; n < 2; n++) c.fx.emit({at:V((Math.random() - .5)*1.2, .1, (Math.random() - .5)*1.2), v:V(0, 2.5, 0), n:1, life:.8, grav:4, c0:'#ffffff', c1:'#a8d8ff', s0:.12, s1:.04}); }},
      {d:2.6, from:V(0, 1.4, 5.2), to:V(0, 1.5, 4.4), look:V(0, 1.4, 0), enter:() => { m.play(m.has('flyidle') ? 'flyidle' : 'glad'); m.play('glad', true); Sound && Sound.play('sparkle'); c.fx.flash(V(0, 1.5, .5), col, 10, .4); },
        tick:() => { m.wrap.position.y = .7 + Math.sin(c.t*2)*.12; if (Math.random() < .6) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*1.4, Math.random()*1.4, (Math.random() - .5))), n:1, life:.8, c0:'#ffffff', c1:col, s0:.1, s1:.02, glow:true}); }}
    ]};
  },

  /* 히드런: 화산 동굴 천장을 기어 다니다 용암 위로 뛰어내린다 */
  async heatran(c, d, Sound){
    c.sc.fog = new THREE.Fog('#2a0e06', 8, 40); c.sky('#3a1006', '#120402'); const L = c.light('#ffb080', '#200804', .7, '#ff9a5a', 1, V(-3, 9, 5));
    const lava = new THREE.Mesh(new THREE.CircleGeometry(30, 40), new THREE.MeshBasicMaterial({color:'#ff5a10'})); lava.rotation.x = -Math.PI/2; lava.position.y = -.4; c.add(lava);
    c.cyl(3.2, 3.6, .8, '#3a2a24', 0, -.1, 0, 10);
    const ceil = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 1, 16), toon('#2a1e1a')); ceil.position.y = 7.5; c.add(ceil);
    for (let k = 0; k < 14; k++){ const st = new THREE.Mesh(new THREE.ConeGeometry(.4 + Math.random()*.5, 1.5 + Math.random()*2, 6), toon('#3a2a24')); st.rotation.x = Math.PI; st.position.set((Math.random() - .5)*16, 6.5 - Math.random()*.5, (Math.random() - .5)*10 - 2); c.add(st); }
    const heat = new THREE.PointLight('#ff6a1a', 25, 25); heat.position.set(0, 1, 0); c.add(heat);
    const m = await c.mon(d.mon || 'heatran', 1.5); m.wrap.position.set(-3, 6.9, -2); m.wrap.rotation.z = Math.PI; m.play('walk');
    return {title:d.title, shots:[
      {d:2.4, from:V(0, 1.5, 10), to:V(0, 2, 9), look:V(-2, 6, -2), lookTo:V(0, 6, -2), tick:(dt, k) => { m.wrap.position.x = -3 + k*3; heat.intensity = 25 + Math.sin(c.t*5)*6; if (Math.random() < .3) c.fx.emit({at:V((Math.random() - .5)*12, -.3, (Math.random() - .5)*8), v:V(0, 3, 0), n:1, life:.7, grav:6, c0:'#fff2a0', c1:'#ff3a0a', s0:.2, s1:.05, glow:true}); }},
      {d:1.8, from:V(3.4, 2.6, 7.4), to:V(3, 2.2, 6.8), look:V(0, 3, 0), enter:() => { m.play('idle'); Sound && Sound.play('fx_wind', {rate:.6}); },
        tick:(dt, k) => { m.wrap.position.set(0, 6.9 - 6.7*k*k, -2 + k*2); m.wrap.rotation.z = Math.PI*(1 - k); }},
      {d:2.6, from:V(3.4, 1, 6.4), to:V(2.8, 1.2, 5.6), look:V(0, 1, 0), enter:() => { m.wrap.position.set(0, .3, 0); m.wrap.rotation.z = 0; c.fx.shakeIt(.4, .7); Sound && Sound.play('hit_heavy'); c.fx.ring(V(0, .3, 0), '#ff8a3a', {face:'up', r1:6, dur:.7}); setTimeout(() => { m.play(m.has('roar') ? 'roar' : 'glad', true); Sound && Sound.play('fx_fire'); }, 500); },
        tick:() => { for (let n = 0; n < 2; n++) c.fx.emit({at:V((Math.random() - .5)*3, 0, (Math.random() - .5)*3), v:V((Math.random() - .5)*2, 5 + Math.random()*3, (Math.random() - .5)*2), n:1, life:.9, grav:8, c0:'#fff2a0', c1:'#ff3a0a', s0:.22, s1:.05, glow:true}); }}
    ]};
  },

  /* 레지기가스: 눈 덮인 신전의 거대한 석상 몸에 점들이 차례로 켜지고 천천히 일어선다 */
  async regigigas(c, d, Sound){
    c.sc.fog = new THREE.Fog('#c8d4e0', 10, 50); c.sky('#7a8aa0', '#e8eef4'); c.light('#ffffff', '#6a7a8a', 1, '#ffffff', 1.1, V(-3, 9, 6));
    c.ground('#e8eef4', 40);
    for (const x of [-4, 4]) for (const z of [-6, -1, 4]) c.cyl(.5, .55, 6, '#c8ccd4', x, 3, z, 10);
    c.box(10, .6, 14, '#9aa0aa', 0, 6.3, -1);
    const m = await c.mon(d.mon || 'regigigas', 3.6); m.wrap.position.set(0, 0, -3); m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    const dots = [...Array(12)].map((_, k) => { const dm = new THREE.Mesh(new THREE.SphereGeometry(.1, 8, 6), new THREE.MeshBasicMaterial({color:['#ff4a4a', '#ffd24a', '#4ab0ff'][k % 3], transparent:true, opacity:0})); dm.position.set(-.9 + (k % 4)*.6, 1.6 + Math.floor(k/4)*.5, -1.6); c.add(dm); return dm; });
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 1.4, 9), to:V(0, 1.6, 7.5), look:V(0, 2, -3), tick:() => { if (Math.random() < .5) c.fx.emit({at:V((Math.random() - .5)*12, 6, (Math.random() - .5)*8), v:V(0, -1.2, 0), n:1, life:2, c0:'#ffffff', c1:'#ffffff', s0:.08, s1:.08}); }},
      {d:2.4, from:V(0, 2, 3.6), to:V(0, 2.1, 3.2), look:V(0, 2, -1.6), tick:(dt, k) => { dots.forEach((dm, i) => dm.material.opacity = k*12 > i ? 1 : 0); if (Math.random() < .15) Sound && Sound.play('tick', {vol:.4, rate:.7}); }},
      {d:2.8, from:V(3, .5, 6), to:V(2.4, .8, 5), look:V(0, 2.6, -3), enter:() => { m.play(m.has('battleidle') ? 'battleidle' : 'idle'); Sound && Sound.play('hit_heavy'); c.fx.shakeIt(.35, 1.2); setTimeout(() => { m.play(m.has('roar') ? 'roar' : 'glad', true); c.fx.flash(V(0, 3, -2), '#ffffff', 14, .4); Sound && Sound.play('fx_boom'); }, 900); },
        tick:() => { if (Math.random() < .4) c.fx.emit({at:V((Math.random() - .5)*4, .1, -3 + (Math.random() - .5)*3), v:V(0, 1, 0), n:1, life:1, smoke:true, c0:'#e8eef4', c1:'#aab4c0', s0:.4, s1:1.2, a:.5}); }}
    ]};
  },

  /* 크레세리아: 초승달이 뜬 밤하늘을 날며 빛의 가루를 뿌린다 */
  async cresselia(c, d, Sound){
    c.sc.fog = new THREE.Fog('#1a2040', 20, 90); c.sky('#0a1030', '#3a4a7a'); c.light('#c8d0ff', '#1a2040', .9, '#e0e8ff', 1, V(-4, 10, 4));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16, 0, Math.PI*2, 0, Math.PI), new THREE.MeshBasicMaterial({color:'#fff6d0', fog:false})); moon.position.set(-14, 22, -60); c.add(moon);
    const cut = new THREE.Mesh(new THREE.SphereGeometry(5, 24, 16), new THREE.MeshBasicMaterial({color:'#0a1030', fog:false})); cut.position.set(-11.6, 23, -58); c.add(cut);
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshPhongMaterial({color:'#1a3a6a', shininess:120, specular:'#a8c0ff'})); sea.rotation.x = -Math.PI/2; c.add(sea);
    const m = await c.mon(d.mon || 'cresselia', 2.6); m.play(m.has('flyidle') ? 'flyidle' : 'idle');
    const dust = () => { if (Math.random() < .9) c.fx.emit({at:m.wrap.position.clone().add(V((Math.random() - .5)*2, .5, (Math.random() - .5)*2)), v:V(0, -.6, 0), n:1, life:1.6, c0:'#fff6d0', c1:'#ff9ad8', s0:.12, s1:.02, glow:true}); };
    return {title:d.title, shots:[
      {d:2.4, from:V(0, 2, 10), to:V(0, 2.4, 9), look:V(-8, 14, -40), lookTo:V(0, 5, -10), tick:(dt, k) => { m.wrap.position.set(-12 + k*12, 14 - k*9, -40 + k*30); dust(); }},
      {d:2.2, from:V(3, 4, 2), to:V(2.6, 4.2, 1), look:V(0, 4.5, -3), tick:(dt, k) => { m.wrap.position.set(-2 + k*2, 4.6, -3); m.wrap.rotation.y = .8; dust(); dust(); }},
      {d:2.6, from:V(0, 3.4, 11), to:V(0, 3.7, 10), look:V(0, 4.4, -2), enter:() => { m.wrap.position.set(0, 4.4, -2); m.wrap.rotation.y = 0; m.play('glad', true); Sound && Sound.play('sparkle'); c.fx.ring(V(0, 4.4, -2), '#ff9ad8', {r1:7, dur:.8}); },
        tick:() => { m.wrap.position.y = 4.4 + Math.sin(c.t*1.8)*.2; dust(); dust(); }}
    ]};
  },

  /* 다크라이: 잠든 마을의 밤, 그림자가 길게 늘어나다 일어선다 */
  async darkrai(c, d, Sound){
    c.sc.fog = new THREE.Fog('#2a2650', 12, 50); c.sky('#1e1c44', '#5a4e8a'); const L = c.light('#c8c0f8', '#2a2450', 1.5, '#e0d8ff', 1.4, V(-3, 9, 5));
    const moonL = new THREE.PointLight('#c8c0ff', 16, 20); moonL.position.set(2, 5, 4); c.add(moonL);
    c.ground('#4a4e66', 40);
    for (const [x, z] of [[-5, -4], [4, -5], [-2, -9]]){ c.box(2.4, 1.8, 2, '#4a4458', x, .9, z); const r = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.2, 4), toon('#2a2438')); r.rotation.y = Math.PI/4; r.position.set(x, 2.4, z); c.add(r); const w = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5), new THREE.MeshBasicMaterial({color:'#ffe08a'})); w.position.set(x, 1, z + 1.01); c.add(w); }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({color:'#000000', transparent:true, opacity:.85})); shadow.rotation.x = -Math.PI/2; shadow.position.set(0, .02, 0); shadow.scale.set(.3, 2, 1); c.add(shadow);
    const m = await c.mon(d.mon || 'darkrai', 2.6); m.wrap.position.set(0, -2.8, 0); m.play(m.has('flyidle') ? 'flyidle' : 'idle');
    const smoke = () => { if (Math.random() < .8) c.fx.emit({at:V((Math.random() - .5)*2, .1, (Math.random() - .5)*2), v:V(0, 1.2, 0), n:1, life:1.2, smoke:true, c0:'#2a2040', c1:'#05040c', s0:.4, s1:1.2, a:.6}); };
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 2.5, 9), to:V(0, 2.2, 8), look:V(0, .5, 0), tick:(dt, k) => { shadow.scale.set(.3 + k*1.2, 2 + k*2, 1); }},
      {d:2.4, from:V(1.6, .8, 3), to:V(1.4, 1.2, 2.6), look:V(0, 1.2, 0), enter:() => { Sound && Sound.play('fx_wind', {rate:.5}); }, tick:(dt, k) => { m.wrap.position.y = -2.8 + 3.4*ease(k); smoke(); smoke(); }},
      {d:2.6, from:V(0, 1.4, 4.4), to:V(0, 1.6, 3.6), look:V(0, 1.8, 0), enter:() => { m.play('glad', true); c.fx.flash(V(0, 2.4, .6), '#5a4aa0', 10, .5); Sound && Sound.play('fx_boom'); L.h.intensity = .7; },
        tick:() => { m.wrap.position.y = .6 + Math.sin(c.t*1.5)*.12; smoke(); }}
    ]};
  },

  /* 쉐이미: 시든 들판에 꽃이 번져 피어나고 그 한가운데서 깨어난다 */
  async shaymin(c, d, Sound){
    c.sc.fog = new THREE.Fog('#d8f0c8', 14, 60); c.sky('#7ac0f0', '#f0fff0'); c.light('#ffffff', '#6a9a5a', 1.1, '#fff4e0', 1.5, V(-4, 9, 6));
    const gr = c.ground('#a89a6a', 50);
    const flowers = [];
    for (let k = 0; k < 160; k++){ const a = k*2.399, r = Math.sqrt(k)*.75, f = c.prop(['flower_redA','flower_yellowA','flower_purpleA','flower_redC'][k % 4], Math.cos(a)*r, 0, Math.sin(a)*r, .01, a); f.userData.r = r; flowers.push(f); }
    const m = await c.mon(d.mon || 'shaymin', 1.2); m.wrap.position.set(0, 0, 0); m.play(m.has('sleeploop') ? 'sleeploop' : 'idle');
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 3.2, 9), to:V(0, 2.8, 7), look:V(0, 0, 0)},
      {d:2.6, from:V(0, 5, 8), to:V(0, 6, 10), look:V(0, 0, 0), enter:() => { Sound && Sound.play('sparkle'); },
        tick:(dt, k) => { const R = k*10; flowers.forEach(f => { if (f.userData.r < R) f.scale.setScalar(Math.min(3, f.scale.x + dt*5)); }); gr.material.color.lerp(new THREE.Color('#7ac85a'), dt*1.2); if (Math.random() < .7) c.fx.emit({at:V((Math.random() - .5)*R*2, .3, (Math.random() - .5)*R*2), v:V(0, 1.4, 0), n:1, life:1, c0:'#ffffff', c1:'#ff9ad8', s0:.1, s1:.02, glow:true}); }},
      {d:2.6, from:V(1, .6, 2.6), to:V(.8, .7, 2.2), look:V(0, .5, 0), enter:() => { m.play('glad', true); Sound && Sound.play('sparkle'); c.fx.ring(V(0, .4, 0), '#ffd6ec', {face:'up', r1:3, dur:.7}); },
        tick:() => { if (Math.random() < .6) c.fx.emit({at:V((Math.random() - .5)*2, 1.5 + Math.random(), (Math.random() - .5)*2), v:V(0, -.4, 0), n:1, life:1.4, c0:'#ffffff', c1:'#ff9ad8', s0:.1, s1:.03}); }}
    ]};
  },

  /* 다크라이의 악몽: 다른 트레이너들의 포켓몬이 어둠 속에서 잠들며 코인을 흘린다 */
  async nightmare(c, d, Sound){
    c.sc.fog = new THREE.Fog('#1e1a38', 10, 40); c.sky('#0e0c24', '#3a3266'); const L = c.light('#b0a8e8', '#1a1430', 1.2, '#d0c8ff', 1.2, V(-3, 9, 5));
    const moonL = new THREE.PointLight('#c8c0ff', 10, 16); moonL.position.set(1, 4, 4); c.add(moonL);
    c.ground('#2a2a3c', 30);
    const D = await c.mon('darkrai', 2.4); D.wrap.position.set(0, .8, -2); D.play(D.has('flyidle') ? 'flyidle' : 'idle');
    const P = await c.mon(d.monA, 1.2); P.wrap.position.set(1.8, 0, 1); P.wrap.rotation.y = -.5;
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 1.4, 3.6), to:V(0, 1.6, 3), look:V(0, 1.6, -2), tick:() => { if (Math.random() < .8) c.fx.emit({at:V((Math.random() - .5)*3, .2, -2 + (Math.random() - .5)*2), v:V(0, 1, 0), n:1, life:1.2, smoke:true, c0:'#2a2040', c1:'#05040c', s0:.4, s1:1.2, a:.6}); }},
      {d:2.4, from:V(-1, 1.6, 3.6), to:V(-1.4, 1.8, 3.2), look:V(0, 1.4, -1), enter:() => { D.play('glad', true); Sound && Sound.play('fx_boom'); c.fx.ring(V(0, 1.4, -2), '#5a4aa0', {r1:10, dur:1}); L.h.intensity = .7; },
        tick:() => { for (let n = 0; n < 2; n++) c.fx.emit({at:V((Math.random() - .5)*8, 3 + Math.random()*2, (Math.random() - .5)*6), v:V(0, -3, 0), n:1, life:1, c0:'#ffd21c', c1:'#a07a00', s0:.14, s1:.08}); }},
      {d:2.2, from:V(2.6, 1, 3.6), to:V(2.4, 1.1, 3.2), look:V(1.8, .7, 1), enter:() => { P.play('glad', true); Sound && Sound.play('coins'); }}
    ]};
  },

  /* 쉐이미의 감사의 꽃: 내 포켓몬 둘레로 꽃이 피고 꽃잎이 날린다 */
  async flowers(c, d, Sound){
    c.sc.fog = new THREE.Fog('#d8f0c8', 12, 50); c.sky('#7ac0f0', '#f0fff0'); c.light('#ffffff', '#6a9a5a', 1.1, '#fff4e0', 1.5, V(-4, 9, 6));
    c.ground('#7ac85a', 40);
    const S = await c.mon('shaymin', 1.1); S.wrap.position.set(-1.2, 0, -.6);
    const P = await c.mon(d.monA, 1.3); P.wrap.position.set(1, 0, 0); P.wrap.rotation.y = -.4;
    const fl = []; for (let k = 0; k < 90; k++){ const a = k*2.399, r = 1 + Math.sqrt(k)*.5, f = c.prop(['flower_redA','flower_yellowA','flower_purpleA'][k % 3], Math.cos(a)*r, 0, Math.sin(a)*r, .01, a); f.userData.r = r; fl.push(f); }
    return {title:d.title, shots:[
      {d:2.2, from:V(-1, 1, 3), to:V(-1, 1.1, 2.6), look:V(-1.2, .6, -.6), enter:() => { S.play('glad', true); Sound && Sound.play('sparkle'); }},
      {d:2.6, from:V(0, 3, 6), to:V(0, 3.6, 7), look:V(0, .4, 0), tick:(dt, k) => { fl.forEach(f => { if (f.userData.r < 1 + k*6) f.scale.setScalar(Math.min(1.8, f.scale.x + dt*4)); }); for (let n = 0; n < 2; n++) c.fx.emit({at:V((Math.random() - .5)*8, 2.5, (Math.random() - .5)*6), v:V(.6, -.8, 0), n:1, life:1.6, c0:'#ffffff', c1:'#ff9ad8', s0:.12, s1:.04}); }},
      {d:2.2, from:V(2, 1, 3.4), to:V(1.8, 1.1, 3), look:V(1, .7, 0), enter:() => { P.play('glad', true); Sound && Sound.play('coins'); }}
    ]};
  },

  /* 나옹: 골목에서 동전을 튕기다가 부적이 빛나며 코인 비 */
  async payday(c, d, Sound){
    c.sc.fog = new THREE.Fog('#f2c890', 12, 40); c.sky('#ffb070', '#ffe8c0'); c.light('#fff0d8', '#6a4a3a', 1.0, '#ffd8a0', 1.6, V(-6, 7, 4));
    c.ground('#b8a888', 40);
    for (const [x, z, r] of [[-3.5, -3, 0], [3.5, -3, 0], [-3.5, 1, Math.PI/2], [3.5, 1, -Math.PI/2]]){ const h = new THREE.Group(); c.add(h); h.position.set(x, 0, z); }
    for (let k = 0; k < 4; k++){ c.prop('t_wall-door', -3 - (k % 2)*0, 0, -4 + k*1, 1.6, Math.PI); }
    for (const [x, z] of [[-2.6, -1], [2.6, -1]]) c.prop('t_lantern', x, 0, z, 1.8, 0);
    c.prop('t_cart', 2.4, 0, -3, 1.6, .4); c.prop('t_stall-red', -2.6, 0, -3.4, 1.6, .2);
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .03, 20), toon('#ffd21c', {emissive:'#7a5200', emissiveIntensity:.4})); coin.rotation.x = Math.PI/2; c.add(coin);
    const m = await c.mon('meowth', 1.3); m.wrap.position.set(0, 0, 0);
    const falling = [];
    return {title:d.title, shots:[
      {d:2.0, from:V(0, .9, 5), to:V(0, 1.0, 3.6), look:V(0, .9, 0), tick:(dt, k) => { const u = (c.t*1.4) % 1; coin.position.set(.35, 1.3 + Math.sin(u*Math.PI)*1.4, .3); coin.rotation.y += dt*20; if (u < .05) Sound && Sound.play('coin', {vol:.4}); }},
      {d:1.4, from:V(.3, 1.4, 1.6), to:V(.2, 1.45, 1.3), look:V(0, 1.3, 0), enter:() => { coin.visible = false; m.play('glad', true); c.fx.flash(V(0, 1.3, .6), '#fff2a0', 10, .4); Sound && Sound.play('sparkle'); }},
      {d:2.8, from:V(0, 1.2, 5), to:V(0, 2.2, 6.5), look:V(0, 1.6, 0), enter:() => { Sound && Sound.play('coins'); for (let k = 0; k < 60; k++){ const cn = coin.clone(); cn.visible = true; cn.position.set((Math.random() - .5)*7, 6 + Math.random()*5, (Math.random() - .5)*4); cn.userData.v = -2 - Math.random()*3; cn.userData.s = 6 + Math.random()*10; c.add(cn); falling.push(cn); } m.play('glad', true); },
        tick:(dt) => { for (const cn of falling){ if (cn.position.y > .03){ cn.userData.v -= 9*dt; cn.position.y = Math.max(.03, cn.position.y + cn.userData.v*dt); cn.rotation.y += cn.userData.s*dt; } else { cn.rotation.set(0, 0, 0); } } }}
    ]};
  },

  /* 소나기: 먹구름이 몰려오고, 빗속에서 물 포켓몬이 신나서 뛴다 */
  async rain(c, d, Sound){
    c.sc.fog = new THREE.Fog('#5a6a80', 8, 40); c.sky('#4a5a74', '#8a98ac'); const L = c.light('#c8d4e8', '#2a3040', .9, '#d8e4ff', 1.0, V(3, 9, 5));
    c.ground('#5f8a4a', 40);
    for (const [x, z, r, col] of [[-4, -4, .3, '#c9503f'], [4, -5, -.3, '#4d7fc4'], [0, -7, 0, '#5a9a4a']]){ const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = r; c.add(g);
      for (let s = 0; s < 4; s++){ const w = prop('t_wall'); w.rotation.y = s*Math.PI/2; g.add(w); } const rf = new THREE.Mesh(new THREE.ConeGeometry(.85, .7, 4), toon(col)); rf.rotation.y = Math.PI/4; rf.position.y = 1.35; g.add(rf); g.scale.setScalar(1.6); }
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshPhongMaterial({color:'#5a7a9a', shininess:120, transparent:true, opacity:.8})); puddle.rotation.x = -Math.PI/2; puddle.position.y = .02; c.add(puddle);
    const clouds = new THREE.Group(); c.add(clouds);
    for (let k = 0; k < 30; k++){ const p = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), toon('#3e4558')); p.position.set(-26 + Math.random()*18, 9 + Math.random()*2.5, -12 + Math.random()*10); p.scale.setScalar(2 + Math.random()*2); clouds.add(p); }
    const m = await c.mon(d.mon, 1.3); m.wrap.position.set(0, 0, 0);
    const rain = k => { for (let n = 0; n < 5; n++) c.fx.emit({at:V((Math.random() - .5)*10, 7, (Math.random() - .5)*8 - 1), v:V(-.4, -14, 0), n:1, life:.55, c0:'#e6f4ff', c1:'#8fc4ff', s0:.05, s1:.05});
      if (Math.random() < .5) c.fx.ring(V((Math.random() - .5)*2.4, .05, (Math.random() - .5)*2.4), '#cfe6ff', {face:'up', r0:.05, r1:.4, dur:.4}); };
    return {title:d.title, shots:[
      {d:2.2, from:V(0, 2.4, 10), to:V(0, 3, 9), look:V(0, 4, -4), tick:(dt, k) => { clouds.position.x = k*16; }},
      {d:1.4, from:V(1, .8, 3), to:V(.8, .8, 2.6), look:V(0, .6, 0), enter:() => { clouds.position.x = 16; Sound && Sound.play('fx_water'); }, tick:() => rain()},
      {d:2.8, from:V(-1.2, .9, 3.6), to:V(-.8, 1.1, 3.0), look:V(0, .8, 0), enter:() => { m.play('glad', true); Sound && Sound.play('fx_water'); },
        tick:(dt, k) => { rain(); m.wrap.position.y = Math.abs(Math.sin(c.t*5))*.4; if (m.wrap.position.y < .05 && Math.random() < .4) c.fx.emit({at:V(0, .1, 0), n:8, spread:1, v:V(0, 2, 0), life:.5, grav:8, c0:'#ffffff', c1:'#8fc4ff', s0:.1, s1:.03}); if (Math.random() < .015){ L.h.intensity = 3; Sound && Sound.play('fx_zap', {vol:.3}); } L.h.intensity += (.9 - L.h.intensity)*.1; }}
    ]};
  },

  /* 체육관 세일: 관장이 체육관 문 앞에서 간판을 뒤집어 '도전비 0'을 보여 준다 */
  async sale(c, d, Sound){
    c.sky('#8fd0ff', '#e8f8ff'); c.light('#ffffff', '#6a8a5a', 1.1, '#fff4e0', 1.8, V(4, 9, 6)); c.ground('#8ccf5c', 40);
    const col = toon(d.color || '#2fa860'), white = toon('#f7f4ec');
    const g = new THREE.Group(); g.position.set(0, 0, -3); c.add(g);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3, 2.4, 40), white); body.position.y = 1.2; g.add(body);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.85, 40, 16, 0, Math.PI*2, 0, Math.PI/2), col); dome.position.y = 2.4; dome.scale.y = .7; g.add(dome);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, .1), toon('#2a2733')); door.position.set(0, .8, 2.9); g.add(door);
    const leader = await c.doll(d.skin, 1.9); leader.root.position.set(0, 0, 0); leader.root.visible = false;
    const board = new THREE.Group(); board.position.set(1.1, 0, .8); c.add(board);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.1, 1.2, .1), toon('#7a5230')); post.position.y = .6; board.add(post);
    const face = (txt, bg) => new THREE.MeshLambertMaterial({map:canvasTex(256, 160, (gg, w, h) => { gg.fillStyle = bg; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#fff'; gg.lineWidth = 10; gg.strokeRect(6, 6, w - 12, h - 12); gg.fillStyle = '#fff'; gg.font = '58px Jua, sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText(txt, w/2, h/2); })});
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.4, .9, .06), [toon('#7a5230'), toon('#7a5230'), toon('#7a5230'), toon('#7a5230'), face('도전비 8', '#a83a3a'), face('오늘 0!', '#2fa860')]); sign.position.y = 1.5; board.add(sign);
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 1.6, 9), to:V(0, 1.6, 7), look:V(0, 1.6, -2)},
      {d:1.8, from:V(-.6, 1.4, 4.4), to:V(-.4, 1.4, 4.0), look:V(0, 1.1, 0), enter:() => { leader.root.visible = true; leader.root.position.set(0, 0, -.2); leader.play('walk'); Sound && Sound.play('confirm'); },
        tick:(dt, k) => { leader.root.position.z = -.2 + k*.9; if (k > .8) leader.play('idle'); }},
      {d:1.4, from:V(1.4, 1.6, 3.0), to:V(1.3, 1.6, 2.7), look:V(1.1, 1.5, .8), enter:() => { leader.play('throw'); }, tick:(dt, k) => { sign.rotation.y = ease(Math.min(1, k*1.6))*Math.PI; }},
      {d:2.6, from:V(.4, 1.5, 4.2), to:V(.3, 1.6, 3.6), look:V(.5, 1.3, .6), enter:() => { leader.play('cheer'); Sound && Sound.play('sparkle'); c.fx.emit({at:V(.5, 3, .5), n:80, spread:4, v:V(0, 2, 0), life:1.6, grav:3, c0:'#ffd34d', c1:'#ff6ad5', s0:.14, s1:.1}); },
        tick:() => { if (Math.random() < .6) c.fx.emit({at:V((Math.random() - .5)*4, 4, (Math.random() - .5)*2), v:V(0, -1.5, 0), n:1, life:1.6, grav:2, c0:['#ff5a5a', '#ffd34d', '#5fcf5a', '#3aa6ff'][Math.floor(Math.random()*4)], c1:'#ffffff', s0:.12, s1:.1}); }}
    ]};
  },

  /* 박사의 선물: 연구소에서 박사가 소포를 구구에게 맡기고, 구구가 들판을 날아간다 */
  async gift(c, d, Sound){
    c.sky('#8fd0ff', '#f0fbff'); c.light('#ffffff', '#7a8a6a', 1.1, '#fff4e0', 1.8, V(4, 9, 6)); c.ground('#8ccf5c', 80);
    // 연구소 앞(책장 대신 탁자와 화분)
    c.box(3, .1, 2, '#c9b08a', 0, .9, -1.2); for (const x of [-1.3, 1.3]) for (const z of [-2, -.4]) c.cyl(.05, .05, .9, '#7a5a3a', x, .45, z - .4);
    c.prop('pot_large', -2.2, 0, -1.4, 1.6, 0); c.prop('t_wall-window-glass', 0, 0, -3.4, 2.6, Math.PI/2);
    const box = new THREE.Group(); const bb = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .5), toon('#e2463c')); box.add(bb); const rb = new THREE.Mesh(new THREE.BoxGeometry(.52, .42, .1), toon('#ffd34d')); box.add(rb); const rb2 = rb.clone(); rb2.rotation.y = Math.PI/2; box.add(rb2); box.position.set(0, 1.15, -1.0); c.add(box);
    const oak = await c.doll('skins/oak.png', 1.9); oak.root.position.set(-.6, 0, -2.2); oak.root.rotation.y = .3;
    const bird = await c.mon('pidgey', .9); bird.wrap.position.set(.8, .95, -1.0); bird.wrap.rotation.y = -.6;
    for (let k = 0; k < 20; k++){ c.prop(['tree_oak', 'tree_default', 'tree_fat'][k % 3], (Math.random() - .5)*60, 0, -15 - Math.random()*30, 3 + Math.random()*2, k); }
    return {title:d.title, shots:[
      {d:2.0, from:V(0, 1.8, 4.5), to:V(0, 1.7, 3.6), look:V(0, 1.3, -1.4), enter:() => { oak.play('wave', 2); }},
      {d:1.6, from:V(1.6, 1.4, 1.2), to:V(1.4, 1.4, .9), look:V(.4, 1.1, -1), enter:() => { bird.play('glad', true); Sound && Sound.play('select'); }, tick:(dt, k) => { box.position.lerp(V(.8, 1.15, -1.0), .08); }},
      {d:2.8, from:V(-3, 3, 4), to:V(-6, 5, -6), look:V(0, 3, -6), lookTo:V(0, 6, -26), enter:() => { bird.play('walk'); Sound && Sound.play('fx_wind'); oak.play('wave', 3); },
        tick:(dt, k) => { bird.wrap.position.set(.8 - k*2, 1 + k*6, -1 - k*22); bird.wrap.rotation.y = Math.PI; box.position.copy(bird.wrap.position).add(V(0, -.35, 0)); }}
    ]};
  }
};
