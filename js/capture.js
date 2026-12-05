// 풀숲 포획: 등장 → 배틀(최대 3번) → 끼어들기 → 타이밍 원 → 몬스터볼 흔들림(연타로 버티기)
import * as THREE from 'three';
import {POS, TILE_Y, MON, RARITY, POOLS, LEGENDS, MAXTURN, TYPE_COLOR, zoneOf, LINES, MOVE_POWER, WILD_HP, effectiveness, ITEMS} from './data.js';
import {scene, cam, outward, groundH, toon} from './world.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {Net, D, decide, barrier, rnd, rint, rpick} from './net.js';
import {popText, sparkles, leaves, shards, makeBall} from './fx.js';
import {Sound} from './audio.js';

const RULE = {common:{period:1.35, tol:15, h:1.25, d:2.1}, rare:{period:1.05, tol:11, h:1.6, d:2.3}, legend:{period:.82, tol:8, h:2.5, d:2.9}};
const BASE_P = {common:.42, rare:.28, legend:.14};
const JOIN_PRICE = 5, MAX_ATTACKS = 3;
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const ease = t => t < .5 ? 2*t*t : 1 - (-2*t + 2)**2/2;
function anim(ms, fn){ return new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/ms); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
const STAR_COL = {common:'#ffffff', rare:'#7fd0ff', legend:'#ffd84a'};
const effText = m => m === 0 ? '효과가 없는 것 같다…' : m >= 2 ? '효과가 굉장했다!' : m < 1 ? '효과가 별로인 듯하다…' : '';
const effHint = m => m === 0 ? '효과 없음' : m >= 4 ? '효과 굉장 ×4' : m >= 2 ? '효과 굉장 ×2' : m < 1 ? '효과 별로 ×½' : '보통';

function roll(st, node){
  const pool = POOLS[zoneOf(node)], legendRate = st.turn >= (st.turns || MAXTURN) - 2 ? .15 : .05, r = rnd();
  if (r < legendRate) return {id:rpick(LEGENDS), r:'legend'};
  if (r < legendRate + pool.rareRate) return {id:rpick(pool.rare), r:'rare'};
  return {id:rpick(pool.common), r:'common'};
}

