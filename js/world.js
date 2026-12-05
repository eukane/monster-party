// 맵: 하늘·바다(고정) + 지방 말판(지형, 흙길, 박힌 칸, 체육관, 마을, 랜드마크, 자연물)
// 말판 부분은 buildWorld()가 지방 정의(BOARD)로 통째로 다시 만든다.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KIND, GYM, GYM_NODES, KINDS, ZONES, zoneOf, NEXT, POS, OUT, BOARD, TILE_Y} from './data.js';
import {assetUrl} from './assets.js';

export const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;

export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 500);
scene.fog = new THREE.Fog('#cdeefc', 60, 140);

/* ---------- 재질 ---------- */
export const ramp = (() => { const d = new Uint8Array([100,100,100,255, 175,175,175,255, 238,238,238,255, 255,255,255,255]); const t = new THREE.DataTexture(d,4,1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
export const toon = (color, extra = {}) => new THREE.MeshToonMaterial({color, gradientMap:ramp, ...extra});
const toonCache = new Map();
function toonFrom(m){
  if (toonCache.has(m)) return toonCache.get(m);
  const t = new THREE.MeshToonMaterial({color:m.color ? m.color.clone() : 0xffffff, map:m.map || null, gradientMap:ramp, transparent:m.transparent, alphaTest:m.alphaTest || 0, side:m.side});
  toonCache.set(m, t); return t;
}

/* ---------- 빛과 하늘 ---------- */
const hemi = new THREE.HemisphereLight('#f6fbff', '#7a9a62', 1.0); scene.add(hemi);
export const sun = new THREE.DirectionalLight('#fff0d4', 2.0);
sun.position.set(16, 30, 10); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, {left:-30, right:30, top:30, bottom:-30, near:1, far:110});
scene.add(sun);
{
  var sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, fog:false,
    uniforms:{top:{value:new THREE.Color('#3f9be0')}, mid:{value:new THREE.Color('#9fd8fb')}, bot:{value:new THREE.Color('#e9f8ff')}},
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.15 ? mix(mid,top,smoothstep(.15,.7,h)) : mix(bot,mid,smoothstep(-.05,.15,h)); gl_FragColor=vec4(c,1.); }'
  }));
  scene.add(sky);
}

/* ---------- 바다 ---------- */
const SEA_Y = -0.42;
const seaGeo = new THREE.PlaneGeometry(400, 400, 120, 120); seaGeo.rotateX(-Math.PI/2);
const seaMat = new THREE.MeshPhongMaterial({color:'#2a9fe0', shininess:90, specular:'#d8f4ff', transparent:true, opacity:0.88});
const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.y = SEA_Y; sea.receiveShadow = true; scene.add(sea);
const seaP = seaGeo.attributes.position, sea0 = Float32Array.from(seaP.array);

/* ---------- 구름 ---------- */
const clouds = [];
{
  const puff = new THREE.IcosahedronGeometry(1, 1), mat = toon('#ffffff', {transparent:true, opacity:0.95});
  for (let k = 0; k < 11; k++){
    const g = new THREE.Group();
    for (let j = 0; j < 5; j++){ const m = new THREE.Mesh(puff, mat); m.position.set((j-2)*1.3, Math.sin(j*1.7)*0.4, Math.cos(j*2.3)*0.6); m.scale.setScalar(1.1 + Math.sin(j*3.1)*0.4); g.add(m); }
    const a = k/11*Math.PI*2, r = 44 + (k%3)*10; g.position.set(Math.cos(a)*r, 18 + (k%4)*3, Math.sin(a)*r); g.scale.setScalar(1.5 + (k%3)*0.5);
    g.userData.a = a; g.userData.r = r; scene.add(g); clouds.push(g);
  }
}

/* ---------- 낮과 밤 ---------- */
const DAY = {hs:'#f6fbff', hg:'#7a9a62', hi:1.0, sc:'#fff0d4', si:2.0, top:'#3f9be0', mid:'#9fd8fb', bot:'#e9f8ff', fog:'#cdeefc', sea:'#2a9fe0', exp:1.0};
const NIGHT = {hs:'#8a9ae0', hg:'#283048', hi:.58, sc:'#b4c4ff', si:.75, top:'#060b24', mid:'#16224e', bot:'#34446e', fog:'#1a244a', sea:'#10345e', exp:1.05};
const stars = (() => { const n = 700, pos = []; for (let k = 0; k < n; k++){ const a = Math.random()*Math.PI*2, e = .12 + Math.random()*1.3, r = 360; pos.push(Math.cos(a)*Math.cos(e)*r, Math.sin(e)*r, Math.sin(a)*Math.cos(e)*r); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({color:'#ffffff', size:1.6, sizeAttenuation:false, transparent:true, opacity:0, fog:false, depthWrite:false})); m.visible = false; scene.add(m); return m; })();
const moon = new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), new THREE.MeshBasicMaterial({color:'#fff6d8', fog:false, transparent:true, opacity:0})); moon.position.set(-120, 170, -220); moon.visible = false; scene.add(moon);
const nightHooks = []; let nightK = 0;
const C1 = new THREE.Color(), C2 = new THREE.Color();
const mix = (a, b, k) => C1.set(a).lerp(C2.set(b), k);
export function setNight(k){
  if (Math.abs(k - nightK) < 1e-3 && k !== 0 && k !== 1) return; nightK = k;
  hemi.color.copy(mix(DAY.hs, NIGHT.hs, k)); hemi.groundColor.copy(mix(DAY.hg, NIGHT.hg, k)); hemi.intensity = THREE.MathUtils.lerp(DAY.hi, NIGHT.hi, k);
  sun.color.copy(mix(DAY.sc, NIGHT.sc, k)); sun.intensity = THREE.MathUtils.lerp(DAY.si, NIGHT.si, k);
  const u = sky.material.uniforms; u.top.value.copy(mix(DAY.top, NIGHT.top, k)); u.mid.value.copy(mix(DAY.mid, NIGHT.mid, k)); u.bot.value.copy(mix(DAY.bot, NIGHT.bot, k));
  scene.fog.color.copy(mix(DAY.fog, NIGHT.fog, k)); seaMat.color.copy(mix(DAY.sea, NIGHT.sea, k));
  stars.visible = moon.visible = k > .02; stars.material.opacity = k; moon.material.opacity = k;
  for (const t of tiles) t.top.material.emissiveIntensity = .55*k;
  for (const g of glows) g.material.opacity = g.userData.a*k; for (const f of nightHooks) f(k);
}
export const isNightNow = () => nightK;
// 깨어진 세계 하늘: 카메라가 그쪽에 가면 k=1로 섞는다(신오는 낮만 있다)
const DWC = {hs:'#c8b4f0', hg:'#2a1a3a', hi:.85, sc:'#e0d0ff', si:1.3, top:'#0c0618', mid:'#2e1a4a', bot:'#5a3a6e', fog:'#2a1a40'};
let dwK = 0;
export function setOtherworld(k){
  if (Math.abs(k - dwK) < 1e-3) return; dwK = k;
  hemi.color.copy(mix(DAY.hs, DWC.hs, k)); hemi.groundColor.copy(mix(DAY.hg, DWC.hg, k)); hemi.intensity = THREE.MathUtils.lerp(DAY.hi, DWC.hi, k);
  sun.color.copy(mix(DAY.sc, DWC.sc, k)); sun.intensity = THREE.MathUtils.lerp(DAY.si, DWC.si, k);
  const u = sky.material.uniforms; u.top.value.copy(mix(DAY.top, DWC.top, k)); u.mid.value.copy(mix(DAY.mid, DWC.mid, k)); u.bot.value.copy(mix(DAY.bot, DWC.bot, k));
  scene.fog.color.copy(mix(DAY.fog, DWC.fog, k));
}
const glows = [];
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,190,1)'); gr.addColorStop(.35, 'rgba(255,200,110,.55)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function addGlow(x, y, z, size = 1.4, a = .9){ const m = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false})); m.position.set(x, y, z); m.scale.setScalar(size); m.userData.a = a; root.add(m); glows.push(m); }

