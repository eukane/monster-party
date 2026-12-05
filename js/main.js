// 게임 진행: 턴, 이동, 칸 효과, 체육관 배지, 카메라, 화면 표시
// 온라인: 모든 기기가 같은 시드로 같은 계산을 하고, 고르는 순간(decide)만 그 자리 주인이 정해 모두에게 전한다.
import * as THREE from 'three';
import {KIND, LEGENDS, EVENT_MONS, POOLS, ITEMS as ITEMS_ALL, GYM, GYM_NODES, BATTLE, KINDS, NEXT, POS, BOARD, ZONE_OF, TILE_Y, PLAYERS, MON, RARITY, MAXTURN, TYPE_COLOR, zoneOf, LINES, EXP_NEED, EVO_PTS, STAGE_H, ITEMS, BAG_MAX, AWARDS, BONUS_PTS} from './data.js';
import {renderer, scene, cam, tiles, outward, setActiveGym, loadEnvironment, updateWorld, gyms, beam, toon, refreshGyms, buildWorld, builtBoard, groundH, setNight} from './world.js';
import {edgeFrom} from './board.js';
import {Actor, fetchMon, fetchMonSafe} from './pieces.js';
import {popText, coinBurst, shards, sparkles, updateFx, textSprite} from './fx.js';
import {Sound} from './audio.js';
import {runCapture} from './capture.js';
import {runMinigame} from './minigame.js';
import {runGymBattle, runPvp} from './battle.js';
import {Net, D, decide, barrier, RNG, rnd, rint, rpick, takeOverPending} from './net.js';
import {setupLobby} from './lobby.js';
import {VFX} from './vfx.js';
import {makeIcons, ICON} from './icons.js';
import {getVenue} from './venues.js';
import * as Ev from './events.js';
import {applyRegion, REGIONS, currentRegion} from './regions.js';
applyRegion(new URLSearchParams(location.search).get('region') || 'kanto'); // 첫 화면 배경용 기본 말판
import {ZONES} from './data.js';

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, ms));
const STEP_MS = 420, HEIGHT = 1.15;
const QS = new URLSearchParams(location.search);
const TEST_DICE = (QS.get('d') || '').split(',').filter(Boolean).map(Number);
const SLOT = [[-.5,-.42],[.5,-.42],[-.5,.45],[.5,.45]];
let MAXT = +(QS.get('turns') || 0) || MAXTURN;
const START_XP = +(QS.get('xp') || 0);
const cpuWait = (a = 600, b = 1400) => wait(a + Math.random()*(b - a));

$('stage').appendChild(renderer.domElement);
// 말판 이펙트(먼지, 반짝임, 고리, 화면 흔들림)
const bfx = new VFX(scene, cam);

/* ---------- 상태 ---------- */
export const G = {state:null, actors:[], camFocus:null, overview:false, wait, $, say:null, banner:null, drawPlayers:null, tick:[], decide, barrier, rnd, rint, rpick, Net, cpuWait};
const S = () => G.state;
window.__G = G; window.__V = THREE.Vector3; window.__scene = scene;
G.who = seat => seat === 'host' ? '방장' : S().players[seat].name;
G.mine = seat => seat === 'host' ? Net.isHostSide() : Net.isLocal(seat);

// 같은 시드와 자리 정보로 모든 기기가 똑같은 새 판을 만든다
function newState(seed, turns, region = 'kanto'){
  RNG.seed(seed);
  const st = {turn:1, cur:0, turns, region, snorlax:(BOARD.def.gates || [])[0] ? BOARD.def.gates[0].key : null, night:false, legend:null, legendSeen:false, ev:{}, turnsBase:turns, busy:false, moving:false, branch:false, branchAt:null, activeGym:null, lastGame:null, dice2:false, bossNext:null,
    players:PLAYERS.map((p, i) => ({...p, i, name:seatName(i), node:0, coins:10, badges:0, dex:[], stage:0, exp:START_XP, items:[], bonus:0, stats:{mini:0, catch:0, red:0, spent:0, steps:0, super:0, join:0}})),
    slime:{}};
  const pool = [...AWARDS]; st.awards = []; while (st.awards.length < 3) st.awards.push(pool.splice(rint(pool.length), 1)[0]);
  const tg = +(QS.get('g') || 0); st.activeGym = GYM[tg] ? tg : rpick(GYM_NODES);
  if (QS.get('n')) QS.get('n').split(',').map(Number).forEach((v, i) => { if (st.players[i]) st.players[i].node = v; });
  if (QS.get('snor')) st.snorlax = QS.get('snor');
  if (QS.get('night')) st.night = true;
  if (QS.get('ev')) st.evTest = QS.get('ev');
  if (QS.get('evnode')) st.evNode = QS.get('evnode');
  if (QS.get('leg')) st.legendTest = QS.get('leg'); // 시험용: 첫 턴에 전설 등장
  if (QS.get('dex')) st.players.forEach((p, i) => p.dex.push({id:['pidgey','poliwag','geodude','flabebe'][i], r:'common'}));
  return st;
}
function seatName(i){
  const s = Net.seats[i];
  if (!Net.online()) return s && s.kind === 'cpu' ? `CPU${i + 1}` : `${i + 1}P`;
  return s && s.kind !== 'cpu' && s.name ? s.name : `CPU${i + 1}`;
}
if (QS.get('w')){ const [id, r] = QS.get('w').split(':'); G.forceWild = {id, r:r || 'common'}; }

/* ---------- 화면 글자 ---------- */
export const dexPoints = pl => pl.dex.reduce((a, d) => a + RARITY[d.r].pts, 0);
export const score = pl => pl.badges*5 + dexPoints(pl) + EVO_PTS[pl.stage] + pl.bonus;
G.spend = (pl, n) => { pl.coins -= n; pl.stats.spent += n; };
function updateBagBtn(){ const st = S(); if (!st) return; const pl = st.players[st.cur]; $('bagBtn').textContent = `가방 ${pl.items.length}`; }
function seatTag(i){ const s = Net.seats[i]; if (!Net.online()) return s && s.kind === 'cpu' ? '<em class="tag">CPU</em>' : ''; if (Net.isLocal(i)) return ''; if (!s || s.kind === 'cpu') return '<em class="tag">CPU</em>'; if (s.kind === 'away') return '<em class="tag away">끊김</em>'; return ''; }
function drawPlayers(){
  const st = S(); if (!st) return;
  updateBagBtn();
  $('players').innerHTML = st.players.map((pl, i) => `<button class="pc${i===st.cur?' on':''}${Net.isLocal(i) && Net.online() ? ' mine' : ''}" style="--c:${pl.c}" data-i="${i}" aria-label="${pl.name} 도감 보기"><b>${seatTag(i)}${pl.name}<span class="mon"> ${pl.mon}</span></b><span><span><i class="coin"></i>${pl.coins}</span><span><i class="badge"></i>${pl.badges}</span><span><i class="ball"></i>${pl.dex.length}</span></span><i class="xp" title="경험치"><span style="width:${xpPct(pl)}%"${pl.stage >= 2 ? ' class="max"' : ''}></span></i></button>`).join('');
  $('players').querySelectorAll('.pc').forEach(b => b.onclick = () => showDex(+b.dataset.i));
  $('turn').textContent = `${Math.min(st.turn, MAXT)} / ${MAXT}턴`;
}
function xpPct(pl){ if (pl.stage >= 2) return 100; const lo = pl.stage ? EXP_NEED[pl.stage-1] : 0; return Math.min(100, (pl.exp - lo)/(EXP_NEED[pl.stage] - lo)*100); }
function showDex(i){
  const pl = S().players[i];
  $('dexTitle').textContent = `${pl.name} ${pl.mon}의 도감`; $('dexTitle').style.color = pl.c;
  const line = LINES[i], nextNeed = pl.stage < 2 ? `다음 진화까지 경험치 ${EXP_NEED[pl.stage] - pl.exp}` : '최종 진화 완료';
  $('dexSum').innerHTML = `배지 ${pl.badges}개 · 도감 ${pl.dex.length}마리 (${dexPoints(pl)}점) · 진화 ${EVO_PTS[pl.stage]}점 · <b>지금 점수 ${score(pl)}점</b><br><span class="evo">${line.stages.map((s, k) => k === pl.stage ? `<b>${s.n}</b>` : s.n).join(' → ')}</span><br>경험치 ${pl.exp} · ${nextNeed}<br>기술: ${line.moves[pl.stage].n}${pl.stage ? `<br>능력: ${line.ability[pl.stage]}` : '<br>능력: 진화하면 열려요'}<br>가방: ${pl.items.length ? pl.items.map(id => ITEMS[id].n).join(', ') : '비었어요'}`;
  $('dexList').innerHTML = pl.dex.length ? pl.dex.map(d => `<li><b>${MON[d.id].n}</b><span class="stars">${'★'.repeat(RARITY[d.r].stars)}</span>${MON[d.id].t.map(t => `<em style="background:${TYPE_COLOR[t]}">${t}</em>`).join('')}</li>`).join('') : '<li class="empty">아직 잡은 포켓몬이 없어요. 풀숲 칸에 멈춰 보세요!</li>';
  $('dex').classList.add('on');
}
$('dexClose').onclick = () => $('dex').classList.remove('on');
const say = t => { $('msg').textContent = t; };
async function banner(text, color, ms = 950){ const b = $('banner'); b.textContent = text; b.style.setProperty('--c', color); b.classList.add('on'); Sound.play('banner', {vol:.7}); await wait(ms); b.classList.remove('on'); await wait(250); }
Object.assign(G, {say, banner, drawPlayers});
$('legendList').innerHTML = Object.values(KIND).map(v => `<li><em style="--k:${v.c}"></em><span><b>${v.name}</b> ${v.d}</span></li>`).join('') + `<li><em style="--k:#7fd0ff"></em><span><b>진화</b> 미니게임·포획·배지로 경험치를 모아 5와 12에서 진화. 능력이 생기고 점수도 올라가요</span></li>` + `<li><em style="--k:#ffcb05"></em><span><b>지름길 B</b> 코인 5를 내고 들어가요. 용의 계곡으로 바로 가요</span></li>`;

