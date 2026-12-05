// 배틀 엔진: 체육관 관장 배틀과 플레이어끼리 배틀을 같은 연출로.
// 매 라운드 사람(또는 CPU) 쪽은 decide()로 기술(타이밍 바늘)이나 교체를 고르고, 관장은 공용 시드로 고른다.
// 모든 기기가 같은 순서로 같은 계산을 하므로 결과가 같다. 화면만 각자 "내 포켓몬이 앞"이 되게 뒤집는다.
import * as THREE from 'three';
import {SIZE_FIX, MON, LINES, TYPE_COLOR, TYPE_MOVES, BATTLE, GYM, GYM_TEAM, STAGE_H, effectiveness, zoneOf} from './data.js';
import {Actor, fetchMonSafe} from './pieces.js';
import {makeBall} from './fx.js';
import {Sound} from './audio.js';
import {Net, decide, rnd, rint} from './net.js';
import {getArena, getWild, ArenaCam, arenaRender, ME, FOE} from './arena.js';
import {moveFx, CONTACT} from './movefx.js';
import {makeTrainer} from './mcskin.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
function anim(ms, fn){ return new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/ms); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
const MON_H = {common:1.25, rare:1.6, legend:2.3};
const LEG = ['articuno','zapdos','moltres','mewtwo','xerneas','yveltal','zygarde_50'];
const effHint = m => m === 0 ? '효과 없음' : m >= 4 ? '효과 굉장 ×4' : m >= 2 ? '효과 굉장 ×2' : m < 1 ? '효과 별로 ×½' : '보통';
const chips = ts => ts.map(t => `<em style="background:${TYPE_COLOR[t]}">${t}</em>`).join('');
const particle = n => /[가-힣]$/.test(n) && (n.charCodeAt(n.length - 1) - 0xac00) % 28 ? '이' : '가';

