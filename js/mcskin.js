// 마인크래프트 스킨(64×64) 인형: 머리·몸·팔·다리에 관절이 있고, 겉옷 층까지 입힌다.
// 스킨: Radical Cobblemon Trainer Textures Plus (LGPL-3.0)
import * as THREE from 'three';

const PX = 1/16;
const loader = new THREE.TextureLoader();
const texCache = {};
function skinTex(url){ return texCache[url] ||= new Promise((res, rej) => loader.load(url, t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; res(t); }, undefined, rej)); }
// 박스 하나에 마크식 UV를 입힌다. (u,v)=텍스처 위치, w,h,d=픽셀 크기
function box(tex, u, v, w, h, d, inflate = 0, mat){
  const g = new THREE.BoxGeometry((w + inflate*2)*PX, (h + inflate*2)*PX, (d + inflate*2)*PX);
  const R = (x, y, ww, hh) => [x/64, 1 - y/64, (x + ww)/64, 1 - (y + hh)/64];
  // 순서: +x(왼팔 쪽), -x, +y, -y, +z(앞), -z(뒤)
  const faces = [R(u + d + w, v + d, d, h), R(u, v + d, d, h), R(u + d, v, w, d), R(u + d + w, v, w, d), R(u + d, v + d, w, h), R(u + 2*d + w, v + d, w, h)];
  const uv = g.attributes.uv;
  faces.forEach(([x0, y0, x1, y1], f) => { const o = f*4; uv.setXY(o, x0, y0); uv.setXY(o + 1, x1, y0); uv.setXY(o + 2, x0, y1); uv.setXY(o + 3, x1, y1); });
  uv.needsUpdate = true;
  return new THREE.Mesh(g, mat);
}
// 슬림 팔(3픽셀)인지: 팔 앞면 오른쪽 열이 비어 있으면 슬림
async function isSlim(url){
  const img = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = url; });
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  return g.getImageData(54, 20, 1, 1).data[3] === 0;
}
export async function makeTrainer(url, height = 1.8){
  const tex = await skinTex(url), slim = await isSlim(url), aw = slim ? 3 : 4;
  const base = new THREE.MeshLambertMaterial({map:tex, alphaTest:.5});
  const over = new THREE.MeshLambertMaterial({map:tex, alphaTest:.5, side:THREE.DoubleSide});
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const part = (pivotY, pivotX, mk) => { const p = new THREE.Group(); p.position.set(pivotX*PX, pivotY*PX, 0); mk.forEach(m => p.add(m)); body.add(p); return p; };
  // 다리 (엉덩이 높이 12)
  const legR = part(12, -2, [box(tex, 0, 16, 4, 12, 4, 0, base), box(tex, 0, 32, 4, 12, 4, .25, over)]);
  const legL = part(12, 2, [box(tex, 16, 48, 4, 12, 4, 0, base), box(tex, 0, 48, 4, 12, 4, .25, over)]);
  [legR, legL].forEach(p => p.children.forEach(m => m.position.y = -6*PX));
  // 몸통
  const torso = part(18, 0, [box(tex, 16, 16, 8, 12, 4, 0, base), box(tex, 16, 32, 8, 12, 4, .25, over)]);
  // 팔 (어깨 높이 22)
  const armR = part(22, -(4 + aw/2), [box(tex, 40, 16, aw, 12, 4, 0, base), box(tex, 40, 32, aw, 12, 4, .25, over)]);
  const armL = part(22, 4 + aw/2, [box(tex, 32, 48, aw, 12, 4, 0, base), box(tex, 48, 48, aw, 12, 4, .25, over)]);
  [armR, armL].forEach(p => p.children.forEach(m => m.position.y = -4*PX));
  // 머리 (목 24)
  const head = part(24, 0, [box(tex, 0, 0, 8, 8, 8, 0, base), box(tex, 32, 0, 8, 8, 8, .5, over)]);
  head.children.forEach(m => m.position.y = 4*PX);
  body.traverse(o => { if (o.isMesh){ o.castShadow = true; } });
  body.scale.setScalar(height/2);
  const t = {root, head, armR, armL, legR, legL, torso, mode:'idle', t:0, k:0};
  // 동작: idle(숨쉬기·팔 살짝), wave(손 흔들기), throw(공 던지기), cheer(만세), walk
  t.play = (mode, dur) => { t.mode = mode; t.k = 0; t.dur = dur || 0; };
  t.update = dt => {
    t.t += dt; t.k += dt; const s = Math.sin(t.t*2.2);
    head.rotation.set(Math.sin(t.t*.9)*.05, Math.sin(t.t*.6)*.15, 0);
    body.position.y = Math.abs(s)*.004;
    let aR = s*.06, aL = -s*.06, aRz = .05, aLz = -.05, lR = 0, lL = 0;
    if (t.mode === 'wave'){ aR = -2.6 + Math.sin(t.k*9)*.25; aRz = .35 + Math.sin(t.k*9)*.35; }
    if (t.mode === 'throw'){ const k = Math.min(1, t.k/.6); aR = k < .45 ? -2.8*(k/.45) : -2.8 + (k - .45)/.55*3.6; aL = .5*Math.sin(k*Math.PI); torso.rotation.y = Math.sin(k*Math.PI)*.35; if (t.k > .9) t.mode = 'idle'; } else torso.rotation.y *= .9;
    if (t.mode === 'cheer'){ aR = -2.9 + Math.sin(t.k*8)*.15; aL = -2.9 - Math.sin(t.k*8)*.15; aRz = .3; aLz = -.3; body.position.y = Math.abs(Math.sin(t.k*6))*.12; }
    if (t.mode === 'walk'){ const w = Math.sin(t.k*8); aR = w*.7; aL = -w*.7; lR = -w*.7; lL = w*.7; }
    if (t.mode === 'sad'){ aR = .1; aL = .1; head.rotation.x = .45; }
    // 연출용: 쓰다듬기(오른팔을 앞아래로 뻗어 왕복), 앉기, 가리키기, 웃기
    if (t.mode === 'stroke'){ aR = -.9 + Math.sin(t.k*3)*.25; aRz = -.25 + Math.sin(t.k*3)*.15; head.rotation.x = .25; head.rotation.y = -.3; }
    if (t.mode === 'sit' || t.mode === 'stroke'){ lR = -1.45; lL = -1.45; }
    if (t.mode === 'point'){ aR = -1.55; aRz = .05; head.rotation.x = -.05; }
    if (t.mode === 'laugh'){ head.rotation.x = -.35; aR = .2 + Math.sin(t.k*14)*.08; aL = .2 - Math.sin(t.k*14)*.08; body.position.y = Math.abs(Math.sin(t.k*14))*.02; }
    armR.rotation.set(aR, 0, aRz); armL.rotation.set(aL, 0, aLz); legR.rotation.x = lR; legL.rotation.x = lL;
    if (t.dur && t.k > t.dur && t.mode !== 'idle') t.mode = 'idle';
  };
  return t;
}
