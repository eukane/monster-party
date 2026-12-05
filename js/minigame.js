// 미니게임: 한 폰 네 귀퉁이 버튼. 신호 참기, 연타 레이스, 3초 맞추기, 말썽단 줄다리기(1대3)
import * as THREE from 'three';
import {renderer, toon, prop} from './world.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {Sound} from './audio.js';
import {sparkles} from './fx.js';
import {Net, D, decide, barrier, rnd, rint} from './net.js';
import {getVenue, SPOTS, PAL} from './venues.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const REWARD = [10, 5, 2, 0], XP = [3, 2, 1, 0];
const SHK = new THREE.Vector3();
// 실시간 입력: 내 기기에서 눌린 것만 계산해 보내고, 남의 입력은 받아서 같은 처리기로 적용
const MP = {h:null};
Net.on('mp', (m, from) => {
  if (Net.mode === 'host' && from) Net.broadcast(m, from.cid);
  MP.h && MP.h(m.s, m.v);
});

/* ---------- 게임 목록 ---------- */
const GAMES = {
  signal:{title:'신호 참기', rules:'알통몬이 <b>주먹을 내지르며 「지금!」</b>이 뜨면 자기 버튼을 가장 빨리 누르세요.<br>먼저 누르면 <b>실격</b>! 가짜 동작에 속지 마세요.', ref:true, play:playSignal},
  race:{title:'연타 레이스', rules:'자기 버튼을 <b>마구 연타</b>해서 결승선까지 먼저 달려오세요!<br>제한 시간 9초.', play:playRace},
  rope:{title:'줄넘기 서바이벌', rules:'알통몬 둘이 돌리는 줄이 <b>발밑을 지나갈 때 버튼을 눌러 점프</b>!<br>줄은 점점 빨라져요. 걸리면 탈락, 마지막까지 남으면 1등!', play:playRope},
  sumo:{title:'스모 밀어내기', rules:'포켓몬이 빙글빙글 돌며 방향을 바꿔요. <b>상대를 향할 때 버튼을 눌러 돌진!</b><br>씨름판 밖으로 밀려나면 탈락. 30초 동안 버티거나 마지막까지 남으세요.', play:playSumo},
  timer:{title:'3초 맞추기', rules:'「시작!」부터 <b>정확히 3초</b>가 됐다고 생각할 때 버튼을 누르세요.<br>숫자는 1초 뒤에 사라져요. 3초에 가장 가까운 사람이 이겨요.', play:playTimer},
  tug:{title:'말썽단 줄다리기', boss:true, rules:'<b>두목 혼자 vs 나머지 셋!</b> 자기 버튼을 연타해서 줄을 끌어오세요.<br>두목은 한 번 누를 때 3배로 당겨요. 10초 안에 깃발을 자기 쪽 선까지!', play:playTug}
};

