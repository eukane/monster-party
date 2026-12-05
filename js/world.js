// 맵: 지형, 바다, 하늘, 칸, 체육관 건물, 소품 배치
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KIND, GYM, GYM_NODES, KINDS, ZONES, zoneOf, NEXT, POS, TILE_Y} from './data.js';
import {assetUrl} from './assets.js';

export const renderer = new THREE.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;

export const scene = new THREE.Scene();
export const cam = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
scene.fog = new THREE.Fog('#cdeefc', 50, 110);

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
scene.add(new THREE.HemisphereLight('#f6fbff', '#7a9a62', 1.0));
export const sun = new THREE.DirectionalLight('#fff0d4', 2.0);
sun.position.set(16, 28, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
Object.assign(sun.shadow.camera, {left:-24, right:24, top:24, bottom:-24, near:1, far:90});
scene.add(sun);
{
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({
    side:THREE.BackSide, depthWrite:false, fog:false,
    uniforms:{top:{value:new THREE.Color('#3f9be0')}, mid:{value:new THREE.Color('#9fd8fb')}, bot:{value:new THREE.Color('#e9f8ff')}},
    vertexShader:'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader:'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP; void main(){ float h=vP.y; vec3 c = h>0.15 ? mix(mid,top,smoothstep(.15,.7,h)) : mix(bot,mid,smoothstep(-.05,.15,h)); gl_FragColor=vec4(c,1.); }'
  }));
  scene.add(sky);
}

/* ---------- 지형 ---------- */
const hash = (x,y) => { const s = Math.sin(x*127.1 + y*311.7) * 43758.5453; return s - Math.floor(s); };
const vnoise = (x,y) => { const xi=Math.floor(x), yi=Math.floor(y), xf=x-xi, yf=y-yi, u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf), L=THREE.MathUtils.lerp;
  return L(L(hash(xi,yi),hash(xi+1,yi),u), L(hash(xi,yi+1),hash(xi+1,yi+1),u), v); };
const edgeR = ang => 18.4 + vnoise(Math.cos(ang)*3+5, Math.sin(ang)*3+5) * 2.0;
export function groundH(x, z){
  const r = Math.hypot(x,z), e = edgeR(Math.atan2(z,x));
  let near = 99; for (const p of POS) near = Math.min(near, Math.hypot(x-p.x, z-p.z));
  const flat = THREE.MathUtils.smoothstep(near, 1.3, 2.8);
  const inner = THREE.MathUtils.smoothstep(r, e-2.4, e-0.6);
  const n = vnoise(x*0.33, z*0.33)*0.4 + vnoise(x*1.2, z*1.2)*0.08;
  let y = n*flat*(1-inner) - inner*0.32;
  if (r > e-0.6) y -= (r-(e-0.6))*0.9;
  return y;
}
{
  const N = 180, geo = new THREE.PlaneGeometry(52, 52, N, N); geo.rotateX(-Math.PI/2);
  const pos = geo.attributes.position, col = [], cz = ZONES.map(z => new THREE.Color(z.g));
  const meadow = new THREE.Color('#8ccf5c'), sand = new THREE.Color('#f0dda2'), wet = new THREE.Color('#cdb57a'), tmp = new THREE.Color(), c = new THREE.Color();
  for (let k = 0; k < pos.count; k++){
    const x = pos.getX(k), z = pos.getZ(k), r = Math.hypot(x,z), e = edgeR(Math.atan2(z,x));
    const y = groundH(x, z);
    if (r > e) c.copy(wet);
    else {
      let ws = 0; c.setRGB(0,0,0);
      for (let i = 0; i < 40; i++){ const d = Math.hypot(x-POS[i].x, z-POS[i].z), w = Math.exp(-d*d/10); ws += w; tmp.copy(cz[zoneOf(i)]).multiplyScalar(w); c.add(tmp); }
      if (ws > 1e-4) c.multiplyScalar(1/ws); else c.copy(meadow);
      c.lerp(meadow, 1 - Math.min(1, ws*1.4));
      c.lerp(sand, THREE.MathUtils.smoothstep(r, e-2.4, e-0.7));
      c.offsetHSL(0, 0, (vnoise(x*0.7+9, z*0.7) - 0.5) * 0.07);
    }
    pos.setY(k, y); col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({vertexColors:true}));
  land.receiveShadow = true; scene.add(land);
}