export async function runCapture(G, pl){
  const st = G.state, node = pl.node, forced = G.forceWild;
  const enc = forced ? {...forced} : roll(st, node); G.forceWild = null;
  const rule = RULE[enc.r], info = MON[enc.id];
  let owner = G.actors[pl.i];
  const o = outward(node), wp = POS[node].clone().add(o.clone().multiplyScalar(rule.d)); wp.y = Math.max(TILE_Y - .05, groundH(wp.x, wp.z));
  const inward = o.clone().negate();
  const mid = owner.wrap.position.clone().lerp(wp, .55); mid.y = rule.h*.45;
  { const v = THREE.MathUtils.degToRad(cam.fov)/2, hf = Math.atan(Math.tan(v)*cam.aspect);
    const span = rule.d + 1.6 + rule.h*.6, dist = Math.max(5.2, (span/2)/Math.tan(hf)*1.05, (rule.h + 1.4)/Math.tan(v));
    const dir = inward.clone().applyAxisAngle(new THREE.Vector3(0,1,0), .5);
    G.camFocus = {at:mid, pos:mid.clone().add(dir.multiplyScalar(dist)).add(new THREE.Vector3(0, dist*.32 + .6, 0))}; }
  owner.faceTo(wp); owner.play('idle');
  G.say('풀숲이 흔들린다…');
  let rustling = true; (async () => { while (rustling){ leaves(wp.clone().setY(.2), 8); Sound.play('tick', {vol:.4, rate:.8}); await wait(380); } })();
  const [gltf] = await Promise.all([fetchMonSafe(enc.id), wait(1200)]);
  rustling = false;
  const wild = new Actor(gltf, rule.h); wild.wrap.position.copy(wp); wild.faceTo(owner.wrap.position); wild.wrap.scale.setScalar(.01); scene.add(wild.wrap);
  const tickWild = dt => wild.update(dt); G.tick.push(tickWild);
  leaves(wp.clone().setY(.3), 26); Sound.play('appear');
  if (enc.r === 'legend'){ Sound.duck(true); sparkles(wp.clone().setY(1.5), '#ffe45c', 30); }
  await anim(380, k => wild.wrap.scale.setScalar(.01 + .99*(1 - (1-k)**3) * (1 + Math.sin(k*Math.PI)*.15)));
  wild.play(wild.has('roar') ? 'roar' : 'glad', true);
  await G.banner(`야생 ${info.n} 등장!`, enc.r === 'legend' ? '#c47a00' : enc.r === 'rare' ? '#1a73b8' : '#2b7a2b', 1100);
  if (enc.r === 'legend') Sound.duck(false);

  const W = {hp:WILD_HP[enc.r], max:WILD_HP[enc.r], calm:false};
  openCard(enc, info, W);
  const outcome = await battle(G, pl, enc, info, rule, wild, W);
  let caughtBy = null;
  if (outcome !== 'fainted'){
    const joined = await joinPhase(G, pl);
    for (const tp of [pl, ...joined]){
      const res = await throwPhase(G, tp, enc, rule, wild, G.actors[pl.i], tp === pl, W);
      if (res){ caughtBy = tp; break; }
      await wait(350);
    }
    if (caughtBy){
      caughtBy.dex.push({id:enc.id, r:enc.r}); caughtBy.stats.catch++;
      G.drawPlayers();
      G.say(`${caughtBy.name} ${caughtBy.mon}: ${info.n}을(를) 잡았어요! 도감 +${RARITY[enc.r].pts}점`);
      if (caughtBy === pl) G.actors[pl.i].play('glad', true);
      G.gainExp(caughtBy, enc.r === 'legend' ? 3 : 1, '포획');
      await wait(1500);
    } else {
      G.say(`${info.n}이(가) 도망쳤어요…`);
      wild.play(wild.has('walk') ? 'walk' : 'idle'); wild.faceTo(wp.clone().add(o.clone().multiplyScalar(5)));
      const from = wild.wrap.position.clone(), to = wp.clone().add(o.clone().multiplyScalar(3.5));
      await anim(1100, k => { wild.wrap.position.lerpVectors(from, to, k); wild.wrap.scale.setScalar(Math.max(.01, 1 - k*k)); });
      await wait(300);
    }
  }
  $('cap').classList.remove('on');
  scene.remove(wild.wrap); G.tick.splice(G.tick.indexOf(tickWild), 1);
  G.camFocus = null; await wait(350);
  await G.flushEvolve();
}

/* ---------- 카드 ---------- */
function openCard(enc, info, W){
  $('capName').textContent = `야생 ${info.n}`;
  $('capStars').textContent = '★'.repeat(RARITY[enc.r].stars); $('capStars').style.color = STAR_COL[enc.r];
  $('capRare').textContent = `${RARITY[enc.r].label} · 도감 ${RARITY[enc.r].pts}점`;
  $('capTypes').innerHTML = info.t.map(t => `<em style="background:${TYPE_COLOR[t]}">${t}</em>`).join('');
  setHp(W, true);
  for (const id of ['capJoinBox','capGo','capActs','gauge']) $(id).hidden = true;
  $('cap').classList.add('on');
}
function setHp(W, instant){
  const p = Math.max(0, W.hp/W.max), bar = $('hpFill');
  bar.style.transition = instant ? 'none' : 'width .6s ease';
  bar.style.width = (p*100) + '%';
  bar.style.background = p > .5 ? '#3ccf6b' : p > .2 ? '#f2c12e' : '#ef4b4b';
  $('hpTxt').textContent = `${Math.ceil(Math.max(0, W.hp))} / ${W.max}`;
}

