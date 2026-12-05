// 라운드 무작위 이벤트: 준전설 질주, 환상 포켓몬, 로켓단 습격, 고양이돈 바닥, 소나기, 체육관 세일, 박사의 선물
// (전설 강림은 main.js의 legendRound). 모든 판단은 공용 난수(rnd/rpick)로 해서 온라인 기기끼리 똑같이 진행된다.
import * as THREE from 'three';
import {makeTrainer} from './mcskin.js';
import {cutIn} from './cutin.js';
import {playCinema} from './cinema.js';
import {makeRift, DW_POOL} from './distortion.js';
import {setOtherworld} from './world.js';

let H = null; // main.js가 넘겨주는 도구 모음
export function setupEvents(h){ H = h;
  // 깨어진 세계 칸의 풀숲은 고스트·드래곤 위주
  h.G.poolAt = node => (h.BOARD.dw && node >= h.BOARD.dw.first) ? DW_POOL : null;
  h.G.zoneNameAt = node => (h.BOARD.dw && node >= h.BOARD.dw.first) ? '깨어진 세계' : null; }
const ev = () => { const st = H.S(); return st.ev || (st.ev = {}); };
const nm = id => (H.MON[id] || {n:id}).n;

/* ---------- 이벤트 카드(슬롯처럼 돌다 멈춤) ---------- */
const CARDS = {
  legend:{t:'전설 강림', c:'#7a3ad8', i:'★'}, runner:{t:'준전설 질주', c:'#d4380d', i:'≫'}, myth:{t:'환상의 반짝임', c:'#e65aa8', i:'✦'},
  rocket:{t:'로켓단 습격', c:'#2a2730', i:'R'}, payday:{t:'고양이돈 바닥', c:'#e0a000', i:'¤'}, rain:{t:'소나기', c:'#2f80dd', i:'☂'},
  sale:{t:'체육관 세일', c:'#2fa860', i:'%'}, gift:{t:'박사의 선물', c:'#8a5a32', i:'♥'}, rift:{t:'깨어진 세계의 틈', c:'#5a2a8a', i:'◈'}
};
async function card(key, desc, opt = {}){
  // 1) 짧은 룰렛: 어떤 이벤트일지 돌아가다 멈춤
  const el = document.getElementById('evCard'), reel = el.querySelector('.evReel'), d = el.querySelector('.evDesc');
  d.textContent = ''; el.classList.add('on'); el.style.setProperty('--c', '#444');
  const keys = Object.keys(CARDS); let k = Math.floor(Math.random()*keys.length);
  for (let n = 0; n < 11; n++){ const c = CARDS[keys[k++ % keys.length]]; reel.innerHTML = `<i>${c.i}</i>${c.t}`; H.Sound.play('tick', {vol:.4, rate:1 + n*.05}); await H.wait(55 + n*n*1.4); }
  const c = CARDS[key]; reel.innerHTML = `<i>${c.i}</i>${c.t}`; el.style.setProperty('--c', c.c); el.classList.add('hit'); H.Sound.play('confirm');
  await H.wait(650); el.classList.remove('on', 'hit');
  // 2) 컷인
  const title = {title:c.t + '!', sub:desc, icon:c.i, tag:opt.tag || '이벤트 발생!', c1:opt.c1 || '#ffd34d', c2:opt.c2 || '#444'};
  if (opt.scene) await playCinema(H.G, H.Sound, opt.scene, {...opt, title});
  else await cutIn(H.G, {title:c.t + '!', sub:desc, icon:c.i, ...opt}, H.Sound);
}
const BEAST = {raikou:{}, entei:{style:'fire'}, articuno:{bird:true, style:'ice'}, zapdos:{bird:true}, moltres:{bird:true, style:'fire'}, suicune:{}};
// 포켓몬마다 어떤 장면을 쓰는지
const SCENE_OF = id => ({dialga:'dialga', palkia:'palkia', giratina:'giratina', uxie:'lake', mesprit:'lake', azelf:'lake', heatran:'heatran', regigigas:'regigigas', cresselia:'cresselia', darkrai:'darkrai', shaymin:'shaymin', mewtwo:'mewtwo', hooh:'hooh', groudon:'groudon', kyogre:'kyogre', rayquaza:'rayquaza', regirock:'regi', regice:'regi', registeel:'regi', latias:'lati', latios:'lati', jirachi:'jirachi', mew:'myth', celebi:'myth'})[id] || 'beast';
/* ---------- 라운드 시작: 하나를 골라 터뜨린다 ---------- */
export async function roundEvents(){
  const st = H.S(), E = ev();
  E.rain = false; E.sale = false; setRain(false);
  const test = st.evTest; st.evTest = null;
  if (test){ if (test === 'legend'){ await legendCut(); await H.spawnLegend(); } else await EVENTS[test](); return; }
  if (st.turn < 2) return;
  if (H.rnd() > .55) return;
  const opts = [];
  const add = (k, w) => { if (w > 0) opts.push([k, w]); };
  add('legend', !st.legend && H.EV.top.length && st.turn >= 3 ? 1.1 : 0);
  add('runner', !E.runner && H.EV.sub.length ? 1 : 0);
  add('myth', !E.myth && H.EV.myth.length ? .9 : 0);
  const top = leader(); add('rocket', !E.loot && top && top.coins >= 8 ? 1 : 0);
  add('payday', !E.coins || !Object.keys(E.coins).length ? 1 : 0);
  add('rain', 1); add('sale', .8); add('gift', 1);
  add('rift', H.BOARD.dw && !E.rift ? 1.2 : 0);
  let sum = opts.reduce((a, o) => a + o[1], 0), r = H.rnd()*sum, key = opts[0][0];
  for (const [k, w] of opts){ if ((r -= w) <= 0){ key = k; break; } }
  if (key === 'legend'){ await legendCut(); await H.spawnLegend(); return; }
  await EVENTS[key]();
}
export async function legendCut(){ const id = H.peekLegend(); await card('legend', `전설의 포켓몬 ${nm(id)}이(가) 하늘에서 내려와요!`, {scene:SCENE_OF(id), mon:id, ...(BEAST[id] || {}), c1:'#ffd34d', c2:'#1e0f42'}); }
const leader = () => { const st = H.S(); return [...st.players].sort((a, b) => H.score(b) - H.score(a) || b.coins - a.coins || a.i - b.i)[0]; };
const last = () => { const st = H.S(); return [...st.players].sort((a, b) => H.score(a) - H.score(b) || a.coins - b.coins || b.i - a.i)[0]; };
const freeNodes = () => { const st = H.S(), E = ev(); return H.POS.map((_, i) => i).filter(i => !isDWn(i) && !(E.rift && E.rift.nodes.includes(i)) && i !== H.BOARD.start && !H.GYM[i] && H.NEXT(i).length < 2 && !(st.legend && st.legend.node === i) && !(E.runner && E.runner.node === i) && !(E.myth && E.myth.node === i) && !(E.loot && E.loot.node === i)); };
const pickNode = () => { const st = H.S(); if (st.evNode != null){ const n = +st.evNode; st.evNode = null; return n; } const f = freeNodes(); return H.rpick(f.length ? f : H.POS.map((_, i) => i).filter(i => !isDWn(i) && !H.GYM[i] && i !== H.BOARD.start)); };
const spot = n => H.POS[n].clone().setY(H.TILE_Y);
const focus = (p, far = 1) => ({at:p.clone().setY(1.0), pos:p.clone().add(new THREE.Vector3(0, 9.5*far, 5.5*far))});
const anim = (ms, fn) => new Promise(res => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/ms); fn(k); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });

const isDWn = i => !!(H.BOARD.dw && i >= H.BOARD.dw.first);
const EVENTS = {
  // 깨어진 세계의 틈: 기라티나가 하늘을 찢고, 신오 곳곳에 틈 칸 세 개가 4라운드 동안 열린다
  async rift(){
    const E = ev(), nodes = [];
    for (let k = 0; k < 3; k++){ const c = freeNodes().filter(i => !nodes.includes(i) && nodes.every(j => H.POS[j].distanceTo(H.POS[i]) > 10)); if (c.length) nodes.push(H.rpick(c)); }
    if (new URLSearchParams(location.search).get('riftall')) nodes.splice(0, 3, ...freeNodes());   // 시험용: 모든 빈칸이 틈
    await card('rift', '기라티나가 하늘을 찢었어요! 보라색 틈 칸에 멈추면 깨어진 세계로 빨려 들어가요.', {scene:'giratina', mon:'giratina', c1:'#d8b8ff', c2:'#1a0a2a'});
    E.rift = {nodes, left:4}; drawRifts();
    for (const n of nodes.slice(0, 3)){ H.G.camFocus = focus(H.POS[n].clone()); H.Sound.play('appear'); await H.wait(900); }
    H.G.camFocus = null; H.say('틈 칸은 4라운드 동안 열려 있어요. 안에서는 칸이 뒤집혀 있어요!'); await H.wait(1400);
  },
  /* 준전설 질주: 길을 따라 달린다. 지나가기만 해도 만난다 */
  async runner(){
    const E = ev(), id = H.rpick(H.EV.sub), node = pickNode();
    await card('runner', `${nm(id)}이(가) 길을 질주해요! 지나가기만 해도 만날 수 있어요.`, {scene:SCENE_OF(id), mon:id, ...(BEAST[id] || {}), c1:'#ffb36b', c2:'#a8260d'});
    E.runner = {id, node, left:3}; await drawRunner();
    H.G.camFocus = focus(spot(node)); runnerA.wrap.position.copy(spot(node)).add(new THREE.Vector3(-8, 0, 0));
    runnerA.play('walk'); await anim(700, k => runnerA.wrap.position.copy(spot(node)).add(new THREE.Vector3(-8*(1 - k), 0, 0)));
    runnerA.play(runnerA.has('roar') ? 'roar' : 'glad', true); H.Sound.play('fx_wind'); H.bfx.shakeIt(.15, .3);
    H.say(`${nm(id)}이(가) 나타났다! 3라운드 동안 라운드마다 길을 따라 달려요.`); await H.wait(2000); H.G.camFocus = null; await H.wait(300);
  },
  /* 환상 포켓몬: 어느 칸에 숨어 반짝인다 */
  async myth(){
    const E = ev(), id = H.rpick(H.EV.myth), node = pickNode();
    await card('myth', `어딘가에서 반짝임이… ${nm(id)}의 기척이 느껴져요! 반짝이는 칸에 멈춰 보세요.`, {scene:SCENE_OF(id), mon:id, c1:'#ffd6f0', c2:'#7a2ab0'});
    E.myth = {id, node, left:4}; drawMyth();
    H.G.camFocus = focus(spot(node), 1.4); await H.wait(2200); H.G.camFocus = null; await H.wait(300);
  },
  /* 로켓단 습격: 1등 코인을 훔쳐 자루에 숨김 */
  async rocket(){
    const st = H.S(), E = ev(), top = leader(), a = H.G.actors[top.i], amt = Math.max(3, Math.round(top.coins*.3));
    await card('rocket', `로켓단이 1등 ${top.name}의 코인을 노려요!`, {scene:'rocket', skin:'skins/boss.png', c1:'#ff4040', c2:'#141218'});
    const p = a.wrap.position.clone(); H.G.camFocus = focus(p); await H.wait(800);
    const doll = await makeTrainer('skins/rocket.png', 1.7); doll.root.position.copy(p).add(new THREE.Vector3(1.3, 0, .2)); doll.root.lookAt(p.x, doll.root.position.y, p.z); H.scene.add(doll.root);
    const tick = dt => doll.update(dt); H.G.tick.push(tick);
    H.bfx.emit({at:doll.root.position.clone().setY(.6), n:30, spread:1.6, life:.8, smoke:true, c0:'#5a5560', c1:'#1a1820', s0:.4, s1:1, a:.6}); H.Sound.play('fx_ko');
    doll.play('wave', 1.2); H.say('로켓단: "그 코인, 우리가 접수한다!"'); await H.wait(1300);
    doll.play('throw'); a.play('damage', true); const t = Math.min(amt, top.coins); top.coins -= t; H.coinBurst(p.clone().setY(1.2), 5); H.popText(`-${t}`, '#ff6b7a', p.clone().setY(2.4), '#5a0010'); H.Sound.play('lose'); H.drawPlayers();
    await H.wait(1100);
    const node = pickNode(); E.loot = {node, coins:t};
    await anim(500, k => { doll.root.position.y = p.y + k*k*8; }); H.scene.remove(doll.root); H.G.tick.splice(H.G.tick.indexOf(tick), 1);
    drawLoot(); H.G.camFocus = focus(spot(node)); await H.wait(600); H.Sound.play('fx_boom'); H.bfx.shakeIt(.12, .3);
    H.say(`코인 ${t}개가 든 로켓단 자루가 여기 떨어졌어요! 이 칸에 멈추면 몽땅 가져요.`); await H.wait(2200); H.G.camFocus = null; await H.wait(300);
  },
  /* 고양이돈 바닥: 나옹이 여러 칸에 코인을 뿌림 → 지나가며 줍기 */
  async payday(){
    const E = ev(); E.coins = {};
    await card('payday', '나옹이 고양이돈 바닥을 썼어요! 길에 떨어진 코인은 지나가기만 해도 주워요.', {scene:'payday', c1:'#ffe680', c2:'#b87800'});
    const gl = await H.fetchMonSafe('meowth'), m = new H.Actor(gl, 1.1); H.scene.add(m.wrap); const tick = dt => m.update(dt); H.G.tick.push(tick);
    // 이어진 길을 따라 8칸 정도 뿌린다
    let n = H.rpick(freeNodes()); const path = [n]; for (let k = 0; k < 12; k++){ n = H.rpick(H.NEXT(n)); path.push(n); }
    H.G.camFocus = focus(spot(path[4]), 1.7); m.wrap.position.copy(spot(path[0])); m.play('walk'); await H.wait(700);
    for (let k = 1; k < path.length; k++){
      const a0 = spot(path[k - 1]), b0 = spot(path[k]); m.faceTo(b0);
      await anim(230, t => m.wrap.position.copy(a0).lerp(b0, t).setY(H.TILE_Y + Math.sin(t*Math.PI)*.5));
      if (k % 1 === 0 && !H.GYM[path[k]] && path[k] !== H.BOARD.start){ E.coins[path[k]] = (E.coins[path[k]] || 0) + 2; H.coinBurst(b0.clone().setY(.6), 2); H.Sound.play('coin', {vol:.5, rate:1 + k*.03}); }
      if (k === 6) H.G.camFocus = focus(spot(path[9]), 1.7);
    }
    drawCoins(); m.play('glad', true); await H.wait(1000);
    await anim(400, t => m.wrap.scale.setScalar(Math.max(.01, 1 - t))); H.scene.remove(m.wrap); H.G.tick.splice(H.G.tick.indexOf(tick), 1);
    H.G.camFocus = null; await H.wait(300);
  },
  /* 소나기: 이번 라운드 파랑 칸 2배, 물 포켓몬이 잘 나옴 */
  async rain(){
    ev().rain = true; setRain(true); H.G.overview = true; await H.wait(600);
    await card('rain', '이번 라운드는 소나기! 파랑 칸 코인 2배, 풀숲에서 물 타입 포켓몬이 잘 나와요.', {scene:'rain', mon:H.POOLS[1].common[0], c1:'#9fd0ff', c2:'#1a2f5a'});
    H.G.overview = false; await H.wait(300);
  },
  /* 체육관 세일: 이번 라운드 도전비 무료 */
  async sale(){
    ev().sale = true; const g = H.S().activeGym; H.G.camFocus = focus(spot(g), 1.3); await H.wait(600);
    H.bfx.emit({at:spot(g).setY(2), n:60, spread:3, v:new THREE.Vector3(0, 3, 0), life:1.5, grav:3, c0:'#ffffff', c1:'#2fa860', s0:.25, s1:.05, glow:true}); H.Sound.play('sparkle');
    await card('sale', `이번 라운드 동안 ${H.GYM[g].town || ''} 체육관 도전비가 무료예요!`, {scene:'sale', skin:H.GYM[g].skin ? `skins/${H.GYM[g].skin}.png` : 'skins/oak.png', color:H.GYM[g].c, c1:'#7fe0a0', c2:'#17643a', tag:`관장 ${H.GYM[g].leader || ''}의 선언`});
    H.G.camFocus = null; await H.wait(300);
  },
  /* 박사의 선물: 꼴찌에게 선물 상자 */
  async gift(){
    const pl = last(), a = H.G.actors[pl.i], p = a.wrap.position.clone();
    await card('gift', `박사님이 꼴찌 ${pl.name}에게 선물을 보냈어요!`, {scene:'gift', c1:'#ffd0a0', c2:'#a0522d'});
    H.G.camFocus = focus(p); await H.wait(700);
    const box = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .6), H.toon('#e2463c')), lid = new THREE.Mesh(new THREE.BoxGeometry(.66, .14, .66), H.toon('#e2463c'));
    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(.62, .52, .12), H.toon('#ffd34d')), rib2 = rib1.clone(); rib2.rotation.y = Math.PI/2; lid.position.y = .32; box.add(body, lid, rib1, rib2); H.scene.add(box);
    await anim(800, k => { box.position.copy(p).add(new THREE.Vector3(.9, 6*(1 - k)*(1 - k) + .25, 0)); box.rotation.y = k*6; });
    H.Sound.play('balldrop'); await H.wait(400);
    await anim(350, k => { lid.position.y = .32 + k*.8; lid.rotation.z = k*1.2; });
    H.bfx.emit({at:box.position.clone().setY(.8), n:50, spread:2, v:new THREE.Vector3(0, 3.5, 0), life:1.2, grav:6, c0:'#ffe680', c1:'#ff6ad5', s0:.2, s1:.05, glow:true}); H.Sound.play('confirm');
    const pickId = H.rpick(['candy', 'hyperball', 'superball', 'dice2']);
    let msg;
    if (pl.items.length < H.BAG_MAX){ pl.items.push(pickId); msg = `${pl.name}: ${H.ITEMS[pickId].n}을(를) 받았어요!`; H.popText(H.ITEMS[pickId].n, '#ffffff', p.clone().setY(2.4), H.ITEMS[pickId].c, .7); }
    else { pl.coins += 8; msg = `${pl.name}: 가방이 꽉 차서 대신 코인 8개!`; H.coinBurst(p.clone().setY(1.2), 4); }
    a.play('glad', true); H.say(msg); H.drawPlayers(); await H.wait(1800);
    H.scene.remove(box); H.G.camFocus = null; await H.wait(300);
  }
};