export async function runMinigame(G){
  const st = G.state;
  const key = st.bossNext != null ? 'tug' : pickGame(st);
  const V = getVenue(key), {sc, cam} = V;
  const game = GAMES[key]; st.lastGame = key;
  const boss = game.boss ? st.bossNext : null; st.bossNext = null;
  $('wipe').classList.add('on'); Sound.play('banner'); await wait(450);
  let ref = null;
  if (game.ref){ ref = new Actor(await fetchMonSafe('machop'), 1.7); const top = new THREE.Box3().setFromObject(V.podium).max.y; ref.wrap.position.set(0, top, -1.1); ref.faceTo(new THREE.Vector3(0, top, 6)); sc.add(ref.wrap); }
  const saved = G.actors.map(a => ({p:a.wrap.position.clone(), r:a.wrap.rotation.y, parent:a.wrap.parent}));
  G.actors.forEach((a, k) => { sc.add(a.wrap); a.wrap.position.set(SPOTS[k][0], .46, SPOTS[k][1]); a.wrap.rotation.y = -SPOTS[k][0]*.08; a.play('idle'); if (a.ring) a.ring.visible = false; });
  const view = {at:new THREE.Vector3(0, 1, -.2), w:6.2, y:.3};
  const resize = () => { cam.aspect = innerWidth/innerHeight; const portrait = cam.aspect < .9; cam.fov = portrait ? 52 : 38;
    const v = THREE.MathUtils.degToRad(cam.fov)/2, hf = Math.atan(Math.tan(v)*cam.aspect), d = Math.max(7.2, (view.w/2)/Math.tan(hf));
    cam.position.set(view.at.x, view.at.y + .2 + d*view.y, view.at.z + d); cam.lookAt(view.at); cam.updateProjectionMatrix(); };
  resize(); addEventListener('resize', resize);
  const ticks = [];
  G.inMini = true;
  G.miniRender = (dt, time) => { for (const a of G.actors) a.update(dt); if (ref) ref.update(dt); for (const f of ticks) f(dt, time); for (const f of V.upd) f(dt, time, V.fx); V.fx.update(dt); const sh = V.fx.shakeOffset(dt, SHK); cam.position.add(sh); renderer.render(sc, cam); cam.position.sub(sh); };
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
  const ctx = {G, sc, cam, view, resize, ref, btns, ticks, boss, fx:V.fx, V,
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
  const opts = ['signal','race','timer','rope','sumo'].filter(k => k !== st.lastGame);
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
    if (v.fs){ r.out = true; btns[i].classList.add('out'); c.label(i, '실격! 먼저 눌렀어요'); G.actors[i].play('damage', true); Sound.play('falsestart'); const p = G.actors[i].wrap.position; c.fx.emit({at:p.clone().setY(1), n:16, spread:1.2, life:.9, smoke:true, c0:'#6a6a7a', c1:'#2a2a33', s0:.4, s1:1, a:.6}); c.fx.shakeIt(.12, .25); return v; }
    r.t = v.t; btns[i].classList.add('hit'); c.label(i, `${(r.t/1000).toFixed(3)}초`); G.actors[i].play('attack', true); Sound.play('select', {rate:1.2}); { const p = G.actors[i].wrap.position.clone().setY(1.2); c.fx.ring(p, PAL[i], {r1:1.4, dur:.35}); c.fx.emit({at:p, n:14, spread:3, life:.35, c0:'#ffffff', c1:PAL[i], s0:.25, s1:.03}); } return v;
  });
  const fakes = rint(3), total = 2600 + rnd()*3200;
  const fakeTimes = Array.from({length:fakes}, () => 700 + rnd()*(total - 1200)).sort((a, b) => a - b);
  c.show('준비…'); Sound.duck(true); await wait(1300); c.show('');
  const t0 = performance.now();
  // 긴장감: 천천히 다가가는 카메라
  const w0 = c.view.w; const push = dt => { if (phase === 'wait'){ c.view.w = Math.max(w0*.8, c.view.w - dt*.12); c.resize(); } }; c.ticks.push(push);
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
  { const p = new THREE.Vector3(0, 2.4, -1.1); c.fx.ring(p, '#ffe45c', {r1:4, dur:.5}); c.fx.emit({at:p, n:40, spread:6, life:.5, c0:'#ffffff', c1:'#ffcb05', s0:.35, s1:.05}); c.fx.shakeIt(.18, .3); }
  // 남의 기록이 늦게 도착할 수 있어 조금 더 기다림
  const until = performance.now() + 1800;
  while (performance.now() < until && res.some(r => !r.out && r.t == null)) await wait(30);
  phase = 'done'; c.ticks.splice(c.ticks.indexOf(push), 1); c.view.w = w0; c.resize();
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
    if (cnt[i] % 2 === 0){ const p = G.actors[i].wrap.position; c.fx.emit({at:p.clone().setY(.5), v:new THREE.Vector3(0, .4, -1.2), n:2, spread:.5, life:.7, smoke:true, c0:'#e8d8b8', c1:'#c8b088', s0:.3, s1:.7, a:.5}); }
    if (pos[i] >= LEN){ done[i] = v.at; c.label(i, `골인! ${(done[i]/1000).toFixed(2)}초`); btns[i].classList.add('hit'); Sound.play('confirm'); G.actors[i].play('glad', true);
      const first = done.filter(d => d != null).length === 1, p = new THREE.Vector3(X[i], 3.2, Z0 + LEN);
      c.fx.emit({at:p, n:first ? 60 : 24, spread:3.5, v:new THREE.Vector3(0, 1, 0), life:1.6, grav:3, c0:first ? '#ffcb05' : '#ffffff', c1:PAL[i], s0:.25, s1:.12}); if (first){ c.fx.ring(p.clone().setY(1.2), '#ffcb05', {r1:3}); Sound.play('win'); } }
    return v; });
  for (const i of [0,1,2,3]) if (c.cpu(i)) (async () => { const hz = 6.5 + Math.random()*3; while (live && done[i] == null){ await wait(1000/hz*(.7 + Math.random()*.6)); if (live) c.press(i); } })();
  const tick = dt => {
    const lead = Math.max(...pos); view.at.z += ((-1.6 + lead*.45) - view.at.z)*(1 - Math.exp(-dt*2)); resize();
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
    t[i] = v.s; btns[i].classList.add('hit'); c.label(i, '눌렀어요!'); G.actors[i].play('attack', true); Sound.play('select'); { const p = G.actors[i].wrap.position.clone().setY(.5); c.fx.ring(p.setY(.47), PAL[i], {face:'up', r1:1.4, dur:.4}); } return v; });
  for (const i of [0,1,2,3]) if (c.cpu(i)) setTimeout(() => c.press(i), (3 + (Math.random() - .5)*.9)*1000);
  // 1초 동안 숫자 보여주고 숨기기
  const center = $('miniCenter');
  while (performance.now() - t0 < 1000){ const x = ((performance.now() - t0)/1000).toFixed(2); center.textContent = x; center.className = 'mc on'; c.V.drawClock(x); await wait(30); }
  c.show('?', 'fake'); Sound.duck(true); c.V.drawClock('?'); c.fx.emit({at:new THREE.Vector3(0, 3.6, -4.8), n:30, spread:2.5, life:.8, smoke:true, c0:'#b8a8e8', c1:'#5a4a8a', s0:.6, s1:1.4, a:.6});
  while (performance.now() - t0 < 6500 && t.some(v => v == null)) await wait(30);
  live = false; Sound.duck(false);
  if (Net.online()){ const e = performance.now() + 900; while (performance.now() < e && t.some(v => v == null)) await wait(30); }
  c.show('공개!', 'go'); c.V.drawClock('3.00'); c.fx.ring(new THREE.Vector3(0, 3.6, -4.8), '#ffd86b', {r1:3.4}); Sound.play('sparkle'); await wait(500);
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
    G.actors[i].play('attack', true); btns[i].classList.remove('bump'); void btns[i].offsetWidth; btns[i].classList.add('bump');
    if (press[i] % 3 === 0){ const q = G.actors[i].wrap.position; c.fx.emit({at:q.clone().setY(.5), v:new THREE.Vector3(i === boss ? -.8 : .8, .3, 0), n:2, spread:.4, life:.6, smoke:true, c0:'#d8c8a0', c1:'#a89870', s0:.25, s1:.6, a:.45}); }
    return v; });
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
  const bossWin = p < 0;
  // 진 쪽이 진흙탕에 첨벙
  const losers = bossWin ? team : [boss];
  await Promise.all(losers.map((i, k) => new Promise(res => { const a = G.actors[i], from = a.wrap.position.clone(), to = new THREE.Vector3((bossWin ? .35 : -.35) + (k - 1)*.25, -.05, (k - 1)*.6); const t1 = performance.now();
    a.play('damage', true); const f = () => { const u = Math.min(1, (performance.now() - t1)/650); a.wrap.position.lerpVectors(from, to, u); a.wrap.position.y = from.y*(1 - u) + to.y*u + Math.sin(u*Math.PI)*.8; if (u < 1) requestAnimationFrame(f); else res(); }; setTimeout(f, k*120); })));
  Sound.play('fx_water', {vol:.9, rate:.7}); Sound.play('fx_slime', {vol:.8});
  for (const i of losers){ const q = G.actors[i].wrap.position.clone().setY(.2); c.fx.emit({at:q, n:40, spread:2.6, v:new THREE.Vector3(0, 3, 0), life:.9, grav:9, c0:'#8a6040', c1:'#4a3020', s0:.3, s1:.18, glow:false}); c.fx.ring(q.setY(.15), '#5a3a22', {face:'up', r1:2}); }
  c.fx.shakeIt(.3, .5);
  bossA.wrap.scale.setScalar(bs);
  c.label(boss, `${press[boss]}번 당김`); team.forEach(i => c.label(i, `${press[i]}번 당김`));
  await wait(400);
  return {bossWin, press};
}