/* ---------- 배틀 ---------- */
async function battle(G, pl, enc, info, rule, wild, W){
  for (let n = 0; n < MAX_ATTACKS; n++){
    const stage = pl.stage, line = LINES[pl.i], move = line.moves[stage], mult = effectiveness(move.t, info.t);
    const left = MAX_ATTACKS - n;
    const k = await choose(G, pl, move, mult, left, W);
    if (k === 'throw') return 'throw';
    if (k === 'berry'){ G.takeItem(pl, 'berry'); W.calm = true; await giveBerry(G, pl, wild, rule); n--; continue; }
    const q = await gaugePhase(G, pl);
    const owner = G.actors[pl.i];
    owner.faceTo(wild.wrap.position); const dur = owner.play('attack', true);
    Sound.play('throw', {rate:1.3});
    await wait(Math.min(450, dur*500));
    const from = owner.wrap.position.clone().add(new THREE.Vector3(0, owner.height*.6, 0)), to = wild.wrap.position.clone().add(new THREE.Vector3(0, rule.h*.5, 0));
    await projectile(from, to, TYPE_COLOR[move.t]);
    const dmg = mult === 0 ? 0 : Math.round(MOVE_POWER[stage] * mult * (q === 'great' ? 1.3 : q === 'good' ? 1 : .6) * (.9 + rnd()*.2));
    W.hp -= dmg; setHp(W); if (mult >= 2) pl.stats.super++;
    if (dmg > 0){ wild.play(wild.has('damage') ? 'damage' : 'idle', true); shards(to.clone(), TYPE_COLOR[move.t], 10, 4); Sound.play('lose', {rate:.8}); }
    popText(dmg > 0 ? `-${dmg}` : '0', '#ffffff', to.clone().add(new THREE.Vector3(0, rule.h*.55 + .3, 0)), TYPE_COLOR[move.t], .85);
    const et = effText(mult);
    G.say(`${pl.mon}의 ${move.n}! ${q === 'great' ? '급소에 맞았다! ' : q === 'miss' ? '빗나갈 뻔했다… ' : ''}${et}`);
    await wait(1100);
    if (W.hp <= 0){
      W.hp = 0; setHp(W);
      wild.play(wild.has('faintstart') ? 'faintstart' : 'damage', true, 'faintstart');
      Sound.play('fail');
      G.say(`야생 ${info.n}이(가) 쓰러졌어요… 쓰러지면 잡을 수 없어요.`);
      await wait(1200);
      await anim(700, k => wild.wrap.scale.setScalar(Math.max(.01, 1 - k)));
      await wait(500);
      return 'fainted';
    }
    // 반격 (연출)
    owner.faceTo(wild.wrap.position); wild.faceTo(owner.wrap.position);
    wild.play('attack', true); await wait(420); owner.play('damage', true); Sound.play('step2', {rate:.7});
    await wait(800);
  }
  return 'throw';
}
function choose(G, pl, move, mult, left, W){
  const box = $('capActs'), p = W.hp/W.max, hasBerry = pl.items.includes('berry') && !W.calm;
  const draw = mine => {
    box.hidden = false;
    $('actAtk').innerHTML = `${move.n} <em style="background:${TYPE_COLOR[move.t]}">${move.t}</em><small>${effHint(mult)} · 남은 ${left}번</small>`;
    $('actThrow').innerHTML = `몬스터볼 던지기<small>${p > .7 ? '아직 쌩쌩해요' : p > .35 ? '조금 지쳤어요' : '많이 지쳤어요! 잡기 쉬워요'}</small>`;
    $('actBerry').hidden = !hasBerry; $('actBerry').innerHTML = `나무열매 주기<small>원이 느려지고 잘 잡혀요</small>`;
    for (const id of ['actAtk','actBerry','actThrow']) $(id).disabled = !mine;
  };
  return decide(pl.i,
    () => new Promise(res => {
      draw(true);
      G.say(`${pl.name} ${pl.mon}: 공격해서 약하게 만들수록 잘 잡혀요. 하지만 체력이 0이 되면 쓰러져서 못 잡아요!`);
      $('actBerry').onclick = () => { Sound.play('select'); box.hidden = true; res('berry'); };
      $('actAtk').onclick = () => { Sound.play('select'); box.hidden = true; res('atk'); };
      $('actThrow').onclick = () => { Sound.play('select'); box.hidden = true; res('throw'); };
    }),
    async () => { await G.cpuWait(900, 1700);
      if (hasBerry && Math.random() < .6) return 'berry';
      const exp = MOVE_POWER[pl.stage]*mult*1.1;
      return W.hp - exp*1.3 > W.max*.08 && p > .4 ? 'atk' : 'throw'; },
    () => { draw(false); G.say(`${pl.name}이(가) 행동을 고르는 중…`); return v => { box.hidden = true; Sound.play('select'); }; });
}
async function giveBerry(G, pl, wild, rule){
  const owner = G.actors[pl.i], berry = new THREE.Mesh(new THREE.SphereGeometry(.16, 14, 10), toon('#e0466a'));
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(.07, .16, 6), toon('#3fae4a')); leaf.position.y = .17; berry.add(leaf); scene.add(berry);
  owner.play('attack', true); Sound.play('throw', {rate:1.2});
  const from = owner.wrap.position.clone().add(new THREE.Vector3(0, owner.height*.7, 0)), to = wild.wrap.position.clone().add(new THREE.Vector3(0, rule.h*.35, 0));
  await anim(520, k => { berry.position.lerpVectors(from, to, k); berry.position.y += Math.sin(k*Math.PI)*1.1; berry.rotation.y += .3; });
  scene.remove(berry); wild.play(wild.has('glad') ? 'glad' : 'idle', true); sparkles(to.clone().add(new THREE.Vector3(0,.4,0)), '#ff9ab6', 16); Sound.play('sparkle');
  popText('냠냠!', '#ffd0dc', to.clone().add(new THREE.Vector3(0, rule.h*.5 + .4, 0)), '#7a1030', .8);
  G.say(`${pl.mon}이(가) 나무열매를 줬어요. 야생 포켓몬이 얌전해졌어요!`);
  await wait(1300);
}
function gaugePhase(G, pl){
  const g = $('gauge'), nd = $('gNeedle'); g.hidden = false; g.style.setProperty('--c', pl.c);
  let t = 0, last = performance.now(), live = true;
  const loop = now => { if (!live) return; t += (now - last)/1000; last = now; const x = (Math.sin(t*4.2 - Math.PI/2) + 1)/2; nd.style.left = (x*100) + '%'; nd.dataset.x = x; requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  const show = q => { live = false; $('gLabel').textContent = q === 'great' ? '최고!' : q === 'good' ? '좋아요' : '아쉬워요'; Sound.play(q === 'miss' ? 'tick' : 'select', {rate:q === 'great' ? 1.4 : 1}); };
  const close = () => new Promise(r => setTimeout(() => { g.hidden = true; $('gLabel').textContent = ''; $('gStop').hidden = false; r(); }, 450));
  return decide(pl.i,
    () => new Promise(res => {
      $('gStop').hidden = false;
      G.say('바늘이 가운데 노란 칸에 올 때 멈추기! 가운데일수록 세게 들어가요.');
      const stop = () => { if (!live) return; removeEventListener('keydown', onKey);
        const x = +nd.dataset.x, d = Math.abs(x - .5), q = d < .07 ? 'great' : d < .2 ? 'good' : 'miss';
        show(q); close().then(() => res(q)); };
      const onKey = e => { if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); stop(); } };
      addEventListener('keydown', onKey);
      $('gStop').onclick = stop;
    }),
    async () => { await G.cpuWait(1200, 2400); const r = Math.random(); return r < .25 ? 'great' : r < .78 ? 'good' : 'miss'; },
    () => { $('gStop').hidden = true; G.say(`${pl.name}이(가) 타이밍을 맞추는 중…`); return async q => { show(q); await close(); }; })
    .then(async q => { live = false; if (!g.hidden) await close(); return q; });
}
function projectile(from, to, color){
  const orb = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 10), new THREE.MeshBasicMaterial({color}));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(.34, 16, 10), new THREE.MeshBasicMaterial({color, transparent:true, opacity:.35, blending:THREE.AdditiveBlending, depthWrite:false}));
  orb.add(halo); scene.add(orb);
  return anim(420, k => { orb.position.lerpVectors(from, to, ease(k)); orb.position.y += Math.sin(k*Math.PI)*.5; orb.scale.setScalar(1 + k*.4); halo.scale.setScalar(1 + Math.sin(k*20)*.15); })
    .then(() => { scene.remove(orb); sparkles(to.clone(), color, 14); });
}

