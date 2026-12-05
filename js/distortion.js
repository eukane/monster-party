// 깨어진 세계: 신오 말판에 붙는 두 번째 판.
// 기라티나가 나타나면 신오 곳곳에 '틈'이 열리고, 틈 칸에 멈추면 이 세계로 빨려 들어간다.
// 안에서는 칸이 거꾸로 뒤집혀 있어 파랑·빨강 효과가 반대로 일어나고, 끝에서 세 갈래 틈 중 하나로 신오에 돌아간다.
// 칸 배치는 모든 기기에서 똑같이 계산된다(난수 없음).
import * as THREE from 'three';

export const DW_X = 300;                 // 신오 판에서 멀리 떨어진 곳(바다 끝 너머의 허공)
const KIND_SEQ = ['blue', 'grass', 'red', 'blue', 'grass', 'luck', 'red', 'blue', 'grass', 'red', 'blue', 'grass', 'red', 'blue'];
const FLIP = new Set([2, 3, 6, 7, 9, 10, 12]);   // 뒤집힌 칸(KIND_SEQ 순서)
const ORB = 5;                                    // 백금옥 칸
// 신오로 돌아가는 세 틈: 어느 길의 몇 번째 칸으로 나오는지
const EXITS = [
  {edge:['FLO', 'ETE'], k:2, to:'FLO', label:'서쪽 틈', note:'꽃향기마을 근처로 나와요'},
  {edge:['SNO', 'CEL'], k:2, to:'SNO', label:'북쪽 틈', note:'선단시티 근처로 나와요'},
  {edge:['VAL', 'SUN'], k:2, to:'SUN', label:'동쪽 틈', note:'물가시티 근처로 나와요'}
];
export const DW_POOL = {common:['drifloon','misdreavus','haunter','gible','zubat'], rare:['spiritomb','froslass','gengar'], rareRate:.3};

// 말판 배열 뒤에 깨어진 세계 칸을 붙인다
export function appendDW(B, POS, KINDS, NEXTS, ZONE_OF, OUT){
  const C = new THREE.Vector3(DW_X, 0, 0), pts = [];
  for (let k = 0; k <= 60; k++){ const t = k/60, a = Math.PI*.9 + t*Math.PI*1.7, r = 9 - 4.6*t; pts.push(new THREE.Vector3(C.x + Math.cos(a)*r, 0, C.z + Math.sin(a)*r*.82)); }
  const curve = new THREE.CatmullRomCurve3(pts), n = KIND_SEQ.length - 1, first = POS.length, ids = [];
  for (let k = 0; k <= n; k++){ const p = curve.getPointAt(k/n); POS.push(p); KINDS.push(KIND_SEQ[k]); NEXTS.push([]); ZONE_OF.push(3);
    const tg = curve.getTangentAt(k/n), side = new THREE.Vector3(-tg.z, 0, tg.x).normalize(), away = p.clone().sub(C).setY(0); OUT.push(side.dot(away) >= 0 ? side : side.negate()); ids.push(POS.length - 1); }
  for (let k = 0; k < n; k++) NEXTS[ids[k]].push(ids[k + 1]);
  for (const id of ids) B.prevOf[id] = [];
  for (let k = 1; k <= n; k++) B.prevOf[ids[k]].push(ids[k - 1]);
  const end = ids[n], edges = [];
  for (const x of EXITS){ const e = B.edges.find(q => q.from === x.edge[0] && q.to === x.edge[1]); if (!e) continue; const to = e.ids[Math.min(x.k, e.ids.length - 2)];
    NEXTS[end].push(to); B.prevOf[to].push(end); edges.push({a:end, first:to, to:x.to, label:x.label, note:x.note, warp:true}); }
  B.dw = {first, ids, entry:ids[0], end, edges, curve, center:C, flip:new Set([...FLIP].map(k => ids[k])), orb:ids[ORB]};
  return B.dw;
}
export const isDW = (B, i) => !!(B.dw && i >= B.dw.first);