/* ---------- 줄넘기 서바이벌 ----------
   줄의 각도는 시작부터 흐른 시간만으로 정해져서 모든 기기가 같다. 걸렸는지는 각자 기기에서 판정해 보낸다 */
async function playRope(c){
  const {G, btns, view, resize, V, fx} = c;
  const X = [-1.8, -.6, .6, 1.8], AX = 4.3, HY = 1.25, AMP = .98;
  view.at.set(0, 1.0, 0); view.w = 8.4; view.y = .22; resize();
  G.actors.forEach((a, k) => { a.wrap.position.set(X[k], .41, 0); a.wrap.rotation.y = 0; a.play('idle'); });
  // 줄 돌리는 알통몬 둘
  const turners = [];
  for (const s of [-1, 1]){ const m = new Actor(await fetchMonSafe('machop'), 1.5); m.wrap.position.set(s*(AX + .45), .41, 0); m.wrap.rotation.y = -s*Math.PI/2; c.extra.add(m.wrap); turners.push(m); c.ticks.push(dt => m.update(dt)); }
  const ropeMat = new THREE.MeshToonMaterial({color:'#ff5a7a'}); let rope = null;
  const drawRope = th => { if (rope){ c.extra.remove(rope); rope.geometry.dispose(); }
    const pts = []; for (let k = 0; k <= 24; k++){ const u = k/24, a = Math.sin(u*Math.PI)*AMP; pts.push(new THREE.Vector3(-AX + u*2*AX, HY + Math.cos(th)*a, Math.sin(th)*a)); }
    rope = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .045, 6), ropeMat); rope.castShadow = true; c.extra.add(rope); };
  drawRope(0);
  const out = [null, null, null, null], js = [-9, -9, -9, -9];
  btns.forEach((b, i) => c.label(i, '줄이 오면 점프!'));
  let T = 0, th = 0, pass = 0, live = false;
  const omega = t => Math.min(7.2, 2.5 + t*.17);
  const airborne = i => { const d = T - js[i]; return d > .05 && d < .5; };
  const jump = i => { js[i] = T; const a = G.actors[i]; a.play(a.has('glad') ? 'glad' : 'attack', true); Sound.play('step1', {vol:.4, rate:1.3}); fx.emit({at:a.wrap.position.clone().setY(.45), n:4, spread:.8, life:.5, smoke:true, c0:'#ffffff', c1:'#e8e0d0', s0:.2, s1:.45, a:.5}); };
  const knock = (i, n) => { if (out[i] != null) return; out[i] = n; const a = G.actors[i]; a.play('damage', true); btns[i].classList.add('out'); c.label(i, `탈락 (${n}번째 줄)`); Sound.play('falsestart');
    fx.emit({at:a.wrap.position.clone().setY(.6), n:14, spread:1.5, life:.7, smoke:true, c0:'#ffffff', c1:'#c8c0b0', s0:.3, s1:.8, a:.6}); fx.shakeIt(.1, .2);
    const p0 = a.wrap.position.clone(); const t1 = performance.now(); const f = () => { const u = Math.min(1, (performance.now() - t1)/500); a.wrap.position.set(p0.x, .41 + Math.sin(u*Math.PI)*.4, p0.z - u*.9); if (u < 1) requestAnimationFrame(f); }; f(); };
  c.onPress((i, v) => {
    if (out[i] != null) return;
    if (v === undefined){ if (!live || T - js[i] < .56) return; v = {j:1}; jump(i); return v; }
    if (v.j && T - js[i] >= .3) jump(i);
    if (v.out) knock(i, v.out);
  });
  // CPU: 다음 줄이 올 시간을 보고 점프 (빨라질수록 실수)
  const lead = [0,0,0,0].map(() => .25);
  c.show('준비…'); await wait(900); c.show('3'); Sound.play('tick'); await wait(600); c.show('2'); Sound.play('tick'); await wait(600); c.show('1'); Sound.play('tick'); await wait(600);
  c.show('시작!', 'go'); Sound.play('signal'); setTimeout(() => c.show(''), 600);
  live = true; let lastTurn = -1;
  const tick = dt => {
    if (!live) return;
    T += dt; const w = omega(T); th += w*dt; drawRope(th);
    G.actors.forEach((a, i) => { if (out[i] != null) return; const d = T - js[i]; a.wrap.position.y = .41 + (d < .56 ? Math.sin(d/.56*Math.PI)*.85 : 0); });
    const turn = Math.floor(th/(Math.PI*2)); if (turn !== lastTurn){ lastTurn = turn; turners.forEach(m => m.play('attack', true)); }
    // 다음 바닥 통과까지 남은 시간
    const toBottom = ((Math.PI - (th % (Math.PI*2))) + Math.PI*2) % (Math.PI*2)/w;
    for (const i of [0,1,2,3]) if (c.cpu(i) && out[i] == null && T - js[i] > .56 && toBottom < lead[i]){ c.press(i); lead[i] = .22 + (Math.random() - .5)*Math.min(.5, .06 + T*.02); }
    const n = Math.floor((th - Math.PI)/(Math.PI*2)) + 1;
    if (n > pass){ pass = n; Sound.play('hit_light', {vol:.35, rate:1.4}); fx.ring(new THREE.Vector3(0, .43, 0), '#ffffff', {face:'up', r0:1, r1:5, dur:.3});
      for (const i of [0,1,2,3]) if (out[i] == null && (Net.isLocal(i) || c.cpu(i)) && !airborne(i)){ knock(i, pass); if (Net.online()){ const msg = {t:'mp', s:i, v:{out:pass}}; if (Net.mode === 'host') Net.broadcast(msg); else Net.toHost(msg); } }
    }
  };
  c.ticks.push(tick);
  while (T < 45 && out.filter(o => o == null).length > 1) await wait(40);
  if (Net.online()) await wait(900);
  live = false; c.ticks.splice(c.ticks.indexOf(tick), 1);
  c.show('그만!', 'fake'); await wait(900);
  const alive = out.map((o, i) => o == null ? i : -1).filter(i => i >= 0);
  alive.forEach(i => { G.actors[i].play('glad', true); c.label(i, '끝까지 버텼다!'); });
  return {order:[0,1,2,3].map(i => ({i, ok:true, s:out[i] == null ? 1e6 : out[i], txt:out[i] == null ? '생존!' : `${out[i]}번째 줄에서 탈락`})).sort((a, b) => b.s - a.s || a.i - b.i)};
}