/* ---------- 포켓몬 만들기 ---------- */
function monMoves(types, r){
  return types.map((t, k) => { const strong = r === 'legend' || (r === 'rare' && k === 0); return {n:TYPE_MOVES[t][strong ? 1 : 0], t, p:strong ? BATTLE.strong : BATTLE.weak}; });
}
export function partnerFighter(pl){
  const line = LINES[pl.i], st = line.stages[pl.stage], mv = line.moves[pl.stage];
  return {n:st.n, f:st.f, t:[mv.t], moves:[{n:mv.n, t:mv.t, p:BATTLE.partner[pl.stage]}], hp:BATTLE.partnerHp[pl.stage], max:BATTLE.partnerHp[pl.stage], partner:true, h:STAGE_H[pl.stage]*1.05};
}
function dexFighter(d){ const m = MON[d.id], hp = BATTLE.monHp[d.r]; return {n:m.n, f:d.id, t:m.t, moves:monMoves(m.t, d.r), hp, max:hp, r:d.r, h:MON_H[d.r]*(SIZE_FIX[d.id] || 1)}; }
const playerParty = pl => [partnerFighter(pl), ...pl.dex.slice(-5).map(dexFighter)];
function leaderTeam(node, badges){
  const team = GYM_TEAM[node], gt = GYM[node].type, out = [];
  const mk = (id, r) => { const m = MON[id], hp = (r === 'legend' ? 140 : r === 'rare' ? 100 : 72) + badges*8;
    const mv = monMoves(m.t, r); if (!mv.some(x => x.t === gt)) mv.unshift({n:TYPE_MOVES[gt][r === 'common' ? 0 : 1], t:gt, p:r === 'common' ? BATTLE.weak : BATTLE.strong});
    return {n:m.n, f:id, t:m.t, moves:mv, hp, max:hp, r, h:MON_H[r]*(SIZE_FIX[id] || 1)}; };
  if (team.sig){ // 지방 관장: 대표 포켓몬은 늘 나오고, 배지가 많을수록 선봉이 붙고 강해진다
    if (badges >= 2) out.push(mk(team.lead[rint(team.lead.length)], 'rare'));
    const ace = mk(team.ace, badges >= 4 ? 'legend' : badges >= 1 ? 'rare' : 'common'); ace.h = Math.max(ace.h, 1.6)*(SIZE_FIX[team.ace] || 1); out.push(ace);
    return out;
  }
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
export function popAt(cam, p, text, cls){
  const v = p.clone().project(cam), el = document.createElement('div'); el.className = 'dmgPop ' + (cls || ''); el.textContent = text;
  el.style.left = ((v.x*.5 + .5)*innerWidth) + 'px'; el.style.top = ((-v.y*.5 + .5)*innerHeight) + 'px'; document.body.appendChild(el); setTimeout(() => el.remove(), 950);
}
export function effTag(mult){ if (mult === 1) return; const el = document.createElement('div'); el.className = 'effTag' + (mult < 2 ? ' weak' : ''); el.textContent = mult === 0 ? '효과가 없다…' : mult >= 2 ? '효과가 굉장했다!' : '효과가 별로인 듯하다…'; document.body.appendChild(el); setTimeout(() => el.remove(), 1250); }
export function hideCmd(){ for (const id of ['btActs','btPick','btGauge','btJoin']) { const e = $(id); if (e) e.hidden = true; } }

/* ---------- 체육관 / 플레이어 배틀 시작 ---------- */
export function runGymBattle(G, pl, node){
  const gym = GYM[node];
  return runBattle(G, {
    place:{arena:gym.type}, title:gym.leader ? `관장 ${gym.leader}${particle(gym.leader)} 승부를 걸어왔다!` : `${gym.type} 체육관 관장 배틀!`, color:gym.c,
    trainer:gym.skin ? `skins/${gym.skin}.png` : null, trainer2:gym.skin2 ? `skins/${gym.skin2}.png` : null, trainerH:gym.kid ? 1.4 : 1.8,
    sides:[{seat:pl.i, pl, name:pl.name, party:playerParty(pl), ring:'#ffcb05'},
           {seat:null, name:gym.leader ? `관장 ${gym.leader}` : `${gym.type} 체육관 관장`, party:leaderTeam(node, pl.badges), ring:gym.c, leader:true}]
  }).then(w => w === 0);
}
export function runPvp(G, a, b){
  return runBattle(G, {
    place:{wild:zoneOf(a.node)}, title:`${a.name} vs ${b.name}!`, color:'#d4380d',
    sides:[{seat:a.i, pl:a, name:a.name, party:playerParty(a), ring:a.c}, {seat:b.i, pl:b, name:b.name, party:playerParty(b), ring:b.c}]
  });
}

async function runBattle(G, opt){
  const S = opt.sides; S.forEach(s => { s.cur = 0; });
  // 내 쪽이 화면 앞(ME)에 오도록: 이 기기가 두 번째 자리만 맡고 있으면 뒤집기
  const flip = S[1].seat != null && Net.isLocal(S[1].seat) && !(S[0].seat != null && Net.isLocal(S[0].seat));
  const view = k => (k === 0) !== flip ? 'me' : 'foe';
  const posOf = k => view(k) === 'me' ? ME : FOE, otherPos = k => posOf(1 - k);
  const plate = k => view(k) === 'me' ? 'btMe' : 'btFoe';
  const A = opt.place.arena ? getArena(opt.place.arena) : getWild(opt.place.wild);
  const acam = new ArenaCam(A.cam, A.fx), fx = A.fx, sc = A.sc;
  const live = new Set(), actor = [null, null];
  const idleOf = a => a.has('battleidle') ? 'battleidle' : 'idle';
  const fighter = k => S[k].party[S[k].cur];
  const hMe = () => fighter(view(0) === 'me' ? 0 : 1).h, hFoe = () => fighter(view(0) === 'me' ? 1 : 0).h;
  const camOn = k => view(k) === 'me' ? acam.onMe(fighter(k).h) : acam.onFoe(fighter(k).h);
  let result = null;

  const drawPlates = () => {
    for (const k of [0, 1]){ drawSide(plate(k), fighter(k)); }
    const mk = view(0) === 'me' ? 0 : 1, fk = 1 - mk;
    $('btTitle').textContent = S[fk].name; $('btTitle').style.color = S[fk].ring;
    $('btParty').innerHTML = S[mk].party.map((f, j) => `<span class="pt${j === S[mk].cur ? ' on' : ''}${f.hp <= 0 ? ' down' : ''}">${f.n}</span>`).join('');
    $('btFoeBalls').innerHTML = S[fk].party.map(f => `<i class="${f.hp <= 0 ? 'down' : ''}"></i>`).join('');
  };

  await Promise.all([fetchMonSafe(S[0].party[0].f), fetchMonSafe(S[1].party[0].f)]);
  $('wipe').classList.add('on'); Sound.play('banner'); Sound.music('bgm_battle', .4); await wait(500);
  const resize = () => acam.resize(); resize(); addEventListener('resize', resize);
  if (A.bush) A.bush.visible = false;
  G.inMini = true; G.miniRender = (dt, time) => { for (const a of live) a.update(dt); acam.update(dt); arenaRender(A, dt, time); };
  document.body.classList.add('inBattle'); $('battle').classList.add('on'); hideCmd(); document.querySelector('.btPlate.me').classList.remove('noHp');
  drawPlates(); $('btFoeName').textContent = '???'; $('btMeName').textContent = '???';
  // 관장(마크 스킨 인형): 상대 진영 뒤에 서서 몬스터볼을 던진다
  let doll = null, dollTick = null;
  if (opt.trainer){ try { const H = opt.trainerH || 1.8, d1 = await makeTrainer(opt.trainer, H);
      if (opt.trainer2){ // 두 명(풍&란): 한 그룹에 나란히 세우고 동작은 같이
        const d2 = await makeTrainer(opt.trainer2, H), g = new THREE.Group(); d1.root.position.x = -.45; d2.root.position.x = .45; g.add(d1.root, d2.root);
        doll = {root:g, play:(m, t) => { d1.play(m, t); d2.play(m, t); }, update:dt => { d1.update(dt); d2.update(dt); }};
      } else doll = d1; const dz = posOf(1).z + Math.sign(posOf(1).z)*2.7; doll.root.position.set(0, .16, dz); doll.root.rotation.y = dz < 0 ? 0 : Math.PI; sc.add(doll.root); dollTick = dt => doll.update(dt); A.upd.push(dollTick); doll.play('wave', 2.2); } catch (e) { doll = null; } }
  acam.spin(); acam.update(1/60); acam.pos.copy(acam.goalP);
  await wait(250); $('wipe').classList.remove('on');
  G.say(opt.title); await G.banner(opt.title, opt.color, 1500);

  async function sendOut(k){
    const f = fighter(k), at = posOf(k), face = otherPos(k), front = view(k) === 'me';
    const byDoll = doll && S[k].leader;
    if (byDoll){ acam.frame(new THREE.Vector3(0, 1.2, (at.z + doll.root.position.z)/2), 4.8, new THREE.Vector3(.5, .32, at.z < 0 ? 1 : -1), 3.5, true); doll.play('throw'); await wait(330); }
    else acam.frame(at.clone().setY(.16 + f.h*.5), f.h*2.2 + 1.4, front ? new THREE.Vector3(.6, .35, 1) : new THREE.Vector3(-.55, .35, 1), 3.5, true);
    const a = new Actor(await fetchMonSafe(f.f), f.h); a.wrap.position.copy(at); a.wrap.position.y = .16; a.faceTo(face); a.wrap.scale.setScalar(.01); a.play(idleOf(a)); sc.add(a.wrap); live.add(a); actor[k] = a;
    const ball = makeBall('poke'); ball.scale.setScalar(1.3); sc.add(ball);
    const from = byDoll ? doll.root.position.clone().add(new THREE.Vector3(-.35, 2.0, Math.sign(at.z)*.3)) : at.clone().add(new THREE.Vector3(front ? 1.4 : -1.2, 2.2, front ? 3.8 : -3.5)), to = at.clone().setY(.9);
    Sound.play('throw');
    await anim(520, u => { ball.position.lerpVectors(from, to, u); ball.position.y += Math.sin(u*Math.PI)*1.4; ball.rotation.x -= .4; });
    Sound.play('fx_ballopen', {vol:.9}); sc.remove(ball);
    fx.flash(to, '#ffffff', 10, .4); fx.ring(to, '#ffffff', {r1:2.4, dur:.4}); fx.emit({at:to, n:40, spread:3.5, life:.5, c0:'#ffffff', c1:'#ffe9a8', s0:.35, s1:.05});
    const glow = new THREE.Mesh(new THREE.SphereGeometry(.6, 20, 14), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, opacity:.9, blending:THREE.AdditiveBlending, depthWrite:false}));
    glow.position.copy(at).setY(f.h*.5); sc.add(glow);
    await anim(420, u => { const e = 1 - (1 - u)**3; a.wrap.scale.setScalar(.01 + .99*e*(1 + Math.sin(u*Math.PI)*.12)); glow.scale.setScalar(.5 + u*f.h*1.3); glow.material.opacity = .9*(1 - u); });
    sc.remove(glow); Sound.play('appear');
    const d = a.play(a.has('roar') ? 'roar' : 'glad', true, idleOf(a));
    fx.ring(at.clone().setY(.2), S[k].ring, {face:'up', r1:2.6, dur:.6});
    drawPlates();
    await wait(Math.min(1400, d*1000));
  }
  async function recall(k){
    const a = actor[k], f = fighter(k), at = posOf(k);
    fx.emit({at:at.clone().setY(f.h*.5), n:30, spread:1.2, life:.4, c0:'#ff8a8a', c1:'#ff2a2a', s0:.3, s1:.05}); Sound.play('fx_ballopen', {vol:.6, rate:1.3});
    await anim(280, u => a.wrap.scale.setScalar(Math.max(.01, 1 - u))); sc.remove(a.wrap); live.delete(a);
  }
  async function faint(k){
    const a = actor[k], at = posOf(k);
    a.play(a.has('faintstart') ? 'faintstart' : 'damage', true, 'faintstart');
    Sound.play('fx_ko', {vol:.9}); fx.shakeIt(.2, .5);
    await wait(1100);
    fx.emit({at:at.clone().setY(.4), n:20, spread:1.4, life:1, smoke:true, c0:'#ffffff', c1:'#c8c8d8', s0:.4, s1:1, a:.5});
    await anim(500, u => a.wrap.scale.setScalar(Math.max(.01, 1 - u*u))); sc.remove(a.wrap); live.delete(a);
  }
  function hitReact(k, dmg, mult, target){
    const def = actor[k], defF = fighter(k);
    if (dmg > 0){ def.play(def.has('damage') ? 'damage' : 'idle', true, idleOf(def)); Sound.play(mult >= 2 ? 'fx_boom' : 'hit_light', {vol:mult >= 2 ? .9 : .7});
      const home = def.wrap.position.clone(), back = home.clone().add(new THREE.Vector3(0, 0, Math.sign(home.z)*.28));
      anim(110, u => def.wrap.position.lerpVectors(home, back, u)).then(() => anim(280, u => def.wrap.position.lerpVectors(back, home, u)));
      if (mult >= 2){ fx.shakeIt(.45, .5); fx.flash(target, '#ffffff', 12, .2); }
    }
    popAt(fx.cam, target.clone().setY(target.y + defF.h*.45 + .3), dmg > 0 ? String(dmg) : '0', mult >= 2 ? 'big' : mult < 1 ? 'weak' : '');
    effTag(mult);
  }
  async function strike(k, mv, dmg, mult){
    const att = actor[k], attF = fighter(k), defK = 1 - k, defF = fighter(defK), atPos = posOf(k), dfPos = posOf(defK);
    camOn(k);
    const mouth = atPos.clone().add(new THREE.Vector3(0, attF.h*.62 + .16, 0)).add(dfPos.clone().sub(atPos).normalize().multiplyScalar(.35));
    const target = dfPos.clone().setY(defF.h*.5 + .16);
    if (CONTACT.has(mv.n)){
      att.play(att.has('roar') ? 'roar' : 'attack', true, idleOf(att)); await wait(520);
      acam.wide();
      const home = att.wrap.position.clone(), near = dfPos.clone().add(atPos.clone().sub(dfPos).normalize().multiplyScalar(.6 + defF.h*.3)); near.y = home.y;
      if (att.has('walk')){ att.play('walk'); if (att.acts.walk) att.acts.walk.timeScale = 2.8; }
      Sound.play('fx_wind', {vol:.45, rate:1.7});
      await anim(300, u => att.wrap.position.lerpVectors(home, near, u*u));
      const d = att.play('attack', true, idleOf(att)); if (att.acts.walk) att.acts.walk.timeScale = 1.35;
      await wait(Math.min(300, d*400));
      await moveFx(fx, mv, mouth, target, defF.h);
      hitReact(defK, dmg, mult, target);
      await wait(280);
      await anim(340, u => att.wrap.position.lerpVectors(near, home, 1 - (1 - u)**2)); att.faceTo(dfPos);
    } else {
      await wait(250);
      const d = att.play('attack', true, idleOf(att));
      await wait(Math.min(380, d*420));
      acam.wide();
      await moveFx(fx, mv, mouth, target, defF.h);
      hitReact(defK, dmg, mult, target);
    }
    await wait(600);
  }
  // 공격 한 번 (k가 공격). 쓰러뜨리면 상대 교체까지
  async function attack(k, act){
    const f = fighter(k), defK = 1 - k, ff = fighter(defK), mv = f.moves[act.k], mult = effectiveness(mv.t, ff.t), stab = f.t.includes(mv.t) ? 1.2 : 1;
    const qm = S[k].leader ? 1 : act.q === 'great' ? 1.3 : act.q === 'good' ? 1 : .6, coef = S[k].leader ? .48 : .55, spread = S[k].leader ? (.85 + rnd()*.3) : (.9 + rnd()*.2);
    const dmg = mult === 0 ? 0 : Math.max(1, Math.round(mv.p*coef*mult*stab*qm*spread));
    G.say(`${S[k].leader ? '관장의 ' : `${S[k].name}의 `}${f.n}의 ${mv.n}!${act.q === 'great' ? ' 급소에 맞았다!' : act.q === 'miss' ? ' 빗나갈 뻔했다…' : ''}`);
    await strike(k, mv, dmg, mult);
    ff.hp -= dmg; drawPlates(); if (mult >= 2 && S[k].pl) S[k].pl.stats.super++;
    await wait(500);
    if (ff.hp <= 0){
      ff.hp = 0; drawPlates(); camOn(defK);
      G.say(`${S[defK].leader ? '관장의 ' : `${S[defK].name}의 `}${ff.n}${particle(ff.n)} 쓰러졌다!`); await faint(defK);
      const alive = S[defK].party.map((x, j) => x.hp > 0 ? j : -1).filter(j => j >= 0);
      if (!alive.length){ result = k; return; }
      const j = S[defK].leader || alive.length === 1 ? alive[0] : await forcedSwitch(G, S[defK], alive, fighter(k));
      S[defK].cur = j; G.say(`${S[defK].name}${particle(S[defK].name)} ${fighter(defK).n}을(를) 내보냈다!`); await sendOut(defK);
    }
  }
  function leaderAct(k){
    const f = fighter(k), foe = fighter(1 - k);
    const sc2 = f.moves.map(m => m.p*effectiveness(m.t, foe.t)*(f.t.includes(m.t) ? 1.2 : 1));
    let j = sc2.indexOf(Math.max(...sc2)); if (f.moves.length > 1 && rnd() < .25) j = rint(f.moves.length);
    return {a:'mv', k:j};
  }

  // 등장: 두 번째 자리(관장/상대) → 첫 번째 자리
  await sendOut(1); G.say(`${S[1].name}${particle(S[1].name)} ${fighter(1).n}을(를) 내보냈다!`); await wait(400);
  await sendOut(0); G.say(`가랏, ${fighter(0).n}!`); await wait(400);

  let round = 0;
  while (result == null){
    round++;
    acam.idle(hMe(), hFoe());
    // 둘 다 사람이면 동시에 고른다(같은 기기에 둘 다 있으면 차례로, 상대 화면 안 보이게)
    const human = [0, 1].filter(k => S[k].seat != null);
    let acts = [null, null];
    if (human.length === 2 && human.every(k => Net.isLocal(S[k].seat))){
      for (const k of human){ await G.banner(`${S[k].name} 차례 (상대는 보지 마세요!)`, S[k].ring, 900); acts[k] = await chooseAction(G, S[k], fighter(1 - k)); }
    } else {
      const ps = human.map(k => chooseAction(G, S[k], fighter(1 - k)));
      (await Promise.all(ps)).forEach((v, i) => acts[human[i]] = v);
    }
    for (const k of [0, 1]) if (S[k].leader) acts[k] = leaderAct(k);
    const chosenBy = [fighter(0), fighter(1)];
    // 교체 먼저
    for (const k of [0, 1]) if (acts[k].a === 'sw'){
      G.say(`${S[k].name}: 돌아와, ${fighter(k).n}!`); camOn(k); await recall(k);
      S[k].cur = acts[k].j; G.say(`가랏, ${fighter(k).n}!`); await sendOut(k);
    }
    // 공격 순서: 「최고!」가 먼저, 아니면 공용 난수
    const atk = [0, 1].filter(k => acts[k].a === 'mv');
    if (atk.length === 2){ const g0 = acts[0].q === 'great', g1 = acts[1].q === 'great'; if (g1 && !g0 || (g0 === g1 && rnd() < .5)) atk.reverse(); }
    for (const k of atk){
      if (result != null) break;
      // 고른 뒤 쓰러져서 바뀐 포켓몬은 이번 라운드에 공격하지 않음
      if (fighter(k) !== chosenBy[k] || fighter(k).hp <= 0) continue;
      await attack(k, acts[k]);
    }
    if (result == null && round >= BATTLE.maxRounds){
      const score = k => S[k].party.reduce((a, f) => a + Math.max(0, f.hp)/f.max, 0)/S[k].party.length;
      acam.wide(); G.say('시간 끝! 남은 체력으로 판정해요.'); await wait(1400); result = score(0) >= score(1) ? 0 : 1;
    }
  }

  // 결과 연출 (이긴 쪽 기준)
  hideCmd();
  const w = result, wa = actor[w];
  camOn(w); if (wa && live.has(wa)) wa.play(S[w].leader ? (wa.has('roar') ? 'roar' : 'glad') : 'glad', true, idleOf(wa));
  const mineWon = S[w].seat != null && Net.isLocal(S[w].seat), mineLost = S[1 - w].seat != null && Net.isLocal(S[1 - w].seat) && !mineWon;
  if (!S[w].leader){
    Sound.play('win');
    for (let k = 0; k < 8; k++){ fx.emit({at:posOf(w).clone().setY(4.5).add(new THREE.Vector3((Math.random() - .5)*4, 0, 0)), v:new THREE.Vector3(0, -1, 0), n:26, spread:2.5, life:1.8, grav:2, c0:['#ffcb05','#ff6a3d','#2f8cff','#22a85a'][k % 4], c1:'#ffffff', s0:.22, s1:.12}); await wait(110); }
  } else Sound.play('fail');
  if (doll){ doll.play(S[w].leader ? 'cheer' : 'sad', 3); if (!S[w].leader){ acam.frame(doll.root.position.clone().setY(1.2), 3.4, new THREE.Vector3(.3, .25, Math.sign(-doll.root.position.z)), 3); } }
  G.say(S[w].leader ? '눈앞이 캄캄해졌다…' : `${S[w].name} 승리!`);
  await G.banner(mineLost ? '패배…' : S[w].leader ? '패배…' : `${S[w].name} 승리!`, mineLost || S[w].leader ? '#3b4157' : S[w].ring, 1600);
  // 말판으로 복귀
  $('wipe').classList.add('on'); await wait(450);
  for (const a of live) sc.remove(a.wrap); live.clear();
  if (doll){ sc.remove(doll.root); A.upd.splice(A.upd.indexOf(dollTick), 1); }
  if (A.bush) A.bush.visible = true;
  removeEventListener('resize', resize);
  document.body.classList.remove('inBattle'); $('battle').classList.remove('on');
  G.inMini = false; G.miniRender = null; Sound.music('bgm_board', .8);
  await wait(250); $('wipe').classList.remove('on'); await wait(300);
  return result;
}

