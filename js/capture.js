// 풀숲 포획: 그 구역의 야생 빈터로 옮겨서 진행.
// 풀숲 흔들림 → 야생 등장 → 배틀(최대 3번) → 끼어들기 → 타이밍 원 → 몬스터볼(연타로 버티기)
// 고르는 값만 decide()로 주고받고, 나머지는 공용 시드라 모든 기기가 같은 결과를 본다.
import * as THREE from 'three';
import {ZONES, MON, RARITY, NIGHT_POOLS, WEATHER_POOLS, POOLS, LEGENDS, MAXTURN, TYPE_COLOR, zoneOf, LINES, MOVE_POWER, WILD_HP, effectiveness, ITEMS, TYPE_MOVES, STAGE_H, SIZE_FIX} from './data.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {makeBall} from './fx.js';
import {Sound} from './audio.js';
import {Net, D, decide, barrier, rnd, rpick} from './net.js';
import {getWild, ArenaCam, arenaRender, ME, FOE} from './arena.js';
import {moveFx} from './movefx.js';
import {popAt, effTag, hideCmd, gauge} from './battle.js';
import {ICON} from './icons.js';

const RULE = {common:{period:1.35, tol:15, h:1.25}, rare:{period:1.05, tol:11, h:1.6}, legend:{period:.82, tol:8, h:2.3}};
const BASE_P = {common:.42, rare:.28, legend:.14};
const JOIN_PRICE = 5, MAX_ATTACKS = 3;
const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
function anim(ms, fn){ return new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/ms); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
const effHint = m => m === 0 ? '효과 없음' : m >= 4 ? '효과 굉장 ×4' : m >= 2 ? '효과 굉장 ×2' : m < 1 ? '효과 별로 ×½' : '보통';
const STAR = {common:'★', rare:'★★', legend:'★★★'};
const LEAF_GEO = (() => { const sh = new THREE.Shape(); sh.moveTo(0, -.12); sh.quadraticCurveTo(.09, 0, 0, .12); sh.quadraticCurveTo(-.09, 0, 0, -.12); return new THREE.ShapeGeometry(sh); })();
const LEAF_MAT = new THREE.MeshLambertMaterial({color:'#5cb85c', emissive:'#1b5e20', side:THREE.DoubleSide});

function roll(st, node, G = {}){
  const pool = (G.poolAt && G.poolAt(node)) || (st.night && NIGHT_POOLS.length ? NIGHT_POOLS : POOLS)[st.ev && st.ev.rain && rnd() < .45 ? 1 : zoneOf(node)], legendRate = st.turn >= (st.turns || MAXTURN) - 2 ? .15 : .05, r = rnd();
  if (r < legendRate) return {id:rpick(LEGENDS), r:'legend'};
  if (st.wx && st.wx.nodes.includes(node) && WEATHER_POOLS[st.wx.type].length && rnd() < .5) return {id:rpick(WEATHER_POOLS[st.wx.type]), r:rnd() < .25 ? 'rare' : 'common'};
  if (r < legendRate + pool.rareRate) return {id:rpick(pool.rare), r:'rare'};
  return {id:rpick(pool.common), r:'common'};
}
function setHp(W){
  const p = Math.max(0, W.hp/W.max), bar = $('btFoeFill');
  bar.style.width = (p*100) + '%'; bar.style.background = p > .5 ? 'linear-gradient(#5fe08a,#2fb85d)' : p > .2 ? 'linear-gradient(#ffd85a,#e8ad12)' : 'linear-gradient(#ff7676,#e03b3b)';
  $('btFoeHp').textContent = `${Math.ceil(Math.max(0, W.hp))} / ${W.max}`;
}