/* ---------- 스모 밀어내기 ----------
   방장 기기가 물리(위치·속도·충돌)를 계산해 0.06초마다 보내고, 다른 기기는 그 위치로 부드럽게 따라간다 */
async function playSumo(c){
  const {G, btns, view, resize, fx} = c;
  const R = 3.3, RAD = .48;
  view.at.set(0, .4, .3); view.w = 7.8; view.y = .85; resize();
  const p = [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]].map(([x, z]) => new THREE.Vector2(x, z)), v = p.map(() => new THREE.Vector2());
  const ang = [Math.PI*.25, -Math.PI*.25, Math.PI*.75, -Math.PI*.75], spin = [2.1, -2.3, -2.0, 2.4], out = [null, null, null, null], cd = [0, 0, 0, 0];
  let outN = 0;
  const arrows = G.actors.map((a, i) => { const g = new THREE.Group(); const cone = new THREE.Mesh(new THREE.ConeGeometry(.16, .42, 12), new THREE.MeshBasicMaterial({color:PAL[i]})); cone.rotation.x = Math.PI/2; cone.position.z = .82; g.add(cone);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.5, .6, 32), new THREE.MeshBasicMaterial({color:PAL[i], transparent:true, opacity:.8})); ring.rotation.x = -Math.PI/2; g.add(ring); g.position.y = .44; c.extra.add(g); return g; });
  G.actors.forEach((a, i) => { a.wrap.position.set(p[i].x, .41, p[i].y); a.play('idle'); });
  btns.forEach((b, i) => c.label(i, '상대를 향할 때 돌진!'));
  const dash = i => { if (out[i] != null || cd[i] > 0) return false; cd[i] = .55; v[i].add(new THREE.Vector2(Math.sin(ang[i]), Math.cos(ang[i])).multiplyScalar(7)); return true; };
  const fxDash = i => { const a = G.actors[i]; a.play('attack', true); Sound.play('fx_wind', {vol:.35, rate:1.6}); fx.emit({at:a.wrap.position.clone().setY(.5), n:6, spread:.8, life:.6, smoke:true, c0:'#f0e0c0', c1:'#c8a878', s0:.3, s1:.7, a:.55}); };
  const fall = i => { if (out[i] != null) return; out[i] = ++outN; const a = G.actors[i]; a.play('damage', true); btns[i].classList.add('out'); c.label(i, '밀려났다!'); Sound.play('fx_rock', {vol:.6, rate:1.2}); fx.shakeIt(.15, .3);
    const from = a.wrap.position.clone(), dir = from.clone().setY(0).normalize(), t1 = performance.now();
    const f = () => { const u = Math.min(1, (performance.now() - t1)/600); a.wrap.position.copy(from).addScaledVector(dir, u*1.6); a.wrap.position.y = .41 + Math.sin(u*Math.PI)*.5 - u*.5; if (u < 1) requestAnimationFrame(f); else fx.emit({at:a.wrap.position.clone().setY(.1), n:16, spread:1.6, life:.9, smoke:true, c0:'#e8d0a8', c1:'#b89060', s0:.4, s1:1.1, a:.6}); }; f();
    arrows[i].visible = false; };
  let live = false;
  c.onPress((i, v2) => {
    if (i === -1){ if (Net.isHostSide()) return; v2.p.forEach((q, k) => { p[k].set(q[0], q[1]); ang[k] = v2.a[k]; }); v2.o.forEach((o, k) => { if (o && out[k] == null){ outN = Math.max(outN, o - 1); fall(k); } }); return; }
    if (out[i] != null) return;
    if (v2 === undefined){ if (!live) return; if (Net.isHostSide()){ if (dash(i)) fxDash(i); } else fxDash(i); return {d:1}; }
    if (Net.isHostSide() && dash(i)) fxDash(i); else if (!Net.isHostSide()) fxDash(i);
  });
  c.show('준비…'); await wait(900); c.show('3'); Sound.play('tick'); await wait(600); c.show('2'); Sound.play('tick'); await wait(600); c.show('1'); Sound.play('tick'); await wait(600);
  c.show('하잇!', 'go'); Sound.play('signal'); setTimeout(() => c.show(''), 600);
  live = true; let T = 0, sendT = 0; const hit = new Set();
  const tick = dt => {
    if (!live) return; T += dt;
    if (Net.isHostSide()){
      for (let i = 0; i < 4; i++){ if (out[i] != null) continue; ang[i] += spin[i]*dt; cd[i] = Math.max(0, cd[i] - dt); v[i].multiplyScalar(Math.exp(-2.4*dt)); p[i].addScaledVector(v[i], dt); }
      for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++){ if (out[i] != null || out[j] != null) continue;
        const d = p[j].clone().sub(p[i]), L = d.length(); if (L < RAD*2 && L > 1e-4){ const nrm = d.multiplyScalar(1/L), push = (RAD*2 - L)/2; p[i].addScaledVector(nrm, -push); p[j].addScaledVector(nrm, push);
          const rel = v[i].clone().sub(v[j]).dot(nrm); if (rel > 0){ const imp = rel*1.15; v[i].addScaledVector(nrm, -imp); v[j].addScaledVector(nrm, imp);
            if (rel > 2.5){ const key = i*4 + j; if (!hit.has(key)){ hit.add(key); setTimeout(() => hit.delete(key), 200); const m = new THREE.Vector3((p[i].x + p[j].x)/2, .9, (p[i].y + p[j].y)/2); fx.emit({at:m, n:18, spread:3.5, life:.35, c0:'#ffffff', c1:'#ffcb05', s0:.25, s1:.03}); fx.ring(m, '#ffffff', {r1:1.4, dur:.25}); Sound.play('hit_heavy', {vol:.6}); fx.shakeIt(.15, .2); } } } } }
      for (let i = 0; i < 4; i++) if (out[i] == null && p[i].length() > R + .15) fall(i);
      // CPU: 가장 가까운 상대 쪽을 바라볼 때 돌진
      for (let i = 0; i < 4; i++) if (c.cpu(i) && out[i] == null && cd[i] <= 0){
        let best = null, bd = 1e9; for (let j = 0; j < 4; j++) if (j !== i && out[j] == null){ const d = p[j].distanceTo(p[i]); if (d < bd){ bd = d; best = j; } }
        const toC = Math.atan2(-p[i].x, -p[i].y), toT = best != null ? Math.atan2(p[best].x - p[i].x, p[best].y - p[i].y) : toC;
        const diff = a => Math.abs(((ang[i] - a + Math.PI*3) % (Math.PI*2)) - Math.PI);
        const danger = p[i].length() > R - .9;
        if ((danger ? diff(toC) : diff(toT)) < .22 && Math.random() < .5) c.press(i);
      }
      sendT += dt; if (sendT > .06){ sendT = 0; c.hostSend({p:p.map(q => [+q.x.toFixed(3), +q.y.toFixed(3)]), a:ang.map(x => +x.toFixed(3)), o:out}); }
    }
    G.actors.forEach((a, i) => { if (out[i] != null) return; const tgt = new THREE.Vector3(p[i].x, .41, p[i].y); if (Net.isHostSide()) a.wrap.position.copy(tgt); else a.wrap.position.lerp(tgt, 1 - Math.exp(-dt*14)); a.wrap.rotation.y = ang[i];
      arrows[i].position.set(a.wrap.position.x, .44, a.wrap.position.z); arrows[i].rotation.y = ang[i]; });
  };
  c.ticks.push(tick);
  while (T < 30 && out.filter(o => o == null).length > 1) await wait(40);
  if (Net.online()) await wait(600);
  live = false; c.ticks.splice(c.ticks.indexOf(tick), 1); c.hostSend({p:p.map(q => [q.x, q.y]), a:ang, o:out});
  c.show('그만!', 'fake'); await wait(900);
  out.forEach((o, i) => { if (o == null){ G.actors[i].play('glad', true); c.label(i, '버텼다!'); } });
  const order = [0,1,2,3].map(i => ({i, ok:true, s:out[i] == null ? 1e6 - p[i].length()*100 : out[i], txt:out[i] == null ? '버텼다!' : `${out[i]}번째로 밀려남`})).sort((a, b) => b.s - a.s || a.i - b.i);
  return {order};
}
