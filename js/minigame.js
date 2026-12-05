// 미니게임: 한 폰 네 귀퉁이 버튼. 신호 참기, 연타 레이스, 3초 맞추기, 말썽단 줄다리기(1대3)
import * as THREE from 'three';
import {renderer, toon, prop} from './world.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {Sound} from './audio.js';
import {sparkles} from './fx.js';
import {Net, D, decide, barrier, rnd, rint} from './net.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const REWARD = [10, 5, 2, 0], XP = [3, 2, 1, 0];
const SPOTS = [[-2.1,.55],[-.72,1.15],[.72,1.15],[2.1,.55]];
const PAL = ['#ff6a3d','#2f8cff','#22a85a','#9b6bff'];
let built = null;
// 실시간 입력: 내 기기에서 눌린 것만 계산해 보내고, 남의 입력은 받아서 같은 처리기로 적용
const MP = {h:null};
Net.on('mp', (m, from) => {
  if (Net.mode === 'host' && from) Net.broadcast(m, from.cid);
  MP.h && MP.h(m.s, m.v);
});

/* ---------- 무대 ---------- */
function build(){
  const sc = new THREE.Scene();
  sc.background = new THREE.Color('#9fd8fb'); sc.fog = new THREE.Fog('#bfe6fb', 20, 46);
  sc.add(new THREE.HemisphereLight('#f6fbff', '#7a9a62', 1.0));
  const sun = new THREE.DirectionalLight('#fff0d4', 2.0); sun.position.set(6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, {left:-9, right:9, top:9, bottom:-9, near:1, far:40}); sc.add(sun);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshLambertMaterial({color:'#8ccf5c'})); ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; sc.add(ground);
  const stage = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.8, .4, 48), toon('#fbf6e8')); stage.position.y = .2; stage.receiveShadow = true; stage.castShadow = true; sc.add(stage);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(5.7, .09, 8, 64), toon('#ffcb05')); ring.rotation.x = Math.PI/2; ring.position.y = .41; sc.add(ring);
  const place = (name, x, z, s, ry = 0) => { const p = prop(name); p.position.set(x, 0, z); p.scale.setScalar(s); p.rotation.y = ry; sc.add(p); return p; };
  [[-7,-6],[-4,-8],[0,-9],[4,-8.5],[7.5,-6],[9,-2],[-9,-2],[-8.5,3],[8.5,3]].forEach(([x, z], k) => place(['tree_oak','tree_default','tree_detailed','tree_fat'][k%4], x, z, 2.6 + (k%3)*.3, k));
  [[-6.1,-2.4],[6.1,-2.4]].forEach(([x, z]) => place('t_lantern', x, z, 1.6));
  [[-2.8,-4.2],[2.8,-4.2]].forEach(([x, z], k) => place(k ? 't_banner-green' : 't_banner-red', x, z, 2.2, Math.PI/2));
  const flowers = ['flower_redA','flower_yellowA','flower_purpleA']; for (let k = 0; k < 44; k++){ const a = k*2.4, r = 6.6 + (k%5)*.7; place(flowers[k%3], Math.cos(a)*r, Math.sin(a)*r, 1.6, a); }
  const cam = new THREE.PerspectiveCamera(40, 1, .1, 140);
  const pads = PAL.map((c, k) => { const pad = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .06, 32), toon(c)); pad.position.set(SPOTS[k][0], .43, SPOTS[k][1]); pad.receiveShadow = true; sc.add(pad); return pad; });
  const podium = new THREE.Group();
  const pd = new THREE.Mesh(new THREE.CylinderGeometry(.85, .95, 1.0, 24), toon('#e9e2ff')); pd.position.y = .7; pd.castShadow = true; podium.add(pd);
  const st = new THREE.Mesh(new THREE.TorusGeometry(.9, .06, 8, 40), toon('#ffcb05')); st.rotation.x = Math.PI/2; st.position.y = 1.2; podium.add(st);
  podium.position.set(0, 0, -1.1); sc.add(podium);
  return {sc, cam, pads, podium, extra:new THREE.Group()};
}