export async function runCapture(G, pl){
  const st = G.state, node = pl.node, forced = G.forceWild;
  const enc = forced ? {...forced} : roll(st, node, G); G.forceWild = null;
  const rule = RULE[enc.easy ? 'rare' : enc.r], info = MON[enc.id], wh = rule.h*(SIZE_FIX[enc.id] || 1);
  const W = {hp:WILD_HP[enc.r], max:WILD_HP[enc.r], calm:false};
  const A = getWild(zoneOf(node)), acam = new ArenaCam(A.cam, A.fx), fx = A.fx, sc = A.sc;
  const line = LINES[pl.i], ph = STAGE_H[pl.stage]*1.05;
  const live = new Set();
  const idleOf = a => a.has('battleidle') ? 'battleidle' : 'idle';
  const [wildG, meG] = await Promise.all([fetchMonSafe(enc.id), fetchMonSafe(line.stages[pl.stage].f)]);

  // 화면 전환: 풀숲 속으로
  $('wipe').classList.add('on'); Sound.play('banner'); await wait(450);
  const resize = () => acam.resize(); resize(); addEventListener('resize', resize);
  G.inMini = true; G.miniRender = (dt, time) => { for (const a of live) a.update(dt); acam.update(dt); arenaRender(A, dt, time); };
  document.body.classList.add('inBattle'); $('battle').classList.add('on'); hideCmd(); $('btFoeBalls').innerHTML = '';
  $('btTitle').textContent = `${(G.zoneNameAt && G.zoneNameAt(node)) || ZONES[zoneOf(node)].name}의 풀숲`; $('btTitle').style.color = '#2b7a2b';
  $('btFoeName').textContent = '???'; $('btFoeTypes').innerHTML = ''; $('btFoeFill').style.width = '100%'; $('btFoeHp').textContent = '';
  $('btMeName').textContent = `${pl.name}의 ${line.stages[pl.stage].n}`; $('btMeTypes').innerHTML = `<em style="background:${TYPE_COLOR[line.moves[pl.stage].t]}">${line.moves[pl.stage].t}</em>`; $('btParty').innerHTML = '';
  document.querySelector('.btPlate.me').classList.add('noHp');
  const me = new Actor(meG, ph); me.wrap.position.copy(ME).setY(0); me.faceTo(FOE); me.play(idleOf(me)); sc.add(me.wrap); live.add(me);
  acam.frame(FOE.clone().setY(.8), 4.2, new THREE.Vector3(.5, .35, 1), 3, true);
  await wait(200); $('wipe').classList.remove('on');

  // 풀숲이 흔들린다
  G.say('풀숲이 흔들린다…');
  const bush = A.bush, b0 = bush.position.clone();
  for (let k = 0; k < 6; k++){ Sound.play('tick', {vol:.45, rate:.75 + Math.random()*.2}); fx.debris(b0.clone().setY(.8), {n:4, geo:LEAF_GEO, mat:LEAF_MAT, speed:2, lift:2, grav:3, life:.9, scale:2.6});
    await anim(200, k2 => { bush.rotation.z = Math.sin(k2*Math.PI*3)*.09; bush.position.x = b0.x + Math.sin(k2*Math.PI*4)*.06; }); }
  bush.rotation.z = 0; bush.position.copy(b0);
  // 튀어나오기
  const wild = new Actor(wildG, wh); wild.wrap.position.copy(FOE).add(new THREE.Vector3(0, 0, -.6)); wild.faceTo(ME); wild.wrap.scale.setScalar(.3); sc.add(wild.wrap); live.add(wild);
  Sound.play('appear'); fx.debris(b0.clone().setY(.9), {n:16, geo:LEAF_GEO, mat:LEAF_MAT, speed:4, lift:3, grav:4, life:1.1, scale:2.8});
  const from = wild.wrap.position.clone();
  await anim(420, k => { wild.wrap.position.lerpVectors(from, FOE, k); wild.wrap.position.y = Math.sin(k*Math.PI)*1.2; wild.wrap.scale.setScalar(.3 + .7*(1 - (1 - k)**3)); });
  fx.ring(FOE.clone().setY(.05), '#ffffff', {face:'up', r1:2.2, dur:.4}); fx.emit({at:FOE.clone().setY(.15), n:14, spread:1.6, life:.8, smoke:true, c0:'#e8e0c8', c1:'#b8a888', s0:.35, s1:.9, a:.5});
  if (enc.r === 'legend'){ Sound.duck(true); fx.flash(FOE.clone().setY(2), '#ffe45c', 14, 1); for (let k = 0; k < 3; k++) fx.ring(FOE.clone().setY(wh*.5), '#ffe45c', {r0:.3, r1:5, dur:.7}); fx.spiral(FOE.clone(), '#ffe45c', {r:1.4, h:wh + 1, n:60}); }
  acam.onFoe(wh);
  wild.play(wild.has('roar') ? 'roar' : 'glad', true, idleOf(wild));
  $('btFoeName').textContent = `야생 ${info.n}`; $('btFoeTypes').innerHTML = info.t.map(t => `<em style="background:${TYPE_COLOR[t]}">${t}</em>`).join('');
  $('btTitle').textContent = `${RARITY[enc.r].label} ${STAR[enc.r]} · 도감 ${RARITY[enc.r].pts}점`; $('btTitle').style.color = enc.r === 'legend' ? '#c47a00' : enc.r === 'rare' ? '#1a73b8' : '#2b7a2b';
  setHp(W);
  await G.banner(`야생 ${info.n} 등장!`, enc.r === 'legend' ? '#c47a00' : enc.r === 'rare' ? '#1a73b8' : '#2b7a2b', 1100);
  if (enc.r === 'legend') Sound.duck(false);
  acam.idle(ph, wh);

  const c = {G, pl, enc, info, rule, wh, ph, W, A, acam, fx, sc, me, wild, live, idleOf};
  const outcome = await battle(c);
  let caughtBy = null;
  if (outcome !== 'fainted'){
    const joined = await joinPhase(G, pl);
    for (const tp of [pl, ...joined]){
      acam.frame(FOE.clone().setY(wh*.5 + .2), wh*2.4 + 1.6, new THREE.Vector3(.42, .38, 1), 3);
      const res = await throwPhase(c, tp, tp === pl);
      if (res){ caughtBy = tp; break; }
      await wait(350);
    }
    if (caughtBy){
      caughtBy.dex.push({id:enc.id, r:enc.r}); caughtBy.stats.catch++;
      G.drawPlayers();
      G.say(`${caughtBy.name}: 야생 ${info.n}을(를) 잡았다! 도감 +${RARITY[enc.r].pts}점`);
      if (caughtBy === pl){ acam.onMe(ph); me.play('glad', true, idleOf(me)); }
      G.gainExp(caughtBy, enc.r === 'legend' ? 3 : 1, '포획', true);
      await G.banner(`${info.n} 포획 성공!`, caughtBy.c, 1500);
    } else {
      G.say(`야생 ${info.n}이(가) 도망쳤다…`);
      wild.play(wild.has('walk') ? 'walk' : 'idle'); wild.faceTo(FOE.clone().add(new THREE.Vector3(0, 0, -5)));
      const a0 = wild.wrap.position.clone(), a1 = a0.clone().add(new THREE.Vector3(0, 0, -3.5));
      await anim(1100, k => { wild.wrap.position.lerpVectors(a0, a1, k); wild.wrap.scale.setScalar(Math.max(.01, 1 - k*k)); });
      fx.debris(A.bush.position.clone().setY(.8), {n:10, geo:LEAF_GEO, mat:LEAF_MAT, speed:2.5, lift:2, grav:3, life:1, scale:2.6});
      await wait(500);
    }
  }
  // 말판으로 복귀
  $('wipe').classList.add('on'); await wait(450);
  for (const a of live) sc.remove(a.wrap); live.clear();
  removeEventListener('resize', resize);
  document.querySelector('.btPlate.me').classList.remove('noHp');
  document.body.classList.remove('inBattle'); $('battle').classList.remove('on'); hideCmd();
  G.inMini = false; G.miniRender = null;
  await wait(250); $('wipe').classList.remove('on'); await wait(300);
  await G.flushEvolve();
}