/* ---------- 라운드마다: 질주하는 준전설 이동, 기한 지나면 사라짐 ---------- */
export async function roundTick(){
  const E = ev();
  if (E.runner){
    E.runner.left--;
    if (E.runner.left <= 0){ H.say(`${nm(E.runner.id)}은(는) 먼 곳으로 달려가 버렸다…`); await H.wait(1200); E.runner = null; clearRunner(); }
    else await runRunner(6 + H.rint(4), `${nm(E.runner.id)}이(가) 길을 따라 달려요! (${E.runner.left}라운드 남음)`);
  }
  if (E.rift){ E.rift.left--; if (E.rift.left <= 0){ H.say('틈이 닫혔어요. 깨어진 세계로 가는 길이 사라졌어요.'); E.rift = null; drawRifts(); await H.wait(1200); } }
  if (E.myth){ E.myth.left--; if (E.myth.left <= 0){ H.say(`반짝임이 사라졌다… ${nm(E.myth.id)}은(는) 떠나 버렸다.`); E.myth = null; drawMyth(); await H.wait(1200); } }
}
async function runRunner(steps, msg){
  const E = ev(); if (!E.runner || !runnerA) return;
  H.G.camFocus = focus(spot(E.runner.node), 1.3); await H.wait(700); runnerA.play('walk');
  for (let k = 0; k < steps; k++){
    const n = H.rpick(H.NEXT(E.runner.node)), a0 = spot(E.runner.node), b0 = spot(n); runnerA.faceTo(b0);
    await anim(170, t => runnerA.wrap.position.copy(a0).lerp(b0, t));
    H.bfx.emit({at:b0.clone().setY(.3), n:4, spread:.8, life:.5, smoke:true, c0:'#f2e6cf', c1:'#c9b48e', s0:.3, s1:.6, a:.5});
    E.runner.node = n; H.G.camFocus = focus(b0, 1.3);
  }
  runnerA.play('idle'); H.say(msg); await H.wait(1300); H.G.camFocus = null; await H.wait(300);
}

