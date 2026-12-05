// 호연 랜드마크: 굴뚝산(용암·연기), 하늘기둥, 데봉코퍼레이션(금탄), 보라시티 지붕 도시, 검방울 나무집, 이끼 우주센터, 해안 백화점, 잿빛 시장·배, 루네 분화구
export function decorateHoenn(A){
  const {THREE, toon} = A, S = A.S(), root = A.root;
  const at = (x, z) => [x*S, z*S];
  const lamb = o => new THREE.MeshLambertMaterial(o);
  const glowM = (c, o = .8) => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:o, blending:THREE.AdditiveBlending, depthWrite:false});
  const facade = (base, win, cols, rows) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256*rows/cols; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    const cw = c.width/cols, ch = c.height/rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){ g.fillStyle = '#fff'; g.fillRect(i*cw + cw*.16, j*ch + ch*.2, cw*.68, ch*.6); g.fillStyle = win; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.56, ch*.48); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.16, ch*.48); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const tower = (x, z, w, h, d, base, win, cols, rows, top = '#9aa6b8') => { const y = A.groundH(x, z), f = lamb({map:facade(base, win, cols, rows)}), t = toon(top);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [f, f, t, t, f, f]); m.position.set(x, y + h/2, z); m.castShadow = m.receiveShadow = true; root.add(m); A.claim(x, z, Math.max(w, d)*.75); return {m, y}; };

  // 굴뚝산: 꼭대기 용암 웅덩이 + 연기 + 날리는 화산재
  { const [x, z] = at(-3, -21), y = A.groundH(x, z);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, .2, 24), toon('#ff6a1f', {emissive:'#ff4a00', emissiveIntensity:.9})); lava.position.set(x, y + .05, z); root.add(lava);
    const glow = new THREE.PointLight('#ff6a1a', 6, 10); glow.position.set(x, y + 1.5, z); root.add(glow);
    const puffs = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.6, 10, 8), lamb({color:'#8a807a', transparent:true, opacity:.55})); root.add(m); return m; });
    A.anim.push((dt, t) => { glow.intensity = 5 + Math.sin(t*3)*1.5; puffs.forEach((m, k) => { const u = (t*.18 + k/4) % 1; m.position.set(x + Math.sin(k*2)*.5 + u*1.5, y + .8 + u*5, z); m.scale.setScalar(.7 + u*2.2); m.material.opacity = .55*(1 - u); }); });
    const ash = [...Array(40)].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 5, 4), new THREE.MeshBasicMaterial({color:'#6a625e'})); m.userData.o = Math.random()*100; root.add(m); return m; });
    A.anim.push((dt, t) => ash.forEach(m => { const u = (t*.08 + m.userData.o) % 1, a = m.userData.o; m.position.set(x + 2 + u*14 + Math.sin(a)*3, y + 4 - u*4.5, z + 3 + Math.cos(a)*6); })); }

  // 하늘기둥: 섬 위 높은 돌탑(꼭대기 위를 레쿠쟈가 돈다)
  { const [x, z] = at(33, 22), y = A.groundH(x, z);
    const stone = toon('#a89a86'), dark = toon('#7a6e60'); let h = y, r = 1.5;
    for (let k = 0; k < 6; k++){ const m = new THREE.Mesh(new THREE.CylinderGeometry(r*.92, r, 1.6, 10), k % 2 ? stone : dark); m.position.set(x, h + .8, z); m.castShadow = true; root.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r*.98, .1, 6, 20), dark); ring.rotation.x = Math.PI/2; ring.position.set(x, h + 1.58, z); root.add(ring); h += 1.6; r *= .93; }
    for (let k = 0; k < 6; k++){ const b = new THREE.Mesh(new THREE.BoxGeometry(.4, .6, .4), stone); const a = k/6*Math.PI*2; b.position.set(x + Math.cos(a)*r*.8, h + .3, z + Math.sin(a)*r*.8); b.rotation.y = a; root.add(b); }
    A.claim(x, z, 2); }

  // 데봉코퍼레이션(금탄도시): 높은 빌딩 + 간판
  { const [x, z] = at(-27.5, -10.5); const {m, y} = tower(x, z, 2.6, 5.2, 2.2, '#dfe6ee', '#4a7fc9', 4, 7);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .5), lamb({map:A.signTex('데봉', '#2f5fa0'), transparent:true})); sg.position.set(x, y + 4.3, z + 1.12); root.add(sg); }

  // 보라시티: 지붕 덮인 큰 도시 건물(반원 지붕)
  { const [x, z] = at(5.5, 5.5), y = A.groundH(x, z);
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.8, 3), lamb({map:facade('#f2ead8', '#e0b040', 6, 2)})); body.position.set(x, y + .9, z); body.castShadow = true; root.add(body);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.3, 24, 1, false, 0, Math.PI), toon('#e8c23a')); roof.rotation.z = Math.PI/2; roof.position.set(x, y + 1.8, z); roof.scale.set(1, 1, .95); roof.castShadow = true; root.add(roof);
    A.claim(x, z, 2.6); }

  // 검방울시티: 나무 위 집들(기둥 + 판자 + 오두막)
  { for (const [tx, tz] of [[16, -20], [8.5, -21], [15, -12], [9, -12.5]]){ const [x, z] = at(tx, tz); if (!A.free(x, z, 1.2, .7)) continue; const y = A.groundH(x, z);
      A.place('tree_fat', x, y, z, 3.2, tx);
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .12, 12), toon('#9a6a3a')); plat.position.set(x, y + 2.3, z); plat.castShadow = true; root.add(plat);
      const hut = new THREE.Mesh(new THREE.BoxGeometry(1, .8, 1), toon('#c99a62')); hut.position.set(x, y + 2.76, z); hut.castShadow = true; root.add(hut);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(.85, .6, 4), toon('#5a8a3a')); rf.rotation.y = Math.PI/4; rf.position.set(x, y + 3.46, z); root.add(rf);
      for (let k = 0; k < 4; k++){ const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.3, 6), toon('#6a4a2a')); const a = k/4*Math.PI*2 + .4; p.position.set(x + Math.cos(a)*.8, y + 1.15, z + Math.sin(a)*.8); root.add(p); }
      A.claim(x, z, 1.3); } }

  // 이끼시티 우주센터: 발사대의 로켓
  { const [x, z] = at(31, 12.5), y = Math.max(0, A.groundH(x, z));
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, .3, 20), toon('#8a8f98')); pad.position.set(x, y + .15, z); root.add(pad);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.42, .5, 3.4, 20), toon('#f4f4f4')); body.position.set(x, y + 2, z); body.castShadow = true; root.add(body);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(.42, .9, 20), toon('#d9443a')); nose.position.set(x, y + 4.15, z); root.add(nose);
    for (let k = 0; k < 3; k++){ const f = new THREE.Mesh(new THREE.BoxGeometry(.08, .8, .6), toon('#d9443a')); const a = k/3*Math.PI*2; f.position.set(x + Math.cos(a)*.5, y + .7, z + Math.sin(a)*.5); f.rotation.y = -a; root.add(f); }
    const tw = new THREE.Mesh(new THREE.BoxGeometry(.3, 4.4, .3), toon('#c94a2a')); tw.position.set(x + 1.0, y + 2.2, z); root.add(tw);
    A.claim(x, z, 1.6); }

  // 해안시티 백화점
  { const [x, z] = at(28.5, -9.5); const {y} = tower(x, z, 3.2, 3.6, 2.2, '#f4ead6', '#7fb3e0', 5, 4, '#c98f5a');
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .5), lamb({map:A.signTex('백화점', '#d9443a'), transparent:true})); sg.position.set(x, y + 3.1, z + 1.12); root.add(sg); }

  // 잿빛도시: 시장 노점 + 부두의 여객선
  { const [x, z] = at(8.5, 24.5); for (let k = 0; k < 4; k++){ const sx = x - 1.8 + k*1.2, sz = z; if (A.free(sx, sz, .5, .6)) A.place(k % 2 ? 't_stall-red' : 't_stall-green', sx, A.groundH(sx, sz), sz, 1.3, Math.PI); } }

  // 루네시티: 분화구 안 가운데 호수
  { const [x, z] = at(17, 24); const pond = new THREE.Mesh(new THREE.CircleGeometry(1.2, 28), new THREE.MeshPhongMaterial({color:'#2a8fd0', shininess:120, transparent:true, opacity:.9})); pond.rotation.x = -Math.PI/2; const y = A.groundH(x + 2.2, z - 1.5); pond.position.set(x + 2.2, y + .04, z - 1.5); root.add(pond); }

  // 연구소(미로마을)
  { const [x, z] = at(-12.5, 24); A.house(x, z, 0, {w:3, d:2, roof:'#8f9aa8', sign:'연구소', signColor:'#4a6a8a'}); }

  // 길 위 아치: 등화숲, 사막(111번)
  const arch = (label, text, color, post, top) => { const e = A.edges.find(q => q.label === label); if (!e) return; const n = e.ids.length - 1, t = 1.5/n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
    const g = new THREE.Group(); g.position.set(p.x, A.groundH(p.x, p.z), p.z); g.rotation.y = Math.atan2(tg.x, tg.z); root.add(g);
    for (const dx of [-1.35, 1.35]){ const q = new THREE.Mesh(new THREE.BoxGeometry(.28, 2.1, .28), toon(post)); q.position.set(dx, 1.05, 0); q.castShadow = true; g.add(q); }
    const bm = new THREE.Mesh(new THREE.BoxGeometry(3.2, .5, .34), toon(top)); bm.position.y = 2.25; bm.castShadow = true; g.add(bm);
    for (const sz of [.18, -.18]){ const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .44), lamb({map:A.signTex(text, color), transparent:true})); sg.position.set(0, 2.25, sz); if (sz < 0) sg.rotation.y = Math.PI; g.add(sg); } };
  arch('등화숲', '등화숲', '#2f6a3a', '#6a4a2a', '#3f7a3a');
  arch('111·112번도로', '사막', '#b8863a', '#8a6a3a', '#c9a650');
}