/* ---------- 고르기 ---------- */
function chooseAction(G, side, foe){
  const pl = side.pl, f = side.party[side.cur], canSw = side.party.some((x, j) => j !== side.cur && x.hp > 0);
  const draw = mine => {
    hideCmd(); $('btActs').hidden = false;
    $('btActs').innerHTML = f.moves.map((m, k) => { const e = effectiveness(m.t, foe.t);
      return `<button class="btn mv" style="--k:${TYPE_COLOR[m.t]}" data-k="${k}"${mine ? '' : ' disabled'}>${m.n}<small>${m.t} · ${effHint(e)} · 위력 ${m.p}</small></button>`; }).join('')
      + `<button class="btn" id="btSwBtn"${mine && canSw ? '' : ' disabled'}>교체<small>${canSw ? '다른 포켓몬으로' : '교체할 포켓몬 없음'}</small></button>`
      + (mine ? '' : `<p class="wait">${pl.name}${particle(pl.name)} 고르는 중…</p>`);
  };
  return decide(pl.i,
    () => new Promise(res => {
      const bind = () => {
        $('btActs').querySelectorAll('[data-k]').forEach(b => b.onclick = async () => { Sound.play('select'); hideCmd(); const q = await gauge(pl); res({a:'mv', k:+b.dataset.k, q}); });
        $('btSwBtn').onclick = async () => { Sound.play('select'); const opts = side.party.map((x, j) => j !== side.cur && x.hp > 0 ? j : -1).filter(j => j >= 0);
          const j = await pickMon(side.party, opts, foe, true, true); if (j == null){ draw(true); bind(); return; } hideCmd(); res({a:'sw', j}); };
      };
      draw(true); bind(); G.say(`${pl.name}: 기술을 고르고 바늘을 가운데에 멈추세요. 「최고!」면 먼저 공격해요.`);
    }),
    async () => { await G.cpuWait(900, 1700);
      const best = x => Math.max(...x.moves.map(m => m.p*effectiveness(m.t, foe.t)));
      const curBest = best(f), alt = side.party.map((x, j) => j !== side.cur && x.hp > x.max*.3 ? [j, best(x)] : null).filter(Boolean).sort((a, b) => b[1] - a[1])[0];
      if (alt && alt[1] >= curBest*2 && Math.random() < .7) return {a:'sw', j:alt[0]};
      const k = f.moves.reduce((b, m, i) => m.p*effectiveness(m.t, foe.t) > f.moves[b].p*effectiveness(f.moves[b].t, foe.t) ? i : b, 0);
      const r = Math.random(); return {a:'mv', k, q:r < .25 ? 'great' : r < .8 ? 'good' : 'miss'}; },
    () => { if ((!$('btActs').hidden && !$('btActs').querySelector('.wait')) || !$('btGauge').hidden || !$('btPick').hidden) return () => {}; draw(false); G.say(`${pl.name}${particle(pl.name)} 기술을 고르는 중…`); return () => { if ($('btActs').querySelector('.wait')) $('btActs').hidden = true; }; });
}
function forcedSwitch(G, side, alive, foe){
  const pl = side.pl;
  return decide(pl.i,
    () => pickMon(side.party, alive, foe, true, false),
    async () => { await G.cpuWait(700, 1300); const best = j => Math.max(...side.party[j].moves.map(m => m.p*effectiveness(m.t, foe.t))); return alive.reduce((b, j) => best(j) > best(b) ? j : b, alive[0]); },
    () => { pickMon(side.party, alive, foe, false, false, pl.name); G.say(`${pl.name}${particle(pl.name)} 다음 포켓몬을 고르는 중…`); return () => hideCmd(); });
}
function pickMon(party, opts, foe, mine, cancel, who){
  return new Promise(res => {
    const box = $('btPick'); hideCmd(); box.hidden = false;
    box.innerHTML = opts.map(j => { const f = party[j], e = Math.max(...f.moves.map(m => effectiveness(m.t, foe.t)));
      return `<button class="btn" data-j="${j}"${mine ? '' : ' disabled'}>${f.n} ${chips(f.t)}<small>HP ${Math.ceil(f.hp)}/${f.max} · ${effHint(e)}</small></button>`; }).join('')
      + (cancel ? '<button class="btn" data-j="-1">취소<small>기술 고르기로</small></button>' : '') + (mine ? '' : `<p class="wait">${who}${particle(who || '')} 고르는 중…</p>`);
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