/* ---------- 이동 중(한 칸 지날 때마다) ---------- */
export async function onStep(pl, node){
  const E = ev(), a = H.G.actors[pl.i];
  if (E.coins && E.coins[node]){ const c = E.coins[node]; delete E.coins[node]; pl.coins += c; drawCoins(); H.coinBurst(a.wrap.position.clone().setY(1), 2); H.popText(`+${c}`, '#ffd21c', a.wrap.position.clone().setY(2.3), '#7a5200', .7); H.Sound.play('coin'); H.drawPlayers(); }
  if (E.runner && E.runner.node === node){
    const r = E.runner; H.say(`${pl.name}: 달리는 ${nm(r.id)}과(와) 마주쳤다!`); H.Sound.play('appear'); a.play('idle'); await H.wait(1100);
    runnerA && (runnerA.wrap.visible = false);
    H.G.forceWild = {id:r.id, r:'legend'}; const caught = await H.runCapture(H.G, pl);
    if (caught){ E.runner = null; clearRunner(); await H.banner(`${pl.name}이(가) ${nm(r.id)}을(를) 잡았다!`, '#d4380d', 1700); }
    else { runnerA && (runnerA.wrap.visible = true); await runRunner(8, `${nm(r.id)}은(는) 바람처럼 달아났다!`); }
    H.drawPlayers(); return true;
  }
  return false;
}

