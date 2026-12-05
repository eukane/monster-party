// 신오 랜드마크: 천관산 바위 능선과 눈 덮인 봉우리, 꼭대기의 창기둥 유적, 세 호수(예지호수 이름표), 축복TV 방송탑,
// 무쇠 탄광, 꽃향기 꽃밭, 영원 숲, 장막시티 갤럭시단 빌딩, 운하시티 운하와 도개교, 선단 눈 덮인 숲, 물가시티 태양광 길과 등대
import {BOARD} from '../data.js';
import {decorateDW} from '../distortion.js';
export function decorateSinnoh(A){
  if (BOARD.dw) decorateDW(A, BOARD);
  const {THREE, toon} = A, S = A.S(), root = A.root;
  const at = (x, z) => [x*S, z*S];
  const lamb = o => new THREE.MeshLambertMaterial(o);
  const glowM = (c, o = .8) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false});
  const facade = (base, win, cols, rows) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256*rows/cols; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    const cw = c.width/cols, ch = c.height/rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){ g.fillStyle = '#fff'; g.fillRect(i*cw + cw*.16, j*ch + ch*.2, cw*.68, ch*.6); g.fillStyle = win; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.56, ch*.48); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tower = (x, z, w, h, d, base, win, cols, rows, top = '#9aa6b8') => { const y = A.groundH(x, z), f = lamb({map:facade(base, win, cols, rows)}), t = toon(top);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [f, f, t, t, f, f]); m.position.set(x, y + h/2, z); m.castShadow = m.receiveShadow = true; root.add(m); A.claim(x, z, Math.max(w, d)*.75); return {m, y}; };
  const sign = (txt, c, x, y, z, w = 2.2) => { const sg = new THREE.Mesh(new THREE.PlaneGeometry(w, w*.23), lamb({map:A.signTex(txt, c), transparent:true})); sg.position.set(x, y, z); root.add(sg); return sg; };
  // 낮은 폴리 바위 덩어리(납작한 면이 보이게)
  const rockGeo = new THREE.IcosahedronGeometry(1, 1); { const p = rockGeo.attributes.position; for (let k = 0; k < p.count; k++){ const s = .82 + ((Math.sin(k*12.9898)*43758.5453) % 1 + 1) % 1*.36; p.setXYZ(k, p.getX(k)*s, p.getY(k)*s, p.getZ(k)*s); } rockGeo.computeVertexNormals(); }
  const rockMats = ['#8e8a85', '#7d7974', '#9a948c'].map(c => new THREE.MeshLambertMaterial({color:c, flatShading:true}));
  const snowMat = new THREE.MeshLambertMaterial({color:'#f6f9fc', flatShading:true});
  const boulder = (x, z, s, snowy, sy = 1.25) => { const y = A.groundH(x, z), m = new THREE.Mesh(rockGeo, rockMats[Math.floor(Math.abs(x*7 + z*3)) % 3]);
    m.scale.set(s, s*sy, s*.9); m.rotation.y = x*1.7 + z; m.position.set(x, y + s*sy*.35, z); m.castShadow = m.receiveShadow = true; root.add(m);
    if (snowy){ const c = new THREE.Mesh(rockGeo, snowMat); c.scale.set(s*.72, s*sy*.42, s*.66); c.rotation.y = m.rotation.y; c.position.set(x, y + s*sy*1.0, z); root.add(c); } };

  // 천관산: 남북으로 이어진 바위 능선(길이 지나는 곳은 비운다). 북쪽일수록 눈이 덮인다
  for (let tz = -26; tz <= 18; tz += 3.1) for (const off of [-2.8, 2.8]){
    const tx = off + Math.sin(tz*.9)*.6, [x, z] = at(tx, tz);
    if (Math.hypot(tx, tz + 2) < 5 || A.nearPath(x, z) < 2.4 || A.isWater(x, z)) continue;
    const s = 1.05 + Math.abs(Math.sin(tz*1.3 + off))*.5;
    boulder(x, z, s, tz < -5, 1.5); A.claim(x, z, s*.8); }
  { const [x, z] = at(0, -2); A.claim(x, z, 5); }     // 꼭대기 주변엔 잡동사니를 두지 않는다

  // 창기둥: 천관산 꼭대기의 부서진 돌기둥 원형 유적
  { const [x, z] = at(0, -2), y = A.groundH(x, z) + .1, st = toon('#d8d2c8'), dk = toon('#a8a096');
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, .3, 24), dk); floor.position.set(x, y, z); floor.receiveShadow = true; root.add(floor);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, .32, 24), st); inner.position.set(x, y + .02, z); root.add(inner);
    for (let k = 0; k < 10; k++){ const a = k/10*Math.PI*2, h = [2.6, 1.4, 2.6, .8, 2.6, 2.0, 2.6, 1.1, 2.6, 1.7][k];
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, h, 10), st); col.position.set(x + Math.cos(a)*2.3, y + h/2, z + Math.sin(a)*2.3); col.castShadow = true; root.add(col);
      if (h > 2.5){ const cap = new THREE.Mesh(new THREE.BoxGeometry(.6, .18, .6), dk); cap.position.set(x + Math.cos(a)*2.3, y + h + .09, z + Math.sin(a)*2.3); root.add(cap); } }
    const g = new THREE.Mesh(new THREE.RingGeometry(.6, 1.1, 32), glowM('#c9a8ff', .35)); g.rotation.x = -Math.PI/2; g.position.set(x, y + .2, z); root.add(g);
    A.anim.push((dt, t) => { g.material.opacity = .25 + Math.sin(t*1.6)*.12; g.rotation.z = t*.3; });
    sign('창기둥', '#6a4aa8', x, y + 3.3, z + 2.4, 1.8); A.claim(x, z, 3.2); }

  // 호수 세 곳(물 원반 + 모래 기슭). 이름은 확인된 예지호수만 단다
  const lake = (tx, tz, r, name) => { const [x, z] = at(tx, tz), y = Math.max(A.groundH(x, z), A.SEA_Y + .2);
    const shore = new THREE.Mesh(new THREE.CircleGeometry(r + .5, 32), toon('#e6d6a6')); shore.rotation.x = -Math.PI/2; shore.position.set(x, y + .02, z); root.add(shore);
    const w = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshPhongMaterial({color:'#3f8fd0', shininess:80, specular:'#cfe8ff'})); w.rotation.x = -Math.PI/2; w.position.set(x, y + .05, z); root.add(w);
    const sp = [...Array(6)].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 4), glowM('#ffffff', .8)); root.add(m); return m; });
    A.anim.push((dt, t) => sp.forEach((m, k) => { const a = t*.25 + k; m.position.set(x + Math.cos(a)*r*.6, y + .12 + Math.abs(Math.sin(t*2 + k))*.08, z + Math.sin(a*1.3)*r*.5); }));
    if (name) sign(name, '#2f6fb0', x, y + 1.2, z + r + .3, 1.8);
    A.claim(x, z, r + .6); };
  lake(-29, 22, 2.4);                 // 떡잎마을 북쪽 호수
  lake(-9, -35, 2.6, '예지호수');      // 선단시티 가는 길의 호수
  lake(32, 1, 2.6);                   // 장막·들판 사이 호숫가

  // 축복시티: TV 방송탑
  { const [x, z] = at(-19.5, 12); const {y} = tower(x, z, 2.2, 4.6, 2, '#e8edf4', '#5b8fd8', 4, 6);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.06, .1, 2.2, 6), toon('#c9443a')); ant.position.set(x, y + 5.7, z); root.add(ant);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(.12, 8, 6), glowM('#ff4a3a', .9)); blink.position.set(x, y + 6.85, z); root.add(blink);
    A.anim.push((dt, t) => blink.material.opacity = (t % 1.2) < .6 ? .95 : .15);
    sign('축복TV', '#d94a3a', x, y + 3.6, z + 1.02, 1.8); }

  // 무쇠시티: 탄광(검은 석탄 더미 + 컨베이어)
  { const [x, z] = at(-9, 9.5), y = A.groundH(x, z);
    for (const [dx, dz, s] of [[0, 0, 1.2], [1.2, .6, .9], [-1, .4, .8]]){ const m = new THREE.Mesh(new THREE.ConeGeometry(s, s*1.1, 7), new THREE.MeshLambertMaterial({color:'#2e2a28', flatShading:true})); m.position.set(x + dx, y + s*.55, z + dz); m.castShadow = true; root.add(m); }
    const belt = new THREE.Mesh(new THREE.BoxGeometry(3.2, .12, .5), toon('#555a60')); belt.position.set(x + 1.6, y + 1.4, z - 1); belt.rotation.z = -.35; root.add(belt);
    for (const d of [0, 2.6]){ const p = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .12), toon('#7a5a3a')); p.position.set(x + .4 + d, y + .8 - d*.35, z - 1); root.add(p); }
    const lumps = [...Array(4)].map(() => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(.12), toon('#222')); root.add(m); return m; });
    A.anim.push((dt, t) => lumps.forEach((m, k) => { const u = (t*.25 + k/4) % 1; m.position.set(x + .1 + u*3, y + 1.95 - u*1.1, z - 1); }));
    A.claim(x + .6, z, 2.4); }

  // 꽃향기마을: 넓은 꽃밭
  { for (let k = 0; k < 70; k++){ const a = k*2.399, r = Math.sqrt(k)*.62, [x, z] = at(-25 + Math.cos(a)*r*.9, -4 + Math.sin(a)*r*.7); if (!A.free(x, z, .2, .5)) continue;
      A.place(['flower_redA','flower_yellowA','flower_purpleA','flower_redC','flower_yellowC','flower_purpleB'][k % 6], x, A.groundH(x, z), z, 1.6 + (k % 3)*.25, k); } }

  // 장막시티: 갤럭시단 빌딩(높은 탑 + 꼭대기 접시) + 운석 바위
  { const [x, z] = at(30.5, -14.5); const {y} = tower(x, z, 2.4, 5.4, 2.2, '#a9b3c2', '#4ad0c8', 4, 7, '#6a7484');
    const dish = new THREE.Mesh(new THREE.SphereGeometry(.9, 16, 8, 0, Math.PI*2, 0, Math.PI/2.6), toon('#d6dde6', {side:THREE.DoubleSide})); dish.rotation.x = Math.PI; dish.position.set(x, y + 6.2, z); root.add(dish);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6), toon('#4a5260')); mast.position.set(x, y + 5.9, z); root.add(mast);
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), glowM('#4af0e0', .9)); glow.position.set(x, y + 6.55, z); root.add(glow);
    A.anim.push((dt, t) => { dish.rotation.y = t*.4; glow.material.opacity = .5 + Math.sin(t*4)*.4; });
    for (const [dx, dz, s] of [[-3.2, 2.2, 1.1], [-4.4, .8, .8]]) boulder(x + dx, z + dz, s, false, .9); }

  // 운하시티: 마을을 가르는 운하 + 도개교
  { const [x, z] = at(-35.5, 6.5), y = A.groundH(x, z);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.2, .06, 6), new THREE.MeshPhongMaterial({color:'#3f8fd0', shininess:80})); ch.position.set(x, y + .04, z); root.add(ch);
    for (const sx of [-1, 1]){ const wall = new THREE.Mesh(new THREE.BoxGeometry(.2, .3, 6), toon('#b9b2a6')); wall.position.set(x + sx*.7, y + .15, z); root.add(wall); }
    const br = new THREE.Mesh(new THREE.BoxGeometry(1.6, .12, .9), toon('#8a5a36')); br.position.set(x, y + .5, z); root.add(br);
    A.anim.push((dt, t) => { const u = Math.max(0, Math.sin(t*.35)); br.rotation.z = u*.9; br.position.y = y + .5 + u*.4; });
    A.claim(x, z, 1.4); }

  // 선단시티 둘레: 눈 덮인 바위
  for (const [tx, tz, s] of [[-12, -30, 1.4], [2, -33, 1.6], [-14, -25, 1.2], [6, -28, 1.1]]){ const [x, z] = at(tx, tz); if (A.free(x, z, s, .6)){ boulder(x, z, s, true); A.claim(x, z, s); } }

  // 물가시티: 태양광 판자 길 + 등대
  { const [x, z] = at(38.5, 19), y = Math.max(A.groundH(x, z), 0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.7, .9, .5, 12), toon('#d9d2c6')); base.position.set(x, y + .25, z); root.add(base);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.45, .65, 4.2, 12), toon('#f4f4f4')); body.position.set(x, y + 2.6, z); body.castShadow = true; root.add(body);
    for (const h of [1.4, 2.8]){ const band = new THREE.Mesh(new THREE.CylinderGeometry(.56 - h*.03, .58 - h*.03, .35, 12), toon('#2f6fd0')); band.position.set(x, y + .5 + h, z); root.add(band); }
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.32, 12, 8), glowM('#ffe680', .95)); lamp.position.set(x, y + 4.95, z); root.add(lamp);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(.55, .5, 12), toon('#2f6fd0')); roof.position.set(x, y + 5.4, z); root.add(roof);
    const beamG = new THREE.ConeGeometry(.9, 6, 16, 1, true); beamG.translate(0, -3, 0); beamG.rotateZ(Math.PI/2);
    const beam = new THREE.Mesh(beamG, glowM('#fff3b0', .18)); beam.position.set(x, y + 4.95, z); root.add(beam);
    A.anim.push((dt, t) => beam.rotation.y = t*.8);
    A.claim(x, z, 1.2);
    for (let k = 0; k < 8; k++){ const [px, pz] = at(31.5 + (k % 4)*1.4, 25.5 + Math.floor(k/4)*1.4); if (!A.free(px, pz, .5, .4)) continue; const py = A.groundH(px, pz);
      const leg = new THREE.Mesh(new THREE.BoxGeometry(.08, .5, .08), toon('#777')); leg.position.set(px, py + .25, pz); root.add(leg);
      const pan = new THREE.Mesh(new THREE.BoxGeometry(1, .05, .7), lamb({color:'#24407a', emissive:'#0a1a3a'})); pan.position.set(px, py + .55, pz); pan.rotation.x = -.35; root.add(pan);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(1.04, .03, .74), toon('#c8ccd4')); fr.position.copy(pan.position); fr.position.y -= .02; fr.rotation.x = -.35; root.add(fr); A.claim(px, pz, .6); } }

  // 들판시티 대습원: 얕은 늪 웅덩이와 갈대
  for (const [tx, tz, r] of [[22, 24, 1.3], [24.5, 22, 1], [20, 26.5, 1.1]]){ const [x, z] = at(tx, tz); if (!A.free(x, z, r, .5)) continue; const y = A.groundH(x, z);
    const p = new THREE.Mesh(new THREE.CircleGeometry(r, 20), new THREE.MeshPhongMaterial({color:'#5a7a4a', shininess:60})); p.rotation.x = -Math.PI/2; p.position.set(x, y + .03, z); root.add(p);
    for (let k = 0; k < 7; k++){ const a = k*.9, rr = r*(.6 + (k % 3)*.18); A.place('grass_large', x + Math.cos(a)*rr, y, z + Math.sin(a)*rr, 1.6, k); }
    A.claim(x, z, r + .2); }
}