// 깨어진 세계의 모습(말판을 만들 때 한 번). A는 world.js의 장식 도구
export function decorateDW(A, B){
  const {THREE: T, toon} = A, root = A.root, D = B.dw, C = D.center;
  const rk = n => { let s = (n*9301 + 49297) % 233280; return () => (s = (s*9301 + 49297) % 233280)/233280; }, r = rk(77);
  const stone = new T.MeshLambertMaterial({color:'#6e6878', flatShading:true}), stoneD = new T.MeshLambertMaterial({color:'#4a4456', flatShading:true});
  const glowM = (c, o) => new T.MeshBasicMaterial({color:c, transparent:true, opacity:o, blending:T.AdditiveBlending, depthWrite:false});
  // 칸이 놓인 길: 떠 있는 돌판 조각들 + 아래로 매달린 뾰족한 바위
  const N = 90;
  for (let k = 0; k < N; k++){ const t = k/(N - 1), p = D.curve.getPointAt(t), tg = D.curve.getTangentAt(t);
    const slab = new T.Mesh(new T.BoxGeometry(2.3, .5, .9), k % 3 ? stone : stoneD); slab.position.set(p.x, -.27, p.z); slab.rotation.y = Math.atan2(tg.x, tg.z) + Math.PI/2; slab.receiveShadow = true; root.add(slab);
    if (k % 3 === 0){ const h = 1.6 + r()*2.4, sp = new T.Mesh(new T.ConeGeometry(.55 + r()*.35, h, 5), stoneD); sp.rotation.x = Math.PI; sp.position.set(p.x + (r() - .5)*.6, -.55 - h/2, p.z + (r() - .5)*.6); root.add(sp); } }
  // 이 세계만의 하늘(카메라가 이쪽에 올 때만 보인다)
  { const sky = new T.Mesh(new T.SphereGeometry(140, 32, 16), new T.ShaderMaterial({side:T.BackSide, depthWrite:false, fog:false, transparent:true,
      uniforms:{a:{value:new T.Color('#0c0618')}, b:{value:new T.Color('#4a2a5e')}, k:{value:0}},
      vertexShader:'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader:'uniform vec3 a; uniform vec3 b; uniform float k; varying vec3 p; void main(){ float w = .5 + .5*sin(p.x*9. + p.z*7.)*sin(p.y*11.); vec3 c = mix(b, a, smoothstep(-.4, .7, p.y)); c += vec3(.12,.04,.18)*w*(1.-abs(p.y)); gl_FragColor = vec4(c, k); }'}));
    sky.position.copy(C); sky.renderOrder = -10; sky.visible = false; root.add(sky); D.sky = sky; }
  // 길 테두리: 보랏빛 실선
  const edge = new T.Mesh(new T.TubeGeometry(D.curve, 160, .05, 6, false), glowM('#b48cff', .55)); edge.position.y = .02; root.add(edge);
  // 떠 있는 섬들: 기울거나 뒤집혀 있고, 나무가 옆이나 아래로 자란다
  const isle = (x, y, z, s, rx, rz, trees) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(rx, r()*6, rz); root.add(g);
    const top = new T.Mesh(new T.CylinderGeometry(s, s*.9, .5, 7), new T.MeshLambertMaterial({color:'#7a8a7a', flatShading:true})); g.add(top);
    const under = new T.Mesh(new T.ConeGeometry(s*.95, s*2.2, 7), stoneD); under.rotation.x = Math.PI; under.position.y = -s*1.35; g.add(under);
    for (let k = 0; k < trees; k++){ const a = r()*6.28, d = r()*s*.6, tr = A.prop(['tree_pineRoundA', 'tree_default', 'tree_cone'][k % 3], new T.MeshLambertMaterial({color:'#5a6a5e', flatShading:true})); tr.scale.setScalar(1.6 + r()); tr.position.set(Math.cos(a)*d, .25, Math.sin(a)*d); g.add(tr); }
    A.anim.push((dt, t) => { g.position.y = y + Math.sin(t*.4 + x)*.25; g.rotation.y += dt*.02; });
    return g; };
  for (let k = 0; k < 16; k++){ const a = k/16*Math.PI*2 + r()*.3, d = 13 + r()*14, y = -4 + r()*14;
    isle(C.x + Math.cos(a)*d, y, C.z + Math.sin(a)*d, 1.2 + r()*2.2, (r() < .35 ? Math.PI : 0) + (r() - .5)*.6, (r() < .3 ? Math.PI/2 : 0) + (r() - .5)*.5, 1 + Math.floor(r()*3)); }
  // 거꾸로 흐르는 폭포: 아래 섬에서 위로 솟는 물줄기
  const falls = [];
  for (const [dx, dz] of [[-11, -9], [12, 6], [4, -13]]){ const x = C.x + dx, z = C.z + dz;
    const col = new T.Mesh(new T.CylinderGeometry(.35, .5, 14, 12, 1, true), new T.MeshBasicMaterial({color:'#8fd6ff', transparent:true, opacity:.35, side:T.DoubleSide, depthWrite:false})); col.position.set(x, 2, z); root.add(col);
    for (let k = 0; k < 14; k++){ const d = new T.Mesh(new T.SphereGeometry(.12, 6, 4), glowM('#cfefff', .8)); root.add(d); falls.push({d, x, z, o:k/14}); } }
  A.anim.push((dt, t) => falls.forEach(f => { const u = (t*.25 + f.o) % 1; f.d.position.set(f.x + Math.sin(u*9)*.25, -5 + u*14, f.z + Math.cos(u*7)*.25); }));
  // 공중에 떠도는 돌 부스러기와 반물질 빛
  const motes = [...Array(60)].map(() => { const m = new T.Mesh(new T.OctahedronGeometry(.08 + r()*.14), r() < .5 ? stone : glowM('#c9a8ff', .7)); m.userData = {a:r()*6.28, d:4 + r()*22, y:-3 + r()*12, s:.05 + r()*.15}; root.add(m); return m; });
  A.anim.push((dt, t) => motes.forEach(m => { const u = m.userData; m.position.set(C.x + Math.cos(u.a + t*u.s)*u.d, u.y + Math.sin(t*.7 + u.a)*.5, C.z + Math.sin(u.a + t*u.s)*u.d); m.rotation.x += dt; m.rotation.y += dt*.7; }));
  // 백금옥 칸: 칸 위에 떠 있는 황금빛 구슬
  { const p = A.POS[D.orb], g = new T.Mesh(new T.IcosahedronGeometry(.32, 1), new T.MeshPhongMaterial({color:'#ffd65a', emissive:'#a07a00', emissiveIntensity:.6, shininess:90, flatShading:true}));
    g.position.set(p.x, 1.3, p.z); root.add(g); const halo = new T.Mesh(new T.RingGeometry(.42, .52, 24), glowM('#ffe680', .7)); halo.position.copy(g.position); root.add(halo);
    A.anim.push((dt, t) => { g.position.y = 1.3 + Math.sin(t*2)*.12; g.rotation.y = t; halo.lookAt(A.camPos ? A.camPos() : new T.Vector3(p.x, 5, p.z + 8)); }); }
  // 출구: 끝 칸 둘레에 열린 세 갈래 틈
  { const p = A.POS[D.end];
    D.edges.forEach((e, k) => { const a = -Math.PI/2 + (k - 1)*.9, x = p.x + Math.cos(a)*2.2, z = p.z + Math.sin(a)*2.2;
      const rift = makeRift(T, 1.1); rift.position.set(x, 1.3, z); rift.rotation.y = -a + Math.PI/2; root.add(rift); A.anim.push((dt, t) => rift.userData.tick(t)); }); }
}

// 공간이 찢어진 틈(세로로 긴 보라색 소용돌이)
export function makeRift(T, s = 1){
  const g = new T.Group();
  const tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 128, 4, 64, 128, 64); gr.addColorStop(0, 'rgba(20,0,30,1)'); gr.addColorStop(.45, 'rgba(90,20,140,.95)'); gr.addColorStop(.8, 'rgba(200,120,255,.6)'); gr.addColorStop(1, 'rgba(200,120,255,0)');
    x.fillStyle = gr; x.save(); x.translate(64, 128); x.scale(1, 2); x.beginPath(); x.arc(0, 0, 62, 0, 7); x.restore(); x.fill();
    x.strokeStyle = 'rgba(255,220,255,.8)'; x.lineWidth = 3; x.beginPath(); for (let k = 0; k < 9; k++){ const yy = 12 + k*29; x.lineTo(64 + (k % 2 ? 18 : -18), yy); } x.stroke();
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  const m = new T.Mesh(new T.PlaneGeometry(1.2*s, 2.4*s), new T.MeshBasicMaterial({map:tex, transparent:true, side:T.DoubleSide, depthWrite:false})); g.add(m);
  const halo = new T.Mesh(new T.PlaneGeometry(2*s, 3.4*s), new T.MeshBasicMaterial({map:tex, transparent:true, opacity:.35, side:T.DoubleSide, depthWrite:false, blending:T.AdditiveBlending})); g.add(halo);
  const sparks = [...Array(10)].map(() => { const p = new T.Mesh(new T.OctahedronGeometry(.05*s), new T.MeshBasicMaterial({color:'#e8c8ff', transparent:true, blending:T.AdditiveBlending, depthWrite:false})); g.add(p); return p; });
  g.userData.tick = t => { m.scale.set(1 + Math.sin(t*3)*.06, 1 + Math.sin(t*2.3)*.04, 1); halo.rotation.z = Math.sin(t*.8)*.2; halo.material.opacity = .25 + Math.sin(t*4)*.1;
    sparks.forEach((p, k) => { const u = (t*.5 + k/10) % 1, a = k*2.4; p.position.set(Math.cos(a)*(.2 + u*.9)*s, (u - .5)*2.2*s, Math.sin(a)*.3*s); p.material.opacity = 1 - u; }); };
  return g;
}