/* ---------- 멈춘 칸 ---------- */
export async function onLand(pl){
  const st = H.S(), E = ev(), a = H.G.actors[pl.i], p = a.wrap.position.clone();
  if (E.rift && E.rift.nodes.includes(pl.node)){ await enterDW(pl); return true; }
  const D = H.BOARD.dw;
  if (D && pl.node === D.orb){
    await playCinema(H.G, H.Sound, 'orb', {mon:a.file, title:{title:'백금옥!', sub:`${pl.name}이(가) 백금옥을 얻었어요. 다음 전설 포켓몬 포획이 쉬워져요(기라티나는 오리진폼으로!)`, tag:'깨어진 세계', icon:'◈', c1:'#ffe680', c2:'#2a1a40'}});
    pl.orb = true; pl.coins += 3; a.play('glad', true); H.sparkles(p.clone().setY(1.4), '#ffe680', 24); H.popText('백금옥!', '#ffe680', p.clone().setY(2.5), '#5a3a00');
    H.say(`${pl.name}: 백금옥과 코인 3개를 얻었어요!`); H.drawPlayers(); await H.wait(1600); return true;
  }
  if (D && D.flip.has(pl.node)){ H.popText('뒤집힌 칸!', '#d8b8ff', p.clone().setY(2.9), '#2a0a4a', .8); H.Sound.play('question'); await H.wait(700); }
  if (E.loot && E.loot.node === pl.node){
    const c = E.loot.coins; E.loot = null; drawLoot();
    await playCinema(H.G, H.Sound, 'loot', {mon:a.file, title:{title:'되찾았다!', sub:`${pl.name}이(가) 로켓단 자루에서 코인 ${c}개를 되찾았어요`, tag:'로켓단 자루 발견', icon:'R', c1:'#ffd34d', c2:'#8a1a1a'}});
    pl.coins += c; a.play('glad', true);
    H.coinBurst(p.clone().setY(1.2), 8); H.popText(`+${c}`, '#ffd21c', p.clone().setY(2.5), '#7a5200'); H.Sound.play('coins');
    H.say(`${pl.name}: 로켓단 자루를 찾았다! 코인 ${c}개 획득!`); H.drawPlayers(); await H.wait(1800); return true;
  }
  if (E.myth && E.myth.node === pl.node){
    const m = E.myth; E.myth = null; drawMyth();
    const gl = await H.fetchMonSafe(m.id), A = new H.Actor(gl, 1.3); A.wrap.position.copy(p).add(new THREE.Vector3(1.2, 1.2, 0)); H.scene.add(A.wrap); const tick = dt => A.update(dt); H.G.tick.push(tick);
    H.G.camFocus = focus(p); H.bfx.flash(A.wrap.position.clone(), '#ffffff', 10, .4); H.sparkles(A.wrap.position.clone(), '#ffd6f0', 24); H.Sound.play('sparkle');
    A.play('glad', true); await H.wait(1400);
    const tg0 = leader() === pl ? last() : leader();
    if (m.id === 'darkrai' || m.id === 'shaymin'){
      const dk = m.id === 'darkrai', others = H.S().players.filter(q => q !== pl);
      await playCinema(H.G, H.Sound, dk ? 'nightmare' : 'flowers', {monA:a.file, title:dk ? {title:'악몽!', sub:`${nm(m.id)}이(가) 다른 트레이너들에게 악몽을 꾸게 해요. 모두 코인 2개를 떨어뜨려요!`, tag:`${pl.name}이(가) ${nm(m.id)}을(를) 만났다!`, icon:'☾', c1:'#c8b8ff', c2:'#0a0614'}
        : {title:'감사의 꽃!', sub:`${nm(m.id)}이(가) 꽃을 피워요. 모두 코인 2개, ${pl.name}은(는) 6개!`, tag:`${pl.name}이(가) ${nm(m.id)}을(를) 만났다!`, icon:'✿', c1:'#ffd6ec', c2:'#2f8a3a'}});
      let got = 0;
      if (dk){ for (const q of others){ const t = Math.min(2, q.coins); q.coins -= t; got += t; H.popText(`-${t}`, '#c8b8ff', H.G.actors[q.i].wrap.position.clone().setY(2.4), '#1a0a2a', .7); } pl.coins += got; H.say(`${pl.name}: 다크라이의 악몽! 다른 트레이너들이 떨어뜨린 코인 ${got}개를 주웠어요.`); H.Sound.play('lose'); }
      else { for (const q of others){ q.coins += 2; H.popText('+2', '#ffd21c', H.G.actors[q.i].wrap.position.clone().setY(2.4), '#7a5200', .7); } pl.coins += 6; H.coinBurst(p.clone().setY(1.2), 6); H.say(`${pl.name}: 쉐이미가 꽃을 피웠어요! 모두 코인 2개, ${pl.name}은(는) 6개!`); H.Sound.play('coins'); }
      a.play('glad', true); H.scene.remove(A.wrap); H.G.tick.splice(H.G.tick.indexOf(tick), 1); H.G.camFocus = null; H.drawPlayers(); await H.wait(2000); return true;
    }
    if (m.id === 'jirachi'){
      await playCinema(H.G, H.Sound, 'wish', {monA:a.file, title:{title:'소원!', sub:`${nm(m.id)}이(가) ${pl.name}의 소원을 들어줘요. 빛기둥 체육관 바로 앞으로!`, tag:`${pl.name}이(가) ${nm(m.id)}을(를) 만났다!`, icon:'★', c1:'#ffe680', c2:'#1a2a6a'}});
      const g = st.activeGym, dest = H.BOARD.prevOf[g][0], n1 = pl.node; pl.node = dest; H.settle(n1); a.wrap.position.copy(H.standPos(pl)); H.settle(dest); pl.coins += 5;
      H.sparkles(a.wrap.position.clone().setY(.8), '#ffe680', 24); H.Sound.play('sparkle'); H.say(`${pl.name}: 지라치의 소원으로 빛기둥 체육관 앞까지 날아왔어요! 코인 5개도 선물!`); H.scene.remove(A.wrap); H.G.tick.splice(H.G.tick.indexOf(tick), 1); H.G.camFocus = null; H.drawPlayers(); await H.wait(2000); return true;
    }
    await playCinema(H.G, H.Sound, m.id === 'celebi' ? 'timetravel' : 'prank', {monA:a.file, monB:H.G.actors[tg0.i].file, title:{title:m.id === 'celebi' ? '시간 여행!' : '변신 장난!', sub:m.id === 'celebi' ? `${nm(m.id)}이(가) 시간을 되감아 게임이 1라운드 늘어나요` : `${nm(m.id)}의 장난으로 ${pl.name}과(와) ${tg0.name}의 자리가 바뀌어요`, tag:`${pl.name}이(가) ${nm(m.id)}을(를) 만났다!`, icon:'✦', c1:m.id === 'celebi' ? '#b8ffb0' : '#ffd6f0', c2:m.id === 'celebi' ? '#1f6a3a' : '#7a2ab0'}});
    if (m.id === 'celebi'){
      H.S().turns = (H.S().turns || 0) + 1; H.addTurn();
      H.say(`세레비의 시간 여행! 게임이 1라운드 늘어났어요. ${pl.name}에게는 이상한사탕 선물!`);
      if (pl.items.length < H.BAG_MAX) pl.items.push('candy'); else pl.coins += 8;
      H.bfx.ring(p.clone().setY(1), '#9fff9f', {r1:6, dur:.9}); await H.wait(2200);
    } else {
      // 뮤의 변신 장난: 나와 1등(내가 1등이면 꼴찌)의 자리가 바뀐다
      const tg = leader() === pl ? last() : leader();
      H.say(`뮤의 변신 장난! ${pl.name}과(와) ${tg.name}의 자리가 바뀌어요!`); await H.wait(900);
      const ta = H.G.actors[tg.i];
      await anim(350, k => { a.wrap.scale.setScalar(Math.max(.01, 1 - k)); ta.wrap.scale.setScalar(Math.max(.01, 1 - k)); });
      const n1 = pl.node, n2 = tg.node; pl.node = n2; tg.node = n1; H.settle(n1); H.settle(n2); a.wrap.position.copy(H.standPos(pl)); ta.wrap.position.copy(H.standPos(tg));
      await anim(350, k => { a.wrap.scale.setScalar(Math.max(.01, k)); ta.wrap.scale.setScalar(Math.max(.01, k)); });
      H.sparkles(a.wrap.position.clone().setY(.8), '#ffd6f0', 16); H.sparkles(ta.wrap.position.clone().setY(.8), '#ffd6f0', 16); H.Sound.play('sparkle');
      pl.coins += 5; H.say(`뮤가 웃으며 사라졌다. ${pl.name}에게 코인 5개!`); await H.wait(1800);
    }
    await anim(500, k => { A.wrap.position.y += .05; A.wrap.scale.setScalar(Math.max(.01, 1 - k)); }); H.scene.remove(A.wrap); H.G.tick.splice(H.G.tick.indexOf(tick), 1);
    H.G.camFocus = null; H.drawPlayers(); return true;
  }
  return false;
}
export const legendPick = () => null;
/* ---------- 호연: 쾌청(그란돈) / 호우(가이오가) 구역 ---------- */
let wxG = null;
export async function weatherRound(){
  const st = H.S(); if (!H.BOARD.def.weather) return;
  const type = st.wx ? (st.wx.type === 'sun' ? 'rain' : 'sun') : (H.rnd() < .5 ? 'sun' : 'rain');
  const towns = Object.values(H.BOARD.jId), c = H.rpick(towns), R = 9;
  const nodes = H.POS.map((p, i) => i).filter(i => H.POS[i].distanceTo(H.POS[c]) < R);
  st.wx = {type, c, nodes};
  drawWeather();
  const p = H.POS[c].clone(); H.G.camFocus = {at:p.clone().setY(1), pos:p.clone().add(new THREE.Vector3(0, 19, 12))}; await H.wait(900);
  H.Sound.play(type === 'sun' ? 'fx_fire' : 'fx_water');
  await H.banner(type === 'sun' ? '쾌청! 그란돈의 햇살' : '호우! 가이오가의 비', type === 'sun' ? '#e8661a' : '#2f6fd6', 1500);
  H.say(type === 'sun' ? '밝게 빛나는 구역: 파랑 칸 코인 2배, 풀숲에서 불꽃·땅 포켓몬이 잘 나와요.' : '비가 쏟아지는 구역: 빨강 칸이 2배로 아파요. 풀숲에서 물 포켓몬이 잘 나와요.');
  await H.wait(1700); H.G.camFocus = null; await H.wait(300);
}
const wxIn = node => { const st = H.S(); return st && st.wx && st.wx.nodes.includes(node) ? st.wx.type : null; };
export const weatherAt = node => H ? wxIn(node) : null;
function drawWeather(){
  if (wxG){ H.scene.remove(wxG); wxG = null; } const st = H.S(); if (!st || !st.wx) return;
  const sun = st.wx.type === 'sun', p = H.POS[st.wx.c], R = 9;
  wxG = new THREE.Group(); wxG.position.set(p.x, 0, p.z); H.scene.add(wxG);
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64); gr.addColorStop(0, sun ? 'rgba(255,200,90,.45)' : 'rgba(70,120,220,.45)'); gr.addColorStop(.8, sun ? 'rgba(255,160,60,.25)' : 'rgba(50,90,200,.25)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R + 1, 48), new THREE.MeshBasicMaterial({map:tex, transparent:true, depthWrite:false, blending:sun ? THREE.AdditiveBlending : THREE.NormalBlending})); disc.rotation.x = -Math.PI/2; disc.position.y = .25; wxG.add(disc);
  if (sun){ for (let k = 0; k < 5; k++){ const ray = new THREE.Mesh(new THREE.CylinderGeometry(.6, 2.2, 18, 16, 1, true), new THREE.MeshBasicMaterial({color:'#fff0b0', transparent:true, opacity:.12, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide})); ray.position.set((Math.random() - .5)*R, 9, (Math.random() - .5)*R); ray.rotation.z = .25; wxG.add(ray); } }
  else { for (let k = 0; k < 11; k++){ const cl = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), H.toon('#6c7690', {transparent:true, opacity:.85, depthWrite:false})); const a = k/11*Math.PI*2 + Math.random()*.4, r = R*(.35 + Math.random()*.45); cl.position.set(Math.cos(a)*r, 10.5 + Math.random()*1.2, Math.sin(a)*r); cl.scale.set(1.6 + Math.random()*.9, .8 + Math.random()*.4, 1.4 + Math.random()*.8); cl.userData.cloud = true; wxG.add(cl); } }
  wxG.userData = {sun, R};
}
export const feeFree = () => !!(H && H.S() && ev().sale);
export const blueMul = node => (H && H.S() && (ev().rain || wxIn(node) === 'sun')) ? 2 : 1;
export const redMul = node => (H && H.S() && wxIn(node) === 'rain') ? 2 : 1;
export const isRain = () => !!(H && H.S() && ev().rain);

