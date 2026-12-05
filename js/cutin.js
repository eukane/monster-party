// 이벤트 컷인: 전용 3D 무대(집중선 배경 + 주인공 모델 + 효과) 위로 사선 띠 제목이 미끄러져 들어오는 2~3초 연출
import * as THREE from 'three';
import {renderer} from './world.js';
import {VFX} from './vfx.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {makeTrainer} from './mcskin.js';

const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .1, 200);
const fx = new VFX(sc, cam);
// 배경: 집중선(가운데로 모이는 줄무늬)이 도는 구
const bgMat = new THREE.ShaderMaterial({side:THREE.BackSide, depthWrite:false,
  uniforms:{c1:{value:new THREE.Color()}, c2:{value:new THREE.Color()}, t:{value:0}, sp:{value:1}},
  vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:`uniform vec3 c1; uniform vec3 c2; uniform float t; uniform float sp; varying vec3 vP;
    void main(){ vec2 d = vP.xy; float a = atan(d.y, d.x); float r = length(d);
      float rays = smoothstep(.35, .65, fract(a*7.0/3.14159 + t*.15*sp));
      vec3 c = mix(c2, c1, rays*.55 + .45*smoothstep(.0, .9, 1.0 - r));
      gl_FragColor = vec4(c, 1.); }`});
const bg = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), bgMat); sc.add(bg);
const hemi = new THREE.HemisphereLight('#ffffff', '#555566', 1.3); sc.add(hemi);
const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(3, 6, 8); sc.add(key);
const rim = new THREE.DirectionalLight('#ffffff', 1.6); rim.position.set(-4, 3, -6); sc.add(rim);
// 발밑 빛 고리
const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 64), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.7, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide}));
ring.rotation.x = -Math.PI/2; sc.add(ring);
// 속도선(옆으로 흐르는 줄)
const streaks = new THREE.Group(); sc.add(streaks);
for (let k = 0; k < 40; k++){ const m = new THREE.Mesh(new THREE.PlaneGeometry(3 + Math.random()*4, .05), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.5, blending:THREE.AdditiveBlending, depthWrite:false}));
  m.position.set((Math.random() - .5)*30, (Math.random() - .5)*10 + 1.5, -4 - Math.random()*8); m.userData.v = 14 + Math.random()*16; streaks.add(m); }

let active = null; const SH = new THREE.Vector3();
export const cutinActive = () => !!active;
function resize(){ cam.aspect = innerWidth/innerHeight; cam.fov = cam.aspect < .9 ? 52 : 40; cam.updateProjectionMatrix(); }

