// 성도 랜드마크: 방울탑·불탄탑(인주시티), 모다피의 탑(도라지시티), 라디오탑(금빛시티), 등대(담청시티), 소용돌이, 연구소
export function decorateJohto(A){
  const {THREE, toon} = A, S = A.S(), root = A.root;
  const at = (x, z) => [x*S, z*S];
  const lamb = o => new THREE.MeshLambertMaterial(o);
  const glowMat = c => new THREE.MeshBasicMaterial({color:c, transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false});
  // 탑 한 층: 벽 상자 + 넓은 처마(사각뿔대)
  const pagoda = (x, z, floors, w0, shrink, wallC, roofC, fh = 1.0, trim = '#f2e2b8') => {
    const y = A.groundH(x, z); let w = w0, h = y;
    const wall = toon(wallC), roof = toon(roofC), tr = toon(trim);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w0 + .5, .3, w0 + .5), toon('#9a8f80')); base.position.set(x, y + .15, z); base.receiveShadow = true; root.add(base); h += .3;
    for (let f = 0; f < floors; f++){
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, fh, w), wall); m.position.set(x, h + fh/2, z); m.castShadow = m.receiveShadow = true; root.add(m);
      for (const s of [-1, 1]) for (const ax of [0, 1]){ const b = new THREE.Mesh(new THREE.BoxGeometry(ax ? .08 : w*.9, fh*.7, ax ? w*.9 : .08), tr); b.position.set(x + (ax ? s*w/2 : 0), h + fh/2, z + (ax ? 0 : s*w/2)); root.add(b); }
      const e = new THREE.Mesh(new THREE.CylinderGeometry(w*.42, w*.98, .34, 4, 1), roof); e.rotation.y = Math.PI/4; e.position.set(x, h + fh + .12, z); e.castShadow = true; root.add(e);
      h += fh + .28; w *= shrink;
    }
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(.04, .07, 1.4, 8), toon('#d9b23a')); sp.position.set(x, h + .7, z); root.add(sp);
    for (let k = 0; k < 4; k++){ const r = new THREE.Mesh(new THREE.TorusGeometry(.14, .03, 6, 16), toon('#d9b23a')); r.rotation.x = Math.PI/2; r.position.set(x, h + .3 + k*.22, z); root.add(r); }
    A.claim(x, z, w0*.8 + .3); return h;
  };

  // 방울탑(인주시티 북쪽): 9층 금빛 탑 — 칠색조가 꼭대기 위를 돈다
  { const [x, z] = at(-6.5, -20.5); pagoda(x, z, 9, 2.4, .9, '#e7c56a', '#b0402f', .82, '#fff2c4'); }
  // 불탄탑: 검게 그을린 낮은 탑, 지붕이 무너짐
  { const [x, z] = at(-12, -17); const y = A.groundH(x, z);
    const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 2.2), toon('#4a3f3a')); m.position.set(x, y + .7, z); m.castShadow = true; root.add(m);
    for (let k = 0; k < 7; k++){ const b = new THREE.Mesh(new THREE.BoxGeometry(.5 + (k%3)*.3, .2, .3), toon('#2e2622')); b.position.set(x + Math.cos(k*2.3)*.8, y + 1.45 + (k%2)*.15, z + Math.sin(k*2.3)*.8); b.rotation.set(k*.4, k, k*.3); root.add(b); }
    const smoke = [0, 1, 2].map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(.3, 8, 6), lamb({color:'#6a625e', transparent:true, opacity:.5})); root.add(s); return s; });
    A.anim.push((dt, t) => smoke.forEach((s, k) => { const u = (t*.2 + k/3) % 1; s.position.set(x + .3, y + 1.7 + u*2.2, z); s.scale.setScalar(.6 + u*1.5); s.material.opacity = .5*(1 - u); }));
    A.claim(x, z, 1.8); }
  // 모다피의 탑(도라지시티): 3층 목탑, 가운데 기둥이 흔들림
  { const [x, z] = at(9.5, -3.5); const top = pagoda(x, z, 3, 2.2, .82, '#8a5a32', '#5a3b22', 1.0, '#c99a62');
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, 1.3, 8), toon('#5a3b22')); pole.position.set(x, top + 1.2, z); root.add(pole);
    A.anim.push((dt, t) => { pole.rotation.z = Math.sin(t*1.6)*.12; }); }
  // 라디오탑(금빛시티): 높은 철탑 + 원반 + 깜빡이는 불
  { const [x, z] = at(-20.5, 2.5), y = A.groundH(x, z);
    const fm = lamb({map:windows('#e9e2d0', '#6a8fc9', 4, 4)}), top = toon('#b9b0a0');
    const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, 2.0), [fm, fm, top, top, fm, fm]); b.position.set(x, y + 1.6, z); b.castShadow = b.receiveShadow = true; root.add(b);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.08, .28, 4.2, 6), toon('#d64040')); mast.position.set(x, y + 5.3, z); mast.castShadow = true; root.add(mast);
    for (let k = 0; k < 3; k++){ const band = new THREE.Mesh(new THREE.CylinderGeometry(.2 - k*.04, .22 - k*.04, .3, 6), toon('#ffffff')); band.position.set(x, y + 4.1 + k*1.1, z); root.add(band); }
    const dish = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 8, 0, Math.PI*2, 0, Math.PI/3), toon('#e6e6e6', {side:THREE.DoubleSide})); dish.position.set(x + .35, y + 4.6, z); dish.rotation.z = -1.2; root.add(dish);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(.11, 10, 8), new THREE.MeshBasicMaterial({color:'#ff3030'})); blink.position.set(x, y + 7.5, z); root.add(blink);
    A.anim.push((dt, t) => { blink.visible = Math.sin(t*3.5) > 0; dish.rotation.y += dt*.4; });
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.8, .45), lamb({map:A.signTex('라디오', '#d64040'), transparent:true})); sg.position.set(x, y + 2.6, z + 1.02); root.add(sg);
    A.claim(x, z, 2.0); }
  // 등대(담청시티 바닷가): 흰 탑 + 돌아가는 불빛
  { const [x, z] = at(-27.5, -12.5), y = Math.max(0, A.groundH(x, z));
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.55, .9, 5, 20), toon('#f4f1ea')); body.position.set(x, y + 2.5, z); body.castShadow = true; root.add(body);
    for (let k = 0; k < 3; k++){ const r = new THREE.Mesh(new THREE.CylinderGeometry(.62 - k*.1 + .02, .7 - k*.1 + .02, .32, 20), toon('#d9443a')); r.position.set(x, y + .9 + k*1.5, z); root.add(r); }
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .7, 12), glowMat('#fff1a8')); cab.position.set(x, y + 5.35, z); root.add(cab);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.65, .6, 12), toon('#d9443a')); cap.position.set(x, y + 6.0, z); root.add(cap);
    const beamG = new THREE.ConeGeometry(1.4, 9, 20, 1, true); beamG.translate(0, -4.5, 0); beamG.rotateZ(Math.PI/2);
    const beam = new THREE.Mesh(beamG, new THREE.MeshBasicMaterial({color:'#fff6c0', transparent:true, opacity:.25, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide})); beam.position.set(x, y + 5.35, z); root.add(beam);
    A.night.push(k => { beam.material.opacity = .05 + .35*k; cab.material.opacity = .5 + .5*k; });
    A.anim.push((dt, t) => { beam.rotation.y = t*.8; });
    A.claim(x, z, 1.3); }
  // 소용돌이(바다 위)
  { for (const [wx, wz] of [[-18, 30], [-11, 31.5], [-24, 26.5]]){ const [x, z] = at(wx, wz); if (!A.isWater(x, z)) continue;
      const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.translate(64, 64);
      for (let k = 0; k < 220; k++){ const a = k*.18, r = k*.26; g.fillStyle = `rgba(255,255,255,${.6 - k/400})`; g.beginPath(); g.arc(Math.cos(a)*r, Math.sin(a)*r, 2.2, 0, 7); g.fill(); }
      const t = new THREE.CanvasTexture(c); const m = new THREE.Mesh(new THREE.CircleGeometry(1.6, 32), new THREE.MeshBasicMaterial({map:t, transparent:true, depthWrite:false})); m.rotation.x = -Math.PI/2; m.position.set(x, A.SEA_Y + .1, z); root.add(m);
      A.anim.push((dt) => { m.rotation.z += dt*1.6; });
      A.place('rock_largeC', x + 2, -.7, z - .6, 2.2, 1); } }
  // 연구소(연두마을)
  { const [x, z] = at(23, 16.5); A.house(x, z, Math.PI, {w:3, d:2, roof:'#8f9aa8', sign:'연구소', signColor:'#4a6a8a'}); }
  // 얼음샛길 입구: 얼음 바위
  { const [x, z] = at(17.5, -21.5), y = A.groundH(x, z);
    for (let k = 0; k < 6; k++){ const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.5 + (k%3)*.25, 0), toon('#bfe6f5', {transparent:true, opacity:.9})); m.position.set(x + Math.cos(k*1.1)*1.3, y + .3 + (k%2)*.3, z + Math.sin(k*1.1)*1.1); m.rotation.set(k, k*2, k*.5); m.castShadow = true; root.add(m); }
    A.claim(x, z, 1.6); }
  // 길 위 아치: 자연공원, 분노의 호수
  const arch = (label, text, color, post, top) => { const e = A.edges.find(q => q.label === label); if (!e) return; const n = e.ids.length - 1, t = 1.5/n, p = e.curve.getPointAt(t), tg = e.curve.getTangentAt(t);
    const g = new THREE.Group(); g.position.set(p.x, A.groundH(p.x, p.z), p.z); g.rotation.y = Math.atan2(tg.x, tg.z); root.add(g);
    for (const dx of [-1.35, 1.35]){ const q = new THREE.Mesh(new THREE.BoxGeometry(.28, 2.1, .28), toon(post)); q.position.set(dx, 1.05, 0); q.castShadow = true; g.add(q); }
    const bm = new THREE.Mesh(new THREE.BoxGeometry(3.2, .5, .34), toon(top)); bm.position.y = 2.25; bm.castShadow = true; g.add(bm);
    for (const sz of [.18, -.18]){ const sg = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .44), lamb({map:A.signTex(text, color), transparent:true})); sg.position.set(0, 2.25, sz); if (sz < 0) sg.rotation.y = Math.PI; g.add(sg); } };
  arch('자연공원', '자연공원', '#3f8a3a', '#6a4a2a', '#4f8a3a');
  arch('분노의 호수', '분노의 호수', '#2f5f9a', '#6a4a2a', '#3a6a9a');

  function windows(base, win, cols, rows){
    const c = document.createElement('canvas'); c.width = 256; c.height = 256*rows/cols; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    const cw = c.width/cols, ch = c.height/rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){ g.fillStyle = '#ffffff'; g.fillRect(i*cw + cw*.16, j*ch + ch*.2, cw*.68, ch*.6); g.fillStyle = win; g.fillRect(i*cw + cw*.22, j*ch + ch*.26, cw*.56, ch*.48); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  }
}