/* ---------- 끼어들기 ----------
   여러 사람이 동시에 고르는 창: 각자 방장에게 보내고, 방장이 7초 뒤(또는 던질 사람이 먼저 누르면) 확정 */
const JOIN = {n:0, chosen:new Set(), go:false, ui:null};
Net.on('in', m => {
  if (m.n !== JOIN.n) return;
  if (Net.isHostSide()){
    if (m.v === 'go') JOIN.go = true; else if (m.v) JOIN.chosen.add(m.seat); else JOIN.chosen.delete(m.seat);
    Net.broadcast({t:'in', n:m.n, seat:m.seat, v:m.v});
  }
  JOIN.ui && JOIN.ui(m.seat, m.v);
});
async function joinPhase(G, pl){
  await barrier(4000);
  const others = G.state.players.filter(q => q !== pl);
  const n = D.next(); Object.assign(JOIN, {n, chosen:new Set(), go:false});
  const send = (seat, v) => Net.toHost({t:'in', n, seat, v});
  $('capJoin').innerHTML = others.map(q => { const mine = G.mine(q.i), poor = q.coins < JOIN_PRICE;
    return `<button class="jb" data-i="${q.i}" style="--c:${q.c}"${poor || !mine ? ' disabled' : ''}><b>${q.name}</b><small>${poor ? '코인 부족' : mine ? '끼어들기 · 코인 5' : (Net.isCpu(q.i) ? 'CPU' : '고르는 중…')}</small></button>`; }).join('');
  JOIN.ui = (seat, v) => { const b = $('capJoin').querySelector(`[data-i="${seat}"]`); if (!b || v === 'go') return; b.classList.toggle('on', !!v); if (v) Sound.play('coin', {vol:.6}); };
  const ownerMine = G.mine(pl.i);
  $('capGo').textContent = ownerMine ? `${pl.name} 먼저 던지기` : `${pl.name}이(가) 곧 던져요`; $('capGo').disabled = !ownerMine;
  $('capJoinBox').hidden = false; $('capGo').hidden = false;
  $('capJoin').querySelectorAll('.jb').forEach(b => b.onclick = () => { const i = +b.dataset.i; send(i, !b.classList.contains('on')); });
  $('capGo').onclick = () => { Sound.play('select'); $('capGo').disabled = true; send(pl.i, 'go'); };
  G.say(`다른 사람은 코인 5를 내고 끼어들 수 있어요. ${pl.name}이(가) 놓치면 기회가 와요!`);
  let left = 7.0; const iv = setInterval(() => { left -= .1; $('capBar').style.width = Math.max(0, left/7*100) + '%'; }, 100);
  if (Net.isHostSide()){
    // CPU 자리
    for (const q of others) if (Net.isCpu(q.i) && q.coins >= JOIN_PRICE*2 && Math.random() < .45) setTimeout(() => send(q.i, true), 1200 + Math.random()*3500);
    if (Net.isCpu(pl.i)) setTimeout(() => send(pl.i, 'go'), 5200 + Math.random()*1200);
    const t0 = performance.now();
    while (performance.now() - t0 < 7000 && !JOIN.go) await wait(50);
    D.post(n, others.filter(q => JOIN.chosen.has(q.i) && q.coins >= JOIN_PRICE).map(q => q.i));
  }
  const list = await D.waitFor(n);
  clearInterval(iv); JOIN.ui = null; $('capJoinBox').hidden = true; $('capGo').hidden = true;
  const joined = list.map(i => G.state.players[i]); for (const q of joined){ G.spend(q, JOIN_PRICE); q.stats.join++; } G.drawPlayers();
  if (joined.length) G.say(`${joined.map(q => q.name).join(', ')} 끼어들기! ${pl.name}이(가) 놓치면 차례로 던져요.`);
  return joined;
}