/* ---------- 바다 ---------- */
const seaGeo = new THREE.PlaneGeometry(300, 300, 100, 100); seaGeo.rotateX(-Math.PI/2);
const seaMat = new THREE.MeshPhongMaterial({color:'#2a9fe0', shininess:90, specular:'#d8f4ff', transparent:true, opacity:0.9});
const sea = new THREE.Mesh(seaGeo, seaMat); sea.position.y = -0.5; sea.receiveShadow = true; scene.add(sea);
const foam = new THREE.Mesh(new THREE.RingGeometry(17.6, 22.6, 128, 1), new THREE.MeshBasicMaterial({color:'#bff3ff', transparent:true, opacity:0.5, depthWrite:false}));
foam.rotation.x = -Math.PI/2; foam.position.y = -0.44; scene.add(foam);
const seaP = seaGeo.attributes.position, sea0 = Float32Array.from(seaP.array);

/* ---------- 구름 ---------- */
const clouds = [];
{
  const puff = new THREE.IcosahedronGeometry(1, 1), mat = toon('#ffffff', {transparent:true, opacity:0.95});
  for (let k = 0; k < 9; k++){
    const g = new THREE.Group();
    for (let j = 0; j < 5; j++){ const m = new THREE.Mesh(puff, mat); m.position.set((j-2)*1.3, Math.sin(j*1.7)*0.4, Math.cos(j*2.3)*0.6); m.scale.setScalar(1.1 + Math.sin(j*3.1)*0.4); g.add(m); }
    const a = k/9*Math.PI*2, r = 34 + (k%3)*9; g.position.set(Math.cos(a)*r, 16 + (k%4)*3, Math.sin(a)*r); g.scale.setScalar(1.4 + (k%3)*0.5);
    g.userData.a = a; g.userData.r = r; scene.add(g); clouds.push(g);
  }
}

const BRIDGES = [[10,11],[23,24],[33,34]];

