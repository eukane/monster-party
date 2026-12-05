// 체육관 관장 배틀: 전용 경기장으로 옮겨서 진행.
// 매 라운드 내 폰에서 기술(타이밍 바늘) 또는 교체를 고르고 관장 포켓몬과 주고받는다.
// 모든 난수는 공용 시드, 고르는 값만 decide()로 주고받아 모든 기기가 같은 결과를 본다.
import * as THREE from 'three';
import {SIZE_FIX, MON, LINES, TYPE_COLOR, TYPE_MOVES, BATTLE, GYM, GYM_TEAM, STAGE_H, effectiveness} from './data.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {makeBall} from './fx.js';
import {Sound} from './audio.js';
import {decide, rnd, rint} from './net.js';
import {getArena, ArenaCam, arenaRender, ME, FOE} from './arena.js';
import {moveFx, CONTACT} from './movefx.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
function anim(ms, fn){ return new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/ms); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
const MON_H = {common:1.25, rare:1.6, legend:2.3};
const LEG = ['articuno','zapdos','moltres','mewtwo','xerneas','yveltal','zygarde_50'];
const effHint = m => m === 0 ? '효과 없음' : m >= 4 ? '효과 굉장 ×4' : m >= 2 ? '효과 굉장 ×2' : m < 1 ? '효과 별로 ×½' : '보통';
const chips = ts => ts.map(t => `<em style="background:${TYPE_COLOR[t]}">${t}</em>`).join('');

/* ---------- 포켓몬 만들기 ---------- */
function monMoves(types, r){
  return types.map((t, k) => { const strong = r === 'legend' || (r === 'rare' && k === 0); return {n:TYPE_MOVES[t][strong ? 1 : 0], t, p:strong ? BATTLE.strong : BATTLE.weak}; });
}
function partnerFighter(pl){
  const line = LINES[pl.i], st = line.stages[pl.stage], mv = line.moves[pl.stage];
  return {n:st.n, f:st.f, t:[mv.t], moves:[{n:mv.n, t:mv.t, p:BATTLE.partner[pl.stage]}], hp:BATTLE.partnerHp[pl.stage], max:BATTLE.partnerHp[pl.stage], partner:true, h:STAGE_H[pl.stage]*1.05};
}
function dexFighter(d){ const m = MON[d.id], hp = BATTLE.monHp[d.r]; return {n:m.n, f:d.id, t:m.t, moves:monMoves(m.t, d.r), hp, max:hp, r:d.r, h:MON_H[d.r]*(SIZE_FIX[d.id] || 1)}; }
function leaderTeam(node, badges){
  const team = GYM_TEAM[node], gt = GYM[node].type, out = [];
  const mk = (id, r) => { const m = MON[id], hp = (r === 'legend' ? 140 : r === 'rare' ? 100 : 72) + badges*8;
    const mv = monMoves(m.t, r); if (!mv.some(x => x.t === gt)) mv.unshift({n:TYPE_MOVES[gt][r === 'common' ? 0 : 1], t:gt, p:r === 'common' ? BATTLE.weak : BATTLE.strong});
    return {n:m.n, f:id, t:m.t, moves:mv, hp, max:hp, r, h:MON_H[r]*(SIZE_FIX[id] || 1)}; };
  out.push(mk(team.lead[rint(team.lead.length)], badges >= 2 ? 'rare' : 'common'));
  if (badges >= 2) out.push(mk(team.ace, badges >= 4 && LEG.includes(team.ace) ? 'legend' : 'rare'));
  return out;
}