/* ---------- 배틀 ---------- */
async function battle(c){
  const {G, pl, enc, info, W, acam, fx, me, wild, wh, ph, idleOf} = c;
  for (let n = 0; n < MAX_ATTACKS; n++){
    const stage = pl.stage, line = LINES[pl.i], move = line.moves[stage], mult = effectiveness(move.t, info.t);
    acam.idle(ph, wh);
    const k = await choose(G, pl, move, mult, MAX_ATTACKS - n, W);
    if (k === 'throw') return 'throw';
    if (k === 'berry'){ G.takeItem(pl, 'berry'); W.calm = true; await giveBerry(c); n--; continue; }
    const q = await decide(pl.i, () => gauge(pl), async () => { await G.cpuWait(1200, 2400); const r = Math.random(); return r < .25 ? 'great' : r < .78 ? 'good' : 'miss'; },
      () => { G.say(`${pl.name}이(가) 타이밍을 맞추는 중…`); return null; });
    const dmg = mult === 0 ? 0 : Math.round(MOVE_POWER[stage] * mult * (q === 'great' ? 1.3 : q === 'good' ? 1 : .6) * (.9 + rnd()*.2));
    G.say(`${pl.mon}의 ${move.n}!${q === 'great' ? ' 급소에 맞았다!' : q === 'miss' ? ' 빗나갈 뻔했다…' : ''}`);
    acam.onMe(ph); const d = me.play('attack', true, idleOf(me)); await wait(Math.min(420, d*450));
    acam.wide();
    const mouth = ME.clone().add(new THREE.Vector3(0, ph*.62, -.35)), target = FOE.clone().setY(wh*.5);
    await moveFx(fx, {n:move.n, t:move.t}, mouth, target, wh);
    W.hp -= dmg; setHp(W); if (mult >= 2) pl.stats.super++;
    if (dmg > 0){ wild.play(wild.has('damage') ? 'damage' : 'idle', true, idleOf(wild)); Sound.play(mult >= 2 ? 'fx_boom' : 'hit_light', {vol:.8}); }
    popAt(fx.cam, target.clone().setY(wh + .4), String(dmg), mult >= 2 ? 'big' : mult < 1 ? 'weak' : ''); effTag(mult);
    await wait(1100);
    if (W.hp <= 0){
      W.hp = 0; setHp(W); acam.onFoe(wh);
      wild.play(wild.has('faintstart') ? 'faintstart' : 'damage', true, 'faintstart'); Sound.play('fx_ko', {vol:.8});
      G.say(`야생 ${info.n}이(가) 쓰러졌다… 쓰러지면 잡을 수 없어요.`);
      await wait(1400);
      await anim(700, k => wild.wrap.scale.setScalar(Math.max(.01, 1 - k)));
      await wait(400);
      return 'fainted';
    }
    // 반격 (연출: 야생 포켓몬의 타입 기술)
    const wt = info.t[0], wm = {n:TYPE_MOVES[wt][enc.r === 'common' ? 0 : 1], t:wt};
    acam.onFoe(wh); G.say(`야생 ${info.n}의 ${wm.n}!`);
    const d2 = wild.play('attack', true, idleOf(wild)); await wait(Math.min(400, d2*450)); acam.wide();
    await moveFx(fx, wm, FOE.clone().add(new THREE.Vector3(0, wh*.62, .35)), ME.clone().setY(ph*.5), ph);
    me.play('damage', true, idleOf(me)); Sound.play('hit_light', {vol:.6});
    await wait(800);
  }
  return 'throw';
}
function choose(G, pl, move, mult, left, W){
  const p = W.hp/W.max, hasBerry = pl.items.includes('berry') && !W.calm;
  const draw = mine => {
    hideCmd(); $('btActs').hidden = false;
    $('btActs').innerHTML = `<button class="btn mv" style="--k:${TYPE_COLOR[move.t]}" data-a="atk"${mine ? '' : ' disabled'}>${move.n}<small>${move.t} · ${effHint(mult)} · 남은 ${left}번</small></button>`
      + `<button class="btn" data-a="throw"${mine ? '' : ' disabled'}>몬스터볼<small>${p > .7 ? '아직 쌩쌩해요' : p > .35 ? '조금 지쳤어요' : '많이 지쳤어요! 잡기 쉬워요'}</small></button>`
      + (hasBerry ? `<button class="btn" data-a="berry" style="--k:#ffe3ea"${mine ? '' : ' disabled'}>나무열매<small>원이 느려지고 잘 잡혀요</small></button>` : '')
      + (mine ? '' : `<p class="wait">${pl.name}이(가) 고르는 중…</p>`);
  };
  return decide(pl.i,
    () => new Promise(res => { draw(true); G.say(`${pl.name}: 공격해서 약하게 만들수록 잘 잡혀요. 하지만 체력이 0이 되면 쓰러져서 못 잡아요!`);
      $('btActs').querySelectorAll('[data-a]').forEach(b => b.onclick = () => { Sound.play('select'); hideCmd(); res(b.dataset.a); }); }),
    async () => { await G.cpuWait(900, 1700);
      if (hasBerry && Math.random() < .6) return 'berry';
      const exp = MOVE_POWER[pl.stage]*mult*1.1;
      return W.hp - exp*1.3 > W.max*.08 && p > .4 ? 'atk' : 'throw'; },
    () => { draw(false); G.say(`${pl.name}이(가) 행동을 고르는 중…`); return () => hideCmd(); });
}
async function giveBerry(c){
  const {G, pl, me, wild, wh, ph, fx, sc, acam, idleOf} = c;
  acam.wide();
  const berry = new THREE.Mesh(new THREE.SphereGeometry(.18, 16, 12), new THREE.MeshLambertMaterial({color:'#e0466a'}));
  const leaf = new THREE.Mesh(new THREE.ConeGeometry(.08, .18, 6), new THREE.MeshLambertMaterial({color:'#3fae4a'})); leaf.position.y = .19; berry.add(leaf); sc.add(berry);
  me.play('attack', true, idleOf(me)); Sound.play('throw', {rate:1.2});
  const a = ME.clone().setY(ph*.7), b = FOE.clone().setY(wh*.35);
  await anim(560, k => { berry.position.lerpVectors(a, b, k); berry.position.y += Math.sin(k*Math.PI)*1.3; berry.rotation.y += .3; });
  sc.remove(berry); wild.play(wild.has('glad') ? 'glad' : 'idle', true, idleOf(wild)); fx.emit({at:b.clone().setY(wh*.7), n:24, spread:1.6, life:.9, c0:'#ffd0dc', c1:'#ff6b9a', s0:.3, s1:.05}); Sound.play('sparkle');
  for (let k = 0; k < 3; k++) fx.emit({at:FOE.clone().setY(wh + .3 + k*.2), v:new THREE.Vector3(0, .6, 0), n:1, life:1.2, c0:'#ff8ab0', c1:'#ff8ab0', s0:.4, s1:.3, glow:false});
  G.say(`${pl.mon}이(가) 나무열매를 줬어요. 야생 포켓몬이 얌전해졌어요!`);
  await wait(1300);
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
  hideCmd(); $('btJoin').hidden = false;
  $('btJoinBtns').innerHTML = others.map(q => { const mine = G.mine(q.i), poor = q.coins < JOIN_PRICE;
    return `<button class="jb" data-i="${q.i}" style="--c:${q.c}"${poor || !mine ? ' disabled' : ''}><b>${q.name}</b><small>${poor ? '코인 부족' : mine ? '끼어들기 · 코인 5' : (Net.isCpu(q.i) ? 'CPU' : '고르는 중…')}</small></button>`; }).join('');
  JOIN.ui = (seat, v) => { const b = $('btJoinBtns').querySelector(`[data-i="${seat}"]`); if (!b || v === 'go') return; b.classList.toggle('on', !!v); if (v) Sound.play('coin', {vol:.6}); };
  const ownerMine = G.mine(pl.i);
  $('btJoinGo').textContent = ownerMine ? `${pl.name} 먼저 던지기` : `${pl.name}이(가) 곧 던져요`; $('btJoinGo').disabled = !ownerMine;
  $('btJoinBtns').querySelectorAll('.jb').forEach(b => b.onclick = () => { const i = +b.dataset.i; send(i, !b.classList.contains('on')); });
  $('btJoinGo').onclick = () => { Sound.play('select'); $('btJoinGo').disabled = true; send(pl.i, 'go'); };
  G.say(`다른 사람은 코인 5를 내고 끼어들 수 있어요. ${pl.name}이(가) 놓치면 기회가 와요!`);
  let left = 7.0; const iv = setInterval(() => { left -= .1; $('btJoinBar').style.width = Math.max(0, left/7*100) + '%'; }, 100);
  if (Net.isHostSide()){
    for (const q of others) if (Net.isCpu(q.i) && q.coins >= JOIN_PRICE*2 && Math.random() < .45) setTimeout(() => send(q.i, true), 1200 + Math.random()*3500);
    if (Net.isCpu(pl.i)) setTimeout(() => send(pl.i, 'go'), 5200 + Math.random()*1200);
    const t0 = performance.now();
    while (performance.now() - t0 < 7000 && !JOIN.go) await wait(50);
    D.post(n, others.filter(q => JOIN.chosen.has(q.i) && q.coins >= JOIN_PRICE).map(q => q.i));
  }
  const list = await D.waitFor(n);
  clearInterval(iv); JOIN.ui = null; $('btJoin').hidden = true;
  const joined = list.map(i => G.state.players[i]); for (const q of joined){ G.spend(q, JOIN_PRICE); q.stats.join++; } G.drawPlayers();
  if (joined.length) G.say(`${joined.map(q => q.name).join(', ')} 끼어들기! ${pl.name}이(가) 놓치면 차례로 던져요.`);
  return joined;
}