/* ---------- 그림 텍스처 ---------- */
export function iconTex(text, bg){
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(S*.4, S*.34, S*.05, S/2, S/2, S/2); gr.addColorStop(0, new THREE.Color(bg).offsetHSL(0,0,.12).getStyle()); gr.addColorStop(1, bg);
  g.fillStyle = gr; g.beginPath(); g.arc(S/2, S/2, S/2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 10; g.beginPath(); g.arc(S/2, S/2, S/2-16, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowOffsetY = 6;
  g.font = `${text.length>2?74:text.length>1?94:130}px Jua, sans-serif`; g.fillText(text, S/2, S/2+8);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function townTex(text, color){
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#8a5a2b'; g.beginPath(); g.roundRect(4, 4, 504, 120, 22); g.fill(); g.fillStyle = '#fff7e6'; g.beginPath(); g.roundRect(14, 14, 484, 100, 16); g.fill();
  g.fillStyle = color; g.fillRect(14, 96, 484, 18); g.fillStyle = '#2a1d10'; g.font = '62px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function noiseTex(base, var1 = 18, size = 256, specks = 2600){
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size);
  const col = new THREE.Color(base);
  for (let k = 0; k < specks; k++){ const t = col.clone().offsetHSL(0, 0, (Math.random() - .5)*var1/100); g.fillStyle = t.getStyle(); const r = 1 + Math.random()*3; g.fillRect(Math.random()*size, Math.random()*size, r, r); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- 지형 함수(BOARD로부터) ---------- */
const hash = (x,y) => { const s = Math.sin(x*127.1 + y*311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x,y) => { const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf), L=THREE.MathUtils.lerp;
  return L(L(hash(xi,yi),hash(xi+1,yi),u), L(hash(xi,yi+1),hash(xi+1,yi+1),u), v); };
const SS = THREE.MathUtils.smoothstep;
let pathPts = [], landPts = [], landCirc = [], hillDefs = [], G = null; // G: 지형 격자 캐시
const sc = () => BOARD.def.scale || 1;
function nearPath(x, z, pts = pathPts){ let b = 1e9; for (const p of pts){ const d = (p.x-x)**2 + (p.z-z)**2; if (d < b) b = d; } return Math.sqrt(b); }
function landSigned(x, z){ // 음수면 땅 안쪽
  let s = nearPath(x, z, landPts) - 5.2;
  for (const [cx, cz, r] of landCirc) s = Math.min(s, Math.hypot(x-cx, z-cz) - r);
  return s + (vnoise(x*.25 + 3, z*.25) - .5)*2.2;
}
function rawH(x, z){
  const ls = landSigned(x, z), pd = nearPath(x, z);
  let y = (vnoise(x*.3, z*.3) - .5)*.5*SS(pd, 1.4, 3.5);
  const keep = SS(pd, 2.2, 6.5);
  for (const h of hillDefs){ const d = Math.hypot(x-h.x, z-h.z)/h.r; if (d < 1){ const k = h.ring ? Math.max(0, 1 - Math.abs(d - .82)/.2)**2 : (1 - d*d)**2; y += h.h*k*keep*(h.volcano ? 1 : (.85 + vnoise(x*.6, z*.6)*.3)); } }
  if (ls > -1.6) y = THREE.MathUtils.lerp(y, -1.1, SS(ls, -1.6, 1.2));
  if (pd < 1.5 && ls < -.4) y = Math.max(y*SS(pd, .9, 1.5), -.02);
  return y;
}
// 지형 격자에서 보간해서 빠르게
export function groundH(x, z){
  if (!G) return 0;
  const fx = (x - G.x0)/G.step, fz = (z - G.z0)/G.step, i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= G.n || j >= G.n) return -1.1;
  const u = fx - i, v = fz - j, h = (a, b) => G.h[b*(G.n+1) + a];
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(h(i, j), h(i+1, j), u), THREE.MathUtils.lerp(h(i, j+1), h(i+1, j+1), u), v);
}
export const isWater = (x, z) => groundH(x, z) < SEA_Y + .12;

/* ---------- 소품 (Kenney CC0) ---------- */
const templates = {}, batches = new Map();
let root = null; // 말판 전체 묶음
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Sv = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
function place(name, x, y, z, s = 1, ry = 0, sy){
  if (!templates[name]) return;
  if (name === 't_lantern') addGlow(x, y + 1.05*s, z, 2.0*s);
  E.set(0, ry, 0); Q.setFromEuler(E); Sv.set(s, sy ?? s, s); P.set(x, y, z);
  if (!batches.has(name)) batches.set(name, []);
  batches.get(name).push(new THREE.Matrix4().compose(P, Q, Sv));
}
function placeM(name, m){ if (!templates[name]) return; if (!batches.has(name)) batches.set(name, []); batches.get(name).push(m.clone()); }
function flushBatches(){
  for (const [name, mats] of batches){
    for (const part of templates[name].parts){
      const im = new THREE.InstancedMesh(part.geo, part.mat, mats.length);
      mats.forEach((m, k) => { M.multiplyMatrices(m, part.local); im.setMatrixAt(k, M); });
      im.castShadow = templates[name].shadow; im.receiveShadow = true; im.frustumCulled = false; root.add(im);
    }
  }
  batches.clear();
}
export function prop(name, mat){ return templates[name] ? cloneProp(name, mat) : new THREE.Group(); }
function cloneProp(name, mat){
  const g = new THREE.Group();
  for (const part of templates[name].parts){ const m = new THREE.Mesh(part.geo, mat || part.mat); m.applyMatrix4(part.local); m.castShadow = true; m.receiveShadow = true; g.add(m); }
  return g;
}
let rs = 1; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
let taken = [];
const free = (x, z, r, road = .9) => taken.every(t => Math.hypot(t[0]-x, t[1]-z) > t[2] + r) && nearPath(x, z) > r + road && !isWater(x, z);
const claim = (x, z, r) => taken.push([x, z, r]);

/* ---------- 집 짓기: Kenney 벽 조각 + 색 지붕 ---------- */
const roofCache = new Map();
function roofGeo(w, d, h, over = .16){
  const key = [w, d, h].join(); if (roofCache.has(key)) return roofCache.get(key);
  const W = w/2 + over, D = d/2 + over, sh = new THREE.Shape(); sh.moveTo(-W, 0); sh.lineTo(0, h); sh.lineTo(W, 0); sh.lineTo(W, -.08); sh.lineTo(0, h - .1); sh.lineTo(-W, -.08); sh.lineTo(-W, 0);
  const g = new THREE.ExtrudeGeometry(sh, {depth:D*2, bevelEnabled:false}); g.translate(0, 0, -D); g.computeVertexNormals(); roofCache.set(key, g); return g;
}
const roofMats = new Map(); const roofMat = c => { if (!roofMats.has(c)) roofMats.set(c, toon(c)); return roofMats.get(c); };
// x,z: 중심, ry: 정문 방향(+z가 정면), w×d 칸, floors 층, roof 색
export function house(x, z, ry, {w = 2, d = 1, floors = 1, roof = '#d9443a', wood = false, sign = null, signColor = '#d9443a', chimney = false} = {}){
  const y = groundH(x, z), base = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
  const wall = wood ? 't_wall-wood' : 't_wall', door = wood ? 't_wall-wood-door' : 't_wall-door', win = wood ? 't_wall-wood-window-shutters' : 't_wall-window-glass';
  const put = (name, cx, cy, cz, rot) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(1, 1, 1)); placeM(name, base.clone().multiply(m)); };
  const x0 = -(w - 1)/2, z0 = -(d - 1)/2, mid = Math.floor((w - 1)/2);
  for (let f = 0; f < floors; f++) for (let i = 0; i < w; i++) for (let j = 0; j < d; j++){
    const cx = x0 + i, cz = z0 + j;
    if (j === d - 1) put(f === 0 && i === mid ? door : (i % 2 ? win : (f ? win : wall)), cx, f, cz, -Math.PI/2); // 정면 +z
    if (j === 0) put((i + f) % 2 ? win : wall, cx, f, cz, Math.PI/2);
    if (i === w - 1) put(j % 2 || d === 1 ? win : wall, cx, f, cz, 0);
    if (i === 0) put(j % 2 || d === 1 ? win : wall, cx, f, cz, Math.PI);
  }
  // 지붕(용마루는 긴 쪽 방향)
  const long = w >= d, rw = long ? d : w, rd = long ? w : d, h = .45 + rw*.28;
  const rf = new THREE.Mesh(roofGeo(rw, rd, h), roofMat(roof)); rf.position.set(x, y + floors, z); rf.rotation.y = ry + (long ? Math.PI/2 : 0); rf.castShadow = true; rf.receiveShadow = true; root.add(rf);
  // 지붕 아래 박공 벽(흰 삼각형)
  const tri = new THREE.Shape(); tri.moveTo(-rw/2, 0); tri.lineTo(0, h - .06); tri.lineTo(rw/2, 0); tri.lineTo(-rw/2, 0);
  const tg = new THREE.ShapeGeometry(tri), tm = toon(wood ? '#c79a62' : '#f3ead8', {side:THREE.DoubleSide});
  for (const s of [-1, 1]){ const t = new THREE.Mesh(tg, tm); const off = new THREE.Vector3(0, 0, s*rd/2*.995).applyEuler(new THREE.Euler(0, ry + (long ? Math.PI/2 : 0), 0)); t.position.set(x + off.x, y + floors, z + off.z); t.rotation.y = ry + (long ? Math.PI/2 : 0); root.add(t); }
  if (chimney){ const c = new THREE.Vector3(x0 + .2, 0, 0).applyEuler(new THREE.Euler(0, ry, 0)); place('t_chimney', x + c.x, y + floors + .2, z + c.z, 1, ry); }
  if (sign){ const sg = new THREE.Mesh(new THREE.PlaneGeometry(.9, .45), new THREE.MeshLambertMaterial({map:signTex(sign, signColor), transparent:true}));
    const off = new THREE.Vector3(0, 0, d/2 + .03).applyEuler(new THREE.Euler(0, ry, 0)); sg.position.set(x + off.x, y + floors - .2, z + off.z); sg.rotation.y = ry; root.add(sg); }
  { const dl = new THREE.Vector3(0, 0, d/2 + .25).applyEuler(new THREE.Euler(0, ry, 0)); addGlow(x + dl.x, y + .85, z + dl.z, 1.1, .8); }
  claim(x, z, Math.max(w, d)*.62 + .2);
}
const signCache = new Map();
function signTex(text, color){
  const key = text + color; if (signCache.has(key)) return signCache.get(key);
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.roundRect(6, 6, 244, 116, 26); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 8; g.stroke();
  g.fillStyle = '#fff'; g.font = '64px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; signCache.set(key, t); return t;
}