/* ---------- 말판 위 표시물 ---------- */
let runnerA = null, runnerTick = null, mythFx = null, lootG = null, coinG = null;
function clearRunner(){ if (runnerA){ H.scene.remove(runnerA.wrap); runnerA = null; } }
async function drawRunner(){ clearRunner(); const E = ev(); if (!E.runner) return; const gl = await H.fetchMonSafe(E.runner.id); runnerA = new H.Actor(gl, 2.1); runnerA.wrap.position.copy(spot(E.runner.node)); H.scene.add(runnerA.wrap); H.faceCam(runnerA); }
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.3, 'rgba(255,160,220,.7)'); gr.addColorStop(1, 'rgba(255,120,200,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
function drawMyth(){ if (mythFx){ H.scene.remove(mythFx); mythFx = null; } const E = ev(); if (!E.myth) return; mythFx = new THREE.Group(); mythFx.position.copy(spot(E.myth.node)); mythFx.userData.t = 0;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex, transparent:true, blending:THREE.AdditiveBlending, depthWrite:false})); glow.scale.setScalar(1.8); glow.position.y = 1.1; mythFx.add(glow);
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(.28, 0), new THREE.MeshBasicMaterial({color:'#ffd6f0'})); star.position.y = 1.1; mythFx.add(star); mythFx.userData.star = star; mythFx.userData.glow = glow;
  H.scene.add(mythFx); }
