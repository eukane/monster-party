// 떠오르는 글자, 코인, 파편, 반짝이, 몬스터볼
import * as THREE from 'three';
import {scene, toon} from './world.js';

const list = [];
export function textSprite(text, color = '#fff', stroke = '#1b1f2e', size = 1){
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const g = cv.getContext('2d');
  let fs = 120; g.font = `${fs}px Jua, sans-serif`; while (g.measureText(text).width > 470 && fs > 40){ fs -= 6; g.font = `${fs}px Jua, sans-serif`; }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.lineWidth = 20; g.strokeStyle = stroke; g.strokeText(text, 256, 104); g.fillStyle = color; g.fillText(text, 256, 104);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map:t, depthTest:false, transparent:true}));
  s.scale.set(2.56*size, 1*size, 1); s.renderOrder = 10; return s;
}
export function popText(text, color, at, stroke, size = .9){ const s = textSprite(text, color, stroke, size); s.position.copy(at); scene.add(s); list.push({o:s, t:0, life:1.5, vy:1.1, fade:true}); }
const coinGeo = new THREE.CylinderGeometry(.18, .18, .05, 18), coinMat = toon('#ffc61a', {emissive:'#7a5500', emissiveIntensity:.35});
export function coinBurst(at, n){ for (let k = 0; k < n; k++){ const c = new THREE.Mesh(coinGeo, coinMat); c.position.copy(at); c.rotation.x = Math.PI/2; scene.add(c); const a = k/n*Math.PI*2; list.push({o:c, t:-k*0.06, life:1.0, vel:new THREE.Vector3(Math.cos(a)*1.2, 4.2, Math.sin(a)*1.2), spin:9}); } }
const shardGeo = new THREE.BoxGeometry(.16, .16, .16);
export function shards(at, color, n = 12, speed = 5){ const m = toon(color); for (let k = 0; k < n; k++){ const c = new THREE.Mesh(shardGeo, m); c.position.copy(at); scene.add(c); list.push({o:c, t:0, life:0.9, vel:new THREE.Vector3((Math.random()-.5)*speed, 2 + Math.random()*3, (Math.random()-.5)*speed), spin:10}); } }
const starGeo = new THREE.OctahedronGeometry(.07, 0);
export function sparkles(at, color = '#fff6a0', n = 16){ const m = new THREE.MeshBasicMaterial({color, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false}); for (let k = 0; k < n; k++){ const c = new THREE.Mesh(starGeo, m); c.position.copy(at); scene.add(c); const a = k/n*Math.PI*2; list.push({o:c, t:0, life:1.1, vel:new THREE.Vector3(Math.cos(a)*2.4, 1.5 + Math.random()*2, Math.sin(a)*2.4), spin:6, grav:4, shrink:true}); } }
const leafGeo = new THREE.PlaneGeometry(.14, .22);
export function leaves(at, n = 18){ const m = toon('#3fae4a', {side:THREE.DoubleSide}); for (let k = 0; k < n; k++){ const c = new THREE.Mesh(leafGeo, m); c.position.copy(at).add(new THREE.Vector3((Math.random()-.5)*.8, .2, (Math.random()-.5)*.8)); scene.add(c); list.push({o:c, t:0, life:1.4, vel:new THREE.Vector3((Math.random()-.5)*3, 3 + Math.random()*2.5, (Math.random()-.5)*3), spin:8, grav:7}); } }

export function makeBall(kind = 'poke'){
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.SphereGeometry(.22, 24, 12, 0, Math.PI*2, 0, Math.PI/2), toon(kind === 'superball' ? '#2f6fe0' : kind === 'hyperball' ? '#2b2b33' : '#ee2a35'));
  const bot = new THREE.Mesh(new THREE.SphereGeometry(.22, 24, 12, 0, Math.PI*2, Math.PI/2, Math.PI/2), toon('#f8f8f8'));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(.225, .225, .035, 24), toon('#1d1a26'));
  const btn = new THREE.Mesh(new THREE.CylinderGeometry(.065, .065, .05, 16), toon('#ffffff')); btn.rotation.x = Math.PI/2; btn.position.z = .215;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.068, .018, 8, 18), toon('#1d1a26')); ring.position.z = .225;
  for (const m of [top, bot, band, btn, ring]){ m.castShadow = true; g.add(m); }
  if (kind !== 'poke'){ const sc = kind === 'superball' ? '#ee2a35' : '#f2c200'; for (const sx of [-1, 1]){ const st = new THREE.Mesh(new THREE.BoxGeometry(.06, .05, .22), toon(sc)); st.position.set(sx*.12, .15, 0); st.rotation.z = sx*.5; g.add(st); } }
  g.userData.top = top; return g;
}

export function updateFx(dt){
  for (let k = list.length - 1; k >= 0; k--){
    const f = list[k]; f.t += dt; if (f.t < 0) continue;
    if (f.vel){ f.vel.y -= (f.grav ?? 12) * dt; f.o.position.addScaledVector(f.vel, dt); f.o.rotation.y += (f.spin || 0) * dt; f.o.rotation.x += (f.spin || 0) * dt * .5; }
    if (f.vy) f.o.position.y += f.vy * dt;
    if (f.fade) f.o.material.opacity = Math.min(1, (f.life - f.t) * 2.5);
    if (f.shrink) f.o.scale.setScalar(Math.max(0.01, 1 - f.t / f.life));
    if (f.t > f.life){ scene.remove(f.o); list.splice(k, 1); }
  }
}