/* ---------- 칸 ---------- */
export const tiles = [];
export function outward(i){ return OUT[i] ? OUT[i].clone() : new THREE.Vector3(0, 0, 1); }

/* ---------- 체육관 ---------- */
export const gyms = {};
const flags = [];
function buildGym(i){
  const gym = GYM[i];
  // 길에서 떨어진 쪽에 짓는다
  let best = null;
  for (let k = 0; k < 24; k++) for (const dist of [3.0, 3.5, 4.1, 4.8]){
    const ang = Math.atan2(OUT[i].z, OUT[i].x) + k/24*Math.PI*2, p = POS[i].clone().add(new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang)).multiplyScalar(dist));
    const np = nearPath(p.x, p.z), crowd = taken.some(t => Math.hypot(t[0]-p.x, t[1]-p.z) < t[2] + 1.9);
    const sco = Math.min(np, 3.2) - (isWater(p.x, p.z) || groundH(p.x, p.z) > .8 ? 9 : 0) - (crowd ? 6 : 0) - dist*.25 - Math.min(k, 24 - k)*.04;
    if (!best || sco > best.s) best = {p, s:sco}; }
  const p = best.p;
  const g = new THREE.Group(); g.position.set(p.x, groundH(p.x, p.z), p.z); g.lookAt(POS[i].x, g.position.y, POS[i].z); root.add(g);
  const white = toon('#f7f4ec'), col = toon(gym.c), dark = toon('#2a2733');
  const S = 1.25; g.scale.setScalar(S);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.2, .95, 40), white); body.position.y = .475; body.castShadow = body.receiveShadow = true; g.add(body);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, .14, 40), toon('#d9d4c6')); foot.position.y = .07; foot.receiveShadow = true; g.add(foot);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.135, 1.135, .16, 40, 1, true), col); band.position.y = .78; g.add(band);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.14, 40, 16, 0, Math.PI*2, 0, Math.PI/2), col); dome.position.y = .95; dome.scale.y = .78; dome.castShadow = true; g.add(dome);
  for (let k = 0; k < 4; k++){ const rib = new THREE.Mesh(new THREE.TorusGeometry(1.15, .035, 6, 40, Math.PI), white); rib.position.y = .95; rib.scale.y = .78; rib.rotation.y = k*Math.PI/4; g.add(rib); }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .16, 20), white); crown.position.y = 1.86; g.add(crown);
  const door = new THREE.Mesh(new THREE.BoxGeometry(.56, .62, .1), dark); door.position.set(0, .31, 1.14); g.add(door);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 8, 20, Math.PI), col); arch.position.set(0, .62, 1.17); g.add(arch);
  for (const x of [-.3, .3]){ const post = new THREE.Mesh(new THREE.BoxGeometry(.1, .62, .14), col); post.position.set(x, .31, 1.17); g.add(post); }
  const step = new THREE.Mesh(new THREE.BoxGeometry(.8, .08, .3), toon('#d9d4c6')); step.position.set(0, .04, 1.3); g.add(step);
  const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), toon('#ffffff', {emissive:gym.c, emissiveIntensity:.45})); cap.position.set(0, 2.18, 0); g.add(cap);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshLambertMaterial({map:iconTex(gym.type, gym.c)}));
  sign.position.set(0, 1.12, 1.0); sign.rotation.x = -0.5; g.add(sign);
  const signBack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 32), white); signBack.rotation.x = Math.PI/2 - 0.5; signBack.position.set(0, 1.11, .97); g.add(signBack);
  const fl = [];
  for (const x of [-1.25, 1.25]){ const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, 1.7, 8), white); pole.position.set(x, .85, .75); g.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(.42, .26), new THREE.MeshLambertMaterial({color:gym.c, side:THREE.DoubleSide})); flag.position.set(x + (x > 0 ? .21 : -.21), 1.55, .75); g.add(flag); flags.push(flag); fl.push(flag); }
  // 마을 이름 간판
  const town = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .43), new THREE.MeshLambertMaterial({map:townTex(gym.town, gym.c), side:THREE.DoubleSide, transparent:true}));
  town.position.set(0, 2.55, .2); g.add(town);
  // 정문 앞 길(칸까지)
  const len = g.position.distanceTo(new THREE.Vector3(POS[i].x, g.position.y, POS[i].z))/S;
  const walk = new THREE.Mesh(new THREE.PlaneGeometry(.7, len), new THREE.MeshLambertMaterial({color:'#e8dcc4'})); walk.rotation.x = -Math.PI/2; walk.position.set(0, .03, len/2 + .6); walk.receiveShadow = true; g.add(walk);
  claim(p.x, p.z, 2.0);
  gyms[i] = {root:g, roof:dome, cap, sign, col, flags:fl, town};
}
export function refreshGyms(){} // 말판을 지방마다 새로 지으므로 따로 칠할 것이 없다