/* ---------- 칸 ---------- */
function iconTex(text, bg){
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(S*.4, S*.34, S*.05, S/2, S/2, S/2); gr.addColorStop(0, new THREE.Color(bg).offsetHSL(0,0,.12).getStyle()); gr.addColorStop(1, bg);
  g.fillStyle = gr; g.beginPath(); g.arc(S/2, S/2, S/2, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 10; g.beginPath(); g.arc(S/2, S/2, S/2-16, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowOffsetY = 6;
  g.font = `${text.length>2?74:text.length>1?94:130}px Jua, sans-serif`; g.fillText(text, S/2, S/2+8);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export const tiles = [];
{
  const baseGeo = new THREE.CylinderGeometry(0.96, 1.05, 0.34, 40), topGeo = new THREE.CircleGeometry(0.8, 40), rim = toon('#fbfaf3');
  for (let i = 0; i < 40; i++){
    const k = KINDS[i], gym = GYM[i], color = gym ? gym.c : KIND[k].c;
    const base = new THREE.Mesh(baseGeo, rim); base.position.copy(POS[i]).setY(TILE_Y - 0.17); base.castShadow = base.receiveShadow = true; scene.add(base);
    const top = new THREE.Mesh(topGeo, new THREE.MeshLambertMaterial({map:iconTex(gym ? gym.type : KIND[k].t, color)}));
    const out = outward(i);
    top.rotation.order = 'YXZ'; top.rotation.set(-Math.PI/2, Math.atan2(-out.x, -out.z), 0);
    top.position.copy(POS[i]).setY(TILE_Y + 0.006); top.receiveShadow = true; scene.add(top);
    tiles.push({base, top, y:TILE_Y});
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.07, 10, 48), toon('#ffcb05')); ring.rotation.x = -Math.PI/2; ring.position.copy(POS[0]).setY(TILE_Y + 0.02); scene.add(ring);
  const stoneGeo = new THREE.CylinderGeometry(0.16, 0.2, 0.08, 10), stoneMat = toon('#fffbea');
  const stones = [];
  for (let i = 0; i < 40; i++) for (const n of NEXT(i)) for (let t = 1; t < 4; t++){ if (BRIDGES.some(([a,b]) => a===i && b===n)) continue; const p = POS[i].clone().lerp(POS[n], t/4); stones.push(p); }
  const im = new THREE.InstancedMesh(stoneGeo, stoneMat, stones.length); const m4 = new THREE.Matrix4();
  stones.forEach((p,k) => { m4.makeTranslation(p.x, Math.max(0.04, groundH(p.x,p.z)+0.04), p.z); im.setMatrixAt(k, m4); }); im.receiveShadow = true; scene.add(im);
}
export function outward(i){ const o = POS[i].clone().setY(0); if (o.length() < 0.1) o.set(0,0,1); return o.normalize(); }

/* ---------- 소품 (Kenney CC0) ---------- */
const templates = {}, batches = new Map();
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
function place(name, x, y, z, s = 1, ry = 0, sy){
  if (!templates[name]) return;
  E.set(0, ry, 0); Q.setFromEuler(E); S.set(s, sy ?? s, s); P.set(x, y, z);
  if (!batches.has(name)) batches.set(name, []);
  batches.get(name).push(new THREE.Matrix4().compose(P, Q, S));
}
function flushBatches(){
  for (const [name, mats] of batches){
    for (const part of templates[name].parts){
      const im = new THREE.InstancedMesh(part.geo, part.mat, mats.length);
      mats.forEach((m, k) => { M.multiplyMatrices(m, part.local); im.setMatrixAt(k, M); });
      im.castShadow = templates[name].shadow; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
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
let rs = 20240607; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
const pick = a => a[Math.floor(rnd() * a.length)];
const ringRadiusNear = (x, z) => { let bd = 1e9, r = 13; for (let i = 0; i < 32; i++){ const d = Math.hypot(POS[i].x-x, POS[i].z-z); if (d < bd){ bd = d; r = POS[i].length(); } } return r; };
const nearestZone = (x, z) => { let bd = 1e9, b = 0; for (let i = 0; i < 40; i++){ const d = Math.hypot(POS[i].x-x, POS[i].z-z); if (d < bd){ bd = d; b = i; } } return zoneOf(b); };
const segDist = (x, z) => { let best = 99; for (let i = 0; i < 40; i++) for (const n of NEXT(i)){ const a = POS[i], b = POS[n], abx = b.x-a.x, abz = b.z-a.z, t = Math.max(0, Math.min(1, ((x-a.x)*abx + (z-a.z)*abz) / (abx*abx + abz*abz))); best = Math.min(best, Math.hypot(x-(a.x+abx*t), z-(a.z+abz*t))); } return best; };
const taken = [];
const free = (x, z, r) => taken.every(t => Math.hypot(t[0]-x, t[1]-z) > t[2] + r) && segDist(x, z) > r + 0.9;
const claim = (x, z, r) => taken.push([x, z, r]);

const gymParts = [];
export const gyms = {};
function buildGym(i){
  // 돔 지붕 경기장: 흰 몸통 + 타입색 띠·돔 + 정문 아치 + 상징판 + 깃발
  const gym = GYM[i], out = outward(i), p = POS[i].clone().add(out.clone().multiplyScalar(2.6));
  const root = new THREE.Group(); root.position.set(p.x, groundH(p.x,p.z), p.z); root.lookAt(POS[i].x, root.position.y, POS[i].z); scene.add(root);
  const white = toon('#f7f4ec'), col = toon(gym.c), dark = toon('#2a2733');
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 1.2, .95, 40), white); body.position.y = .475; body.castShadow = body.receiveShadow = true; root.add(body);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.38, .14, 40), toon('#d9d4c6')); foot.position.y = .07; foot.receiveShadow = true; root.add(foot);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.135, 1.135, .16, 40, 1, true), col); band.position.y = .78; root.add(band);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.14, 40, 16, 0, Math.PI*2, 0, Math.PI/2), col); dome.position.y = .95; dome.scale.y = .78; dome.castShadow = true; root.add(dome);
  for (let k = 0; k < 4; k++){ const rib = new THREE.Mesh(new THREE.TorusGeometry(1.15, .035, 6, 40, Math.PI), white); rib.position.y = .95; rib.scale.y = .78; rib.rotation.y = k*Math.PI/4; root.add(rib); }
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .16, 20), white); crown.position.y = 1.86; root.add(crown);
  // 정문
  const door = new THREE.Mesh(new THREE.BoxGeometry(.56, .62, .1), dark); door.position.set(0, .31, 1.14); root.add(door);
  const arch = new THREE.Mesh(new THREE.TorusGeometry(.3, .07, 8, 20, Math.PI), col); arch.position.set(0, .62, 1.17); root.add(arch);
  for (const x of [-.3, .3]){ const post = new THREE.Mesh(new THREE.BoxGeometry(.1, .62, .14), col); post.position.set(x, .31, 1.17); root.add(post); }
  const step = new THREE.Mesh(new THREE.BoxGeometry(.8, .08, .3), toon('#d9d4c6')); step.position.set(0, .04, 1.3); root.add(step);
  const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), toon('#ffffff', {emissive:gym.c, emissiveIntensity:.45})); cap.position.set(0, 2.18, 0); root.add(cap);
  const sign = new THREE.Mesh(new THREE.CircleGeometry(0.3, 32), new THREE.MeshLambertMaterial({map:iconTex(gym.type, gym.c)}));
  sign.position.set(0, 1.12, 1.0); sign.rotation.x = -0.5; root.add(sign);
  const signBack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 32), white); signBack.rotation.x = Math.PI/2 - 0.5; signBack.position.set(0, 1.11, .97); root.add(signBack);
  // 양쪽 깃발
  for (const x of [-1.25, 1.25]){ const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .035, 1.7, 8), white); pole.position.set(x, .85, .75); root.add(pole);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(.42, .26), new THREE.MeshLambertMaterial({color:gym.c, side:THREE.DoubleSide})); flag.position.set(x + (x > 0 ? .21 : -.21), 1.55, .75); root.add(flag); flags.push(flag); }
  claim(p.x, p.z, 1.9);
  const roof = dome;
  gyms[i] = {root, roof, cap, sign, col, flags:flags.slice(-2)};
}
const flags = [];
// 지방이 바뀌면 체육관 색·상징판·칸 그림·마을 이름 간판을 다시 칠한다
function townTex(text, color){
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#8a5a2b'; g.beginPath(); g.roundRect(4, 4, 504, 120, 22); g.fill(); g.fillStyle = '#fff7e6'; g.beginPath(); g.roundRect(14, 14, 484, 100, 16); g.fill();
  g.fillStyle = color; g.fillRect(14, 96, 484, 18); g.fillStyle = '#2a1d10'; g.font = '62px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function refreshGyms(){
  for (const i of GYM_NODES){
    const g = gyms[i], gym = GYM[i]; if (!g) continue;
    g.col.color.set(gym.c); g.cap.material.emissive.set(gym.c);
    g.sign.material.map && g.sign.material.map.dispose(); g.sign.material.map = iconTex(gym.type, gym.c); g.sign.material.needsUpdate = true;
    g.flags.forEach(f => f.material.color.set(gym.c));
    const t = tiles[i]; t.top.material.map && t.top.material.map.dispose(); t.top.material.map = iconTex(gym.type, gym.c); t.top.material.needsUpdate = true;
    if (g.town){ g.root.remove(g.town); g.town.material.map.dispose(); g.town = null; }
    if (gym.town){ const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, .43), new THREE.MeshLambertMaterial({map:townTex(gym.town, gym.c), side:THREE.DoubleSide, transparent:true}));
      m.position.set(0, 2.55, .2); g.root.add(m); g.town = m; }
  }
}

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