/* ---------- 화면 글자 ---------- */
export function drawSide(pre, f){
  $(pre + 'Name').textContent = f.n; $(pre + 'Types').innerHTML = chips(f.t);
  const p = Math.max(0, f.hp/f.max), bar = $(pre + 'Fill');
  bar.style.width = (p*100) + '%'; bar.style.background = p > .5 ? 'linear-gradient(#5fe08a,#2fb85d)' : p > .2 ? 'linear-gradient(#ffd85a,#e8ad12)' : 'linear-gradient(#ff7676,#e03b3b)';
  $(pre + 'Hp').textContent = `${Math.ceil(Math.max(0, f.hp))} / ${f.max}`;
}
const drawParty = (party, cur) => { $('btParty').innerHTML = party.map((f, j) => `<span class="pt${j === cur ? ' on' : ''}${f.hp <= 0 ? ' down' : ''}">${f.n}</span>`).join(''); };
const drawFoeBalls = team => { $('btFoeBalls').innerHTML = team.map(f => `<i class="${f.hp <= 0 ? 'down' : ''}"></i>`).join(''); };
export function popAt(cam, p, text, cls){
  const v = p.clone().project(cam), el = document.createElement('div'); el.className = 'dmgPop ' + (cls || ''); el.textContent = text;
  el.style.left = ((v.x*.5 + .5)*innerWidth) + 'px'; el.style.top = ((-v.y*.5 + .5)*innerHeight) + 'px'; document.body.appendChild(el); setTimeout(() => el.remove(), 950);
}
export function effTag(mult){ if (mult === 1) return; const el = document.createElement('div'); el.className = 'effTag' + (mult < 2 ? ' weak' : ''); el.textContent = mult === 0 ? '효과가 없다…' : mult >= 2 ? '효과가 굉장했다!' : '효과가 별로인 듯하다…'; document.body.appendChild(el); setTimeout(() => el.remove(), 1250); }
export function hideCmd(){ for (const id of ['btActs','btPick','btGauge']) $(id).hidden = true; }