/* 활성 체육관 빛기둥 */
const beamMat = new THREE.ShaderMaterial({transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, side:THREE.DoubleSide,
  uniforms:{c:{value:new THREE.Color('#fff2a0')}, t:{value:0}},
  vertexShader:'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:'uniform vec3 c; uniform float t; varying vec2 vUv; void main(){ float a=(1.-vUv.y)*0.55*(0.75+0.25*sin(vUv.y*20.-t*4.)); gl_FragColor=vec4(c*a,a); }'});
export const beam = new THREE.Group();
{
  const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 14, 32, 1, true), beamMat); cyl.position.y = 7; beam.add(cyl);
  const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 8), toon('#ffd34d', {emissive:'#b07800', emissiveIntensity:.45}));
  badge.rotation.x = Math.PI/2; badge.position.y = 2.4; beam.add(badge); beam.userData.badge = badge;
  const sparkGeo = new THREE.OctahedronGeometry(0.07, 0), sparkMat = new THREE.MeshBasicMaterial({color:'#fff6c0'});
  beam.userData.sparks = Array.from({length:14}, (_, k) => { const s = new THREE.Mesh(sparkGeo, sparkMat); s.userData.o = k/14; beam.add(s); return s; });
  beam.visible = false; scene.add(beam);
}
export function setActiveGym(i){
  beam.visible = i != null; if (i == null) return;
  beam.position.copy(POS[i]).setY(TILE_Y);
  beamMat.uniforms.c.value.set(GYM[i].c).lerp(new THREE.Color('#ffffff'), 0.45);
}