/* ---------- 소품 불러와 배치 ---------- */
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
  for (const n of ['flower_redA','flower_yellowA','flower_purpleA','flower_redB','flower_yellowB','grass','grass_large','grass_leafs','lily_large','lily_small']) if (templates[n]) templates[n].shadow = false;

  for (const i of GYM_NODES) buildGym(i);
  // 풀숲 칸 바깥쪽은 야생 포켓몬이 나올 자리라 비워 둬요
  for (let i = 0; i < 40; i++) if (KINDS[i] === 'grass'){ const q = POS[i].clone().add(outward(i).multiplyScalar(2.5)); claim(q.x, q.z, 1.7); }
  // 다리
  for (const [a, b] of BRIDGES){
    const A = POS[a], B = POS[b], len = A.distanceTo(B) - 1.7, mid = A.clone().lerp(B, .5), ang = Math.atan2(B.x-A.x, B.z-A.z);
    const n = Math.max(2, Math.round(len / 0.95));
    for (let k = 0; k < n; k++){ const t = (k + 0.5) / n - 0.5; place('bridge_wood', mid.x + Math.sin(ang)*t*len, -0.02, mid.z + Math.cos(ang)*t*len, 1.0, ang, 1); }
    claim(mid.x, mid.z, len/2);
    // 다리 아래 개울
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1.6, len + 1.2), new THREE.MeshPhongMaterial({color:'#38b3ea', shininess:100, transparent:true, opacity:.85}));
    water.rotation.order = 'YXZ'; water.rotation.set(-Math.PI/2, ang + Math.PI/2, 0); water.position.set(mid.x, -0.06, mid.z); scene.add(water);
  }
  // 특별한 건물들
  const special = (i, d, fn) => { const o = outward(i), p = POS[i].clone().add(o.clone().multiplyScalar(d)); fn(p.x, p.z, Math.atan2(-o.x, -o.z)); };
  special(3, 2.6, (x, z, ry) => { place('t_stall-red', x, groundH(x,z), z, 1.5, ry); claim(x, z, 1.1); });
  special(17, 2.6, (x, z, ry) => { place('t_stall-green', x, groundH(x,z), z, 1.5, ry); claim(x, z, 1.1); });
  special(10, 2.6, (x, z, ry) => { place('tent_detailedOpen', x, groundH(x,z), z, 2.2, ry); claim(x, z, 1.2); });
  special(22, 2.6, (x, z, ry) => { place('tent_detailedOpen', x, groundH(x,z), z, 2.2, ry); claim(x, z, 1.2); });
  special(16, 4.4, (x, z) => { place('t_fountain-round', x, groundH(x,z), z, 1.5); claim(x, z, 1.6); });
  // 풍차 (초원)
  special(6, 4.2, (x, z, ry) => {
    const y = groundH(x,z); const root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = ry; scene.add(root);
    for (let lv = 0; lv < 2; lv++) for (let s = 0; s < 4; s++){ const w = cloneProp(lv ? 't_wall-window-shutters' : (s===0 ? 't_wall-door' : 't_wall')); w.rotation.y = s*Math.PI/2 - Math.PI/2; w.position.y = lv; root.add(w); }
    const rf = cloneProp('t_roof-high-point'); rf.position.y = 2; rf.scale.set(1, 1.1, 1); root.add(rf);
    const blades = cloneProp('t_windmill'); blades.position.set(0, 2.2, 0.62); blades.rotation.y = Math.PI/2; blades.scale.setScalar(0.85); root.add(blades);
    windmill = blades; claim(x, z, 1.3);
  });
  // 화산
  special(22, 7.0, (x, z) => {
    const v = new THREE.Group(); v.position.set(x, 0, z); scene.add(v);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 4.4, 4.6, 9, 3), toon('#6e3c31')); body.position.y = 2.0; body.castShadow = true; v.add(body);
    const pos = body.geometry.attributes.position; for (let k = 0; k < pos.count; k++){ const yy = pos.getY(k); if (yy > -2.2 && yy < 2.2){ pos.setX(k, pos.getX(k) * (0.9 + hash(k, 3)*0.2)); pos.setZ(k, pos.getZ(k) * (0.9 + hash(k, 7)*0.2)); } } body.geometry.computeVertexNormals();
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 18), toon('#ff6a1f', {emissive:'#ff4a00', emissiveIntensity:.8})); lava.position.y = 4.25; v.add(lava);
    for (let k = 0; k < 4; k++){ const f = new THREE.Mesh(new THREE.BoxGeometry(0.35, 2.6 - k*0.4, 0.15), toon('#ff7a2a', {emissive:'#ff4a00', emissiveIntensity:.7})); f.position.set(Math.cos(k*1.7)*2.2, 1.3, Math.sin(k*1.7)*2.2); f.lookAt(0, 6, 0); v.add(f); }
    volcano = v; claim(x, z, 4.4);
  });
  // 구역별 자연물
  const ZP = [
    {big:['tree_oak','tree_default','tree_detailed','tree_fat','tree_tall'], bs:[2.3, 3.1], small:['plant_bush','plant_bushLarge','mushroom_redGroup','stump_round','log','flower_redA','flower_yellowA','flower_purpleA','crop_pumpkin'], ss:[1.5, 2.1], dens:.7},
    {big:['tree_palmTall','tree_palmDetailedTall','tree_palmBend','tree_palmShort'], bs:[2.4, 3.2], small:['rock_smallA','rock_smallC','plant_bush','canoe','grass_large'], ss:[1.5, 2.0], dens:.55},
    {big:['t_tree-high-round','tree_default'], bs:[1.1, 1.4], small:['t_lantern','t_hedge','t_cart','plant_bushDetailed'], ss:[1.2, 1.5], dens:.5, houses:true},
    {big:['rock_tallA','rock_tallE','rock_tallG','stone_tallB'], bs:[2.2, 3.4], small:['rock_largeA','rock_largeC','rock_largeE','stone_largeB','rock_smallA','log'], ss:[1.8, 2.6], dens:.6},
    {big:['tree_pineTallA_detailed','tree_pineRoundA','tree_cone','statue_obelisk','statue_column'], bs:[2.2, 3.0], small:['statue_columnDamaged','statue_ring','statue_head','mushroom_tanGroup','rock_smallC'], ss:[1.8, 2.4], dens:.6}
  ];
  for (let n = 0; n < 2400; n++){
    const a = rnd()*Math.PI*2, ring = ringRadiusNear(Math.cos(a)*14, Math.sin(a)*14), e = edgeR(a);
    const r = ring + 1.7 + rnd() * (e - ring - 2.3);
    const x = Math.cos(a)*r, z = Math.sin(a)*r, zn = nearestZone(x, z), Z = ZP[zn];
    if (rnd() > Z.dens) continue;
    if (Z.houses && rnd() < .3 && free(x, z, 0.95)){
      const ry = Math.atan2(-x, -z); const root = new THREE.Object3D(); root.position.set(x, groundH(x,z), z); root.rotation.y = ry; root.scale.setScalar(1.25); root.updateMatrixWorld();
      for (let s = 0; s < 4; s++){ const piece = s===0 ? 't_wall-door' : (s===2 ? 't_wall' : 't_wall-window-glass'); const loc = new THREE.Matrix4().makeRotationY(s*Math.PI/2 - Math.PI/2); const w = new THREE.Matrix4().multiplyMatrices(root.matrixWorld, loc); if (!batches.has(piece)) batches.set(piece, []); batches.get(piece).push(w); }
      const rf = new THREE.Matrix4().multiplyMatrices(root.matrixWorld, new THREE.Matrix4().makeTranslation(0, 1, 0)); if (!batches.has('t_roof-point')) batches.set('t_roof-point', []); batches.get('t_roof-point').push(rf);
      claim(x, z, 0.95); continue;
    }
    const big = rnd() < .55;
    const name = pick(big ? Z.big : Z.small), [s0, s1] = big ? Z.bs : Z.ss, s = s0 + rnd()*(s1 - s0), rad = big ? 0.75 : 0.45;
    if (!free(x, z, rad)) continue;
    place(name, x, groundH(x, z) - 0.03, z, s, rnd()*Math.PI*2); claim(x, z, rad);
  }
  // 바다 위 연잎, 해변 돌
  for (let n = 0; n < 60; n++){ const a = rnd()*Math.PI*2, e = edgeR(a), r = e + 0.6 + rnd()*3; const x = Math.cos(a)*r, z = Math.sin(a)*r; if (nearestZone(x, z) === 1) place(rnd() < .5 ? 'lily_large' : 'lily_small', x, -0.46, z, 1.8, rnd()*6); }
  // 안쪽 잔디밭: 낮은 풀과 꽃만
  for (let n = 0; n < 34; n++){ // 꽃밭은 무리 지어서
    const a = rnd()*Math.PI*2, r = 3.2 + rnd()*8.4, cx = Math.cos(a)*r, cz = Math.sin(a)*r;
    if (r > ringRadiusNear(cx, cz) - 2.0) continue;
    const fl = pick(['flower_redA','flower_yellowA','flower_purpleA']);
    for (let k = 0; k < 7; k++){ const x = cx + (rnd()-.5)*1.4, z = cz + (rnd()-.5)*1.4; if (!free(x, z, .15)) continue;
      place(k < 2 ? 'grass_large' : fl, x, groundH(x, z) - .02, z, 1.4 + rnd()*.5, rnd()*6); }
  }
  // 길가 장식 (칸 사이, 길에서 살짝 떨어진 곳)
  for (let i = 0; i < 32; i++){
    const o = outward(i), side = new THREE.Vector3(-o.z, 0, o.x);
    for (const sgn of [-1, 1]){
      const p = POS[i].clone().add(o.clone().multiplyScalar(1.45)).add(side.clone().multiplyScalar(sgn * 1.0));
      if (!free(p.x, p.z, 0.25)) continue;
      const zn = zoneOf(i), nm = zn === 2 ? 't_lantern' : zn === 3 ? 'rock_smallA' : zn === 4 ? 'mushroom_tanGroup' : zn === 1 ? 'grass_large' : pick(['flower_redA','flower_yellowA','grass']);
      place(nm, p.x, groundH(p.x, p.z), p.z, zn === 2 ? 1.2 : 1.7, rnd()*6); claim(p.x, p.z, 0.25);
    }
  }
  flushBatches();
}
let windmill = null, volcano = null;