/* ---------- 던지기 ---------- */
function throwPhase(G, tp, enc, rule, wild, owner, isOwner, W){
  return new Promise(resolve => {
    const cv = $('ringCv'), g = cv.getContext('2d'), dpr = Math.min(devicePixelRatio, 2);
    cv.width = innerWidth*dpr; cv.height = innerHeight*dpr; cv.style.display = 'block';
    const sc = Math.max(.85, Math.min(1.3, Math.min(innerWidth, innerHeight)/400));
    const weak = 1 - W.hp/W.max, grass = tp.i === 2 ? tp.stage : 0;
    let ball = 'poke';
    const ballMul = () => ball === 'hyperball' ? 1.4 : ball === 'superball' ? 1.2 : 1;
    const period = rule.period * (1 + weak*.35) * (W.calm ? 1.3 : 1);
    const rMax = 132*sc, rMin = 22*sc, rT = 50*sc, tolBase = rule.tol*sc*(1 + weak*.8)*(1 + grass*.3);
    let tol = tolBase;
    const pick = $('ballPick'), owned = ['superball','hyperball'].filter(id => tp.items.includes(id));
    if (owned.length && G.mine(tp.i)){
      pick.hidden = false;
      const drawPick = () => { pick.innerHTML = ['poke', ...owned].map(id => `<button class="bp${id === ball ? ' on' : ''}" data-id="${id}" style="--k:${id === 'poke' ? '#ee2a35' : ITEMS[id].c}">${id === 'poke' ? '몬스터볼' : ITEMS[id].n}</button>`).join('');
        pick.querySelectorAll('button').forEach(b => b.onclick = () => { ball = b.dataset.id; tol = tolBase*ballMul(); Sound.play('select'); drawPick(); }); };
      drawPick();
    }
    let t = 0, live = true, frozen = null;
    const center = new THREE.Vector3();
    const draw = dt => {
      if (!live) return;
      if (frozen == null) t += dt;
      const r = frozen ?? (rMax - (rMax - rMin)*((t/period) % 1));
      center.copy(wild.wrap.position).setY(wild.wrap.position.y + rule.h*.5).project(cam);
      const X = (center.x*.5 + .5)*innerWidth, Y = (-center.y*.5 + .5)*innerHeight, inside = Math.abs(r - rT) <= tol;
      g.setTransform(1,0,0,1,0,0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr,0,0,dpr,0,0);
      g.lineWidth = tol*2; g.strokeStyle = inside ? 'rgba(80,230,120,.55)' : 'rgba(80,230,120,.32)'; g.beginPath(); g.arc(X, Y, rT, 0, 7); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.setLineDash([6,6]); g.beginPath(); g.arc(X, Y, rT, 0, 7); g.stroke(); g.setLineDash([]);
      g.lineWidth = 7; g.strokeStyle = '#1d1a26'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
      g.lineWidth = 4; g.strokeStyle = inside ? '#7dff9a' : tp.c; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
    };
    G.tick.push(draw);
    const btn = $('capThrow'); btn.hidden = false; btn.style.setProperty('--c', tp.c); btn.innerHTML = `${tp.name} 던지기!<small>원이 초록 띠에 겹칠 때</small>`;
    G.say(`${tp.name} ${tp.mon} 차례! 움직이는 원이 초록 띠에 겹칠 때 던지기를 누르세요.`);
    const mine = G.mine(tp.i);
    if (!mine){ btn.hidden = true; pick.hidden = true; G.say(`${tp.name} ${tp.mon} 차례! 던질 타이밍을 노리는 중…`); }
    let fired = false;
    const local = () => new Promise(res => {
      const onKey = e => { if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); go(); } };
      addEventListener('keydown', onKey);
      function go(){ if (fired) return; fired = true; removeEventListener('keydown', onKey);
        const r = rMax - (rMax - rMin)*((t/period) % 1); frozen = r;
        const diff = Math.abs(r - rT), q = diff <= tol*.45 ? 'great' : diff <= tol ? 'good' : 'miss';
        res({q, ball, r:(r - rMin)/(rMax - rMin)}); }
      btn.onclick = go;
    });
    decide(tp.i, local,
      async () => { await G.cpuWait(1400, 2800); const x = Math.random(), q = x < .3 ? 'great' : x < .8 ? 'good' : 'miss';
        const b = enc.r !== 'common' && owned.includes('hyperball') ? 'hyperball' : enc.r !== 'common' && owned.includes('superball') ? 'superball' : 'poke'; return {q, ball:b}; },
      null)
    .then(async v => {
      const {q} = v; ball = v.ball || 'poke';
      if (v.r != null && frozen == null) frozen = rMin + v.r*(rMax - rMin);
      if (frozen == null) frozen = q === 'miss' ? rT + tol*1.6 : rT;
      btn.hidden = true; pick.hidden = true;
      if (ball !== 'poke') G.takeItem(tp, ball);
      const c3 = wild.wrap.position.clone().setY(wild.wrap.position.y + rule.h*.5);
      popText(q === 'great' ? '굉장해요!' : q === 'good' ? '좋아요!' : '아쉬워요…', q === 'miss' ? '#ffb0b8' : '#7dff9a', c3.clone().add(new THREE.Vector3(0, rule.h*.6 + .4, 0)), '#1d1a26', .8);
      await wait(350); live = false; G.tick.splice(G.tick.indexOf(draw), 1); cv.style.display = 'none';
      const bonus = (ball === 'hyperball' ? .3 : ball === 'superball' ? .15 : 0) + (W.calm ? .1 : 0);
      let p = q === 'miss' ? .04 + bonus*.3 : Math.min(.97, BASE_P[enc.r] + weak*.45 + (q === 'great' ? .28 : .14) + grass*.05 + bonus);
      resolve(await throwBall(G, tp, p, wild, rule, owner, isOwner, c3, ball));
    });
  });
}