/* ---------- 던지기 ---------- */
function throwPhase(c, tp, isOwner){
  const {G, enc, rule, wild, W, wh, fx} = c;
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
      const drawPick = () => { pick.innerHTML = ['poke', ...owned].map(id => `<button class="bp${id === ball ? ' on' : ''}" data-id="${id}" style="--k:${id === 'poke' ? '#ee2a35' : ITEMS[id].c}">${ICON[id] ? `<img class="ii" src="${ICON[id]}" alt="">` : ''}${id === 'poke' ? '몬스터볼' : ITEMS[id].n}</button>`).join('');
        pick.querySelectorAll('button').forEach(b => b.onclick = () => { ball = b.dataset.id; tol = tolBase*ballMul(); Sound.play('select'); drawPick(); }); };
      drawPick();
    }
    let t = 0, live = true, frozen = null;
    const center = new THREE.Vector3();
    const draw = dt => {
      if (!live) return;
      if (frozen == null) t += dt;
      const r = frozen ?? (rMax - (rMax - rMin)*((t/period) % 1));
      center.copy(wild.wrap.position).setY(wh*.5).project(fx.cam);
      const X = (center.x*.5 + .5)*innerWidth, Y = (-center.y*.5 + .5)*innerHeight, inside = Math.abs(r - rT) <= tol;
      g.setTransform(1,0,0,1,0,0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr,0,0,dpr,0,0);
      g.lineWidth = tol*2; g.strokeStyle = inside ? 'rgba(80,230,120,.55)' : 'rgba(80,230,120,.32)'; g.beginPath(); g.arc(X, Y, rT, 0, 7); g.stroke();
      g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.9)'; g.setLineDash([6,6]); g.beginPath(); g.arc(X, Y, rT, 0, 7); g.stroke(); g.setLineDash([]);
      g.lineWidth = 7; g.strokeStyle = '#1d1a26'; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
      g.lineWidth = 4; g.strokeStyle = inside ? '#7dff9a' : tp.c; g.beginPath(); g.arc(X, Y, r, 0, 7); g.stroke();
    };
    c.A.upd.push(draw);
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
      popAt(fx.cam, FOE.clone().setY(wh + .5), q === 'great' ? '굉장해요!' : q === 'good' ? '좋아요!' : '아쉬워요…', q === 'miss' ? 'weak' : q === 'great' ? 'big' : '');
      await wait(350); live = false; c.A.upd.splice(c.A.upd.indexOf(draw), 1); cv.style.display = 'none';
      const bonus = (ball === 'hyperball' ? .3 : ball === 'superball' ? .15 : 0) + (W.calm ? .1 : 0);
      const p = q === 'miss' ? .04 + bonus*.3 : Math.min(.97, BASE_P[enc.easy ? 'rare' : enc.r] + weak*.45 + (q === 'great' ? .28 : .14) + grass*.05 + bonus);
      resolve(await throwBall(c, tp, p, isOwner, ball));
    });
  });
}