/* ---------- 게임 목록 ---------- */
const GAMES = {
  signal:{title:'신호 참기', rules:'알통몬이 <b>주먹을 내지르며 「지금!」</b>이 뜨면 자기 버튼을 가장 빨리 누르세요.<br>먼저 누르면 <b>실격</b>! 가짜 동작에 속지 마세요.', ref:true, play:playSignal},
  race:{title:'연타 레이스', rules:'자기 버튼을 <b>마구 연타</b>해서 결승선까지 먼저 달려오세요!<br>제한 시간 9초.', play:playRace},
  timer:{title:'3초 맞추기', rules:'「시작!」부터 <b>정확히 3초</b>가 됐다고 생각할 때 버튼을 누르세요.<br>숫자는 1초 뒤에 사라져요. 3초에 가장 가까운 사람이 이겨요.', play:playTimer},
  tug:{title:'말썽단 줄다리기', boss:true, rules:'<b>두목 혼자 vs 나머지 셋!</b> 자기 버튼을 연타해서 줄을 끌어오세요.<br>두목은 한 번 누를 때 3배로 당겨요. 10초 안에 깃발을 자기 쪽 선까지!', play:playTug}
};

export async function runMinigame(G){
  if (!built) built = build();
  const {sc, cam, pads, podium} = built, st = G.state;
  const key = st.bossNext != null ? 'tug' : pickGame(st);
  const game = GAMES[key]; st.lastGame = key;
  const boss = game.boss ? st.bossNext : null; st.bossNext = null;
  $('wipe').classList.add('on'); Sound.play('banner'); await wait(450);
  let ref = null;
  if (game.ref){ ref = new Actor(await fetchMonSafe('machop'), 1.7); ref.wrap.position.set(0, 1.2, -1.1); sc.add(ref.wrap); }
  podium.visible = !!game.ref; pads.forEach(p => p.visible = key === 'signal' || key === 'timer');
  const saved = G.actors.map(a => ({p:a.wrap.position.clone(), r:a.wrap.rotation.y, parent:a.wrap.parent}));
  G.actors.forEach((a, k) => { sc.add(a.wrap); a.wrap.position.set(SPOTS[k][0], .46, SPOTS[k][1]); a.wrap.rotation.y = -SPOTS[k][0]*.08; a.play('idle'); if (a.ring) a.ring.visible = false; });
  const view = {at:new THREE.Vector3(0, 1, -.2), w:6.2, y:.3};
  const resize = () => { cam.aspect = innerWidth/innerHeight; const portrait = cam.aspect < .9; cam.fov = portrait ? 52 : 38;
    const v = THREE.MathUtils.degToRad(cam.fov)/2, hf = Math.atan(Math.tan(v)*cam.aspect), d = Math.max(7.2, (view.w/2)/Math.tan(hf));
    cam.position.set(view.at.x, view.at.y + .2 + d*view.y, view.at.z + d); cam.lookAt(view.at); cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const ticks = [];
  G.inMini = true;
  G.miniRender = (dt, time) => { for (const a of G.actors) a.update(dt); if (ref) ref.update(dt); for (const f of ticks) f(dt, time); renderer.render(sc, cam); };
  Sound.music('bgm_mini', .6);
  $('ctrl').hidden = true; $('hudTop').classList.add('dim'); $('hudBot').classList.add('dim');
  await wait(300); $('wipe').classList.remove('on');
  await G.banner(game.boss ? '말썽단 미니게임!' : '미니게임!', game.boss ? '#2b2b36' : '#d4380d', 900);

  // 규칙 카드
  const seats = [0,1,2,3], localSeats = seats.filter(i => Net.isLocal(i)), solo = Net.online() || localSeats.length === 1;
  $('miniTitle').textContent = game.title; $('miniRules').innerHTML = game.rules;
  $('miniKeys').textContent = solo ? '화면 아래 내 버튼을 누르세요. 키보드는 스페이스.' : '한 폰에서 네 귀퉁이 버튼을 각자 눌러요. 키보드: 1P Q, 2P P, 3P Z, 4P M';
  $('miniPrize').textContent = game.boss ? `두목: ${st.players[boss].name} ${st.players[boss].mon} · 두목 승리 시 모두에게서 코인 5 · 패배 시 두목 코인 절반을 셋이 나눠 가져요` : '1등 코인 10 · 2등 5 · 3등 2 · 경험치 3/2/1';
  $('miniCard').classList.add('on');
  await G.hostButton($('miniStart'), '방장이 시작을 누르면 시작해요');
  $('miniCard').classList.remove('on');
  await barrier(6000);

  // 버튼: 내 자리는 크게, 남의 자리는 위쪽 작은 칸
  const mini = $('mini'); mini.classList.add('on'); mini.classList.toggle('solo', solo);
  const btns = [...mini.querySelectorAll('.mb')];
  let r = 0;
  btns.forEach((b, i) => { b.disabled = false; b.className = 'mb'; b.style.removeProperty('--slot');
    if (solo){ if (localSeats.includes(i)) b.classList.add('me'); else { b.classList.add('remote'); b.style.setProperty('--slot', r++); } }
    b.style.setProperty('--c', st.players[i].c); b.querySelector('b').textContent = `${st.players[i].name} ${st.players[i].mon}`; b.querySelector('small').textContent = ''; b.querySelector('i').textContent = boss != null ? (i === boss ? '두목' : '팀') : ''; });
  let handler = null;
  // 내 자리(그리고 방장의 CPU 자리)에서 누른 것: 처리기가 돌려준 값을 모두에게 보낸다
  const localPress = i => { if (!handler) return; const v = handler(i); if (v === undefined) return; if (Net.mode === 'host') Net.broadcast({t:'mp', s:i, v}); else if (Net.mode === 'guest') Net.toHost({t:'mp', s:i, v}); };
  MP.h = (i, v) => { handler && handler(i, v); };
  btns.forEach((b, i) => b.onpointerdown = e => { e.preventDefault(); if (Net.isLocal(i)) localPress(i); });
  const onKey = e => {
    const k = e.key.toLowerCase();
    if (solo && (k === ' ' || k === 'enter') && localSeats.length){ e.preventDefault(); if (!e.repeat) localPress(localSeats[0]); return; }
    const i = st.players.findIndex(p => p.key === k); if (i >= 0 && Net.isLocal(i)){ e.preventDefault(); if (!e.repeat) localPress(i); } };
  addEventListener('keydown', onKey);
  const center = $('miniCenter');
  const t0 = performance.now();
  const ctx = {G, sc, cam, view, resize, ref, btns, ticks, boss,
    show:(txt, cls) => { center.textContent = txt; center.className = 'mc' + (txt ? ' on ' : ' ') + (cls || ''); },
    onPress:fn => handler = fn,
    label:(i, t) => btns[i].querySelector('small').textContent = t,
    cpu:i => Net.isHostSide() && Net.isCpu(i),          // 이 기기가 대신 눌러 줄 CPU 자리
    press:i => localPress(i),
    hostSend:v => { if (Net.mode === 'host') Net.broadcast({t:'mp', s:-1, v}); },
    extra:new THREE.Group()};
  sc.add(ctx.extra);
  const local = await game.play(ctx);
  // 결과는 방장 기기 계산을 따른다
  const result = await decide('host', async () => local, null, null);
  handler = null; MP.h = null; removeEventListener('keydown', onKey); Sound.duck(false);

  // 결과
  let rows;
  if (game.boss){
    const bp = st.players[boss], team = st.players.filter(p => p !== bp);
    if (result.bossWin){
      let got = 0; const took = {}; for (const p of team){ const t = Math.min(5, p.coins); p.coins -= t; got += t; took[p.i] = t; } bp.coins += got;
      G.gainExp(bp, 3, '미니게임', true); bp.stats.mini++;
      rows = st.players.map(p => ({p, txt:p === bp ? '두목 승리!' : '패배', gain:p === bp ? `+${got} 코인` : (took[p.i] ? `-${took[p.i]} 코인` : '-'), xp:p === bp ? 3 : 0}));
      G.actors[boss].play('glad', true); team.forEach(p => G.actors[p.i].play('damage', true));
    } else {
      const half = Math.floor(bp.coins/2), each = Math.floor(half/3); bp.coins -= each*3; team.forEach(p => { p.coins += each; G.gainExp(p, 2, '미니게임', true); });
      rows = st.players.map(p => ({p, txt:p === bp ? '두목 패배…' : '팀 승리!', gain:p === bp ? `-${each*3} 코인` : `+${each} 코인`, xp:p === bp ? 0 : 2}));
      G.actors[boss].play('damage', true); team.forEach(p => G.actors[p.i].play('glad', true));
    }
    ctx.show(result.bossWin ? '두목 승리!' : '팀 승리!', 'go'); Sound.play('win');
  } else {
    const order = result.order; // [{i, ok, txt}]
    let rank = 0; const gain = [0,0,0,0], xp = [0,0,0,0];
    order.forEach(o => { if (o.ok){ gain[o.i] = REWARD[rank]; xp[o.i] = XP[rank]; btns[o.i].querySelector('i').textContent = `${rank + 1}등`; rank++; } });
    order.forEach(o => ctxLabel(btns, o.i, o.txt));
    st.players.forEach((p, i) => { p.coins += gain[i]; if (xp[i]) G.gainExp(p, xp[i], '미니게임', true); });
    if (order[0] && order[0].ok) st.players[order[0].i].stats.mini++;
    order.forEach(o => { const a = G.actors[o.i]; if (!o.ok) a.play('damage', true); else if (gain[o.i] >= 10) a.play('glad', true); });
    rows = order.map(o => ({p:st.players[o.i], txt:o.txt, gain:gain[o.i] ? `+${gain[o.i]} 코인` : '-', xp:xp[o.i]}));
    ctx.show(rank ? '결과!' : '모두 실격…', rank ? 'go' : 'fake'); if (rank) Sound.play('win');
  }
  G.drawPlayers();
  $('miniRes').innerHTML = rows.map(r => `<li style="--c:${r.p.c}"><b>${r.p.name} ${r.p.mon}</b><span>${r.txt}</span><em>${r.gain}${r.xp ? `<small>경험치 +${r.xp}</small>` : ''}</em></li>`).join('');
  await wait(1100);
  $('miniResult').classList.add('on');
  await G.hostButton($('miniBack'), '방장이 넘기면 말판으로');
  $('miniResult').classList.remove('on'); mini.classList.remove('on'); ctx.show('', '');

  // 말판으로 복귀
  $('wipe').classList.add('on'); await wait(450);
  G.actors.forEach((a, k) => { saved[k].parent.add(a.wrap); a.wrap.position.copy(saved[k].p); a.wrap.rotation.y = saved[k].r; a.wrap.scale.setScalar(1); a.play('idle'); if (a.ring) a.ring.visible = true; if (a.acts.walk) a.acts.walk.timeScale = 1.35; });
  if (ref) sc.remove(ref.wrap);
  sc.remove(ctx.extra);
  removeEventListener('resize', resize);
  G.inMini = false; G.miniRender = null;
  $('ctrl').hidden = false; $('hudTop').classList.remove('dim'); $('hudBot').classList.remove('dim');
  Sound.music('bgm_board', .8);
  await wait(250); $('wipe').classList.remove('on'); await wait(300);
}
function pickGame(st){
  const q = new URLSearchParams(location.search).get('mg');
  const opts = ['signal','race','timer'].filter(k => k !== st.lastGame);
  const k = opts[rint(opts.length)];
  if (q && GAMES[q] && !GAMES[q].boss) return q;
  return k;
}
const ctxLabel = (btns, i, t) => { btns[i].querySelector('small').textContent = t; };

/* ---------- 신호 참기 ----------
   반응 시간은 각자 기기에서 "내 화면에 신호가 뜬 순간"부터 재서 보낸다(인터넷 지연과 무관하게 공정) */
async function playSignal(c){
  const {G, ref, btns} = c, st = G.state;
  const res = st.players.map(() => ({t:null, out:false}));
  btns.forEach((b, i) => c.label(i, '신호가 오면 누르기'));
  let phase = 'wait', signalAt = 0;
  c.onPress((i, v) => {
    const r = res[i]; if (r.out || r.t != null) return;
    if (v === undefined){ if (phase === 'wait') v = {fs:1}; else if (phase === 'go') v = {t:performance.now() - signalAt}; else return; }
    if (v.fs){ r.out = true; btns[i].classList.add('out'); c.label(i, '실격! 먼저 눌렀어요'); G.actors[i].play('damage', true); Sound.play('falsestart'); return v; }
    r.t = v.t; btns[i].classList.add('hit'); c.label(i, `${(r.t/1000).toFixed(3)}초`); G.actors[i].play('attack', true); Sound.play('select', {rate:1.2}); return v;
  });
  const fakes = rint(3), total = 2600 + rnd()*3200;
  const fakeTimes = Array.from({length:fakes}, () => 700 + rnd()*(total - 1200)).sort((a, b) => a - b);
  c.show('준비…'); Sound.duck(true); await wait(1300); c.show('');
  const t0 = performance.now();
  // CPU: 대부분 0.26~0.5초, 가끔 가짜에 속음
  for (const i of [0,1,2,3]) if (c.cpu(i)){
    if (fakes && Math.random() < .12) setTimeout(() => { if (phase === 'wait') c.press(i); }, fakeTimes[0] + 80);
    else (async () => { while (phase === 'wait') await wait(10); if (phase === 'go'){ await wait(260 + Math.random()*240); c.press(i); } })();
  }
  for (const ft of fakeTimes){
    const left = ft - (performance.now() - t0); if (left > 0) await wait(left);
    if (ref) ref.play(ref.has('roar') ? 'roar' : 'glad', true);
    c.show('…?!', 'fake'); Sound.play('tick', {rate:.7}); await wait(600); c.show('');
  }
  const leftReal = total - (performance.now() - t0); if (leftReal > 0) await wait(leftReal);
  phase = 'go'; signalAt = performance.now();
  if (ref) ref.play('attack', true);
  c.show('지금!', 'go'); Sound.play('signal'); $('flash').classList.add('on'); setTimeout(() => $('flash').classList.remove('on'), 160);
  // 남의 기록이 늦게 도착할 수 있어 조금 더 기다림
  const until = performance.now() + 1800;
  while (performance.now() < until && res.some(r => !r.out && r.t == null)) await wait(30);
  phase = 'done';
  const extra = performance.now() + (Net.online() ? 900 : 0);
  while (performance.now() < extra && res.some(r => !r.out && r.t == null)) await wait(30);
  res.forEach((r, i) => { if (!r.out && r.t == null){ btns[i].classList.add('out'); c.label(i, '시간 초과'); } });
  await wait(500);
  return {order:res.map((r, i) => ({i, ok:!r.out && r.t != null && r.t <= 1800, t:r.t ?? Infinity, txt:r.out ? '실격' : r.t != null && r.t <= 1800 ? `${(r.t/1000).toFixed(3)}초` : '시간 초과'})).sort((a, b) => a.t - b.t || a.i - b.i)};
}

/* ---------- 연타 레이스 ---------- */
async function playRace(c){
  const {G, btns, extra, view, resize} = c, st = G.state;
  const LEN = 7.2, X = [-1.95,-.65,.65,1.95], Z0 = -4.2, PER = .24;
  // 트랙
  X.forEach((x, k) => { const lane = new THREE.Mesh(new THREE.BoxGeometry(1.15, .04, LEN + 1.2), toon(k % 2 ? '#f1e3c7' : '#ead6b0')); lane.position.set(x, .43, Z0 + LEN/2 + .2); lane.receiveShadow = true; extra.add(lane);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(.06, .05, LEN + 1.2), toon(PAL[k])); stripe.position.set(x - .6, .44, Z0 + LEN/2 + .2); extra.add(stripe); });
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 32; const g = cv.getContext('2d'); for (let k = 0; k < 16; k++) for (let j = 0; j < 2; j++){ g.fillStyle = (k + j) % 2 ? '#1d1a26' : '#ffffff'; g.fillRect(k*16, j*16, 16, 16); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const fin = new THREE.Mesh(new THREE.PlaneGeometry(5.3, .5), new THREE.MeshLambertMaterial({map:tex})); fin.rotation.x = -Math.PI/2; fin.position.set(0, .465, Z0 + LEN); extra.add(fin);
  for (const sx of [-2.75, 2.75]){ const cone = new THREE.Mesh(new THREE.ConeGeometry(.18, .5, 12), toon('#ff8a2b')); cone.position.set(sx, .68, Z0 + LEN); extra.add(cone); }
  const startLine = new THREE.Mesh(new THREE.BoxGeometry(5.3, .05, .12), toon('#ffffff')); startLine.position.set(0, .46, Z0 - .35); extra.add(startLine);
  view.at.set(0, .6, -1.2); view.w = 6.2; view.y = .55; resize();
  const pos = [0,0,0,0], done = [null,null,null,null], rate = [0,0,0,0];
  G.actors.forEach((a, k) => { a.wrap.position.set(X[k], .46, Z0); a.wrap.rotation.y = 0; a.play('idle'); });
  btns.forEach((b, i) => c.label(i, '연타!'));
  c.show('준비…'); await wait(900); c.show('3'); Sound.play('tick'); await wait(600); c.show('2'); Sound.play('tick'); await wait(600); c.show('1'); Sound.play('tick'); await wait(600);
  c.show('출발!', 'go'); Sound.play('signal'); const t0 = performance.now();
  setTimeout(() => c.show(''), 600);
  let live = true; const cnt = [0,0,0,0];
  // 보내는 값: 지금까지 누른 횟수와 그때 시각(내 기기 기준). 받는 쪽은 횟수로 위치를 맞춘다
  c.onPress((i, v) => { if (done[i] != null) return;
    if (v === undefined){ if (!live) return; v = {k:cnt[i] + 1, at:performance.now() - t0}; }
    if (v.k <= cnt[i]) return; const add = v.k - cnt[i]; cnt[i] = v.k;
    pos[i] = Math.min(LEN, cnt[i]*PER); rate[i] += add; btns[i].classList.remove('bump'); void btns[i].offsetWidth; btns[i].classList.add('bump');
    if (pos[i] >= LEN){ done[i] = v.at; c.label(i, `골인! ${(done[i]/1000).toFixed(2)}초`); btns[i].classList.add('hit'); Sound.play('confirm'); G.actors[i].play('glad', true); sparkles(G.actors[i].wrap.position.clone().setY(1.2), PAL[i], 12); }
    return v; });
  for (const i of [0,1,2,3]) if (c.cpu(i)) (async () => { const hz = 6.5 + Math.random()*3; while (live && done[i] == null){ await wait(1000/hz*(.7 + Math.random()*.6)); if (live) c.press(i); } })();
  const tick = dt => {
    G.actors.forEach((a, k) => {
      const target = new THREE.Vector3(X[k], .46, Z0 + pos[k]); a.wrap.position.lerp(target, 1 - Math.exp(-dt*12));
      rate[k] = Math.max(0, rate[k] - dt*6);
      if (done[k] == null){ const run = rate[k] > .3; if (run && a.now !== 'walk') a.play('walk'); if (!run && a.now === 'walk') a.play('idle'); if (a.acts.walk) a.acts.walk.timeScale = 1 + Math.min(2.5, rate[k]*.35); }
    });
  };
  c.ticks.push(tick);
  while (performance.now() - t0 < 9000 && done.some(d => d == null)) await wait(40);
  live = false; if (Net.online()) await wait(500);
  G.actors.forEach((a, k) => { if (done[k] == null) c.label(k, `${Math.round(pos[k]/LEN*100)}% 지점`); });
  c.show('그만!', 'fake'); await wait(900); c.ticks.splice(c.ticks.indexOf(tick), 1);
  return {order:[0,1,2,3].map(i => ({i, ok:true, s:done[i] != null ? 1e6 - done[i] : pos[i], txt:done[i] != null ? `${(done[i]/1000).toFixed(2)}초` : `${Math.round(pos[i]/LEN*100)}%`})).sort((a, b) => b.s - a.s || a.i - b.i)};
}

/* ---------- 3초 맞추기 ---------- */
async function playTimer(c){
  const {G, btns} = c, st = G.state;
  const t = [null,null,null,null];
  btns.forEach((b, i) => c.label(i, '3초라고 생각할 때'));
  c.show('준비…'); await wait(1200);
  c.show('시작!', 'go'); Sound.play('signal');
  const t0 = performance.now(); let live = true;
  c.onPress((i, v) => { if (t[i] != null) return; if (v === undefined){ if (!live) return; v = {s:(performance.now() - t0)/1000}; }
    t[i] = v.s; btns[i].classList.add('hit'); c.label(i, '눌렀어요!'); G.actors[i].play('attack', true); Sound.play('select'); return v; });
  for (const i of [0,1,2,3]) if (c.cpu(i)) setTimeout(() => c.press(i), (3 + (Math.random() - .5)*.9)*1000);
  // 1초 동안 숫자 보여주고 숨기기
  const center = $('miniCenter');
  while (performance.now() - t0 < 1000){ center.textContent = ((performance.now() - t0)/1000).toFixed(2); center.className = 'mc on'; await wait(30); }
  c.show('?', 'fake'); Sound.duck(true);
  while (performance.now() - t0 < 6500 && t.some(v => v == null)) await wait(30);
  live = false; Sound.duck(false);
  if (Net.online()){ const e = performance.now() + 900; while (performance.now() < e && t.some(v => v == null)) await wait(30); }
  c.show('공개!', 'go'); await wait(500);
  const order = [0,1,2,3].map(i => ({i, ok:t[i] != null, d:t[i] != null ? Math.abs(t[i] - 3) : Infinity, txt:t[i] != null ? `${t[i].toFixed(2)}초` : '안 누름'})).sort((a, b) => a.d - b.d || a.i - b.i);
  order.forEach(o => c.label(o.i, o.txt + (o.ok ? ` (${o.d < .005 ? '딱 맞음!' : (t[o.i] > 3 ? '+' : '-') + o.d.toFixed(2)})` : '')));
  await wait(900);
  return {order};
}

/* ---------- 말썽단 줄다리기 ---------- */
async function playTug(c){
  const {G, btns, extra, view, resize, boss} = c, st = G.state;
  const team = [0,1,2,3].filter(i => i !== boss);
  view.at.set(0, .9, 0); view.w = 8.6; view.y = .34; resize();
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 7.2, 10), toon('#c89b5c')); rope.rotation.z = Math.PI/2; rope.position.set(0, .95, 0); extra.add(rope);
  const flag = new THREE.Mesh(new THREE.ConeGeometry(.16, .5, 4), toon('#ff3b3b')); flag.rotation.x = Math.PI; flag.position.set(0, .7, 0); extra.add(flag);
  const lineL = new THREE.Mesh(new THREE.BoxGeometry(.08, .05, 2.6), toon('#2b2b36')); lineL.position.set(-1.2, .44, 0); extra.add(lineL);
  const lineR = new THREE.Mesh(new THREE.BoxGeometry(.08, .05, 2.6), toon('#ffffff')); lineR.position.set(1.2, .44, 0); extra.add(lineR);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(.05, .05, 2.6), toon('#ffcb05')); mid.position.set(0, .44, 0); extra.add(mid);
  const base = {};
  base[boss] = new THREE.Vector3(-2.6, .46, 0);
  team.forEach((i, k) => base[i] = new THREE.Vector3(1.9 + k*.95, .46, (k - 1)*.25));
  G.actors.forEach((a, i) => { a.wrap.position.copy(base[i]); a.wrap.rotation.y = i === boss ? Math.PI/2 : -Math.PI/2; a.play('idle'); });
  const bossA = G.actors[boss]; const bs = bossA.wrap.scale.x; bossA.wrap.scale.setScalar(bs*1.25);
  btns.forEach((b, i) => c.label(i, i === boss ? '두목: 연타! (×3)' : '팀: 연타!'));
  c.show('준비…'); await wait(900); c.show('3'); Sound.play('tick'); await wait(600); c.show('2'); Sound.play('tick'); await wait(600); c.show('1'); Sound.play('tick'); await wait(600);
  c.show('당겨!', 'go'); Sound.play('signal'); setTimeout(() => c.show(''), 600);
  let p = 0, live = true; const t0 = performance.now(); const press = [0,0,0,0];
  // 방장이 줄 위치를 계산해 0.1초마다 알려 준다. 다른 기기는 받은 값 쪽으로 맞춘다
  c.onPress((i, v) => {
    if (i === -1){ if (!Net.isHostSide()){ p = v.p; if (v.press) v.press.forEach((n, k) => press[k] = Math.max(press[k], n)); } return; }
    if (v === undefined){ if (!live) return; v = 1; }
    if (Net.isHostSide()) p += i === boss ? -0.03 : 0.01; press[i]++;
    G.actors[i].play('attack', true); btns[i].classList.remove('bump'); void btns[i].offsetWidth; btns[i].classList.add('bump'); return v; });
  for (const i of [0,1,2,3]) if (c.cpu(i)) (async () => { const hz = i === boss ? 5 + Math.random()*2 : 6 + Math.random()*3; while (live){ await wait(1000/hz*(.7 + Math.random()*.6)); if (live) c.press(i); } })();
  const sendIv = setInterval(() => c.hostSend({p, press}), 100);
  const tick = dt => {
    const off = p*1.2;
    G.actors.forEach((a, i) => a.wrap.position.lerp(base[i].clone().add(new THREE.Vector3(off, 0, 0)), 1 - Math.exp(-dt*10)));
    rope.position.x += (off - rope.position.x)*(1 - Math.exp(-dt*10)); flag.position.x = rope.position.x;
  };
  c.ticks.push(tick);
  while (performance.now() - t0 < 10000 && Math.abs(p) < 1) await wait(30);
  live = false; clearInterval(sendIv); c.hostSend({p, press}); c.ticks.splice(c.ticks.indexOf(tick), 1);
  bossA.wrap.scale.setScalar(bs);
  const bossWin = p < 0;
  c.label(boss, `${press[boss]}번 당김`); team.forEach(i => c.label(i, `${press[i]}번 당김`));
  await wait(400);
  return {bossWin, press};
}