async function throwBall(G, tp, p, wild, rule, owner, isOwner, target, kind = 'poke'){
  const ball = makeBall(kind); scene.add(ball);
  const from = owner.wrap.position.clone().add(new THREE.Vector3(0, 1.0, 0));
  if (isOwner) owner.play('attack', true);
  Sound.play('throw');
  await anim(560, k => { ball.position.lerpVectors(from, target, k); ball.position.y += Math.sin(k*Math.PI)*1.6; ball.rotation.x -= .35; });
  sparkles(target.clone(), '#ffffff', 14); Sound.play('sparkle');
  const s0 = wild.wrap.scale.x;
  await anim(320, k => wild.wrap.scale.setScalar(Math.max(.01, s0*(1 - k))));
  wild.wrap.visible = false;
  const ground = wild.wrap.position.clone().setY(wild.wrap.position.y + .22), top = ball.position.clone();
  await anim(320, k => { ball.position.lerpVectors(top, ground, ease(k)); ball.rotation.x = 0; });
  ball.rotation.set(0, Math.atan2(cam.position.x - ball.position.x, cam.position.z - ball.position.z), 0);
  Sound.play('balldrop');
  // 연타로 버티기: 던진 사람 기기에서 센 횟수만 모두에게 보낸다
  const mash = $('capMash'), mine = G.mine(tp.i);
  const wob = (async () => { for (let k = 0; k < 2; k++){ await wait(380); Sound.play('wobble', {rate:1 - k*.05}); await anim(420, u => { ball.rotation.z = Math.sin(u*Math.PI*2)*.45*(1 - u*.3); }); } await wait(250); })();
  mash.hidden = false; mash.style.setProperty('--c', tp.c);
  const taps = await decide(tp.i,
    async () => {
      let n = 0; mash.disabled = false; mash.innerHTML = `${tp.name} 꽉 잡아!<small>마구 눌러서 탈출을 막아요</small>`;
      const tap = e => { e && e.preventDefault(); n++; mash.classList.remove('bump'); void mash.offsetWidth; mash.classList.add('bump'); Sound.play('tick', {vol:.5, rate:1 + Math.min(n, 14)*.04}); };
      mash.onpointerdown = tap; const onKey = e => { if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); tap(); } }; addEventListener('keydown', onKey);
      await wob; mash.onpointerdown = null; removeEventListener('keydown', onKey); return n;
    },
    async () => { await wob; return 5 + Math.floor(Math.random()*9); },
    () => { mash.disabled = true; mash.innerHTML = `${tp.name}이(가) 버티는 중!<small>연타로 탈출을 막는 중</small>`; return null; });
  await wob;
  mash.hidden = true; mash.disabled = false;
  const fp = Math.min(.97, p + Math.min(1, taps/12)*.15);
  const ok = rnd() < fp;
  if (ok){
    await wait(300); Sound.play('wobble', {rate:.9}); await anim(420, u => { ball.rotation.z = Math.sin(u*Math.PI*2)*.35; }); await wait(380);
    Sound.play('catch'); sparkles(ball.position.clone().setY(ball.position.y + .2), '#ffe45c', 24);
    popText('잡았다!', '#ffe45c', ball.position.clone().setY(ball.position.y + 1.3), '#7a5200', 1);
    await wait(900); scene.remove(ball); return true;
  }
  await wait(200);
  Sound.play('fail');
  shards(ball.position.clone(), '#ee2a35', 8, 3); shards(ball.position.clone(), '#f8f8f8', 8, 3); scene.remove(ball);
  wild.wrap.visible = true;
  await anim(300, k => wild.wrap.scale.setScalar(Math.max(.01, s0*k)));
  wild.play(wild.has('roar') ? 'roar' : 'idle', true);
  popText('탈출!', '#ffb0b8', target.clone().add(new THREE.Vector3(0, rule.h*.6 + .3, 0)), '#5a0010', .8);
  await wait(900);
  return false;
}