function drawLoot(){
  if (lootG){ H.scene.remove(lootG); lootG = null; } const E = ev(); if (!E.loot) return;
  const g = new THREE.Group(), sack = new THREE.Mesh(new THREE.SphereGeometry(.42, 16, 12), H.toon('#8a6a4a')); sack.scale.set(1, 1.1, 1); sack.position.y = .45; sack.castShadow = true; g.add(sack);
  const tie = new THREE.Mesh(new THREE.CylinderGeometry(.1, .18, .22, 12), H.toon('#6a4a2a')); tie.position.y = .92; g.add(tie);
  const R = H.textSprite('R', '#ff4040', '#1a1a1a', .55); R.position.set(0, .5, .45); g.add(R);
  g.position.copy(spot(E.loot.node)); H.scene.add(g); lootG = g;
}
const coinGeo = new THREE.CylinderGeometry(.22, .22, .06, 20), coinMat = new THREE.MeshToonMaterial({color:'#ffd21c', emissive:'#7a5200', emissiveIntensity:.35});
function drawCoins(){
  if (coinG){ H.scene.remove(coinG); coinG = null; } const E = ev(); if (!E.coins) return;
  coinG = new THREE.Group(); for (const [n, c] of Object.entries(E.coins)){ const g = new THREE.Group(); for (let k = 0; k < c; k++){ const m = new THREE.Mesh(coinGeo, coinMat); m.position.y = .3 + k*.07; m.rotation.z = k*.2; g.add(m); } g.position.copy(spot(+n)); g.userData.base = g.position.y; coinG.add(g); }
  H.scene.add(coinG);
}
export async function redraw(){ drawWeather(); setRain(isRain()); drawMyth(); drawLoot(); drawCoins(); drawRifts(); await drawRunner(); }
export function clearAll(){ if (wxG){ H.scene.remove(wxG); wxG = null; } if (riftG){ H.scene.remove(riftG); riftG = null; } clearRunner(); for (const o of [mythFx, lootG, coinG]) if (o) H.scene.remove(o); mythFx = lootG = coinG = null; setRain(false); }

/* ---------- 깨어진 세계 ---------- */
export const kindAt = (node, k) => (H && H.BOARD.dw && H.BOARD.dw.flip.has(node)) ? (k === 'blue' ? 'red' : k === 'red' ? 'blue' : k) : k;
let riftG = null;
function drawRifts(){ if (riftG){ H.scene.remove(riftG); riftG = null; } const E = ev(); if (!E.rift) return; riftG = new THREE.Group();
  for (const n of E.rift.nodes){ const p = H.POS[n], r = makeRift(THREE, .9); r.position.set(p.x, 1.35, p.z); r.userData.face = true; riftG.add(r);
    const ring = new THREE.Mesh(new THREE.RingGeometry(.75, .95, 32), new THREE.MeshBasicMaterial({color:'#b06aff', transparent:true, opacity:.8, blending:THREE.AdditiveBlending, depthWrite:false})); ring.rotation.x = -Math.PI/2; ring.position.set(p.x, H.TILE_Y + .03, p.z); riftG.add(ring); }
  H.scene.add(riftG); }