/* 중앙 무지개 탑 */
const tower = new THREE.Group();
{
  const cols = ['#ff5a5a','#ff9d3a','#ffd23a','#5fcf5a','#3aa6ff','#5a6cff','#a35aff'];
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.4, 32), toon('#f6efe0')); base.position.y = 0.1; base.receiveShadow = base.castShadow = true; tower.add(base);
  cols.forEach((c, k) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.45 - k*0.16, 1.55 - k*0.16, 0.5, 32), toon(c)); m.position.y = 0.55 + k*0.5; m.castShadow = true; tower.add(m);
    const band = new THREE.Mesh(new THREE.TorusGeometry(1.5 - k*0.16, 0.045, 8, 40), toon('#ffffff')); band.rotation.x = Math.PI/2; band.position.y = 0.3 + k*0.5; tower.add(band); });
  const spire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.1, 12), toon('#fff4c8')); spire.position.y = 4.35; tower.add(spire);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), toon('#fff3a0', {emissive:'#ffcc00', emissiveIntensity:.6})); star.position.y = 5.3; tower.add(star); tower.userData.star = star;
  scene.add(tower);
}

/* ---------- 매 프레임 ---------- */
export function updateWorld(dt, time){
  for (let k = 0; k < seaP.count; k++){ const x = sea0[k*3], z = sea0[k*3+2]; seaP.setY(k, Math.sin(x*0.32 + time*1.1)*0.07 + Math.cos(z*0.28 + time*0.9)*0.07); }
  seaP.needsUpdate = true;
  foam.material.opacity = 0.38 + Math.sin(time*1.6)*0.12; foam.scale.setScalar(1 + Math.sin(time*1.6)*0.012);
  for (const c of clouds){ c.userData.a += dt*0.01; c.position.x = Math.cos(c.userData.a)*c.userData.r; c.position.z = Math.sin(c.userData.a)*c.userData.r; }
  if (windmill) windmill.rotation.z += dt*0.9;
  tower.userData.star.rotation.y += dt*1.2; tower.userData.star.position.y = 5.3 + Math.sin(time*2)*0.12;
  if (beam.visible){
    beamMat.uniforms.t.value = time;
    const b = beam.userData.badge; b.rotation.z += dt*2; b.position.y = 2.4 + Math.sin(time*2.5)*0.15;
    for (const s of beam.userData.sparks){ const u = (s.userData.o + time*0.25) % 1; const a = s.userData.o*40 + time; s.position.set(Math.cos(a)*0.8, u*6, Math.sin(a)*0.8); s.scale.setScalar(1 - u); }
  }
  for (const i in gyms){ gyms[i].cap.rotation.y += dt*1.5; }
  flags.forEach((f, k) => { f.rotation.y = Math.sin(time*3 + k)*.35; });
  for (const t of tiles){ if (t.bounce !== undefined){ t.bounce += dt; const k = Math.max(0, 1 - t.bounce*4), d = Math.sin(t.bounce*25)*0.05*k; t.base.position.y = t.y - 0.17 - d; t.top.position.y = t.y + 0.006 - d; if (k <= 0) t.bounce = undefined; } }
}