export async function runGymBattle(G, pl, node){
  const gym = GYM[node], foeTeam = leaderTeam(node, pl.badges);
  const party = [partnerFighter(pl), ...pl.dex.slice(-5).map(dexFighter)];
  let cur = 0, fi = 0, result = null;
  const A = getArena(gym.type), acam = new ArenaCam(A.cam, A.fx), fx = A.fx, sc = A.sc;
  const live = new Set();
  const idleOf = a => a.has('battleidle') ? 'battleidle' : 'idle';
  const spawn = async (f, at, face) => { const a = new Actor(await fetchMonSafe(f.f), f.h); a.wrap.position.copy(at); a.wrap.position.y = .16; a.faceTo(face); a.wrap.scale.setScalar(.01); a.play(idleOf(a)); sc.add(a.wrap); live.add(a); return a; };
  const preload = [fetchMonSafe(party[0].f), fetchMonSafe(foeTeam[0].f)];

  // 화면 전환
  $('wipe').classList.add('on'); Sound.play('banner'); Sound.music('bgm_battle', .4);
  await Promise.all([wait(500), ...preload]);
  const resize = () => acam.resize(); resize(); addEventListener('resize', resize);
  G.inMini = true; G.miniRender = (dt, time) => { for (const a of live) a.update(dt); acam.update(dt); arenaRender(A, dt, time); };
  document.body.classList.add('inBattle'); $('battle').classList.add('on'); hideCmd();
  $('btTitle').textContent = `${gym.type} 체육관 관장`; $('btTitle').style.color = gym.c;
  $('btFoeName').textContent = '???'; $('btFoeTypes').innerHTML = ''; drawFoeBalls(foeTeam); drawSide('btMe', party[0]); drawParty(party, 0);
  acam.spin(); acam.update(1/60); acam.pos.copy(acam.goalP);
  await wait(250); $('wipe').classList.remove('on');
  G.say(`${gym.type} 체육관 관장이 승부를 걸어왔다!`);
  await G.banner(`${gym.type} 체육관 관장 배틀!`, gym.c, 1500);

  async function sendOut(f, at, face, foe){
    if (foe) acam.frame(FOE.clone().setY(.16 + f.h*.5), f.h*2.2 + 1.4, new THREE.Vector3(-.55, .35, 1), 3.5, true);
    else acam.frame(ME.clone().setY(.16 + f.h*.5), f.h*2.2 + 1.4, new THREE.Vector3(.6, .35, 1), 3.5, true);
    const a = await spawn(f, at, face);
    const ball = makeBall('poke'); ball.scale.setScalar(1.3); sc.add(ball);
    const from = at.clone().add(new THREE.Vector3(foe ? -1.2 : 1.4, 2.2, foe ? -3.5 : 3.8)), to = at.clone().setY(.9);
    Sound.play('throw');
    await anim(520, k => { ball.position.lerpVectors(from, to, k); ball.position.y += Math.sin(k*Math.PI)*1.4; ball.rotation.x -= .4; });
    Sound.play('fx_ballopen', {vol:.9}); sc.remove(ball);
    fx.flash(to, '#ffffff', 10, .4); fx.ring(to, '#ffffff', {r1:2.4, dur:.4}); fx.emit({at:to, n:40, spread:3.5, life:.5, c0:'#ffffff', c1:'#ffe9a8', s0:.35, s1:.05});
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.6, 20, 14), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false}));
    glow.position.copy(at).setY(f.h*.5); sc.add(glow);
    await anim(420, k => { const e = 1 - (1 - k)**3; a.wrap.scale.setScalar(.01 + .99*e*(1 + Math.sin(k*Math.PI)*.12)); glow.scale.setScalar(.5 + k*f.h*1.3); glow.material.opacity = .9*(1 - k); });
    sc.remove(glow); Sound.play('appear');
    const d = a.play(a.has('roar') ? 'roar' : 'glad', true, idleOf(a));
    fx.ring(at.clone().setY(.2), foe ? gym.c : '#ffcb05', {face:'up', r1:2.6, dur:.6});
    await wait(Math.min(1400, d*1000));
    return a;
  }
  async function recall(a, f, at){
    fx.emit({at:at.clone().setY(f.h*.5), n:30, spread:1.2, life:.4, c0:'#ff8a8a', c1:'#ff2a2a', s0:.3, s1:.05}); Sound.play('fx_ballopen', {vol:.6, rate:1.3});
    await anim(280, k => a.wrap.scale.setScalar(Math.max(.01, 1 - k))); sc.remove(a.wrap); live.delete(a);
  }
  async function faint(a, f, at){
    a.play(a.has('faintstart') ? 'faintstart' : 'damage', true, 'faintstart');
    Sound.play('fx_ko', {vol:.9}); fx.shakeIt(.2, .5);
    await wait(1100);
    fx.emit({at:at.clone().setY(.4), n:20, spread:1.4, life:1, smoke:true, c0:'#ffffff', c1:'#c8c8d8', s0:.4, s1:1, a:.5});
    await anim(500, k => a.wrap.scale.setScalar(Math.max(.01, 1 - k*k))); sc.remove(a.wrap); live.delete(a);
  }
  function hitReact(def, defF, dmg, mult, target){
    if (dmg > 0){ def.play(def.has('damage') ? 'damage' : 'idle', true, idleOf(def)); Sound.play(mult >= 2 ? 'fx_boom' : 'hit_light', {vol:mult >= 2 ? .9 : .7});
      const home = def.wrap.position.clone(), back = home.clone().add(new THREE.Vector3(0, 0, Math.sign(home.z)*.28));
      anim(110, k => def.wrap.position.lerpVectors(home, back, k)).then(() => anim(280, k => def.wrap.position.lerpVectors(back, home, k)));
      if (mult >= 2){ fx.shakeIt(.45, .5); fx.flash(target, '#ffffff', 12, .2); }
    }
    popAt(fx.cam, target.clone().setY(target.y + defF.h*.45 + .3), dmg > 0 ? String(dmg) : '0', mult >= 2 ? 'big' : mult < 1 ? 'weak' : '');
    effTag(mult);
  }
  // 공격 한 번: 카메라, 동작, 이펙트, 데미지
  async function strike(att, def, attF, defF, mv, dmg, mult, mine){
    const atPos = mine ? ME : FOE, dfPos = mine ? FOE : ME;
    if (mine) acam.onMe(attF.h); else acam.onFoe(attF.h);
    const mouth = atPos.clone().add(new THREE.Vector3(0, attF.h*.62 + .16, 0)).add(dfPos.clone().sub(atPos).normalize().multiplyScalar(.35));
    const target = dfPos.clone().setY(defF.h*.5 + .16);
    if (CONTACT.has(mv.n)){
      // 기합 → 달려가서 때리고 돌아오기
      att.play(att.has('roar') ? 'roar' : 'attack', true, idleOf(att)); await wait(520);
      acam.wide();
      const home = att.wrap.position.clone(), near = dfPos.clone().add(atPos.clone().sub(dfPos).normalize().multiplyScalar(.6 + defF.h*.3)); near.y = home.y;
      if (att.has('walk')){ att.play('walk'); if (att.acts.walk) att.acts.walk.timeScale = 2.8; }
      Sound.play('fx_wind', {vol:.45, rate:1.7});
      await anim(300, k => att.wrap.position.lerpVectors(home, near, k*k));
      const d = att.play('attack', true, idleOf(att)); if (att.acts.walk) att.acts.walk.timeScale = 1.35;
      await wait(Math.min(300, d*400));
      await moveFx(fx, mv, mouth, target, defF.h);
      hitReact(def, defF, dmg, mult, target);
      await wait(280);
      await anim(340, k => att.wrap.position.lerpVectors(near, home, 1 - (1 - k)**2)); att.faceTo(dfPos);
    } else {
      await wait(250);
      const d = att.play('attack', true, idleOf(att));
      await wait(Math.min(380, d*420));
      acam.wide();
      await moveFx(fx, mv, mouth, target, defF.h);
      hitReact(def, defF, dmg, mult, target);
    }
    await wait(600);
  }
  async function myTurn(v){
    const f = party[cur], mv = f.moves[v.k], ff = foeTeam[fi], mult = effectiveness(mv.t, ff.t);
    const stab = f.t.includes(mv.t) ? 1.2 : 1, qm = v.q === 'great' ? 1.3 : v.q === 'good' ? 1 : .6;
    const dmg = mult === 0 ? 0 : Math.max(1, Math.round(mv.p*.55*mult*stab*qm*(.9 + rnd()*.2)));
    G.say(`${f.n}의 ${mv.n}!${v.q === 'great' ? ' 급소에 맞았다!' : v.q === 'miss' ? ' 빗나갈 뻔했다…' : ''}`);
    await strike(meA, foeA, f, ff, mv, dmg, mult, true);
    ff.hp -= dmg; drawSide('btFoe', ff); if (mult >= 2) pl.stats.super++;
    await wait(500);
    if (ff.hp <= 0){
      ff.hp = 0; drawSide('btFoe', ff); drawFoeBalls(foeTeam); acam.onFoe(ff.h);
      G.say(`관장의 ${ff.n}이(가) 쓰러졌다!`); await faint(foeA, ff, FOE);
      fi++; if (fi >= foeTeam.length){ result = 'win'; return; }
      G.say(`관장은 ${foeTeam[fi].n}을(를) 내보냈다!`); foeA = await sendOut(foeTeam[fi], FOE, ME, true); drawSide('btFoe', foeTeam[fi]); await wait(400);
    }
  }
  async function foeTurn(){
    const ff = foeTeam[fi], f = party[cur];
    const sc2 = ff.moves.map(m => m.p*effectiveness(m.t, f.t)*(ff.t.includes(m.t) ? 1.2 : 1));
    let k = sc2.indexOf(Math.max(...sc2)); if (ff.moves.length > 1 && rnd() < .25) k = rint(ff.moves.length);
    const mv = ff.moves[k], mult = effectiveness(mv.t, f.t), stab = ff.t.includes(mv.t) ? 1.2 : 1;
    const dmg = mult === 0 ? 0 : Math.max(1, Math.round(mv.p*.48*mult*stab*(.85 + rnd()*.3)));
    G.say(`관장의 ${ff.n}의 ${mv.n}!`);
    await strike(foeA, meA, ff, f, mv, dmg, mult, false);
    f.hp -= dmg; drawSide('btMe', f); drawParty(party, cur);
    await wait(500);
    if (f.hp <= 0){
      f.hp = 0; drawSide('btMe', f); drawParty(party, cur); acam.onMe(f.h);
      G.say(`${f.n}이(가) 쓰러졌다!`); await faint(meA, f, ME);
      const alive = party.map((x, j) => x.hp > 0 ? j : -1).filter(j => j >= 0);
      if (!alive.length){ result = 'lose'; return; }
      const j = alive.length === 1 ? alive[0] : await forcedSwitch(G, pl, party, alive, foeTeam[fi]);
      cur = j; drawSide('btMe', party[cur]); drawParty(party, cur);
      G.say(`가랏, ${party[cur].n}!`); meA = await sendOut(party[cur], ME, FOE, false);
    }
  }

  // 관장 포켓몬 → 내 포켓몬 순서로 몬스터볼에서 등장
  let foeA = await sendOut(foeTeam[fi], FOE, ME, true);
  drawSide('btFoe', foeTeam[fi]); G.say(`관장은 ${foeTeam[fi].n}을(를) 내보냈다!`); await wait(500);
  let meA = await sendOut(party[cur], ME, FOE, false);
  G.say(`가랏, ${party[cur].n}!`); await wait(400);

  let round = 0;
  while (!result){
    round++;
    const mf = party[cur], ff = foeTeam[fi];
    acam.idle(mf.h, ff.h);
    const v = await chooseAction(G, pl, party, cur, ff);
    if (v.a === 'sw'){
      G.say(`돌아와, ${mf.n}!`); acam.onMe(mf.h); await recall(meA, mf, ME);
      cur = v.j; drawSide('btMe', party[cur]); drawParty(party, cur);
      G.say(`가랏, ${party[cur].n}!`); meA = await sendOut(party[cur], ME, FOE, false);
      await foeTurn();
    } else {
      const firstMe = v.q === 'great' || rnd() < .55;
      if (firstMe){ await myTurn(v); if (!result && foeTeam[fi] === ff && ff.hp > 0) await foeTurn(); }
      else { await foeTurn(); if (!result && party[cur] === mf && mf.hp > 0) await myTurn(v); }
    }
    if (!result && round >= BATTLE.maxRounds){
      const mine = party.reduce((a, f) => a + Math.max(0, f.hp)/f.max, 0)/party.length, theirs = foeTeam.reduce((a, f) => a + Math.max(0, f.hp)/f.max, 0)/foeTeam.length;
      acam.wide(); G.say('시간 끝! 남은 체력으로 판정해요.'); await wait(1400); result = mine > theirs ? 'win' : 'lose';
    }
  }

  // 결과 연출
  hideCmd();
  if (result === 'win'){
    acam.onMe(party[cur].h); meA.play('glad', true, idleOf(meA)); Sound.play('win');
    for (let k = 0; k < 8; k++){ fx.emit({at:new THREE.Vector3((Math.random() - .5)*6, 4.5, ME.z - 1), v:new THREE.Vector3(0, -1, 0), n:26, spread:2.5, life:1.8, grav:2, c0:['#ffcb05','#ff6a3d','#2f8cff','#22a85a'][k % 4], c1:'#ffffff', s0:.22, s1:.12}); await wait(110); }
    G.say(`${gym.type} 체육관 관장을 쓰러뜨렸다!`); await G.banner('승리!', '#d4380d', 1600);
  } else {
    acam.onFoe(foeTeam[Math.min(fi, foeTeam.length - 1)].h); if (foeA && live.has(foeA)) foeA.play(foeA.has('roar') ? 'roar' : 'glad', true, idleOf(foeA));
    Sound.play('fail'); G.say('눈앞이 캄캄해졌다…'); await G.banner('패배…', '#3b4157', 1600);
  }
  // 말판으로 복귀
  $('wipe').classList.add('on'); await wait(450);
  for (const a of live) sc.remove(a.wrap); live.clear();
  removeEventListener('resize', resize);
  document.body.classList.remove('inBattle'); $('battle').classList.remove('on');
  G.inMini = false; G.miniRender = null; Sound.music('bgm_board', .8);
  await wait(250); $('wipe').classList.remove('on'); await wait(300);
  return result === 'win';
}