/* ---------- 소품 파일 불러오기 ---------- */
export async function loadEnvironment(onProgress){
  const g = await new GLTFLoader().loadAsync(assetUrl('env'), onProgress);
  g.scene.updateMatrixWorld(true);
  for (const node of g.scene.children){
    const parts = [];
    node.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
    node.traverse(o => { if (o.isMesh) parts.push({geo:o.geometry, mat:toonFrom(o.material), local:new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)}); });
    templates[node.name] = {parts, shadow:true};
  }
  for (const n of ['flower_redA','flower_yellowA','flower_purpleA','flower_redB','flower_yellowB','flower_purpleB','flower_yellowC','flower_redC','grass','grass_large','grass_leafs','lily_large','lily_small','plant_bushSmall']) if (templates[n]) templates[n].shadow = false;
  buildWorld();
}

/* ---------- 말판 짓기 ---------- */
export const deco = {anim:[]}; // 랜드마크의 움직이는 부분
let builtFor = null;
export const builtBoard = () => builtFor;
export function buildWorld(){
  if (!Object.keys(templates).length || !BOARD.def) return;
  if (root){ scene.remove(root); root.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); }
  const T0 = performance.now(); root = new THREE.Group(); scene.add(root); builtFor = BOARD.def.key;
  tiles.length = 0; glows.length = 0; nightHooks.length = 0; for (const k of Object.keys(gyms)) delete gyms[k]; flags.length = 0; deco.anim.length = 0; taken = []; rs = 20240607;
  const def = BOARD.def, S = sc();
  // 길 위 점들
  pathPts = []; landPts = [];
  for (const e of BOARD.edges){ const n = Math.ceil(e.len/.7); for (let k = 0; k <= n; k++){ const p = e.curve.getPointAt(k/n); pathPts.push(p); if (!e.sea) landPts.push(p); } }
  landCirc = (def.land || []).map(([x, z, r]) => [x*S, z*S, r*S]);
  hillDefs = (def.hills || []).map(h => ({...h, x:h.at[0]*S, z:h.at[1]*S, r:h.r*S}));
  // 범위
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of POS.slice(0, BOARD.dw ? BOARD.dw.first : POS.length)){ x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  const cx = (x0 + x1)/2, cz = (z0 + z1)/2, half = Math.max(x1 - x0, z1 - z0)/2 + 14;
  BOARD.bounds = {x0, x1, z0, z1, cx, cz};
  // 지형 높이 격자
  const N = 230; G = null;
  const grid = {n:N, x0:cx - half, z0:cz - half, step:half*2/N, h:new Float32Array((N+1)*(N+1))};
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) grid.h[j*(N+1) + i] = rawH(grid.x0 + i*grid.step, grid.z0 + j*grid.step);
  G = grid;
  // 지형 메시 + 색
  {
    const geo = new THREE.PlaneGeometry(half*2, half*2, N, N); geo.rotateX(-Math.PI/2); geo.translate(cx, 0, cz);
    const pos = geo.attributes.position, col = [];
    const cz5 = ZONES.map(z => new THREE.Color(z.g)), meadow = new THREE.Color('#8ccf5c'), sand = new THREE.Color('#f0dda2'), wet = new THREE.Color('#d6c08a'), rock = new THREE.Color('#9b8f82'), ash = new THREE.Color('#6b5a52'), snowC = new THREE.Color('#f4f8fb'), tmp = new THREE.Color(), c = new THREE.Color();
    // 구역 색은 가까운 칸들의 가중 평균
    for (let k = 0; k < pos.count; k++){
      const x = pos.getX(k), z = pos.getZ(k), y = groundH(x, z);
      let ws = 0; c.setRGB(0, 0, 0);
      for (let i = 0; i < POS.length; i += 1){ const dx = x - POS[i].x, dz = z - POS[i].z, d2 = dx*dx + dz*dz; if (d2 > 90) continue; const w = Math.exp(-d2/14); ws += w; tmp.copy(cz5[zoneOf(i)]).multiplyScalar(w); c.add(tmp); }
      if (ws > 1e-4) c.multiplyScalar(1/ws); else c.copy(meadow);
      c.lerp(meadow, Math.max(0, .35 - ws*.5));
      if (y > .9){ let rk = 0, ak = 0; for (const h of hillDefs){ const d = Math.hypot(x-h.x, z-h.z)/h.r; if (d < 1){ if (h.rock) rk = Math.max(rk, 1 - d); if (h.volcano) ak = Math.max(ak, 1 - d); } } c.lerp(rock, Math.min(1, rk*2.4)*SS(y, .9, 2.2)); c.lerp(ash, Math.min(1, ak*3)); for (const h of hillDefs) if (h.snow){ const d = Math.hypot(x-h.x, z-h.z)/h.r; if (d < 1) c.lerp(snowC, SS(y, 1.6, 3.2)); } }
      c.lerp(sand, SS(y, .05, -.35)); if (y < -.45) c.copy(wet);
      c.offsetHSL(0, 0, (vnoise(x*.7 + 9, z*.7) - .5)*.08);
      pos.setY(k, y); col.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true})); land.receiveShadow = true; root.add(land);
  }
  buildRoads();
  buildTiles();
  for (const i of GYM_NODES) buildGym(i);
  // 풀숲 칸 옆은 야생 포켓몬 자리라 비워 둔다
  for (let i = 0; i < POS.length; i++) if (KINDS[i] === 'grass'){ const q = POS[i].clone().add(OUT[i].clone().multiplyScalar(2.2)); claim(q.x, q.z, 1.4); }
  if (def.decorate) def.decorate(api);
  towns();
  nature();
  flushBatches();
  setNight(nightK);
}