// opt: {title, sub, c1, c2, mon|skin, pose, anim, height, fx:'storm'|'speed'|'sparkle'|'coins'|'rain'|'confetti'|'smoke', icon, sound}
export async function cutIn(G, opt, Sound){
  resize();
  // 주인공 준비
  let subj = null, upd = null;
  if (opt.mon){ const gl = await fetchMonSafe(opt.mon); const a = new Actor(gl, opt.height || 2.2); subj = a.wrap; upd = dt => a.update(dt); subj.userData.actor = a; }
  else if (opt.skin){ const d = await makeTrainer(opt.skin, opt.height || 2.0); subj = d.root; upd = dt => d.update(dt); subj.userData.doll = d; }
  else if (opt.object){ subj = opt.object; }
  let bh = 2, bw = 1.5, cy = 1;
  if (subj){ sc.add(subj); subj.position.set(0, 0, 0); subj.rotation.y = opt.face ?? -.35; subj.scale.setScalar(1); subj.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(subj); if (isFinite(bb.max.y)){ bh = bb.max.y - Math.min(0, bb.min.y); bw = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z); cy = (bb.max.y + Math.max(0, bb.min.y))/2; }
    if (subj.userData.actor){ const A = subj.userData.actor; A.update(.05); subj.updateMatrixWorld(true);
      // 지금 자세 그대로의 실제 크기(뼈 변형 포함)
      const box = new THREE.Box3(), tmp = new THREE.Box3(); let any = false;
      subj.traverse(o => { if (o.isSkinnedMesh && o.visible && o.material && o.material.side !== THREE.BackSide){ o.computeBoundingBox(); tmp.copy(o.boundingBox).applyMatrix4(o.matrixWorld); box.union(tmp); any = true; } });
      if (any && isFinite(box.max.y)){ bh = Math.max(box.max.y, A.dims.h*.8); bw = Math.max(box.max.x - box.min.x, box.max.z - box.min.z); cy = bh*.5; }
      else { const dm = A.dims; bh = dm.h; bw = dm.w; cy = bh*.5; } } }
  bgMat.uniforms.c1.value.set(opt.c1 || '#ffd34d'); bgMat.uniforms.c2.value.set(opt.c2 || '#7a3ad8'); bgMat.uniforms.sp.value = opt.fx === 'speed' ? 6 : 1;
  ring.material.color.set(opt.c1 || '#ffffff'); streaks.visible = opt.fx === 'speed';
  hemi.intensity = opt.dark ? .9 : 1.3; key.color.set(opt.keyC || '#ffffff');
  // 글자 띠
  const el = document.getElementById('cutin');
  el.style.setProperty('--c1', opt.c1 || '#ffd34d'); el.style.setProperty('--c2', opt.c2 || '#7a3ad8');
  el.querySelector('.ciTitle').textContent = opt.title; el.querySelector('.ciSub').textContent = opt.sub || ''; el.querySelector('.ciTag').textContent = opt.tag || '이벤트 발생!';
  el.querySelector('.ciIcon').textContent = opt.icon || '!';
  const hadHud = document.body.classList.contains('inBattle'); document.body.classList.add('inBattle');
  el.className = 'on'; void el.offsetWidth; el.classList.add('go');
  Sound && Sound.play('banner'); Sound && opt.sound && Sound.play(opt.sound, {delay:.35});
  let T = 0, burst = false, flashT = 0; const dur = opt.dur || 3.2;
  const a = subj && subj.userData.actor, d = subj && subj.userData.doll;
  if (a) a.play(opt.anim && a.has(opt.anim) ? opt.anim : (a.has('roar') ? 'roar' : 'glad'), true);
  if (d) d.play(opt.pose || 'cheer', 3);
  active = true;
  await new Promise(res => {
    G.cutinRender = (dt, time) => {
      T += dt; bgMat.uniforms.t.value = time; fx.update(dt); upd && upd(dt);
      // 카메라: 가까이서 시작해 살짝 물러나며 돈다
      const k = Math.min(1, T/.9), e = 1 - (1 - k)**3, h = (opt.height || 2.2);
      // 화면 높이의 약 45%를 차지하게, 가로로 넓으면 가로 기준으로
      const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov)/2), fitH = bh*1.12/(.9*tv), fitW = bw*1.12/(.9*tv*cam.aspect)*.85;
      const ang = -.35 + T*.12, dist = Math.max(fitH, fitW*.5, 1.8)*(1.12 - e*.12);
      cam.position.set(Math.sin(ang)*dist, cy + bh*.12, Math.cos(ang)*dist); cam.lookAt(0, cy + bh*.08, 0);
      if (subj){ const s = T < .45 ? (1 - Math.cos(Math.min(1, T/.45)*Math.PI))*.5*1.12 : 1.12 - Math.min(.12, (T - .45)*.4); subj.scale.setScalar(Math.max(.01, s)); if (opt.float) subj.position.y = .4 + Math.sin(time*2.2)*.15; }
      ring.scale.setScalar(1 + Math.sin(time*4)*.06); ring.position.y = .02;
      for (const m of streaks.children){ m.position.x -= m.userData.v*dt; if (m.position.x < -15) m.position.x = 15; }
      // 효과
      if (!burst && T > .45){ burst = true; fx.ring(new THREE.Vector3(0, .1, 0), opt.c1 || '#ffffff', {face:'up', r0:.5, r1:5, dur:.5}); fx.emit({at:new THREE.Vector3(0, h*.5, 0), n:70, spread:4, life:.9, c0:'#ffffff', c1:opt.c1 || '#ffd34d', s0:.3, s1:.04, glow:true}); fx.shakeIt && fx.shakeIt(.12, .3); }
      const r = Math.random();
      if (opt.fx === 'storm' && r < .04){ flashT = .12; fx.bolt && fx.bolt(new THREE.Vector3((Math.random() - .5)*6, 9, -3), new THREE.Vector3((Math.random() - .5)*3, 0, -2), '#e8e0ff'); }
      if (opt.fx === 'sparkle' && r < .7) fx.emit({at:new THREE.Vector3((Math.random() - .5)*4, Math.random()*3.5, (Math.random() - .5)*2), n:1, life:1, c0:'#ffffff', c1:opt.c1, s0:.14, s1:.02, glow:true});
      if (opt.fx === 'coins' && r < .8) fx.emit({at:new THREE.Vector3((Math.random() - .5)*5, 5, (Math.random() - .5)*2), v:new THREE.Vector3(0, -1, 0), n:1, life:1.4, grav:6, c0:'#fff3a0', c1:'#ffb300', s0:.2, s1:.16});
      if (opt.fx === 'rain') for (let n = 0; n < 4; n++) fx.emit({at:new THREE.Vector3((Math.random() - .5)*8, 6, (Math.random() - .5)*4), v:new THREE.Vector3(-.4, -9, 0), n:1, life:.7, c0:'#e6f4ff', c1:'#8fc4ff', s0:.06, s1:.06});
      if (opt.fx === 'rain' && r < .015) flashT = .1;
      if (opt.fx === 'confetti' && r < .8) fx.emit({at:new THREE.Vector3((Math.random() - .5)*5, 5, (Math.random() - .5)*2), v:new THREE.Vector3(0, -1.5, 0), n:1, life:1.6, grav:2, c0:['#ff5a5a', '#ffd34d', '#5fcf5a', '#3aa6ff', '#ff6ad5'][Math.floor(Math.random()*5)], c1:'#ffffff', s0:.14, s1:.1});
      if (opt.fx === 'smoke' && r < .5) fx.emit({at:new THREE.Vector3((Math.random() - .5)*4, .2, (Math.random() - .5)*2), v:new THREE.Vector3(0, .8, 0), n:1, life:1.4, smoke:true, c0:'#5a5560', c1:'#1a1820', s0:.5, s1:1.4, a:.5});
      if (opt.fx === 'speed' && r < .6) fx.emit({at:new THREE.Vector3(-.6, .2, 0), v:new THREE.Vector3(-6, .5, 0), n:1, life:.5, smoke:true, c0:'#f2e6cf', c1:'#c9b48e', s0:.3, s1:.8, a:.5});
      flashT = Math.max(0, flashT - dt); hemi.intensity = (opt.dark ? .9 : 1.3) + flashT*12;
      const sh = fx.shakeOffset(dt, SH); cam.position.add(sh); renderer.render(sc, cam); cam.position.sub(sh);
      if (T > dur){ G.cutinRender = null; res(); }
    };
  });
  el.classList.add('out'); await new Promise(r => setTimeout(r, 380)); el.className = '';
  if (!hadHud) document.body.classList.remove('inBattle');
  if (subj) sc.remove(subj);
  active = null;
}