/* ---------- 고르기 ---------- */
function chooseAction(G, pl, party, cur, foe){
  const f = party[cur], canSw = party.some((x, j) => j !== cur && x.hp > 0);
  const draw = mine => {
    hideCmd(); $('btActs').hidden = false;
    $('btActs').innerHTML = f.moves.map((m, k) => { const e = effectiveness(m.t, foe.t);
      return `<button class="btn mv" style="--k:${TYPE_COLOR[m.t]}" data-k="${k}"${mine ? '' : ' disabled'}>${m.n}<small>${m.t} · ${effHint(e)} · 위력 ${m.p}</small></button>`; }).join('')
      + `<button class="btn" id="btSwBtn"${mine && canSw ? '' : ' disabled'}>교체<small>${canSw ? '다른 포켓몬으로' : '교체할 포켓몬 없음'}</small></button>`
      + (mine ? '' : `<p class="wait">${pl.name}이(가) 고르는 중…</p>`);
  };
  return decide(pl.i,
    () => new Promise(res => {
      const bind = () => {
        $('btActs').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { Sound.play('select'); hideCmd(); const q = await gauge(pl); res({a:'mv', k:+b.dataset.k, q}); });
        $('btSwBtn').onclick = async () => { Sound.play('select'); const opts = party.map((x, j) => j !== cur && x.hp > 0 ? j : -1).filter(j => j >= 0);
          const j = await pickMon(party, opts, foe, true, true); if (j == null){ draw(true); bind(); return; } hideCmd(); res({a:'sw', j}); };
      };
      draw(true); bind(); G.say(`${pl.name}: 기술을 고르고 바늘을 가운데에 멈추세요. 「최고!」면 먼저 공격해요.`);
    }),
    async () => { await G.cpuWait(900, 1700);
      const best = x => Math.max(...x.moves.map(m => m.p*effectiveness(m.t, foe.t)));
      const curBest = best(f), alt = party.map((x, j) => j !== cur && x.hp > x.max*.3 ? [j, best(x)] : null).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
      if (alt && alt[1] >= curBest*2 && Math.random() < .7) return {a:'sw', j:alt[0]};
      const k = f.moves.reduce((b, m, i) => m.p*effectiveness(m.t, foe.t) > f.moves[b].p*effectiveness(f.moves[b].t, foe.t) ? i : b, 0);
      const r = Math.random(); return {a:'mv', k, q:r < .25 ? 'great' : r < .8 ? 'good' : 'miss'}; },
    () => { draw(false); G.say(`${pl.name}이(가) 기술을 고르는 중…`); return () => hideCmd(); });
}
function forcedSwitch(G, pl, party, alive, foe){
  return decide(pl.i,
    () => pickMon(party, alive, foe, true, false),
    async () => { await G.cpuWait(700, 1300); const best = j => Math.max(...party[j].moves.map(m => m.p*effectiveness(m.t, foe.t))); return alive.reduce((b, j) => best(j) > best(b) ? j : b, alive[0]); },
    () => { pickMon(party, alive, foe, false, false, pl.name); G.say(`${pl.name}이(가) 다음 포켓몬을 고르는 중…`); return () => hideCmd(); });
}
function pickMon(party, opts, foe, mine, cancel, who){
  return new Promise(res => {
    const box = $('btPick'); hideCmd(); box.hidden = false;
    box.innerHTML = opts.map(j => { const f = party[j], e = Math.max(...f.moves.map(m => effectiveness(m.t, foe.t)));
      return `<button class="btn" data-j="${j}"${mine ? '' : ' disabled'}>${f.n} ${chips(f.t)}<small>HP ${Math.ceil(f.hp)}/${f.max} · ${effHint(e)}</small></button>`; }).join('')
      + (cancel ? '<button class="btn" data-j="-1">취소<small>기술 고르기로</small></button>' : '') + (mine ? '' : `<p class="wait">${who}이(가) 고르는 중…</p>`);
    if (!mine) return;
    box.querySelectorAll('button').forEach(b => b.onclick = () => { Sound.play('select'); hideCmd(); const j = +b.dataset.j; res(j < 0 ? null : j); });
  });
}
export function gauge(pl){
  return new Promise(res => {
    const g = $('btGauge'), nd = $('btNeedle'); g.hidden = false; g.style.setProperty('--c', pl.c);
    let t = 0, last = performance.now(), live = true;
    const loop = now => { if (!live) return; t += (now - last)/1000; last = now; const x = (Math.sin(t*4.6 - Math.PI/2) + 1)/2; nd.style.left = (x*100) + '%'; nd.dataset.x = x; requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const stop = () => { if (!live) return; live = false; removeEventListener('keydown', onKey);
      const d = Math.abs(+nd.dataset.x - .5), q = d < .07 ? 'great' : d < .2 ? 'good' : 'miss';
      $('btGLabel').textContent = q === 'great' ? '최고! 먼저 공격' : q === 'good' ? '좋아요' : '아쉬워요';
      Sound.play(q === 'miss' ? 'tick' : 'select', {rate:q === 'great' ? 1.4 : 1});
      setTimeout(() => { g.hidden = true; $('btGLabel').textContent = ''; res(q); }, 450); };
    const onKey = e => { if (e.key === ' ' || e.key === 'Enter'){ e.preventDefault(); stop(); } };
    addEventListener('keydown', onKey); $('btStop').onclick = stop;
  });
}
