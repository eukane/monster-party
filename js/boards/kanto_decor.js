// 관동 랜드마크: 실프주식회사, 포켓몬타워, 상트안느호, 달맞이산 동굴, 홍련섬 화산, 오박사 연구소, 무지개시티 백화점, 사파리존 입구
// 좌표는 말판 정의와 같은 단위(scale 곱하기 전)
export function decorateKanto(A){
  const {THREE, toon} = A, S = A.S(), root = A.root;
  const at = (x, z) => [x*S, z*S];
  const facadeCache = new Map();
  // 창문이 줄지어 있는 건물 벽 그림
  const facade = (base, win, cols, rows, frame = '#ffffff') => {
    const key = [base, win, cols, rows].join(); if (facadeCache.has(key)) return facadeCache.get(key);
    const c = document.createElement('canvas'); c.width = 256; c.height = 256*rows/cols; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    const cw = c.width/cols, ch = c.height/rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){ g.fillStyle = frame; g.fillRect(i*cw + cw*.16, j*ch + ch*.2, cw*.68, ch*.6); g.fillStyle = win; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.56, ch*.48);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.18, ch*.48); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; facadeCache.set(key, t); return t;
  };
  const block = (x, y, z, w, h, d, mat, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h/2, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const winMat = (base, win, cols, rows, frame) => { const t = facade(base, win, cols, rows, frame); return new THREE.MeshToonMaterial({map:t, gradientMap:undefined}); };
  const lamb = (o) => new THREE.MeshLambertMaterial(o);

  // 실프주식회사(노랑시티): 층층이 높은 빌딩 + 꼭대기 간판
  { const [x, z] = at(0.5, -9.2), y = A.groundH(x, z);
    const side = lamb({map:facade('#cfd6e2', '#5d87c9', 4, 9)}), top = toon('#9aa6b8');
    const mats = [side, side, top, top, side, side];
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 6.4, 2.4), mats); b1.position.set(x, y + 3.2, z); b1.castShadow = b1.receiveShadow = true; root.add(b1);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 1.7), [lamb({map:facade('#cfd6e2', '#5d87c9', 3, 2)}), lamb({map:facade('#cfd6e2', '#5d87c9', 3, 2)}), top, top, lamb({map:facade('#cfd6e2', '#5d87c9', 3, 2)}), lamb({map:facade('#cfd6e2', '#5d87c9', 3, 2)})]); b2.position.set(x, y + 7.2, z); b2.castShadow = true; root.add(b2);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), lamb({map:A.signTex('실프', '#3a5fb0'), transparent:true})); sg.position.set(x, y + 5.6, z + 1.22); root.add(sg);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.04, .06, 1.6, 8), toon('#e6e6e6')); ant.position.set(x + .6, y + 8.8, z); root.add(ant);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshBasicMaterial({color:'#ff4040'})); blink.position.set(x + .6, y + 9.65, z); root.add(blink);
    A.anim.push((dt, t) => blink.visible = Math.sin(t*4) > 0);
    block(x, y, z + 1.55, 1.0, .05, .9, toon('#e8dcc4')); A.claim(x, z, 2.2); }

  // 무지개시티 백화점: 넓은 3층 건물
  { const [x, z] = at(-9.5, -8.8), y = A.groundH(x, z);
    const fm = lamb({map:facade('#f4ead6', '#7fb3e0', 6, 3, '#d9a441')}), top = toon('#c98f5a');
    const b = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.0, 2.2), [fm, fm, top, top, fm, fm]); b.position.set(x, y + 1.5, z); b.castShadow = b.receiveShadow = true; root.add(b);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .55), lamb({map:A.signTex('백화점', '#d9443a'), transparent:true})); sg.position.set(x, y + 2.55, z + 1.12); root.add(sg);
    for (const dx of [-1.6, 1.6]) A.place('t_banner-red', x + dx, y + .1, z + 1.15, 1, 0);
    A.claim(x, z, 2.5); }

  // 포켓몬타워(보라타운): 보라색 탑, 층마다 처마
  { const [x, z] = at(20.5, -16.5), y = A.groundH(x, z);
    const wall = lamb({map:facade('#c9b6e6', '#5b3f8c', 2, 1, '#efe6ff')}), eave = toon('#6b4aa8');
    let w = 2.4, h = y;
    for (let f = 0; f < 5; f++){ const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, w), [wall, wall, eave, eave, wall, wall]); m.position.set(x, h + .52, z); m.castShadow = m.receiveShadow = true; root.add(m);
      const e = new THREE.Mesh(new THREE.CylinderGeometry(w*.5, w*.84, .3, 4, 1), eave); e.rotation.y = Math.PI/4; e.position.set(x, h + 1.15, z); e.castShadow = true; root.add(e);
      h += 1.3; w *= .86; }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(.35, 1.2, 4), eave); spire.rotation.y = Math.PI/4; spire.position.set(x, h + .5, z); root.add(spire);
    // 떠도는 도깨비불
    const wisp = [0, 1, 2].map(k => { const m = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({color:'#b89cff', transparent:true, opacity:.8})); root.add(m); return m; });
    A.anim.push((dt, t) => wisp.forEach((m, k) => m.position.set(x + Math.cos(t*.7 + k*2.1)*2.1, y + 2 + k*1.2 + Math.sin(t*1.3 + k)*.3, z + Math.sin(t*.7 + k*2.1)*2.1)));
    A.claim(x, z, 2.2); }

  // 상트안느호(갈색시티 항구): 배 + 부두
  { const [x, z] = at(27.5, 11), y = A.SEA_Y;
    const ship = new THREE.Group(); ship.position.set(x, y, z); ship.rotation.y = -.15; root.add(ship);
    const hullSh = new THREE.Shape(); hullSh.moveTo(-3.4, 0); hullSh.lineTo(2.6, 0); hullSh.quadraticCurveTo(3.9, 0, 4.2, .9); hullSh.lineTo(-3.6, .9); hullSh.lineTo(-3.4, 0);
    const hull = new THREE.Mesh(new THREE.ExtrudeGeometry(hullSh, {depth:1.8, bevelEnabled:true, bevelSize:.12, bevelThickness:.12, bevelSegments:2}), toon('#2c3e74')); hull.geometry.translate(0, -.3, -.9); hull.castShadow = true; ship.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.4, .16, 2.06), toon('#d9443a')); stripe.position.set(.2, .35, 0); ship.add(stripe);
    const deckM = lamb({map:facade('#f7f4ec', '#4f7fc0', 6, 1)}), wt = toon('#f7f4ec');
    const d1 = new THREE.Mesh(new THREE.BoxGeometry(5.2, .7, 1.6), [deckM, deckM, wt, wt, deckM, deckM]); d1.position.set(-.3, .95, 0); d1.castShadow = true; ship.add(d1);
    const d2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, .6, 1.3), [deckM, deckM, wt, wt, deckM, deckM]); d2.position.set(-.6, 1.6, 0); d2.castShadow = true; ship.add(d2);
    for (const fx of [-1.4, .2]){ const f = new THREE.Mesh(new THREE.CylinderGeometry(.3, .34, 1.2, 16), toon('#f2c230')); f.position.set(fx, 2.4, 0); f.castShadow = true; ship.add(f); const cap = new THREE.Mesh(new THREE.CylinderGeometry(.31, .31, .22, 16), toon('#222')); cap.position.set(fx, 2.95, 0); ship.add(cap); }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, 2, 8), toon('#e6e6e6')); mast.position.set(2.4, 1.8, 0); ship.add(mast);
    A.anim.push((dt, t) => { ship.position.y = y + Math.sin(t*1.1)*.05; ship.rotation.z = Math.sin(t*.8)*.015; });
    // 연기
    const smoke = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshLambertMaterial({color:'#eeeeee', transparent:true, opacity:.6})); ship.add(m); return m; });
    A.anim.push((dt, t) => smoke.forEach((m, k) => { const u = (t*.35 + k/4) % 1; m.position.set(.2 - u*1.2, 3.1 + u*1.6, 0); m.scale.setScalar(.6 + u*1.4); m.material.opacity = .6*(1 - u); }));
    // 부두(땅에서 배까지)
    const [px, pz] = at(19.5, 10), n = 9;
    for (let k = 0; k < n; k++){ const qx = px + (x - 2.2 - px)*k/(n - 1), qz = pz + (z + .6 - pz)*k/(n - 1); A.place('t_planks', qx, .02, qz, 1.3, 0); A.place('t_planks', qx, .02, qz + .6, 1.3, 0);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.08, .1, 1, 8), toon('#8a5a32')); post.position.set(qx, -.35, qz - .4); root.add(post); }
  }

  // 달맞이산 동굴 입구 + 반짝이는 달맞이돌
  { const [x, z] = at(-6.2, -25.6), y = A.groundH(x, z);
    // 바위 무더기 사이에 어두운 동굴 입구
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(.95, 24, 0, Math.PI), new THREE.MeshBasicMaterial({color:'#1b1622'})); mouth.position.set(x, y + .02, z + .9); root.add(mouth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.0, .22, 8, 20, Math.PI), toon('#8d8174')); rim.position.set(x, y, z + .92); rim.castShadow = true; root.add(rim);
    for (const [dx, dz, nm, sc] of [[-1.7, .2, 'rock_tallA', 3.4], [1.8, .1, 'rock_tallE', 3.6], [-.4, -1.2, 'rock_largeE', 4.2], [.9, -1.0, 'rock_tallG', 3.8], [-2.8, -.6, 'rock_largeA', 3.2], [2.9, -.5, 'rock_largeC', 3.0]]) A.place(nm, x + dx, y - .1, z + dz, sc, dx);
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 0), toon('#e8f0ff', {emissive:'#9ab8ff', emissiveIntensity:.6})); stone.position.set(x + 1.6, y + 1.2, z + 1.4); root.add(stone);
    A.anim.push((dt, t) => { stone.rotation.y += dt; stone.position.y = y + 1.2 + Math.sin(t*2)*.12; });
    A.claim(x, z, 3.5); }

  // 홍련섬 화산
  { const [x, z] = at(-24, 29.2), y = A.groundH(x, z);
    const v = new THREE.Group(); v.position.set(x, Math.max(y, 0) - .2, z); root.add(v);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.9, 2.9, 3.2, 9, 3), toon('#6e3c31')); body.position.y = 1.5; body.castShadow = true; v.add(body);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .2, 18), toon('#ff6a1f', {emissive:'#ff4a00', emissiveIntensity:.8})); lava.position.y = 3.05; v.add(lava);
    for (let k = 0; k < 4; k++){ const f = new THREE.Mesh(new THREE.BoxGeometry(.28, 2.0 - k*.3, .12), toon('#ff7a2a', {emissive:'#ff4a00', emissiveIntensity:.7})); f.position.set(Math.cos(k*1.7)*1.5, 1.0, Math.sin(k*1.7)*1.5); f.lookAt(0, 5, 0); v.add(f); }
    const puffs = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.35, 8, 6), new THREE.MeshLambertMaterial({color:'#9a8f8a', transparent:true, opacity:.55})); v.add(m); return m; });
    A.anim.push((dt, t) => puffs.forEach((m, k) => { const u = (t*.25 + k/3) % 1; m.position.set(Math.sin(k*3)*.3, 3.2 + u*2.5, 0); m.scale.setScalar(.6 + u*1.6); m.material.opacity = .55*(1 - u); }));
    A.claim(x, z, 3); }

  // 오박사 연구소(태초마을)
  { const [x, z] = at(-11.5, 22.6); A.house(x, z, 0, {w:3, d:2, roof:'#8f9aa8', sign:'연구소', signColor:'#4a6a8a'}); }

  // 길 위 아치 문: 사파리존, 상록숲
  const arch = (label, text, color, post, top) => { const e = A.edges.find(q => q.label === label); if (!e) return; const n = e.ids.length - 1, t = 1.5/n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
    const g = new THREE.Group(); g.position.set(p.x, A.groundH(p.x, p.z), p.z); g.rotation.y = Math.atan2(tg.x, tg.z); root.add(g);
    for (const dx of [-1.35, 1.35]){ const q = new THREE.Mesh(new THREE.BoxGeometry(.28, 2.1, .28), toon(post)); q.position.set(dx, 1.05, 0); q.castShadow = true; g.add(q); }
    const bm = new THREE.Mesh(new THREE.BoxGeometry(3.2, .5, .34), toon(top)); bm.position.y = 2.25; bm.castShadow = true; g.add(bm);
    for (const sz of [.18, -.18]){ const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .44), lamb({map:A.signTex(text, color), transparent:true})); sg.position.set(0, 2.25, sz); if (sz < 0) sg.rotation.y = Math.PI; g.add(sg); } };
  arch('사파리존', '사파리존', '#4f8a2f', '#7a5230', '#5d8a3a');
  arch('상록숲', '상록숲', '#2f6a3a', '#6a4a2a', '#3f7a3a');

  // 상록숲 입구 표지판·통나무
  { const [x, z] = at(-14.2, 9.6); if (A.free(x, z, .5)) A.place('sign', x, A.groundH(x, z), z, 1.6, 0); }
}