/* 흙길: 길 띠(테두리 + 본바닥) / 바닷길: 나무 데크 */
function ribbon(curve, len, w, y, mat, step = .35){
  const n = Math.max(2, Math.ceil(len/step)), pos = [], uv = [], idx = [];
  for (let k = 0; k <= n; k++){
    const t = k/n, p = curve.getPointAt(t), tg = curve.getTangentAt(t); const sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    for (const s of [-1, 1]){ const q = p.clone().addScaledVector(sd, s*w/2); pos.push(q.x, Math.max(groundH(q.x, q.z), groundH(p.x, p.z)) + y, q.z); uv.push(s < 0 ? 0 : 1, t*len/2); }
    if (k < n){ const a = k*2; idx.push(a, a+1, a+2, a+1, a+3, a+2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m); return m;
}
const roadMats = new Map();
function roadMat(color, edge){
  const key = color + edge; if (roadMats.has(key)) return roadMats.get(key);
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); const base = new THREE.Color(color);
  g.fillStyle = edge ? base.clone().offsetHSL(0, -.05, -.16).getStyle() : color; g.fillRect(0, 0, 64, 256);
  if (!edge){ for (let k = 0; k < 900; k++){ g.fillStyle = base.clone().offsetHSL(0, 0, (Math.random() - .5)*.12).getStyle(); const r = 1 + Math.random()*2.5; g.fillRect(Math.random()*64, Math.random()*256, r, r); }
    const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, 'rgba(90,60,30,.22)'); gr.addColorStop(.18, 'rgba(0,0,0,0)'); gr.addColorStop(.82, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(90,60,30,.22)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 256); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.MeshLambertMaterial({map:t, polygonOffset:true, polygonOffsetFactor:edge ? -1 : -2, polygonOffsetUnits:edge ? -1 : -2}); roadMats.set(key, m); return m;
}
function buildRoads(){
  const plank = new THREE.MeshLambertMaterial({map:plankTex()});
  for (const e of BOARD.edges){
    const col = ZONES[e.zone].road || '#d9b98a';
    if (e.sea){
      // 데크: 판자 띠 + 기둥 + 난간
      const deck = ribbon(e.curve, e.len, 1.9, 0, plank); deck.position.y = 0; deck.geometry.attributes.position.array.forEach((v, k, a) => { if (k % 3 === 1) a[k] = .02; }); deck.geometry.attributes.position.needsUpdate = true; deck.geometry.computeVertexNormals(); deck.castShadow = true;
      const n = Math.ceil(e.len/1.6);
      for (let k = 0; k <= n; k++){ const t = k/n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
        for (const s of [-1, 1]){ const q = p.clone().addScaledVector(sd, s*1.0); if (!isWater(q.x, q.z)) continue;
          const post = new THREE.Mesh(postGeo, postMat); post.position.set(q.x, -.4, q.z); post.castShadow = true; root.add(post);
          const rail = new THREE.Mesh(postGeo, postMat); rail.scale.set(.6, .35, .6); rail.position.set(q.x, .3, q.z); root.add(rail); } }
      const rails = [-1, 1].map(s => { const pts = []; for (let k = 0; k <= 60; k++){ const t = k/60, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize(); pts.push(p.clone().addScaledVector(sd, s*1.0).setY(.42)); } return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, .035, 5), postMat); });
      rails.forEach(r => { r.castShadow = true; root.add(r); });
      continue;
    }
    ribbon(e.curve, e.len, 2.35, .03, roadMat(col, true));
    ribbon(e.curve, e.len, 1.95, .045, roadMat(col, false));
  }
  // 갈림목·합류점 둥근 바닥
  for (let i = 0; i < POS.length; i++){
    const deg = NEXT(i).length + BOARD.prevOf[i].length; if (deg <= 2) continue;
    const e = BOARD.edges.find(x => x.ids.includes(i) && !x.sea); if (!e) continue;
    const col = ZONES[zoneOf(i)].road || '#d9b98a';
    for (const [r, y, edge] of [[1.55, .035, true], [1.35, .05, false]]){ const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), roadMat(col, edge)); m.rotation.x = -Math.PI/2; m.position.set(POS[i].x, groundH(POS[i].x, POS[i].z) + y, POS[i].z); m.receiveShadow = true; root.add(m); }
  }
  // 갈림길 바닥 화살표
  for (let i = 0; i < POS.length; i++){
    if (NEXT(i).length < 2) continue;
    for (const n of NEXT(i)){ if (POS[n].distanceTo(POS[i]) > 30) continue; const d = POS[n].clone().sub(POS[i]).setY(0).normalize(), p = POS[i].clone().addScaledVector(d, 1.25);
      const a = new THREE.Mesh(floorArrow, floorArrowMat); a.rotation.y = Math.atan2(d.x, d.z); a.position.set(p.x, groundH(p.x, p.z) + .07, p.z); root.add(a); }
  }
}
const postGeo = new THREE.CylinderGeometry(.08, .1, 1.0, 8), postMat = toon('#8a5a32');
const floorArrow = (() => { const sh = new THREE.Shape(); sh.moveTo(0, .5); sh.lineTo(.36, .1); sh.lineTo(.13, .1); sh.lineTo(.13, -.35); sh.lineTo(-.13, -.35); sh.lineTo(-.13, .1); sh.lineTo(-.36, .1); sh.lineTo(0, .5);
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI/2); g.scale(1, 1, -1); return g; })();
const floorArrowMat = new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.85, side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-4, polygonOffsetUnits:-4});
function plankTex(){
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  for (let k = 0; k < 16; k++){ g.fillStyle = new THREE.Color('#b98552').offsetHSL(0, 0, (Math.sin(k*7.1)*.5)*.08).getStyle(); g.fillRect(0, k*16, 128, 15); g.fillStyle = 'rgba(60,30,10,.45)'; g.fillRect(0, k*16 + 15, 128, 1.5); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* 칸: 길에 박힌 얇은 원판 */
function buildTiles(){
  const baseGeo = new THREE.CylinderGeometry(.8, .86, .16, 40), topGeo = new THREE.CircleGeometry(.68, 40), rim = toon('#fbfaf3');
  // 깨어진 세계의 뒤집힌 칸은 글씨도 거꾸로 놓는다
  for (let i = 0; i < POS.length; i++){
    const k = KINDS[i], gym = GYM[i], color = gym ? gym.c : KIND[k].c;
    const y = TILE_Y;
    const base = new THREE.Mesh(baseGeo, rim); base.position.copy(POS[i]).setY(y - .08); base.castShadow = false; base.receiveShadow = true; root.add(base);
    const tex = iconTex(gym ? gym.type : KIND[k].t, color); const top = new THREE.Mesh(topGeo, new THREE.MeshLambertMaterial({map:tex, emissiveMap:tex, emissive:'#ffffff', emissiveIntensity:0}));
    top.rotation.set(-Math.PI/2, 0, BOARD.dw && BOARD.dw.flip.has(i) ? Math.PI : 0); top.position.copy(POS[i]).setY(y + .004); top.receiveShadow = true; root.add(top);
    tiles.push({base, top, y});
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.9, .07, 10, 48), toon('#ffcb05')); ring.rotation.x = -Math.PI/2; ring.position.copy(POS[BOARD.start]).setY(TILE_Y + .02); root.add(ring);
}

/* 마을: 체육관 마을에는 포켓몬센터·프렌들리숍, 나머지는 집 몇 채 */
function towns(){
  const pts = BOARD.def.points, S = sc();
  for (const [k, p] of Object.entries(pts)){
    if (!p.town) continue;
    const ax = p.at[0]*S, az = p.at[1]*S, list = [];
    if (p.gym || p.center) list.push({w:2, d:2, roof:'#e2463c', sign:'P', signColor:'#e2463c', floors:1}, {w:2, d:1, roof:'#2f6fd6', sign:'숍', signColor:'#2f6fd6'});
    const extra = p.houses ?? 3; for (let n = 0; n < extra; n++) list.push({w:pick([1, 2, 2]), d:1, roof:pick(['#c9503f', '#4d7fc4', '#5a9a4a', '#b86a3a', '#8a63b8']), wood:rnd() < .4, chimney:rnd() < .5, floors:rnd() < .25 ? 2 : 1});
    for (const h of list){
      for (let tries = 0; tries < 60; tries++){
        const a = rnd()*Math.PI*2, r = 3 + rnd()*3.8 + tries*.04, x = ax + Math.cos(a)*r, z = az + Math.sin(a)*r;
        if (!free(x, z, Math.max(h.w, h.d)*.62 + .2, 1.05)) continue;
        // 정문은 가장 가까운 길을 본다
        let best = null, bd = 1e9; for (const q of pathPts){ const d = (q.x-x)**2 + (q.z-z)**2; if (d < bd){ bd = d; best = q; } }
        const ry = Math.round(Math.atan2(best.x - x, best.z - z)/(Math.PI/2))*(Math.PI/2);
        house(x, z, ry, h);
        // 앞마당 소품
        const fx = x + Math.sin(ry)*(h.d/2 + .55), fz = z + Math.cos(ry)*(h.d/2 + .55);
        if (rnd() < .6 && free(fx + Math.cos(ry)*.7, fz - Math.sin(ry)*.7, .2, .5)) place(pick(['t_lantern', 'pot_large', 'plant_bushSmall', 'flower_redA', 'flower_yellowA']), fx + Math.cos(ry)*.7, groundH(fx, fz), fz - Math.sin(ry)*.7, 1.1, ry);
        break;
      }
    }
    // 마을 가운데 가로등과 화단
    for (let n = 0; n < 6; n++){ const a = rnd()*Math.PI*2, r = 2 + rnd()*4, x = ax + Math.cos(a)*r, z = az + Math.sin(a)*r; if (!free(x, z, .3, .4)) continue; place(pick(['t_lantern', 'flower_purpleA', 'flower_redB', 't_hedge']), x, groundH(x, z), z, 1.3, rnd()*6); claim(x, z, .3); }
  }
}

/* 자연물: 구역마다 다른 나무·바위·꽃 */
const ZP = [
  {big:['tree_pineTallA_detailed','tree_pineRoundA','tree_oak','tree_default','tree_detailed','tree_cone'], bs:[2.2, 3.2], small:['plant_bush','plant_bushLarge','mushroom_redGroup','stump_round','log','flower_redA','flower_yellowA','grass_large'], ss:[1.4, 2.1], dens:.9},
  {big:['tree_palmTall','tree_palmDetailedTall','tree_palmBend','tree_palmShort','tree_default'], bs:[2.3, 3.1], small:['rock_smallA','rock_smallC','plant_bush','canoe','grass_large','flower_yellowC'], ss:[1.4, 2.0], dens:.55},
  {big:['t_tree-high-round','tree_default','tree_fat'], bs:[1.2, 1.6], small:['t_lantern','t_hedge','t_cart','plant_bushDetailed','flower_purpleB','t_stall-bench'], ss:[1.1, 1.4], dens:.45},
  {big:['rock_tallA','rock_tallE','rock_tallG','stone_tallB','tree_palmShort'], bs:[2.0, 3.0], small:['rock_largeA','rock_largeC','rock_smallA','log','cactus_tall'], ss:[1.6, 2.4], dens:.55},
  {big:['tree_fat','tree_oak','tree_palmBend','tree_detailed'], bs:[2.3, 3.2], small:['plant_bushLarge','plant_bushTriangle','grass_large','grass_leafs','crops_cornStageD','crops_wheatStageB','flower_redC'], ss:[1.5, 2.3], dens:.85}
];
function nature(){
  const b = BOARD.bounds, pad = 12;
  const nearestZone = (x, z) => { let bd = 1e9, bz = 0; for (let i = 0; i < POS.length; i++){ const d = (POS[i].x-x)**2 + (POS[i].z-z)**2; if (d < bd){ bd = d; bz = zoneOf(i); } } return bz; };
  for (let n = 0; n < 5200; n++){
    const x = b.x0 - pad + rnd()*(b.x1 - b.x0 + pad*2), z = b.z0 - pad + rnd()*(b.z1 - b.z0 + pad*2);
    const y = groundH(x, z); if (y < SEA_Y + .2) continue;
    const pd = nearPath(x, z); if (pd < 1.8) continue;
    const Z = (BOARD.def.nature || ZP)[nearestZone(x, z)];
    if (rnd() > Z.dens*SS(pd, 1.8, 5)) continue;
    const onHill = y > 1.4;
    const big = rnd() < (pd > 5 ? .62 : .4);
    let name = pick(big ? Z.big : Z.small); if (onHill && rnd() < .7) name = pick(['rock_tallA', 'rock_largeE', 'rock_tallE', 'stone_tallB', 'tree_pineRoundA']);
    const [s0, s1] = big ? Z.bs : Z.ss, s = s0 + rnd()*(s1 - s0), rad = big ? .7 : .4;
    if (!free(x, z, rad)) continue;
    place(name, x, y - .03, z, s, rnd()*Math.PI*2); claim(x, z, rad);
  }
  // 길가 꽃·풀 (칸 사이)
  for (const e of BOARD.edges){ if (e.sea) continue; const n = Math.ceil(e.len/1.2); for (let k = 0; k < n; k++){ const t = (k + .5)/n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t), sd = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
    for (const s of [-1, 1]){ if (rnd() < .45) continue; const q = p.clone().addScaledVector(sd, s*(1.55 + rnd()*.4)); if (!free(q.x, q.z, .18, .2)) continue;
      const zn = e.zone, nm = zn === 2 ? pick(['t_hedge', 'flower_purpleA', 'grass']) : zn === 3 ? pick(['rock_smallA', 'grass']) : pick(['flower_redA', 'flower_yellowA', 'grass', 'grass_large', 'flower_purpleB']);
      place(nm, q.x, groundH(q.x, q.z), q.z, nm.startsWith('t_') ? 1 : 1.5, rnd()*6); claim(q.x, q.z, .18); } } }
  // 바다 연잎·바위
  for (let n = 0; n < 160; n++){ const x = b.x0 - pad + rnd()*(b.x1 - b.x0 + pad*2), z = b.z0 - pad + rnd()*(b.z1 - b.z0 + pad*2), y = groundH(x, z); if (y > -.6 || y < -1.05) continue; if (nearPath(x, z) < 2) continue; place(rnd() < .7 ? (rnd() < .5 ? 'lily_large' : 'lily_small') : 'rock_largeC', x, rnd() < .7 ? SEA_Y + .03 : -.7, z, 1.6 + rnd(), rnd()*6); }
}