// 틈 칸에 멈춤: 빨려 들어가 깨어진 세계 첫 칸으로
async function enterDW(pl){
  const D = H.BOARD.dw, a = H.G.actors[pl.i], p0 = a.wrap.position.clone(), from = pl.node;
  H.say(`${pl.name}: 틈이 끌어당겨요…!`); H.Sound.play('fx_wind'); H.G.camFocus = focus(p0);
  await spinAway(a, p0.clone().setY(1.35));
  await playCinema(H.G, H.Sound, 'warp', {mon:a.file, title:{title:'깨어진 세계', sub:'위아래가 뒤집힌 세계예요. 칸 효과도 반대로 일어나요!', tag:`${pl.name}이(가) 빨려 들어갔다`, icon:'◈', c1:'#d8b8ff', c2:'#1a0a2a'}});
  pl.node = D.entry; H.settle(from); a.wrap.scale.setScalar(1); a.wrap.rotation.set(0, 0, 0); a.wrap.position.copy(H.standPos(pl)); H.settle(D.entry);
  H.G.camFocus = null; a.play('glad', true); H.bfx.flash(a.wrap.position.clone().setY(1), '#c9a8ff', 8, .4); H.Sound.play('sparkle');
  H.say(`${pl.name}: 깨어진 세계에 떨어졌어요! 끝까지 가면 세 갈래 틈 중 하나로 나갈 수 있어요.`); H.drawPlayers(); await H.wait(1800);
}
async function spinAway(a, c){
  await new Promise(r => { const t0 = performance.now(), p = a.wrap.position.clone(); const f = now => { const k = Math.min(1, (now - t0)/900), e = k*k;
    a.wrap.position.lerpVectors(p, c, e); a.wrap.rotation.y += .35 + k*.6; a.wrap.scale.setScalar(Math.max(.02, 1 - e)); if (Math.random() < .7) H.bfx.emit({at:c.clone(), n:2, spread:.9, life:.5, c0:'#ffffff', c1:'#b06aff', s0:.12, s1:.02, glow:true}); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
}
// 깨어진 세계의 끝에서 틈으로 나가는 걸음: 한 칸 걷는 대신 순간이동
export async function warpStep(pl, from, to){
  const D = H && H.BOARD.dw; if (!D || from !== D.end) return false;
  const a = H.G.actors[pl.i], e = D.edges.find(x => x.first === to);
  H.Sound.play('fx_wind'); await spinAway(a, a.wrap.position.clone().add(new THREE.Vector3(0, 1.3, -1.8)));
  pl.node = to; a.wrap.position.copy(H.POS[to]).setY(H.TILE_Y); a.wrap.rotation.set(0, 0, 0);
  H.G.camFocus = focus(H.POS[to].clone()); await H.wait(500);
  await new Promise(r => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0)/500); a.wrap.scale.setScalar(Math.max(.02, k)); if (k < 1) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  H.bfx.flash(a.wrap.position.clone().setY(1), '#c9a8ff', 8, .4); H.sparkles(a.wrap.position.clone().setY(1.2), '#c9a8ff', 20); H.Sound.play('sparkle');
  H.say(`${pl.name}: ${e ? e.label : '틈'}으로 빠져나왔어요!`); H.G.camFocus = null; await H.wait(600);
  pl.node = from; return true;   // move()가 이어서 pl.node를 to로 바꾼다
}

/* ---------- 비 ---------- */
let rain = null, rainOn = false;
function setRain(on){
  rainOn = on;
  if (on && !rain){ const n = 1800, pos = new Float32Array(n*6); for (let k = 0; k < n; k++){ const x = (Math.random() - .5)*60, y = Math.random()*30, z = (Math.random() - .5)*60; pos.set([x, y, z, x - .1, y - .9, z], k*6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({color:'#bfdcff', transparent:true, opacity:.55})); rain.frustumCulled = false; H.scene.add(rain); }
  if (rain) rain.visible = on;
}
export function update(dt, time){
  if (!H) return;
  if (H.BOARD.dw){ const k = THREE.MathUtils.smoothstep(H.cam.position.x, 120, 220); setOtherworld(k); const sk = H.BOARD.dw.sky; if (sk){ sk.visible = k > .01; sk.material.uniforms.k.value = k; } } else setOtherworld(0);
  if (riftG) riftG.children.forEach(o => { if (o.userData.tick){ o.userData.tick(time); o.lookAt(H.cam.position.x, o.position.y, H.cam.position.z); } });
  if (rain && rainOn){ const p = rain.geometry.attributes.position.array, c = H.cam.position; for (let k = 0; k < p.length; k += 6){ p[k+1] -= dt*26; p[k+4] -= dt*26; if (p[k+4] < -1){ const x = c.x + (Math.random() - .5)*60, z = c.z - 10 + (Math.random() - .5)*60, y = 22 + Math.random()*10; p[k] = x; p[k+1] = y; p[k+2] = z; p[k+3] = x - .1; p[k+4] = y - .9; p[k+5] = z; } } rain.geometry.attributes.position.needsUpdate = true;
    if (Math.random() < .6){ const c2 = H.cam.position; H.bfx.emit({at:new THREE.Vector3(c2.x + (Math.random() - .5)*20, .15, c2.z - 9 + (Math.random() - .5)*14), n:1, life:.35, c0:'#ffffff', c1:'#bfdcff', s0:.15, s1:.02}); } }
  H.renderer.toneMappingExposure = THREE.MathUtils.lerp(H.renderer.toneMappingExposure, rainOn ? .78 : 1, Math.min(1, dt*2));
  if (mythFx){ mythFx.userData.star.rotation.y += dt*3; mythFx.userData.star.position.y = 1.1 + Math.sin(time*2.5)*.15; mythFx.userData.glow.scale.setScalar(1.6 + Math.sin(time*4)*.35); }
  if (mythFx && (mythFx.userData.t += dt) > .12){ mythFx.userData.t = 0; const p = mythFx.position.clone().add(new THREE.Vector3((Math.random() - .5)*1.2, .2 + Math.random()*1.4, (Math.random() - .5)*1.2)); H.bfx.emit({at:p, n:1, life:.9, c0:'#ffffff', c1:'#ff9ad5', s0:.16, s1:.02, glow:true}); }
  if (coinG) coinG.children.forEach((g, k) => { g.rotation.y = time*2 + k; g.position.y = g.userData.base + Math.sin(time*3 + k)*.06; });
  if (lootG) lootG.rotation.y = Math.sin(time*1.5)*.3;
  if (runnerA) runnerA.update(dt);
  if (wxG){ const {sun, R} = wxG.userData, c = wxG.position;
    // 카메라가 높이 떠서 판 전체를 볼 때는 비구름이 말판을 가리지 않게 옅게
    const cy = H.cam.position.y, fade = Math.max(.15, Math.min(.85, .85 - (cy - 14)/14*.7)); wxG.children.forEach(o => { if (o.userData.cloud) o.material.opacity = fade; }); wxG.children.forEach((o, k) => { if (sun && o.geometry.type === 'CylinderGeometry') o.material.opacity = .08 + Math.sin(time*1.5 + k)*.05; });
    if (sun){ if (Math.random() < .5) H.bfx.emit({at:new THREE.Vector3(c.x + (Math.random() - .5)*R*1.6, .3, c.z + (Math.random() - .5)*R*1.6), v:new THREE.Vector3(0, .8, 0), n:1, life:1.4, c0:'#fff6c0', c1:'#ffb03a', s0:.12, s1:.02, glow:true}); }
    else for (let n = 0; n < 4; n++) H.bfx.emit({at:new THREE.Vector3(c.x + (Math.random() - .5)*R*1.6, 9, c.z + (Math.random() - .5)*R*1.6), v:new THREE.Vector3(-.5, -16, 0), n:1, life:.55, c0:'#e6f4ff', c1:'#8fc4ff', s0:.06, s1:.06}); }
}