/* ---------- 카메라 ---------- */
const look = new THREE.Vector3(), goalPos = new THREE.Vector3();
function resize(){ const w = innerWidth, h = innerHeight; renderer.setSize(w, h); cam.aspect = w/h; cam.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
function camGoal(){
  const st = S(), portrait = innerWidth < innerHeight*0.9;
  if (G.camFocus) return G.camFocus;
  if (G.overview || !st){ const b = BOARD.bounds || {x0:-18, x1:18, z0:-18, z1:18, cx:0, cz:0}, v = THREE.MathUtils.degToRad(cam.fov)/2, hf = Math.atan(Math.tan(v)*cam.aspect);
    const d = ((b.x1 - b.x0)/2 + 5.5)*(cam.aspect < .8 ? .8 : 1)/Math.tan(hf)*1.06 + 2, d2 = ((b.z1 - b.z0)/2 + 5)*.8/Math.tan(v); const dd = Math.max(d, d2); const at = new THREE.Vector3(b.cx, 0, b.cz + 1); return {at, pos:new THREE.Vector3(0, .92, .4).normalize().multiplyScalar(dd).add(at)}; }
  const a = G.actors[st.cur]; const at = st.branchAt ? st.branchAt.clone() : (a ? a.wrap.position.clone() : POS[0].clone());
  const inward = new THREE.Vector3(0, 0, 1); // 마리오 파티처럼 늘 남쪽에서 비스듬히 내려다본다
  let back = portrait ? 9.5 : 8.4, up = portrait ? 11 : 8; if (st.branch){ back *= .7; up *= 1.45; }
  at.y = Math.max(.7, at.y + .5); return {at, pos:at.clone().add(inward.multiplyScalar(back)).add(new THREE.Vector3(0, up, 0))};
}
G.camGoal = camGoal;

/* ---------- 배치 ---------- */
function standPos(pl){
  const st = S(), base = POS[pl.node].clone().setY(TILE_Y);
  if (st.players.filter(q => q.node === pl.node).length < 2) return base;
  const o = outward(pl.node), side = new THREE.Vector3(-o.z, 0, o.x), s = SLOT[pl.i];
  return base.add(side.multiplyScalar(s[0])).add(o.multiplyScalar(s[1]));
}
G.standPos = standPos;
const faceCam = a => { const d = cam.position.clone().sub(a.wrap.position); a.wrap.rotation.y = Math.atan2(d.x, d.z); };
G.faceCam = faceCam;
function settle(node){ S().players.forEach((q, i) => { if (q.node === node && G.actors[i]) G.actors[i].wrap.position.copy(standPos(q)); }); }
function placeAll(){ S().players.forEach((pl, i) => { G.actors[i].wrap.position.copy(standPos(pl)); faceCam(G.actors[i]); }); }
G.placeAll = () => placeAll();

/* ---------- 주사위 블록 ---------- */
function faceTex(n){
  const s = 128, cv = document.createElement('canvas'); cv.width = cv.height = s; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0,0,0,s); gr.addColorStop(0,'#ffe35c'); gr.addColorStop(1,'#ffc400'); g.fillStyle = gr; g.fillRect(0,0,s,s);
  g.strokeStyle = '#d98f00'; g.lineWidth = 12; g.strokeRect(6,6,s-12,s-12);
  g.fillStyle = '#fff'; g.strokeStyle = '#8a5a00'; g.lineWidth = 10; g.font = '86px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.strokeText(n, s/2, s/2+5); g.fillText(n, s/2, s/2+5);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let faces, blockMat, block; let blockSpin = false, blockNum = 1, blockTick = 0;
function makeBlock(){ faces = [1,2,3,4,5,6,7,8,9,10].map(faceTex); blockMat = new THREE.MeshLambertMaterial({map:faces[0]}); block = new THREE.Mesh(new THREE.BoxGeometry(.72,.72,.72), blockMat); block.castShadow = true; block.visible = false; scene.add(block); }
function readyBlock(){ block.visible = true; blockSpin = true; block.userData.a = G.actors[S().cur]; block.scale.setScalar(S().dice2 ? 1.15 : 1); }

/* ---------- 남은 칸 숫자 ---------- */
let counter = null;
function setCounter(a, n){ if (counter){ scene.remove(counter); counter.material.map.dispose(); counter = null; } if (n > 0){ counter = textSprite(String(n), '#ffffff', '#1b4f7a', .95); counter.userData.a = a; scene.add(counter); } }

/* ---------- 이동 ---------- */
function tween(a, to, dur, hop = .32){
  return new Promise(res => { const from = a.wrap.position.clone(), t0 = performance.now(); a.wrap.rotation.y = Math.atan2(to.x-from.x, to.z-from.z);
    const step = now => { const k = Math.min(1, (now-t0)/dur); a.wrap.position.lerpVectors(from, to, k); a.wrap.position.y += Math.sin(k*Math.PI)*hop;
      if (k < 1) requestAnimationFrame(step); else { bfx.emit({at:to.clone().setY(TILE_Y + .08), n:5, spread:.9, v:new THREE.Vector3(0, .4, 0), life:.6, smoke:true, c0:'#ffffff', c1:'#e8e0d0', s0:.22, s1:.5, a:.55}); res(); } }; requestAnimationFrame(step); });
}
const arrows = [];
const arrowGeo = (() => { const sh = new THREE.Shape(); sh.moveTo(0,.62); sh.lineTo(.46,.1); sh.lineTo(.18,.1); sh.lineTo(.18,-.5); sh.lineTo(-.18,-.5); sh.lineTo(-.18,.1); sh.lineTo(-.46,.1); sh.lineTo(0,.62);
  const g = new THREE.ExtrudeGeometry(sh, {depth:.14, bevelEnabled:true, bevelSize:.04, bevelThickness:.04, bevelSegments:2}); g.translate(0,0,-.07); g.rotateX(-Math.PI/2); return g; })();
function showArrows(from, opts){
  opts.forEach((n, k) => { const col = k ? '#ffcb05' : '#ffffff', g = new THREE.Group();
    const body = new THREE.Mesh(arrowGeo, toon(col, {emissive:col, emissiveIntensity:.25})), edge = new THREE.Mesh(arrowGeo, new THREE.MeshBasicMaterial({color:'#1d1a26', side:THREE.BackSide})); edge.scale.setScalar(1.12); g.add(edge, body);
    const a = POS[from], b = POS[n], mid = a.clone().lerp(b, .55); g.position.set(mid.x, 1, mid.z); g.rotation.y = Math.atan2(b.x-a.x, b.z-a.z) + Math.PI; g.scale.setScalar(1.25); g.userData.base = 1; scene.add(g); arrows.push(g); });
}
// 잠만보가 막은 길인가
const blockedBy = (at, n) => { const st = S(); for (const g of Object.values(BOARD.gates || {})) if (g.key === st.snorlax && g.at === at && g.first === n) return g; return null; };
async function askBranch(pl, opts){
  showArrows(pl.node, opts); const st = S(); st.branch = true;
  st.branchAt = opts.reduce((v, n) => v.add(POS[n]), POS[pl.node].clone()).multiplyScalar(1/(opts.length+1));
  Sound.play('question');
  const box = $('choice');
  const info = n => { const e = edgeFrom(pl.node, n) || {}; const dest = BOARD.def.points[e.to] || {}; const gym = GYM[BOARD.jId[e.to]];
    let note = e.note || (dest.town ? `${dest.town}${gym ? ' 체육관' : ''} 쪽` : '');
    if (BOARD.jId[e.to] === st.activeGym) note = '빛기둥 체육관 쪽!';
    if (st.legend){ const ds = opts.map(m => pathLen(m, st.legend.node)), d = pathLen(n, st.legend.node); if (d <= 15 && d === Math.min(...ds) && ds.some(x => x !== d)) note = `전설 ${legendName(st.legend.id)} 쪽! (${d + 1}칸)`; }
    return {label:e.label || '길', note, blocked:!!blockedBy(pl.node, n)}; };
  const draw = mine => {
    $('ctrl').hidden = true; box.hidden = false;
    box.innerHTML = opts.map((n, k) => { const f = info(n); const dis = !mine || f.blocked ? ' disabled' : '';
      return `<button class="btn" data-n="${n}"${dis}><i style="--k:${k ? '#ffcb05' : '#ffffff'}"></i>${f.label}<small>${f.blocked ? '잠만보가 길을 막고 자요' : f.note}</small></button>`; }).join('') + (mine ? '' : `<p class="waitNote">${pl.name}이(가) 길을 고르는 중…</p>`);
  };
  const clean = () => { box.hidden = true; $('ctrl').hidden = false; while (arrows.length) scene.remove(arrows.pop()); st.branch = false; st.branchAt = null; };
  const v = await decide(pl.i,
    () => new Promise(res => { draw(true); box.querySelectorAll('button').forEach(b => b.onclick = () => { Sound.play('select'); res(+b.dataset.n); }); }),
    async () => { await cpuWait(700, 1500); const ok = opts.filter(n => !blockedBy(pl.node, n)); const tg = st.legend && Math.min(...ok.map(m => pathLen(m, st.legend.node))) <= 14 ? st.legend.node : st.activeGym; const toward = ok.find(n => pathLen(n, tg) === Math.min(...ok.map(m => pathLen(m, tg)))); return Math.random() < .7 ? toward : rpickLocal(ok); },
    () => { draw(false); return () => Sound.play('select'); });
  clean(); return v;
}
// a에서 b까지 걸음 수
function pathLen(a, b){ if (a === b) return 0; const d = new Map([[a, 0]]), q = [a]; while (q.length){ const i = q.shift(); for (const n of NEXT(i)) if (!d.has(n)){ d.set(n, d.get(i) + 1); if (n === b) return d.get(n); q.push(n); } } return 999; }
const rpickLocal = a => a[Math.floor(Math.random()*a.length)]; // CPU 판단용(방장만 계산)

// 확인 창. mine이 아니면 버튼을 잠그고 누가 고르는지 보여 준다
function askView(title, body, buttons, mine, who){
  return new Promise(res => {
    $('askTitle').innerHTML = title; $('askBody').innerHTML = body + (mine ? '' : `<br><small class="waitNote">${who}이(가) 고르는 중…</small>`);
    $('askBtns').innerHTML = buttons.map((b, k) => `<button class="btn${b.main ? ' main' : ''}" data-k="${k}"${b.disabled || !mine ? ' disabled' : ''}>${b.label}${b.note ? `<small>${b.note}</small>` : ''}</button>`).join('');
    $('ask').classList.add('on');
    if (mine) $('askBtns').querySelectorAll('button').forEach(el => el.onclick = () => { Sound.play('select'); $('ask').classList.remove('on'); res(+el.dataset.k); });
    else res(null);
  });
}
async function closeAskShowing(k){
  const el = $('askBtns').querySelector(`[data-k="${k}"]`); if (el){ el.classList.add('picked'); Sound.play('select'); }
  await wait(650); $('ask').classList.remove('on');
}
// 자리 주인이 고르는 확인 창
G.askSeat = (seat, title, body, buttons, cpu) => decide(seat,
  () => askView(title, body, buttons, true),
  async () => { await cpuWait(); return cpu(); },
  () => { askView(title, body, buttons, false, G.who(seat)); return k => closeAskShowing(k); });

/* ---------- 경험치와 진화 ---------- */
G.gainExp = (pl, n, why, silent) => {
  pl.exp += n;
  const a = G.actors[pl.i]; if (a && !silent) popText(`경험치 +${n}`, '#bff3ff', a.wrap.position.clone().setY(a.wrap.position.y + a.height + .9), '#1b4f7a', .6);
  while (pl.stage + G.evoQueue.filter(q => q === pl).length < 2 && pl.exp >= EXP_NEED[pl.stage + G.evoQueue.filter(q => q === pl).length]) G.evoQueue.push(pl);
  drawPlayers();
};
G.evoQueue = [];
G.flushEvolve = async () => { while (G.evoQueue.length){ await evolve(G.evoQueue.shift()); } };
// 진화: 화면이 어두워지고, 하얀 실루엣이 옛 모습과 새 모습을 점점 빠르게 오가다가 빛과 함께 변신
const WHITE = new THREE.MeshBasicMaterial({color:'#ffffff'});
function whiten(a, on){ a.model.parent.traverse(o => { if (!o.isMesh) return; if (on){ if (!o.userData.mat) o.userData.mat = o.material; o.material = WHITE; } else if (o.userData.mat){ o.material = o.userData.mat; delete o.userData.mat; } }); }
async function evolve(pl){
  const old = G.actors[pl.i], line = LINES[pl.i], from = line.stages[pl.stage], to = line.stages[pl.stage + 1];
  const gltfP = fetchMonSafe(to.f);
  const p0 = old.wrap.position.clone(), inward = p0.clone().setY(0).negate(); if (inward.length() < 2) inward.set(0,0,1); inward.normalize();
  G.camFocus = {at:p0.clone().setY(1.2), pos:p0.clone().add(inward.multiplyScalar(5.2)).add(new THREE.Vector3(0, 2.2, 0))};
  faceCam(old); old.play('idle');
  // 같은 칸에 있는 다른 포켓몬은 잠시 숨겨서 가리지 않게
  const hid = G.actors.filter(a => a !== old && a.wrap.visible && a.wrap.position.distanceTo(p0) < 2.2); hid.forEach(a => a.wrap.visible = false);
  say(`어라…? ${pl.name}의 ${from.n}의 모습이…!`);
  Sound.duck(true); $('evoShade').classList.add('on'); await wait(1100);
  const gltf = await gltfP;
  const na = new Actor(gltf, STAGE_H[pl.stage + 1], pl.c); na.file = to.f;
  na.wrap.position.copy(old.wrap.position); na.wrap.rotation.y = old.wrap.rotation.y; na.wrap.visible = false; scene.add(na.wrap);
  G.tick.push(na._tick = dt => na.update(dt));
  // 하얗게 물들기
  whiten(old, true); whiten(na, true); Sound.play('fx_psy', {vol:.6, rate:.8}); bfx.flash(p0.clone().setY(1), '#ffffff', 6, .6);
  for (let k = 0; k < 40; k++) bfx.emit({at:p0.clone().add(new THREE.Vector3((Math.random() - .5)*3, Math.random()*.4, (Math.random() - .5)*3)), v:new THREE.Vector3(0, 1.6, 0), n:1, life:1.4, c0:'#ffffff', c1:'#bfe8ff', s0:.14, s1:.04, drag:.2});
  await wait(700);
  // 옛 모습 ↔ 새 모습을 점점 빠르게
  const t0 = performance.now(), dur = 3200; let last = -1, flip = false;
  while (performance.now() - t0 < dur){
    const k = (performance.now() - t0)/dur, period = 520*(1 - k)**1.6 + 45, n = Math.floor((performance.now() - t0)/period);
    if (n !== last){ last = n; flip = !flip; old.wrap.visible = !flip; na.wrap.visible = flip; Sound.play('tick', {vol:.35, rate:.8 + k*.9}); }
    const sc = 1 + Math.sin(k*40)*.03*k; old.wrap.scale.setScalar(sc); na.wrap.scale.setScalar(sc);
    if (Math.random() < .5) bfx.spiral(p0.clone(), '#ffffff', {r:1 - k*.5, h:2.4, n:2, life:.5, s0:.18});
    await wait(16);
  }
  // 변신!
  $('flash').classList.add('on'); setTimeout(() => $('flash').classList.remove('on'), 260);
  scene.remove(old.wrap); old.wrap.visible = true; whiten(old, false); na.wrap.visible = true; whiten(na, false); na.wrap.scale.setScalar(1);
  G.tick.splice(G.tick.indexOf(na._tick), 1);
  G.actors[pl.i] = na; if (block.userData.a === old) block.userData.a = na;
  pl.stage++; pl.mon = to.n;
  $('evoShade').classList.remove('on');
  const c = p0.clone().setY(1.2);
  bfx.ring(c, '#ffe45c', {r1:4, dur:.6}); bfx.ring(c, '#ffffff', {r1:2.6, dur:.45}); bfx.emit({at:c, n:80, spread:5, life:1, c0:'#ffffff', c1:'#ffe45c', s0:.32, s1:.05}); bfx.shakeIt(.18, .4);
  sparkles(p0.clone().setY(1.2), '#ffe45c', 30); Sound.play('badge'); na.play(na.has('roar') ? 'roar' : 'glad', true);
  drawPlayers();
  await banner(`${from.n} → ${to.n}!`, pl.c, 1600);
  say(`${pl.name}: ${from.n}은(는) ${to.n}(으)로 진화했다! ${line.ability[pl.stage]} · 기술 ${line.moves[pl.stage].n}`);
  Sound.duck(false); await wait(1800);
  G.camFocus = null; hid.forEach(a => a.wrap.visible = true); await wait(400);
  const nxt = line.stages[pl.stage + 1]; if (nxt) fetchMon(nxt.f).catch(() => {});
}

/* ---------- 상점과 가방 ---------- */
const itemChip = id => ICON[id] ? `<img class="ii" src="${ICON[id]}" alt="">${ITEMS[id].n}` : `<i class="it" style="--k:${ITEMS[id].c}"></i>${ITEMS[id].n}`;
// 고르는 동안은 상태를 바꾸지 않고, 산 목록만 정해서 모두에게 보낸 뒤 똑같이 적용
function shopUI(pl){
  return new Promise(res => {
    let coins = pl.coins; const bag = [...pl.items], bought = [];
    const draw = () => {
      $('shopCoins').textContent = `${pl.name} ${pl.mon} · 코인 ${coins} · 가방 ${bag.length}/${BAG_MAX}`;
      $('shopList').innerHTML = Object.entries(ITEMS).map(([id, it]) => { const no = coins < it.p || bag.length >= BAG_MAX;
        return `<li><div><b>${itemChip(id)}</b><small>${it.d} · ${it.when}</small></div><button class="btn sm price" data-id="${id}"${no ? ' disabled' : ''}><i class="coin"></i>${it.p}${no ? `<small class="nb">&nbsp;${bag.length >= BAG_MAX ? '가방 꽉 참' : '부족'}</small>` : ''}</button></li>`; }).join('');
      $('shopList').querySelectorAll('button').forEach(b => b.onclick = () => { const it = ITEMS[b.dataset.id]; coins -= it.p; bag.push(b.dataset.id); bought.push(b.dataset.id); Sound.play('coin'); Sound.play('coins', {delay:.1, vol:.6}); draw(); });
    };
    draw(); $('shopClose').hidden = false; $('shop').classList.add('on');
    $('shopClose').onclick = () => { Sound.play('select'); $('shop').classList.remove('on'); res(bought); };
  });
}
async function shop(pl){
  Sound.play('confirm');
  say(`${pl.name} ${pl.mon}: 상점이에요! 가방에는 ${BAG_MAX}개까지 들어가요.`);
  const bought = await decide(pl.i, () => shopUI(pl),
    async () => { await cpuWait(900, 1800); const want = []; let c = pl.coins, n = pl.items.length;
      const ids = Object.keys(ITEMS).filter(id => ITEMS[id].p <= c - 4 && n < BAG_MAX); if (ids.length && Math.random() < .7){ const id = rpickLocal(ids); want.push(id); } return want; },
    () => { say(`${pl.name}이(가) 상점에서 고르는 중…`); return null; });
  const a = G.actors[pl.i];
  for (const id of bought){
    if (pl.coins < ITEMS[id].p || pl.items.length >= BAG_MAX) continue;
    G.spend(pl, ITEMS[id].p); pl.items.push(id);
    popText(ITEMS[id].n, '#ffffff', a.wrap.position.clone().setY(a.wrap.position.y + a.height + .8), ITEMS[id].c, .7); Sound.play('coin');
    drawPlayers(); await wait(500);
  }
  say(bought.length ? `${pl.name}: ${bought.map(id => ITEMS[id].n).join(', ')}을(를) 샀어요.` : `${pl.name}: 아무것도 사지 않았어요.`);
  await wait(700);
}
G.takeItem = (pl, id) => { const k = pl.items.indexOf(id); if (k >= 0){ pl.items.splice(k, 1); drawPlayers(); return true; } return false; };
let preRes = null;
function openBag(){
  const st = S(), pl = st.players[st.cur], canUse = !!preRes;
  $('bagTitle').textContent = `${pl.name} ${pl.mon}의 가방`;
  $('bagList').innerHTML = pl.items.length ? pl.items.map((id, k) => { const usable = canUse && (id === 'dice2' ? !st.dice2 : id === 'candy');
    return `<li><div><b>${itemChip(id)}</b><small>${ITEMS[id].d} · ${ITEMS[id].when}</small></div>${usable ? `<button class="btn sm main" data-id="${id}">쓰기</button>` : '<span class="later">나중에</span>'}</li>`; }).join('') : '<li class="empty">가방이 비었어요. 상점 칸에 멈춰서 사 보세요.</li>';
  $('bagList').querySelectorAll('button').forEach(b => b.onclick = () => { $('bag').classList.remove('on'); const r = preRes; preRes = null; Sound.play('confirm'); r && r({a:'use', id:b.dataset.id}); });
  $('bag').classList.add('on');
}
$('bagBtn').onclick = () => { Sound.play('select'); openBag(); };
$('bagClose').onclick = () => { Sound.play('select'); $('bag').classList.remove('on'); };
async function useItem(pl, id){
  const st = S(); if (!G.takeItem(pl, id)) return;
  const a = G.actors[pl.i]; popText(ITEMS[id].n, '#ffffff', a.wrap.position.clone().setY(a.wrap.position.y + a.height + 1.6), ITEMS[id].c, .7); Sound.play('confirm');
  if (id === 'dice2'){ st.dice2 = true; say(`${pl.name}: 더블 주사위! 블록 2개를 쳐서 합만큼 이동해요.`); block.scale.setScalar(1.15); await wait(700); }
  if (id === 'candy'){ G.gainExp(pl, 2, '사탕'); await wait(600); await G.flushEvolve(); readyBlock(); }
  drawPlayers();
}

/* ---------- 행운 룰렛 ---------- */
const LUCK = [
  {t:'코인 +10', c:'#ffcb05'}, {t:'모두에게 2개씩', c:'#7fd0ff'}, {t:'1등과 코인 바꾸기', c:'#ff7ad9'}, {t:'빛기둥 이동', c:'#fff2a0'},
  {t:'경험치 +3', c:'#9fe0ff'}, {t:'아이템 선물', c:'#b6f0a0'}, {t:'빛기둥 앞으로 순간이동', c:'#ffb36b'}, {t:'코인 -5', c:'#c9c9d6'}
];
function drawWheel(rot){
  const cv = $('wheelCv'), g = cv.getContext('2d'), S2 = cv.width, R2 = S2/2 - 8, n = LUCK.length;
  g.clearRect(0, 0, S2, S2); g.save(); g.translate(S2/2, S2/2); g.rotate(rot);
  LUCK.forEach((e, k) => { const a0 = k/n*Math.PI*2, a1 = (k+1)/n*Math.PI*2;
    g.beginPath(); g.moveTo(0,0); g.arc(0, 0, R2, a0, a1); g.closePath(); g.fillStyle = e.c; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
    g.save(); g.rotate((a0 + a1)/2); g.fillStyle = '#1b1f2e'; g.font = `${e.t.length > 8 ? 20 : 24}px Jua, sans-serif`; g.textAlign = 'right'; g.textBaseline = 'middle';
    const words = e.t.length > 8 ? [e.t.slice(0, Math.ceil(e.t.length/2)), e.t.slice(Math.ceil(e.t.length/2))] : [e.t];
    words.forEach((w, j) => g.fillText(w, R2 - 14, (j - (words.length - 1)/2)*22)); g.restore(); });
  g.restore();
  g.beginPath(); g.arc(S2/2, S2/2, 26, 0, 7); g.fillStyle = '#1b4f7a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke();
}
async function luck(pl){
  const st = S(), a = G.actors[pl.i], n = LUCK.length;
  a.play('glad', true); Sound.play('question');
  $('wheelWho').textContent = `${pl.name} ${pl.mon}`; $('wheelRes').textContent = '';
  const cv = $('wheelCv'), dpr = Math.min(devicePixelRatio, 2); cv.width = cv.height = Math.round(300*dpr);
  drawWheel(0); $('wheel').classList.add('on');
  await decide(pl.i,
    () => new Promise(r => { $('wheelGo').hidden = false; $('wheelGo').disabled = false; $('wheelGo').textContent = '돌리기!'; $('wheelGo').onclick = () => { Sound.play('select'); $('wheelGo').hidden = true; r(1); }; }),
    async () => { await cpuWait(); return 1; },
    () => { $('wheelGo').hidden = false; $('wheelGo').disabled = true; $('wheelGo').textContent = `${pl.name}이(가) 돌리는 중…`; return () => { $('wheelGo').hidden = true; }; });
  const pick = QS.get('lk') != null ? +QS.get('lk') : rint(n);
  const target = -Math.PI/2 - (pick + .5)/n*Math.PI*2 + Math.PI*2*6;
  const t0 = performance.now(), dur = 3600; let lastSeg = -1;
  await new Promise(res => { const f = now => { const k = Math.min(1, (now - t0)/dur), e = 1 - (1-k)**4, rot = target*e;
    drawWheel(rot); const seg = Math.floor((((-Math.PI/2 - rot) % (Math.PI*2)) + Math.PI*4) % (Math.PI*2) / (Math.PI*2) * n); if (seg !== lastSeg){ lastSeg = seg; Sound.play('tick', {vol:.5}); }
    if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  const ev = LUCK[pick]; $('wheelRes').textContent = ev.t; Sound.play('badge');
  await wait(1300); $('wheel').classList.remove('on');
  const head = a.wrap.position.clone().setY(a.wrap.position.y + a.height + .8);
  switch (pick){
    case 0: pl.coins += 10; coinBurst(a.wrap.position.clone().setY(1.2), 5); popText('+10', '#ffd21c', head, '#7a5200'); Sound.play('coins'); say(`${pl.name}: 코인 10개를 받았어요!`); break;
    case 1: { let got = 0; for (const q of st.players) if (q !== pl){ const t = Math.min(2, q.coins); q.coins -= t; got += t; } pl.coins += got; popText(`+${got}`, '#ffd21c', head, '#7a5200'); Sound.play('coins'); say(`${pl.name}: 모두에게서 코인을 2개씩, 총 ${got}개 받았어요!`); break; }
    case 2: { const top = [...st.players].sort((x, y) => score(y) - score(x) || y.coins - x.coins || x.i - y.i)[0];
      if (top === pl){ say(`${pl.name}: 이미 1등이라 바꿀 상대가 없어요!`); } else { const t = pl.coins; pl.coins = top.coins; top.coins = t; Sound.play('sparkle'); say(`${pl.name}과(와) 1등 ${top.name}의 코인이 바뀌었어요! (${top.coins} ↔ ${pl.coins})`); } break; }
    case 3: say('빛기둥이 다른 체육관으로 옮겨가요!'); await wait(600); await moveGym(st.activeGym); break;
    case 4: G.gainExp(pl, 3, '행운'); say(`${pl.name}: 경험치 +3!`); await wait(900); await G.flushEvolve(); break;
    case 5: { const id = rpick(Object.keys(ITEMS));
      if (pl.items.length < BAG_MAX){ pl.items.push(id); say(`${pl.name}: ${ITEMS[id].n}을(를) 선물 받았어요!`); popText(ITEMS[id].n, '#ffffff', head, ITEMS[id].c, .7); }
      else { pl.coins += 5; say(`${pl.name}: 가방이 꽉 차서 대신 코인 5개!`); } Sound.play('confirm'); break; }
    case 6: { const g = st.activeGym, dest = BOARD.prevOf[g][0]; say(`${pl.name}: 빛기둥 앞으로 순간이동!`);
      sparkles(a.wrap.position.clone().setY(.8), '#ffffff', 20); Sound.play('sparkle');
      await new Promise(r => { const t1 = performance.now(); const f = now => { const k = Math.min(1, (now - t1)/350); a.wrap.scale.setScalar(Math.max(.01, 1 - k)); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
      const prev = pl.node; pl.node = dest; settle(prev); a.wrap.position.copy(standPos(pl)); settle(dest);
      await wait(250);
      await new Promise(r => { const t1 = performance.now(); const f = now => { const k = Math.min(1, (now - t1)/350); a.wrap.scale.setScalar(Math.max(.01, k)); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
      sparkles(a.wrap.position.clone().setY(.8), '#ffe45c', 20); faceCam(a); await wait(800); break; }
    case 7: { const t = Math.min(5, pl.coins); pl.coins -= t; a.play('damage', true); popText(`-${t}`, '#ff6b7a', head, '#5a0010'); Sound.play('lose'); say(`${pl.name}: 이런, 코인 ${t}개를 잃었어요…`); break; }
  }
  drawPlayers(); await wait(1200);
}

/* ---------- 말썽단 ---------- */
async function villain(pl){
  const st = S(), a = G.actors[pl.i];
  const last = [...st.players].sort((x, y) => score(x) - score(y) || x.coins - y.coins || x.i - y.i)[0];
  st.bossNext = last.i;
  Sound.play('fail'); $('flash').classList.add('on'); setTimeout(() => $('flash').classList.remove('on'), 160);
  shards(a.wrap.position.clone().setY(1), '#33323f', 16, 4);
  await banner('말썽단 출현!', '#2b2b36', 1200);
  const la = G.actors[last.i]; la.play(la.has('roar') ? 'roar' : 'glad', true);
  say(`꼴찌 ${last.name} ${last.mon}이(가) 말썽단 두목이 됐어요! 이번 턴 미니게임은 두목 혼자 vs 나머지 셋!`);
  await wait(2200);
}

/* ---------- 교환소 ---------- */
/* ---------- 잠만보: 길을 막고 자는 기믹 ---------- */
let snorlax = null, zzz = [];
const gateSpot = key => { const g = BOARD.gates && BOARD.gates[key]; if (!g) return null; const p = POS[g.at].clone().lerp(POS[g.first], .52); p.y = Math.max(0, groundH(p.x, p.z)) + .05; return {p, g}; };
async function setupSnorlax(){
  if (!BOARD.gates || !Object.keys(BOARD.gates).length){ if (snorlax) snorlax.wrap.visible = false; return; }
  if (!snorlax){ const gl = await fetchMonSafe('snorlax'); snorlax = new Actor(gl, 2.3); G.snorlax = snorlax; scene.add(snorlax.wrap); G.tick.push(dt => snorlax.update(dt)); }
  snorlax.wrap.visible = true; putSnorlax(S() ? S().snorlax : Object.keys(BOARD.gates)[0]);
}
function putSnorlax(key){
  const s = gateSpot(key); if (!s || !snorlax) return;
  snorlax.wrap.position.copy(s.p); const d = POS[s.g.first].clone().sub(POS[s.g.at]); snorlax.wrap.rotation.y = Math.atan2(d.z, -d.x); // 길을 가로로 막고 눕는다
  snorlax.play(snorlax.has('sleeploop') ? 'sleeploop' : 'idle');
  while (zzz.length) scene.remove(zzz.pop());
  for (let k = 0; k < 3; k++){ const z = textSprite('Z', '#ffffff', '#3a5fb0', .5 + k*.12); z.userData.k = k; zzz.push(z); scene.add(z); }
}
G.tick.push((dt, time) => { if (!snorlax || !snorlax.wrap.visible) return; const p = snorlax.wrap.position; zzz.forEach(z => { const u = (time*.35 + z.userData.k/3) % 1; z.position.set(p.x + .5 + u*.8, p.y + 2.2 + u*1.6, p.z); z.material.opacity = 1 - u; }); });
/* 말판 위에 사는 포켓몬(빨간 갸라도스, 칠색조 등) */
let boardActors = [];
async function setupBoardActors(){
  for (const b of boardActors){ scene.remove(b.a.wrap); G.tick.splice(G.tick.indexOf(b.tick), 1); } boardActors = [];
  const S = BOARD.def.scale || 1;
  for (const d of BOARD.def.actors || []){
    const gl = await fetchMonSafe(d.file); const a = new Actor(gl, d.h || 2);
    if (d.red) a.model.traverse(o => { if (o.isMesh && o.material && o.material.color) o.material.color.set('#ff7a6a'); });
    const cx = d.at[0]*S, cz = d.at[1]*S; scene.add(a.wrap);
    const b = {a, d, t:0};
    b.tick = (dt, time) => {
      b.t += dt; a.update(dt);
      if (d.motion === 'circle'){ const ang = time*.45, r = (d.r || 3)*S; a.wrap.position.set(cx + Math.cos(ang)*r, (d.y || 8) + Math.sin(time*1.3)*.3, cz + Math.sin(ang)*r); a.wrap.rotation.y = -ang; if (a.now !== 'walk') a.play('walk'); }
      else if (d.motion === 'leap'){ const P = 7, u = (b.t % P)/P; const k = Math.max(0, (u - .7)/.3);
        a.wrap.position.set(cx + Math.sin(time*.3)*1.2, -1.2 + Math.sin(k*Math.PI)*3.4 + (k > 0 ? 0 : Math.sin(time*2)*.05), cz + Math.cos(time*.3)*1.2);
        a.wrap.rotation.set(k > 0 ? (k - .5)*1.6 : 0, time*.3 + Math.PI/2, 0);
        if (k > 0 && !b.sp){ b.sp = 1; bfx.emit({at:a.wrap.position.clone().setY(-.3), n:26, spread:1.8, v:new THREE.Vector3(0, 3, 0), life:.8, grav:8, c0:'#ffffff', c1:'#8fd0ff', s0:.25, s1:.08}); }
        if (k === 0) b.sp = 0; }
    };
    G.tick.push(b.tick); boardActors.push(b);
  }
}
let nightK = 0;
G.tick.push(dt => { const want = S() && S().night ? 1 : 0; if (Math.abs(want - nightK) > 1e-3){ nightK += Math.sign(want - nightK)*Math.min(Math.abs(want - nightK), dt*.6); setNight(nightK); } });
/* ---------- 전설 포켓몬 출현 이벤트 ----------
   판 중간에 낮은 확률로, 마지막 3턴에는 아직 안 나왔으면 반드시 말판 위에 나타난다.
   3라운드 동안 라운드마다 다른 칸으로 옮겨 다니고(성도의 떠도는 전설처럼), 그 칸에 멈춘 사람이 잡기에 도전한다. */
let legendA = null, legendFx = null, legendTick = null;
function legendSpot(n){ return POS[n].clone().setY(TILE_Y); }
function clearLegendModel(){ if (legendA){ scene.remove(legendA.wrap); legendA = null; } if (legendFx){ scene.remove(legendFx); legendFx = null; } }
async function drawLegend(){
  clearLegendModel(); const L = S() && S().legend; if (!L) return;
  const gl = await fetchMonSafe(L.id); legendA = new Actor(gl, 2.5*(SIZE_FIX_L[L.id] || 1)); legendA.wrap.position.copy(legendSpot(L.node)); scene.add(legendA.wrap); faceCam(legendA);
  // 칸 위 빛기둥과 고리
  const g = new THREE.Group(), col = new THREE.Color(TYPE_COLOR[(MON[L.id] || {t:['노말']}).t[0]] || '#ffd34d');
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 9, 32, 1, true), new THREE.MeshBasicMaterial({color:col, transparent:true, opacity:.22, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide})); pillar.position.y = 4.5; g.add(pillar);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.05, .08, 10, 48), new THREE.MeshBasicMaterial({color:'#ffe680'})); ring.rotation.x = -Math.PI/2; ring.position.y = .2; g.add(ring);
  g.position.copy(legendSpot(L.node)); scene.add(g); legendFx = g; g.userData.col = col;
}
const SIZE_FIX_L = {mew:.8, celebi:.8};
G.tick.push((dt, time) => { if (legendA) legendA.update(dt); if (legendFx){ legendFx.rotation.y += dt*.8; legendFx.children[1].scale.setScalar(1 + Math.sin(time*3)*.08);
  if (Math.random() < .4) bfx.emit({at:legendFx.position.clone().add(new THREE.Vector3((Math.random() - .5)*1.6, .3, (Math.random() - .5)*1.6)), v:new THREE.Vector3(0, 1.4, 0), n:1, life:1.4, c0:'#ffffff', c1:'#' + legendFx.userData.col.getHexString(), s0:.12, s1:.03, glow:true}); } });
const legendName = id => (MON[id] || {n:id}).n;
const legendCand = () => { const st = S(); return POS.map((_, i) => i).filter(i => !(BOARD.dw && i >= BOARD.dw.first) && i !== BOARD.start && !GYM[i] && i !== st.activeGym && NEXT(i).length < 2 && !(st.legend && st.legend.node === i)); };
const focusOn = p => ({at:p.clone().setY(1.2), pos:p.clone().add(new THREE.Vector3(0, 9.5, 6.5))});
async function legendDescend(n){
  const L = S().legend; await drawLegend(); const p = legendSpot(n), y0 = p.y;
  G.camFocus = focusOn(p); legendA.wrap.position.y = y0 + 12; Sound.play('fx_beam');
  await new Promise(r => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/900); legendA.wrap.position.y = y0 + 12*(1 - k)*(1 - k); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  bfx.shakeIt(.3, .5); bfx.ring(p.clone().setY(.2), '#ffe680', {face:'up', r0:.5, r1:5, dur:.6}); bfx.flash(p.clone().setY(1.5), '#ffffff', 12, .35); Sound.play('fx_boom');
  const d = legendA.play(legendA.has('roar') ? 'roar' : 'glad', true); await wait(Math.min(1800, d*1000));
}
async function legendRound(){
  const st = S(); if (!LEGENDS.length) return;
  if (st.legend){
    st.legend.left--;
    if (st.legend.left <= 0){ const p = legendSpot(st.legend.node); G.camFocus = focusOn(p); await wait(900); say(`${legendName(st.legend.id)}은(는) 바람처럼 사라졌다…`); Sound.play('fx_wind');
      if (legendA) await new Promise(r => { const t0 = performance.now(), y0 = legendA.wrap.position.y; const f = now => { const k = Math.min(1, (now - t0)/800); if (legendA){ legendA.wrap.position.y = y0 + k*k*10; legendA.wrap.scale.setScalar(1 - k*.6); } if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
      st.legend = null; clearLegendModel(); await wait(800); G.camFocus = null; return; }
    await legendMove(`${legendName(st.legend.id)}이(가) 다른 곳으로 옮겨 갔다! (${st.legend.left}라운드 남음)`); return;
  }
  const late = st.turn >= MAXT - 2, test = st.legendTest && st.turn >= 1;
  if (!(test || (late && !st.legendSeen))) return;
  await Ev.legendCut(); await spawnLegend();
}
async function spawnLegend(){
  const st = S();
  const id = st.nextLegend || rpick(EVENT_MONS.top.length ? EVENT_MONS.top : LEGENDS); st.nextLegend = null; const node = (st.legendTest && /^\d+$/.test(st.legendTest)) ? +st.legendTest : rpick(legendCand()); st.legendTest = null; st.legend = {id, node, left:3}; st.legendSeen = true;
  
  await legendDescend(node);
  await banner(`전설의 포켓몬 ${legendName(id)} 등장!`, TYPE_COLOR[(MON[id] || {t:['노말']}).t[0]] || '#d4380d', 1700);
  say(`${legendName(id)}이(가) 나타났어요! 그 칸에 딱 멈추면 잡기에 도전할 수 있어요. 3라운드 뒤에 사라지고, 라운드마다 자리를 옮겨요.`);
  await wait(2200); G.camFocus = null; await wait(500);
}
async function legendMove(msg){
  const st = S(), from = legendSpot(st.legend.node); G.camFocus = focusOn(from); await wait(900);
  if (legendA) await new Promise(r => { const t0 = performance.now(), y0 = legendA.wrap.position.y; const f = now => { const k = Math.min(1, (now - t0)/600); if (legendA) legendA.wrap.position.y = y0 + k*k*12; if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  Sound.play('fx_wind'); st.legend.node = rpick(legendCand());
  await legendDescend(st.legend.node); say(msg); await wait(1600); G.camFocus = null; await wait(400);
}
async function legendEncounter(pl){
  const st = S(), L = st.legend, a = G.actors[pl.i];
  say(`${pl.name}: 전설의 포켓몬 ${legendName(L.id)}에게 도전!`); Sound.play('appear'); await wait(1200);
  if (legendA) legendA.wrap.visible = false; if (legendFx) legendFx.visible = false;
  // 백금옥을 가졌으면 포획이 쉬워지고, 기라티나라면 오리진폼으로 나온다
  G.forceWild = {id:pl.orb && L.id === 'giratina' ? 'giratina_origin' : L.id, r:'legend', easy:!!pl.orb};
  if (pl.orb){ pl.orb = false; say(`${pl.name}: 백금옥이 빛나요! 이번 포획은 훨씬 쉬워요.`); Sound.play('sparkle'); await wait(1100); }
  const caught = await runCapture(G, pl);
  if (caught){ st.legend = null; clearLegendModel(); await banner(`${pl.name}이(가) ${legendName(L.id)}을(를) 잡았다!`, '#d4a000', 1800); }
  else { if (legendA) legendA.wrap.visible = true; if (legendFx) legendFx.visible = true; await legendMove(`${legendName(L.id)}은(는) 도망쳐서 다른 칸으로 갔다!`); }
}
Ev.setupEvents({G, S, MON, POS, BOARD, GYM, NEXT, TILE_Y, ITEMS:ITEMS_ALL, BAG_MAX, EV:EVENT_MONS, scene, cam, renderer, bfx, Sound, wait, say:(...a) => say(...a), banner:(...a) => banner(...a), rnd, rint, rpick,
  fetchMonSafe, Actor, popText, coinBurst, sparkles, textSprite, toon, faceCam, standPos, settle, drawPlayers:() => drawPlayers(), runCapture, score, spawnLegend:() => spawnLegend(), peekLegend:() => (S().nextLegend = rpick(EVENT_MONS.top.length ? EVENT_MONS.top : LEGENDS)), POOLS, addTurn:() => { MAXT++; drawPlayers(); }});
G.tick.push((dt, time) => Ev.update(dt, time));
async function flute(pl){
  const st = S(), keys = Object.keys(BOARD.gates || {}); if (!keys.length || !snorlax){ say('조용한 피리 소리만 울려 퍼졌어요.'); await wait(900); return; }
  const from = st.snorlax, to = keys[(keys.indexOf(from) + 1) % keys.length], A = gateSpot(from), B = gateSpot(to);
  const a = G.actors[pl.i]; a.play('glad', true);
  say(`${pl.name}: 포켓몬 피리를 불었어요! ♪`); Sound.play('sparkle'); sparkles(a.wrap.position.clone().setY(1.4), '#9fc4ff', 18);
  const focus = p => ({at:p.clone().setY(1.2), pos:p.clone().add(new THREE.Vector3(0, 6.5, 8))});
  await wait(900); G.camFocus = focus(A.p); await wait(1300);
  // 깨어나 기지개 → 펄쩍 뛰어 사라짐
  const t1 = snorlax.has('sleepend') ? snorlax.play('sleepend', true, 'idle') : .6; say(`잠만보가 눈을 떴어요!`); await wait(Math.min(2200, t1*1000));
  snorlax.play('roar', true, 'idle'); Sound.play('hit_heavy'); bfx.shakeIt(.12, .4); await wait(900);
  while (zzz.length) scene.remove(zzz.pop());
  await new Promise(r => { const t0 = performance.now(), y0 = snorlax.wrap.position.y; const f = now => { const k = Math.min(1, (now - t0)/700); snorlax.wrap.position.y = y0 + Math.sin(k*Math.PI/2)*9; if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  st.snorlax = to; G.camFocus = focus(B.p); await wait(1400);
  // 다른 길에 쿵 떨어져 다시 잠든다
  snorlax.wrap.position.copy(B.p).setY(B.p.y + 9); const d = POS[B.g.first].clone().sub(POS[B.g.at]); snorlax.wrap.rotation.y = Math.atan2(d.z, -d.x);
  await new Promise(r => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/520); snorlax.wrap.position.y = B.p.y + 9*(1 - k*k); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  bfx.shakeIt(.35, .6); Sound.play('fx_boom'); bfx.ring(B.p.clone().setY(.2), '#ffffff', {face:'up', r0:.6, r1:4, dur:.5}); bfx.emit({at:B.p.clone().setY(.3), n:40, spread:3, life:.9, smoke:true, c0:'#f2e6cf', c1:'#c9b48e', s0:.5, s1:1.2, a:.6});
  putSnorlax(to);
  say(`잠만보가 ${B.g.name}에 떨어져 다시 잠들었어요. 이제 ${A.g.name}은(는) 지나갈 수 있어요!`);
  await wait(2200); G.camFocus = null; await wait(400);
}
async function trade(pl){
  const st = S(), a = G.actors[pl.i]; a.play('idle');
  const partners = st.players.filter(q => q !== pl && q.dex.length);
  if (!pl.dex.length || !partners.length){ pl.coins += 2; popText('+2', '#ffd21c', a.wrap.position.clone().setY(2.3), '#7a5200'); Sound.play('coin');
    say(`교환소: ${!pl.dex.length ? '교환할 포켓몬이 아직 없어서' : '교환할 상대가 없어서'} 대신 코인 2개를 받았어요.`); await wait(1400); return; }
  const chip = d => `${MON[d.id].n} ${'★'.repeat(RARITY[d.r].stars)}`;
  const pts = d => RARITY[d.r].pts;
  const k = await G.askSeat(pl.i, '교환소', `${pl.name} ${pl.mon}: 누구에게 교환을 제안할까요?<br><small>거절당하면 제안한 사람이 상대에게 코인 3개를 줘요.</small>`, [...partners.map(q => ({label:`${q.name} ${q.mon}`, note:`도감 ${q.dex.length}마리`})), {label:'그만두기'}],
    () => Math.random() < .5 ? partners.length : Math.floor(Math.random()*partners.length));
  if (k >= partners.length){ say('교환을 그만뒀어요.'); await wait(800); return; }
  const tg = partners[k];
  const mine = await G.askSeat(pl.i, '내가 줄 포켓몬', '하나를 고르세요.', pl.dex.map(d => ({label:chip(d)})), () => pl.dex.reduce((b, d, j) => pts(d) < pts(pl.dex[b]) ? j : b, 0));
  const theirs = await G.askSeat(pl.i, `${tg.name}에게서 받을 포켓몬`, '하나를 고르세요.', tg.dex.map(d => ({label:chip(d)})), () => tg.dex.reduce((b, d, j) => pts(d) > pts(tg.dex[b]) ? j : b, 0));
  const give = pl.dex[mine], take = tg.dex[theirs];
  const ok = await G.askSeat(tg.i, `<span style="color:${tg.c}">${tg.name} ${tg.mon}</span>의 대답`, `${pl.name}이(가) <b>${chip(give)}</b>을(를) 주고<br><b>${chip(take)}</b>을(를) 달래요.<br><small>거절하면 코인 3개를 받아요.</small>`, [{label:'교환하기', main:true}, {label:'거절 (+코인 3)'}],
    () => pts(give) >= pts(take) ? 0 : 1);
  if (ok === 0){
    pl.dex[mine] = take; tg.dex[theirs] = give; Sound.play('catch'); sparkles(a.wrap.position.clone().setY(1.2), '#7fd0ff', 20);
    say(`교환 성공! ${pl.name}은(는) ${MON[take.id].n}, ${tg.name}은(는) ${MON[give.id].n}을(를) 받았어요.`);
  } else {
    const t = Math.min(3, pl.coins); pl.coins -= t; tg.coins += t; Sound.play('fail');
    say(`${tg.name}이(가) 거절했어요. ${pl.name}이(가) 코인 ${t}개를 줬어요.`);
  }
  drawPlayers(); await wait(1500);
}

/* ---------- 점액 (4P 능력) ---------- */
const slimeGeo = new THREE.CircleGeometry(.62, 24);
const slimeMesh = {};
function drawSlime(){
  for (const k of Object.keys(slimeMesh)) if (!S().slime[k]){ scene.remove(slimeMesh[k]); delete slimeMesh[k]; }
  for (const [node, amt] of Object.entries(S().slime)) if (!slimeMesh[node]){
    const m = new THREE.Mesh(slimeGeo, new THREE.MeshLambertMaterial({color:'#b07ef0', transparent:true, opacity:.78}));
    m.rotation.x = -Math.PI/2; m.position.copy(POS[node]).setY(TILE_Y + .02); m.scale.set(1, 1.15, 1); scene.add(m); slimeMesh[node] = m;
  }
}

/* ---------- 체육관 ---------- */
function weakMatches(pl, node){ const w = GYM[node].weak; return pl.dex.filter(d => MON[d.id].t.some(t => w.includes(t))); }
async function gymStop(pl){
  const node = pl.node, gym = GYM[node], match = weakMatches(pl, node), fee = Ev.feeFree() ? 0 : BATTLE.fee;
  const a = G.actors[pl.i]; a.play('idle'); faceCam(a);
  const body = `관장과 배틀해서 이기면 배지! 도전비 <b>코인 ${fee}</b><br>지금 코인 ${pl.coins}<br><small>${match.length ? `약점을 찌를 수 있는 <b>${match.slice(0, 3).map(d => MON[d.id].n).join(', ')}</b>이(가) 있어요!` : `약점 타입: ${gym.weak.join(', ')}. 이 타입 포켓몬을 잡아 두면 유리해요.`}</small>`;
  const k = await G.askSeat(pl.i, gym.leader ? `<span style="color:${gym.c}">${gym.town} 체육관</span><br><small>관장 ${gym.leader} · ${gym.type} 타입</small>` : `<span style="color:${gym.c}">${gym.type}</span> 체육관 도전`, body, [{label:'도전하기', main:true, disabled:pl.coins < fee, note:pl.coins < fee ? '코인이 모자라요' : ''}, {label:'그냥 지나가기'}],
    () => pl.coins >= fee ? 0 : 1);
  if (k !== 0 || pl.coins < fee) return;
  G.spend(pl, fee); drawPlayers();
  const win = await runGymBattle(G, pl, node);
  G.camFocus = null; faceCam(a);
  if (!win){
    a.play('damage', true); Sound.play('lose');
    say(`${pl.name}: 관장에게 졌어요… 다음에 다시 도전해요. (경험치 +1)`); G.gainExp(pl, 1, '배틀');
    await wait(1800); await G.flushEvolve(); return;
  }
  pl.badges++; drawPlayers();
  Sound.play('badge'); Sound.duck(true); setTimeout(() => Sound.duck(false), 1600);
  const head = a.wrap.position.clone().setY(TILE_Y + 2.1);
  sparkles(head, '#ffe45c', 22); popText('배지 획득!', '#ffe45c', head, '#7a5200', 1); a.play('glad', true);
  say(`${pl.name} ${pl.mon}: 관장${gym.leader ? ' ' + gym.leader : ''}을(를) 이기고 ${gym.badge || gym.type + ' 배지'}를 얻었어요! (배지 ${pl.badges}개)`);
  G.gainExp(pl, 3, '배지');
  await wait(1800);
  await moveGym(node);
  await G.flushEvolve();
}
async function moveGym(except){
  const st = S(), opts = GYM_NODES.filter(n => n !== except && n !== st.activeGym);
  const next = rpick(opts);
  G.overview = true; await wait(900); setActiveGym(null); await wait(250);
  st.activeGym = next; setActiveGym(next); Sound.play('sparkle');
  await banner(GYM[next].town ? `${GYM[next].town} 체육관으로 이동!` : `${GYM[next].type} 체육관으로 이동!`, GYM[next].c, 1300);
  G.overview = false; await wait(500);
}

/* ---------- 칸 효과 ---------- */
async function move(pl, steps){
  const a = G.actors[pl.i], st = S(), left = st.players.filter(q => q !== pl && q.node === pl.node);
  a.play('walk'); st.moving = true;
  while (steps > 0){
    const opts = NEXT(pl.node); let nx = opts[0];
    if (opts.length > 1){ a.play('idle'); say(`어느 길로 갈까요? 남은 칸 ${steps}`); st.moving = false; nx = await askBranch(pl, opts); st.moving = true; a.play('walk'); }
    if (!(await Ev.warpStep(pl, pl.node, nx))) await tween(a, POS[nx].clone().setY(TILE_Y), STEP_MS);   // 깨어진 세계 출구는 순간이동
    const prev = pl.node; pl.node = nx; steps--; pl.stats.steps++; setCounter(a, steps);
    Sound.play(steps % 2 ? 'step1' : 'step2', {vol:.45, rate:.95 + Math.random()*.1});
    if (left.length){ settle(prev); left.length = 0; }
    if (pl.i === 0 && pl.stage > 0){ const amt = pl.stage === 1 ? 2 : 4; for (const q of st.players) if (q !== pl && q.node === nx && q.coins > 0){ const t = Math.min(amt, q.coins); q.coins -= t; pl.coins += t; drawPlayers(); popText(`${q.name} -${t}`, '#ffb36b', a.wrap.position.clone().setY(2.3), '#7a2a00', .7); Sound.play('coin'); } }
    tiles[nx].bounce = 0;
    if (steps > 0){ st.moving = false; setCounter(null, 0); const hit = await Ev.onStep(pl, nx); setCounter(a, steps); if (hit){ a.play('walk'); } st.moving = true; } else await Ev.onStep(pl, nx);
    if (nx === st.activeGym && steps > 0){ st.moving = false; setCounter(null, 0); await gymStop(pl); setCounter(a, steps); a.play('walk'); st.moving = true; }
  }
  st.moving = false;
}
// 같은 칸에서 만나면 배틀 신청: 이기면 상대 코인 5와 경험치 2
const PVP_STAKE = 5;
async function meet(pl){
  const st = S(), others = st.players.filter(q => q !== pl && q.node === pl.node);
  if (!others.length || pl.node === 0) return;
  const k = await G.askSeat(pl.i, '배틀 신청!', `${others.map(q => `<b style="color:${q.c}">${q.name} ${q.mon}</b>`).join(', ')}와(과) 같은 칸이에요.<br>배틀해서 이기면 <b>상대 코인 ${PVP_STAKE}</b>와 경험치 +2!<br><small>지면 내 코인 ${PVP_STAKE}를 줘요. 잡은 포켓몬도 함께 싸워요.</small>`,
    [...others.map(q => ({label:`${q.name}에게 신청`, main:true, note:`도감 ${q.dex.length}마리 · ${q.mon}`})), {label:'그냥 지나가기'}],
    () => { const best = others.reduce((b, q) => q.stage + q.dex.length < b.stage + b.dex.length ? q : b, others[0]); return pl.stage + pl.dex.length >= best.stage + best.dex.length || Math.random() < .35 ? others.indexOf(best) : others.length; });
  if (k >= others.length) return;
  const tg = others[k];
  const w = await runPvp(G, pl, tg);
  G.camFocus = null;
  const win = w === 0 ? pl : tg, lose = w === 0 ? tg : pl, t = Math.min(PVP_STAKE, lose.coins);
  lose.coins -= t; win.coins += t;
  G.gainExp(win, 2, '배틀'); G.gainExp(lose, 1, '배틀', true);
  const wa = G.actors[win.i]; wa.play('glad', true); G.actors[lose.i].play('damage', true);
  popText(`+${t}`, '#ffd21c', wa.wrap.position.clone().setY(wa.wrap.position.y + wa.height + .9), '#7a5200'); Sound.play('coins');
  say(`${win.name} 승리! ${lose.name}에게서 코인 ${t}개를 받았어요.`); drawPlayers();
  await wait(1500); await G.flushEvolve();
}
async function land(pl){
  const st = S(), a = G.actors[pl.i], k = Ev.kindAt(pl.node, KINDS[pl.node]), head = a.wrap.position.clone().setY(TILE_Y + 1.9);   // 깨어진 세계의 뒤집힌 칸은 파랑↔빨강
  settle(pl.node); faceCam(a);
  await meet(pl);
  let dur = .8;
  const sl = st.slime[pl.node];
  if (sl && pl.i !== 3){ const owner4 = st.players[3], t = Math.min(sl, pl.coins); pl.coins -= t; owner4.coins += t; delete st.slime[pl.node]; drawSlime();
    a.play('damage', true); popText(`점액! -${t}`, '#d7b8ff', head, '#3b1a6b', .8); Sound.play('lose'); say(`${pl.name}: 미끄러운 점액에 걸려 코인 ${t}개가 ${owner4.name}에게 갔어요!`); drawPlayers(); await wait(1400); }
  if (pl.i === 3 && pl.stage > 0 && pl.node !== 0){ st.slime[pl.node] = pl.stage === 1 ? 3 : 5; drawSlime(); }
  if (await Ev.onLand(pl)){ drawPlayers(); return; }
  if (st.legend && pl.node === st.legend.node){ await legendEncounter(pl); drawPlayers(); return; }
  if (pl.node === st.activeGym){ await gymStop(pl); return; }
  { const kc = GYM[pl.node] ? GYM[pl.node].c : (KIND[k].c.startsWith('#') ? KIND[k].c : '#ffffff'), tp = POS[pl.node].clone().setY(TILE_Y + .05);
    bfx.ring(tp, kc, {face:'up', r0:.4, r1:1.9, dur:.45}); tiles[pl.node].bounce = 0;
    if (k === 'blue') bfx.emit({at:tp.clone().setY(.6), v:new THREE.Vector3(0, 2.2, 0), n:24, spread:1.4, life:.9, grav:3, c0:'#bfe3ff', c1:'#2f7ff0', s0:.22, s1:.05});
    if (k === 'red'){ bfx.emit({at:tp.clone().setY(.4), n:18, spread:1.2, life:1, smoke:true, c0:'#5a2a33', c1:'#1a0a10', s0:.4, s1:1, a:.55}); bfx.shakeIt(.12, .3); }
    if (k === 'luck') bfx.spiral(tp, '#ff8ad8', {r:.7, h:1.6, n:30}); }
  if (k === 'blue'){ const amt = 3*Ev.blueMul(pl.node); pl.coins += amt; dur = a.play('glad', true); coinBurst(a.wrap.position.clone().setY(1.2), amt); popText('+' + amt, '#ffd21c', head, '#7a5200'); Sound.play('coin'); Sound.play('coins', {delay:.15, vol:.6}); say(`${pl.name} ${pl.mon}: 파랑 칸! 코인 ${amt}개를 받았어요.${amt > 3 ? (Ev.weatherAt(pl.node) === 'sun' ? ' (쾌청 2배!)' : ' (소나기 2배!)') : ''}`); }
  else if (k === 'red'){ pl.stats.red++; const lost = Math.min(3*Ev.redMul(pl.node), pl.coins); pl.coins -= lost; dur = a.play('damage', true); popText('-' + lost, '#ff6b7a', head, '#5a0010'); Sound.play('lose'); say(`${pl.name} ${pl.mon}: 빨강 칸… 코인 ${lost}개를 잃었어요.`); }
  else if (k === 'grass'){ drawPlayers(); await runCapture(G, pl); drawPlayers(); return; }
  else if (k === 'shop'){ a.play('glad', true); await shop(pl); drawPlayers(); return; }
  else if (k === 'luck'){ await luck(pl); drawPlayers(); return; }
  else if (k === 'villain'){ await villain(pl); drawPlayers(); return; }
  else if (k === 'trade'){ await trade(pl); drawPlayers(); return; }
  else if (k === 'flute'){ await flute(pl); drawPlayers(); return; }
  else if (GYM[pl.node]){ a.play('idle'); say(`${GYM[pl.node].type} 체육관. 지금은 빛기둥이 선 체육관에서만 배지를 살 수 있어요.`); }
  else { a.play('idle'); popText(KIND[k].t, '#ffffff', head, KIND[k].c); say(`${KIND[k].name}: ${KIND[k].d}`); }
  drawPlayers();
  await wait(Math.min(2200, Math.max(900, dur*1000)));
}
// 주사위 치기 전: 굴리기 또는 아이템 쓰기
function preUI(pl){
  return new Promise(res => {
    preRes = res; $('roll').disabled = false; $('bagBtn').disabled = false; updateBagBtn();
    say(Net.online() ? `내 차례! 주사위 블록을 쳐 보세요.` : `${pl.name} ${pl.mon} 차례예요. 주사위 블록을 쳐 보세요!`);
  });
}
async function jumpHit(a){
  const y0 = a.wrap.position.y; a.play('attack', true); Sound.play('throw', {vol:.5, rate:1.4});
  await new Promise(r => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/380); a.wrap.position.y = y0 + Math.sin(k*Math.PI)*.75; if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f);
    setTimeout(() => { const p = block.position.clone(); bfx.emit({at:p, n:26, spread:4, life:.5, c0:'#fff6b0', c1:'#ffb300', s0:.28, s1:.04}); bfx.ring(p, '#ffd21c', {r1:1.8, dur:.3}); bfx.flash(p, '#fff2a0', 5, .2); block.scale.multiplyScalar(1.25); setTimeout(() => block.scale.multiplyScalar(1/1.25), 120); }, 180); });
  a.wrap.position.y = y0;
}
async function rollBlock(pl){
  const a = G.actors[pl.i]; faceCam(a);
  await jumpHit(a);
  const rollOne = () => TEST_DICE.length ? TEST_DICE.shift() : 1 + rint(10);
  blockSpin = false; let n = rollOne();
  blockMat.map = faces[n-1]; blockMat.needsUpdate = true; Sound.play('dice');
  shards(block.position.clone(), '#ffd21c');
  if (S().dice2){
    S().dice2 = false; popText(String(n), '#ffe35c', block.position.clone(), '#8a5a00', .8);
    blockSpin = true; await wait(700); await jumpHit(a); blockSpin = false;
    const m = rollOne(); blockMat.map = faces[m-1]; Sound.play('dice'); shards(block.position.clone(), '#ffd21c');
    popText(String(m), '#ffe35c', block.position.clone().add(new THREE.Vector3(0,.3,0)), '#8a5a00', .8); n += m; block.scale.setScalar(1);
  }
  block.visible = false; setCounter(a, n);
  say(`${pl.name} ${pl.mon}: ${n}칸 이동!`); await wait(650); return n;
}

/* ---------- 턴 진행 ---------- */
let loopToken = 0;
async function playerTurn(token){
  const st = S(), pl = st.players[st.cur];
  drawPlayers(); await wait(200);
  if (Net.online() && Net.isLocal(pl.i)){ try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (e) {} }
  await banner(Net.online() && Net.isLocal(pl.i) ? `내 차례! ${pl.mon}` : `${pl.name} ${pl.mon}`, pl.c);
  readyBlock();
  // 굴리기 전 고르기 (아이템은 몇 번이든)
  for (;;){
    if (token !== loopToken) return 'stop';
    const v = await decide(pl.i, () => preUI(pl),
      async () => { await cpuWait(800, 1600); if (pl.items.includes('candy')) return {a:'use', id:'candy'}; if (pl.items.includes('dice2') && !st.dice2 && Math.random() < .6) return {a:'use', id:'dice2'}; return {a:'roll'}; },
      () => { $('roll').disabled = true; $('bagBtn').disabled = true; say(`${pl.name} ${pl.mon} 차례예요.`); return null; });
    $('roll').disabled = true; $('bagBtn').disabled = true; preRes = null;
    if (v.a === 'roll') break;
    await useItem(pl, v.id);
  }
  G.overview = false; $('view').textContent = '전체 보기';
  let n = await rollBlock(pl);
  if (pl.i === 1 && pl.stage > 0){ n += pl.stage; setCounter(G.actors[pl.i], n); popText(`+${pl.stage}칸`, '#9fe0ff', G.actors[pl.i].wrap.position.clone().setY(2.6), '#0b3a6b', .7); say(`${pl.mon}의 능력! ${n}칸 이동`); await wait(600); }
  await move(pl, n); setCounter(null, 0);
  await land(pl);
  st.cur++;
  if (st.cur >= 4){
    st.cur = 0;
    drawPlayers();
    await runMinigame(G);
    await G.flushEvolve();
    st.turn++;
    if (st.turn > MAXT) return 'end';
    drawPlayers();
    await banner(`${st.turn}턴`, '#1b4f7a');
    if (BOARD.def.nightCycle && (st.turn - 1) % 3 === 0){ st.night = !st.night; G.overview = true; await wait(1400);
      await banner(st.night ? '밤이 되었어요' : '아침이 밝았어요', st.night ? '#3b4a9a' : '#f2a400', 1500);
      say(st.night ? '밤에는 풀숲에서 다른 포켓몬이 나와요!' : '낮이 되어 낮에 사는 포켓몬이 돌아왔어요.'); await wait(1600); G.overview = false; }
    await Ev.weatherRound(); await legendRound(); await Ev.roundTick(); await Ev.roundEvents();
    if (st.turn === MAXT - 2) await banner('결승 축제! 전설 확률 UP', '#d4380d', 1400);
  }
  return 'next';
}
$('roll').onclick = () => { if (!preRes) return; Sound.play('select', {vol:.5}); const r = preRes; preRes = null; $('roll').disabled = true; r({a:'roll'}); };
$('view').onclick = () => { G.overview = !G.overview; $('view').textContent = G.overview ? '내 차례 보기' : '전체 보기'; };
$('mute').onclick = () => { const m = Sound.toggleMute(); $('mute').textContent = m ? '소리 꺼짐' : '소리 켜짐'; $('mute').setAttribute('aria-pressed', m); };
$('mute').textContent = Sound.muted ? '소리 꺼짐' : '소리 켜짐';
addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && preRes && !G.inMini && document.activeElement.tagName !== 'BUTTON' && document.activeElement.tagName !== 'INPUT'){ e.preventDefault(); $('roll').click(); } });

// 진행 버튼(방장만): 다른 기기는 "방장이 넘기면…"
function hostButton(btn, waitText){
  return decide('host',
    () => new Promise(r => { btn.disabled = false; btn.dataset.label = btn.dataset.label || btn.textContent; btn.textContent = btn.dataset.label; btn.onclick = () => { Sound.play('confirm'); btn.onclick = null; r(1); }; }),
    null,
    () => { btn.dataset.label = btn.dataset.label || btn.textContent; btn.disabled = true; btn.textContent = waitText; return () => { btn.textContent = btn.dataset.label; btn.disabled = false; }; });
}
G.hostButton = hostButton;

async function finish(){
  const st = S();
  G.overview = true; Sound.music('bgm_mini', .8);
  await banner('게임 끝!', '#1b4f7a', 1300);
  await banner('비밀 보너스 상 발표!', '#c47a00', 1500);
  for (const aw of st.awards){
    const val = p => aw.k === 'coins' ? p.coins : p.stats[aw.k];
    const best = Math.max(...st.players.map(val));
    const win = best > 0 ? st.players.filter(p => val(p) === best) : [];
    win.forEach(p => p.bonus += BONUS_PTS);
    $('awName').textContent = aw.n; $('awDesc').textContent = aw.d;
    $('awWin').innerHTML = win.length ? win.map(p => `<b style="color:${p.c}">${p.name} ${p.mon}</b>`).join(', ') + `<small>${best}${aw.u} · +${BONUS_PTS}점</small>` : '<b>해당자 없음</b><small>아무도 기록이 없어요</small>';
    $('awWin').classList.remove('show'); $('award').classList.add('on'); Sound.play('question');
    $('awNext').disabled = true;
    await wait(1400); $('awWin').classList.add('show'); Sound.play(win.length ? 'badge' : 'fail');
    if (win.length) for (const p of win){ const a = G.actors[p.i]; a.play('glad', true); }
    drawPlayers();
    await hostButton($('awNext'), '방장이 넘기면 다음 상');
    $('award').classList.remove('on'); await wait(200);
  }
  G.overview = false;
  const r = [...st.players].sort((a, b) => score(b) - score(a) || b.coins - a.coins || a.i - b.i);
  // 시상대로
  $('wipe').classList.add('on'); await wait(450);
  const V = getVenue('podium'), saved = G.actors.map(a => ({p:a.wrap.position.clone(), r:a.wrap.rotation.y, parent:a.wrap.parent}));
  r.forEach((p, k) => { const a = G.actors[p.i], b = V.blocks[k]; V.sc.add(a.wrap); a.wrap.position.set(b.x, b.top, 0); a.wrap.rotation.y = 0; if (a.ring) a.ring.visible = false; a.play(k === 0 ? (a.has('roar') ? 'roar' : 'glad') : k === 3 ? 'damage' : 'glad', true); });
  const pc = V.cam, pdResize = () => { pc.aspect = innerWidth/innerHeight; pc.fov = pc.aspect < .9 ? 56 : 40; pc.updateProjectionMatrix(); }; pdResize(); addEventListener('resize', pdResize);
  let ang = 0; G.inMini = true; G.miniRender = (dt, time) => { for (const a of G.actors) a.update(dt); for (const f of V.upd) f(dt, time, V.fx); V.fx.update(dt);
    ang += dt*.12; const d = pc.aspect < .9 ? 11.5 : 9; pc.position.set(Math.sin(Math.sin(ang)*.35)*d, 3.4, Math.cos(Math.sin(ang)*.35)*d); pc.lookAt(-.6, 1.6, 0); renderer.render(V.sc, pc); };
  await wait(250); $('wipe').classList.remove('on'); Sound.play('win');
  for (let k = 0; k < 6; k++){ V.fx.emit({at:new THREE.Vector3(0, 4.5, 0), n:30, spread:4, life:1.8, grav:2, c0:['#ffcb05','#ff6a3d','#2f8cff','#22a85a'][k % 4], c1:'#ffffff', s0:.25, s1:.12}); await wait(150); }
  await banner(`우승! ${r[0].name} ${r[0].mon}`, r[0].c, 2200);
  G.podiumBack = async () => { $('wipe').classList.add('on'); await wait(450); G.actors.forEach((a, k) => { if (saved[k]){ saved[k].parent.add(a.wrap); a.wrap.position.copy(saved[k].p); a.wrap.rotation.y = saved[k].r; if (a.ring) a.ring.visible = true; } });
    removeEventListener('resize', pdResize); G.inMini = false; G.miniRender = null; await wait(250); $('wipe').classList.remove('on'); };
  $('rank').innerHTML = r.map(p => `<li><b style="color:${p.c}">${p.name} ${p.mon}</b> <span>${score(p)}점</span><small>배지 ${p.badges} · 도감 ${p.dex.length}마리(${dexPoints(p)}점) · ${LINES[p.i].stages[p.stage].n}(진화 ${EVO_PTS[p.stage]}점) · 보너스 ${p.bonus}점 · 코인 ${p.coins}</small></li>`).join('');
  $('end').classList.add('on'); drawPlayers(); Sound.play('badge');
  const seed = await decide('host',
    () => new Promise(r => { const b = $('again'); b.disabled = false; b.textContent = '다시 하기'; b.onclick = () => { Sound.play('confirm'); r(Math.floor(Math.random()*2**31)); }; }), null,
    () => { const b = $('again'); b.disabled = true; b.textContent = '방장이 고르면 다시 시작'; return null; });
  $('end').classList.remove('on');
  if (G.podiumBack){ await G.podiumBack(); G.podiumBack = null; }
  return seed;
}

/* ---------- 스냅샷: 차례 시작마다 저장(다시 들어오는 친구와 방장 새로고침용) ---------- */
G.lastSnap = null;
function takeSnap(){
  const st = S();
  const snap = {state:JSON.parse(JSON.stringify({...st, branchAt:null})), n:D.n, rng:RNG.s, turns:MAXT, t:Date.now()};
  G.lastSnap = snap;
  if (Net.mode === 'host'){
    try { localStorage.setItem('mp_host_save', JSON.stringify({code:Net.code, snap, seats:Net.seats})); } catch (e) {}
    G.onSnap && G.onSnap(snap);
  }
  return snap;
}
G.takeSnap = takeSnap;

async function syncActors(){
  const st = S();
  for (let i = 0; i < 4; i++){
    const pl = st.players[i], f = LINES[i].stages[pl.stage].f, a = G.actors[i];
    if (a && a.file === f) continue;
    const g = await fetchMonSafe(f), na = new Actor(g, STAGE_H[pl.stage], pl.c); na.file = f;
    if (a) scene.remove(a.wrap); scene.add(na.wrap); G.actors[i] = na;
  }
}
// 스냅샷부터 진행 시작(새 판도 같은 방식)
async function revealRegion(){
  const R = REGIONS[S().region || 'kanto'];
  $('regionTitle').textContent = `몬스터 파티 · ${R.name}`;
  G.overview = true; await wait(900);
  await banner(`이번 무대는 ${R.name}!`, '#ffcb05', 2200);
  G.overview = false;
}
G.begin = async snap => {
  const token = ++loopToken;
  G.state = JSON.parse(JSON.stringify(snap.state)); RNG.s = snap.rng; MAXT = snap.turns || MAXTURN; D.reset(snap.n);
  applyRegion(G.state.region || 'kanto');
  for (const [k, v] of snap.got || []) D.got.set(k, v);
  G.evoQueue = []; G.overview = false; G.camFocus = null;
  await ready;
  if (builtBoard() !== currentRegion()){ buildWorld(); G.calcZC(); }
  await setupSnorlax(); await setupBoardActors();
  for (const pl of S().players) pl.name = pl.name || seatName(pl.i);
  await syncActors(); drawSlime(); $('regionTitle').textContent = `몬스터 파티 · ${REGIONS[S().region || 'kanto'].name}`;
  placeAll(); setActiveGym(S().activeGym); drawPlayers();
  { const g = camGoal(); look.copy(g.at); cam.position.copy(g.pos); }
  $('title').classList.add('off'); setTimeout(() => $('title').style.display = 'none', 600);
  Sound.music('bgm_board');
  if (snap.n === 0 && S().turn === 1 && S().cur === 0){ await revealRegion(); await Ev.weatherRound(); if (S().legendTest) await legendRound(); if (S().evTest) await Ev.roundEvents(); }
  else { await drawLegend(); await Ev.redraw(); }
  if (QS.get('cine')){ const {playCinema} = await import('./cinema.js'); await playCinema(G, Sound, QS.get('cine'), {mon:QS.get('cmon') || 'celebi', monA:'charmander', monB:'froakie', skin:'skins/boss.png', title:{title:'미리보기', sub:'장면 확인', c1:'#ffd34d', c2:'#333'}}); }
  if (QS.get('mgnow')){ if (QS.get('mgnow') === 'tug') S().bossNext = 1; await runMinigame(G); } // 시험용
  for (;;){
    if (token !== loopToken) return;
    takeSnap();
    const r = await playerTurn(token);
    if (r === 'stop' || token !== loopToken) return;
    if (r === 'end'){
      const seed = await finish();
      if (token !== loopToken) return;
      { MAXT = S().turnsBase || MAXT; const pool = Object.keys(REGIONS); RNG.seed(seed); const rg = rpick(pool); applyRegion(rg); G.state = newState(seed, MAXT, rg); }
      if (builtBoard() !== currentRegion()){ buildWorld(); G.calcZC(); } Ev.clearAll(); await setupSnorlax(); await setupBoardActors(); await drawLegend(); drawSlime(); await syncActors(); placeAll(); setActiveGym(S().activeGym); drawPlayers();
      Sound.music('bgm_board'); say('새 판 시작!'); await revealRegion(); await Ev.weatherRound();
    }
  }
};
G.newSnap = (seed, turns, region) => { if (!REGIONS[region]){ const pool = Object.keys(REGIONS); region = pool[Math.floor(Math.random()*pool.length)]; } applyRegion(region); const st = newState(seed, turns, region); return {state:st, n:0, rng:RNG.s, turns}; };
G.seatsChanged = () => { if (S()) for (const pl of S().players){ const s = Net.seats[pl.i]; if (s && s.kind === 'human' && s.name) pl.name = s.name; } drawPlayers(); };

/* ---------- 구역 분위기 입자 ---------- */
const SHAKE = new THREE.Vector3();
const ZAMB = [{c0:'#fffbd0', c1:'#d6f5a0', rise:.18}, {c0:'#ffffff', c1:'#bfe8ff', rise:.35}, {c0:'#ffffff', c1:'#ffe0a8', rise:.1}, {c0:'#fff0a0', c1:'#ff4a12', rise:1.1}, {c0:'#e6dcff', c1:'#8f6bff', rise:.4}];
let ZC = []; G.calcZC = () => { ZC = ZONES.map((z, k) => { const v = new THREE.Vector3(); let n = 0; for (let i = 0; i < POS.length; i++) if (ZONE_OF[i] === k){ v.add(POS[i]); n++; } return n ? v.multiplyScalar(1/n) : v; }); }; G.calcZC();
let ambT = 0;
function ambience(dt){
  ambT += dt; if (ambT < .06 || !ZC.length) return; ambT = 0;
  const z = Math.floor(Math.random()*ZC.length), a = ZAMB[z], c = ZC[z];
  bfx.emit({at:new THREE.Vector3(c.x + (Math.random() - .5)*9, .3 + Math.random()*2, c.z + (Math.random() - .5)*9), v:new THREE.Vector3((Math.random() - .5)*.3, a.rise, (Math.random() - .5)*.3), n:1, life:3.2, c0:a.c0, c1:a.c1, s0:.1, s1:.04, drag:.1});
}

/* ---------- 루프 ---------- */
const clock = new THREE.Clock(); let time = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), .05); time += dt;
  if (G.cutinRender){ G.cutinRender(dt, time); return; }
  if (G.inMini && G.miniRender){ G.miniRender(dt, time); return; }
  for (const a of G.actors) a && a.update(dt);
  for (const f of G.tick) f(dt, time);
  updateWorld(dt, time); updateFx(dt); bfx.update(dt); ambience(dt);
  if (block && block.visible && block.userData.a){ const p = block.userData.a.wrap.position; block.position.set(p.x, TILE_Y + block.userData.a.height + 1.05 + Math.sin(time*3)*.08, p.z); block.rotation.y += dt*1.6;
    if (blockSpin && (blockTick += dt) > .08){ blockTick = 0; blockNum = blockNum % 10 + 1; blockMat.map = faces[blockNum-1]; } }
  if (counter && counter.userData.a){ const p = counter.userData.a.wrap.position; counter.position.set(p.x, TILE_Y + counter.userData.a.height + .9, p.z); }
  for (const a of arrows) a.position.y = a.userData.base + Math.abs(Math.sin(time*4))*.25;
  const st = S(), g = camGoal(), kk = 1 - Math.exp(-dt*(st && st.moving ? 7 : G.camFocus ? 4 : 3.2));
  scene.fog.far = THREE.MathUtils.lerp(scene.fog.far, G.overview || !st ? 260 : 110, 1 - Math.exp(-dt*3)); scene.fog.near = scene.fog.far*.5;
  look.lerp(g.at, kk); goalPos.copy(g.pos); cam.position.lerp(goalPos, kk); cam.lookAt(look);
  const sh = bfx.shakeOffset(dt, SHAKE); cam.position.add(sh);
  renderer.render(scene, cam); cam.position.sub(sh);
});

/* ---------- 불러오기 ---------- */
makeBlock();
{ const g = camGoal(); look.copy(g.at); cam.position.copy(g.pos); }
const prog = {}; const totalGuess = 690280 + 993748 + 1120900 + 780004 + 539124;
const upd = (k) => e => { prog[k] = e.loaded; const got = Object.values(prog).reduce((a, b) => a + b, 0); $('fill').style.width = Math.min(100, got/totalGuess*100) + '%'; $('loadTxt').textContent = `${(got/1048576).toFixed(1)} / ${(totalGuess/1048576).toFixed(1)} MB`; };
const ready = Promise.all([loadEnvironment(upd('env')), ...PLAYERS.map((p, i) => fetchMon(p.file, upd(p.file)).then(g => { const a = new Actor(g, HEIGHT, p.c); a.file = p.file; scene.add(a.wrap); G.actors[i] = a; }))])
.then(() => {
  try { makeIcons(); } catch (e) { console.warn(e); }
  fetchMon('machop').catch(() => {}); LINES.forEach(l => fetchMon(l.stages[1].f).catch(() => {}));
  $('loadBox').hidden = true;
}).catch(e => { $('loadTxt').textContent = '불러오지 못했어요: ' + (e && e.message || e); console.error(e); throw e; });
G.ready = ready;
setupLobby(G);