async function throwBall(c, tp, p, isOwner, kind){
  const {G, wild, wh, ph, fx, sc, me, acam, idleOf} = c;
  const ball = makeBall(kind); ball.scale.setScalar(1.4); sc.add(ball);
  const from = isOwner ? ME.clone().add(new THREE.Vector3(.5, ph + .6, .4)) : ME.clone().add(new THREE.Vector3(1.6, 1.8, 1.8));
  const target = FOE.clone().setY(wh*.55);
  if (isOwner) me.play('attack', true, idleOf(me));
  Sound.play('throw');
  await anim(600, k => { ball.position.lerpVectors(from, target, k); ball.position.y += Math.sin(k*Math.PI)*1.8; ball.rotation.x -= .45; fx.emit({at:ball.position, n:1, life:.3, c0:'#ffffff', c1:'#ffffff', s0:.15, s1:.02}); });
  // 맞으면 빨간 빛으로 빨려 들어감
  Sound.play('fx_ballopen'); fx.flash(target, '#ff5a5a', 8, .4);
  const s0 = wild.wrap.scale.x, mid = FOE.clone().setY(wh*.5);
  const suck = setInterval(() => fx.emit({at:mid.clone().add(new THREE.Vector3((Math.random() - .5)*wh, (Math.random() - .5)*wh, (Math.random() - .5)*.5)), v:target.clone().sub(mid).multiplyScalar(2), n:3, life:.3, c0:'#ff8a8a', c1:'#ffffff', s0:.25, s1:.02}), 30);
  await anim(380, k => { wild.wrap.scale.setScalar(Math.max(.01, s0*(1 - k))); ball.position.y = target.y + Math.sin(k*Math.PI)*.25; });
  clearInterval(suck); wild.wrap.visible = false;
  // 떨어져서 흔들리기
  acam.frame(FOE.clone().setY(.4), 2.2, new THREE.Vector3(.35, .32, 1), 4, false);
  const top = ball.position.clone(), ground = FOE.clone().setY(.24);
  await anim(340, k => { ball.position.lerpVectors(top, ground, k*k); ball.rotation.x = 0; });
  ball.rotation.set(0, Math.atan2(fx.cam.position.x - ball.position.x, fx.cam.position.z - ball.position.z), 0);
  Sound.play('balldrop'); fx.emit({at:ground.clone().setY(.15), n:8, spread:1, life:.6, smoke:true, c0:'#e8e0c8', c1:'#b8a888', s0:.3, s1:.7, a:.5});
  const mash = $('capMash');
  const wobOnce = async (k, amp) => { await wait(380); Sound.play('wobble', {rate:1 - k*.05}); await anim(430, u => { ball.rotation.z = Math.sin(u*Math.PI*2)*amp*(1 - u*.3); }); };
  const wob = (async () => { for (let k = 0; k < 2; k++) await wobOnce(k, .5); await wait(250); })();
  mash.hidden = false; mash.style.setProperty('--c', tp.c);
  const taps = await decide(tp.i,
    async () => {
      let n = 0; mash.disabled = false; mash.innerHTML = `${tp.name} 꽉 잡아!<small>마구 눌러서 탈출을 막아요</small>`;
      const tap = e => { e && e.preventDefault(); n++; mash.classList.remove('bump'); void mash.offsetWidth; mash.classList.add('bump'); Sound.play('tick', {vol:.5, rate:1 + Math.min(n, 14)*.04}); fx.emit({at:ground.clone().setY(.5), n:2, spread:1.2, life:.3, c0:'#ffffff', c1:tp.c, s0:.15, s1:.02}); };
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
    await wobOnce(2, .35); await wait(350);
    Sound.play('catch'); fx.flash(ground, '#ffe45c', 8, .5);
    for (let k = 0; k < 3; k++){ const a = -Math.PI/2 + (k - 1)*.7; fx.emit({at:ground.clone().setY(.6), v:new THREE.Vector3(Math.cos(a)*2.4, 2.6, 0).applyQuaternion(fx.cam.quaternion), n:6, life:.8, grav:3, c0:'#fff6a0', c1:'#ffcb05', s0:.4, s1:.15, drag:1}); }
    fx.ring(ground.clone().setY(.4), '#ffe45c', {r1:2, dur:.5});
    popAt(fx.cam, ground.clone().setY(1.1), '잡았다!', 'big');
    await wait(1300); sc.remove(ball); return true;
  }
  await wait(200);
  Sound.play('fail'); fx.flash(ground, '#ffffff', 10, .3);
  fx.debris(ground.clone().setY(.4), {n:8, geo:new THREE.TetrahedronGeometry(.07), color:'#ee2a35', speed:3, life:.7}); fx.debris(ground.clone().setY(.4), {n:8, geo:new THREE.TetrahedronGeometry(.07), color:'#f8f8f8', speed:3, life:.7});
  sc.remove(ball);
  wild.wrap.visible = true; acam.onFoe(wh);
  await anim(300, k => wild.wrap.scale.setScalar(Math.max(.01, s0*k)));
  wild.play(wild.has('roar') ? 'roar' : 'idle', true, idleOf(wild));
  popAt(fx.cam, FOE.clone().setY(wh + .4), '탈출!', 'weak');
  await wait(1000);
  return false;
}