// 지방 장식 함수에 넘기는 도구
const api = {
  get root(){ return root; }, THREE, toon, place, placeM, prop:cloneProp, house, groundH, isWater, free, claim, nearPath, rnd:() => rnd(), pick, S:() => sc(), POS, OUT, iconTex, signTex, anim:deco.anim, night:nightHooks, SEA_Y, get edges(){ return BOARD.edges; }
};

/* ---------- 매 프레임 ---------- */
export function updateWorld(dt, time){
  for (let k = 0; k < seaP.count; k++){ const x = sea0[k*3], z = sea0[k*3+2]; seaP.setY(k, Math.sin(x*0.32 + time*1.1)*0.06 + Math.cos(z*0.28 + time*0.9)*0.06); }
  seaP.needsUpdate = true;
  for (const c of clouds){ c.userData.a += dt*0.01; c.position.x = Math.cos(c.userData.a)*c.userData.r; c.position.z = Math.sin(c.userData.a)*c.userData.r; }
  for (const f of deco.anim) f(dt, time);
  if (beam.visible){
    beamMat.uniforms.t.value = time;
    const b = beam.userData.badge; b.rotation.z += dt*2; b.position.y = 2.4 + Math.sin(time*2.5)*0.15;
    for (const s of beam.userData.sparks){ const u = (s.userData.o + time*0.25) % 1; const a = s.userData.o*40 + time; s.position.set(Math.cos(a)*0.8, u*6, Math.sin(a)*0.8); s.scale.setScalar(1 - u); }
  }
  for (const i in gyms){ gyms[i].cap.rotation.y += dt*1.5; }
  flags.forEach((f, k) => { f.rotation.y = Math.sin(time*3 + k)*.35; });
  for (const t of tiles){ if (t.bounce !== undefined){ t.bounce += dt; const k = Math.max(0, 1 - t.bounce*4), d = Math.sin(t.bounce*25)*0.05*k; t.base.position.y = t.y - .08 - d; t.top.position.y = t.y + .004 - d; if (k <= 0) t.bounce = undefined; } }
}
