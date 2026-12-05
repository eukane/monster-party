// 시작 화면의 방 만들기·참가·한 기기 모드, 그리고 연결이 끊겼을 때 다시 들어오기
import {PLAYERS, MAXTURN} from './data.js';
import {Net, D, takeOverPending} from './net.js';
import {Sound} from './audio.js';

const $ = id => document.getElementById(id);
const QS = new URLSearchParams(location.search);
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store = {get:k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set:(k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }};

export function setupLobby(G){
  let started = false, turns = +(QS.get('turns') || 0) || MAXTURN, resumeSave = null, region = QS.get('region') || 'rainbow';
  const rejoin = new Set();
  const seats = () => Net.seats;

  $('lobby').hidden = false;
  $('lbName').value = store.get('mp_name') || '';
  if (QS.get('room')){ $('lbCode').value = QS.get('room').toUpperCase().slice(0, 4); $('lbJoinBox').classList.add('hot'); }
  const err = t => { $('lbErr').textContent = t || ''; };
  const busy = on => { for (const id of ['lbCreate','lbJoinBtn','lbResume']) $(id).disabled = on; };
  const myName = () => { const v = $('lbName').value.trim().slice(0, 6); if (!v){ err('닉네임을 먼저 적어 주세요.'); $('lbName').focus(); return null; } store.set('mp_name', v); return v; };
  const unlock = () => { Sound.unlock(); };

  /* ---------- 자리 목록 ---------- */
  function renderSeats(){
    const host = Net.mode === 'host';
    $('lbSeats').innerHTML = seats().map((s, i) => {
      const p = PLAYERS[i], me = s && s.cid === Net.me;
      const who = !s ? (started ? 'CPU' : '빈자리 · 비면 CPU') : s.kind === 'cpu' ? 'CPU' : esc(s.name) + (s.kind === 'away' ? (rejoin.has(s.cid) ? ' · 다시 들어옴' : ' · 연결 끊김') : '');
      const can = !started && !s && Net.mode === 'guest';
      return `<li style="--c:${p.c}" class="${me ? 'me' : ''}"><b>${p.mon}</b><span>${who}${me ? ' <em>나</em>' : ''}${i === 0 && host === false && s && s.host ? '' : ''}</span>${can ? `<button class="btn sm" data-i="${i}">여기 앉기</button>` : ''}</li>`;
    }).join('');
    $('lbSeats').querySelectorAll('button').forEach(b => b.onclick = () => Net.toHost({t:'sit', i:+b.dataset.i}));
    $('lbTurns').querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.t === turns); b.disabled = Net.mode !== 'host' || started; });
    $('lbRegion').querySelectorAll('button').forEach(b => { b.classList.toggle('on', b.dataset.r === region); b.disabled = Net.mode !== 'host' || started; });
  }
  const lobbyMsg = () => ({t:'lobby', seats:seats(), turns, region, code:Net.code});
  const pushLobby = () => { Net.broadcast(lobbyMsg()); renderSeats(); };
  const pushSeats = () => { Net.broadcast({t:'seats', seats:seats()}); G.seatsChanged(); renderSeats(); };
  $('lbTurns').querySelectorAll('button').forEach(b => b.onclick = () => { turns = +b.dataset.t; pushLobby(); });
  $('lbRegion').querySelectorAll('button').forEach(b => b.onclick = () => { region = b.dataset.r; pushLobby(); });
  const drawR2 = () => $('lbRegion2').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === region));
  $('lbRegion2').querySelectorAll('button').forEach(b => b.onclick = () => { region = b.dataset.r; drawR2(); }); drawR2();

  function showRoom(){
    $('lbHome').hidden = true; $('lbRoom').hidden = false;
    $('lbCodeTxt').textContent = Net.code;
    $('lbStart').hidden = Net.mode !== 'host';
    $('lbNote').textContent = Net.mode === 'host' ? '친구가 다 들어오면 시작을 누르세요. 빈자리는 CPU가 맡아요.' : '방장이 시작하기를 기다리는 중이에요.';
    renderSeats();
  }
  const link = () => { const u = new URL(location.href); u.search = ''; u.searchParams.set('room', Net.code); if (QS.get('ps')) u.searchParams.set('ps', QS.get('ps')); return u.toString(); };
  $('lbShare').onclick = async () => {
    const url = link();
    try { if (navigator.share){ await navigator.share({title:'몬스터 파티', text:`몬스터 파티 같이 하자! 방 코드 ${Net.code}`, url}); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('lbShare').textContent = '링크 복사됨!'; setTimeout(() => $('lbShare').textContent = '초대 링크 보내기', 1600); }
    catch (e) { prompt('이 링크를 친구에게 보내세요', url); }
  };

  /* ---------- 방장 ---------- */
  $('lbCreate').onclick = async () => {
    const name = myName(); if (!name) return; unlock(); err(''); busy(true); $('lbCreate').textContent = '방 만드는 중…';
    try {
      await Net.createRoom();
      Net.seats = [{kind:'human', cid:Net.me, name, host:true}, null, null, null];
      showRoom(); hostTimers();
    } catch (e) { err('방을 만들지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. (' + (e.type || e.message || e) + ')'); busy(false); }
    $('lbCreate').textContent = '방 만들기';
  };
  Net.on('hello', ({cid, name}) => {
    if (Net.mode !== 'host') return;
    if (!started){
      let i = seats().findIndex(s => s && s.cid === cid); if (i < 0) i = seats().findIndex(s => !s);
      if (i < 0){ Net.sendTo(cid, {t:'full'}); return; }
      seats()[i] = {kind:'human', cid, name}; pushLobby(); Sound.play('coin', {vol:.6});
      return;
    }
    const i = seats().findIndex(s => s && s.cid === cid);
    if (i < 0){ Net.sendTo(cid, {t:'full', started:true}); return; }
    seats()[i].name = name; rejoin.add(cid);
    Net.sendTo(cid, {t:'wait', resume:!!resumeSave, seats:seats(), turn:G.state ? G.state.turn : 1, turns});
    renderSeats();
  });
  Net.on('sit', (m, from) => {
    if (Net.mode !== 'host' || started) return;
    const i = m.i, cur = seats().findIndex(s => s && s.cid === from.cid);
    if (cur < 0 || seats()[i] || i < 0 || i > 3) return;
    seats()[i] = seats()[cur]; seats()[cur] = null; pushLobby();
  });
  Net.on('drop', c => {
    if (Net.mode !== 'host') return;
    const i = seats().findIndex(s => s && s.cid === c.cid); rejoin.delete(c.cid);
    if (i < 0) return;
    if (!started){ seats()[i] = null; pushLobby(); return; }
    if (seats()[i].kind === 'human'){ seats()[i].kind = 'away'; pushSeats(); G.say && G.say(`${seats()[i].name}의 연결이 끊겼어요. 다시 들어올 때까지 CPU가 대신해요.`); takeOverPending(i); }
  });
  // 차례가 시작될 때 다시 들어온 친구에게 지금 상태를 보내고 자리를 돌려준다
  G.onSnap = snap => {
    if (!rejoin.size) return;
    let changed = false;
    for (const cid of [...rejoin]){
      if (!Net.connected(cid)) { rejoin.delete(cid); continue; }
      const i = seats().findIndex(s => s && s.cid === cid); if (i < 0) continue;
      seats()[i].kind = 'human'; changed = true;
      Net.sendTo(cid, {t:'snap', snap:{...snap, got:D.after(snap.n)}, seats:seats()});
      rejoin.delete(cid);
    }
    if (changed) pushSeats();
  };
  $('lbStart').onclick = () => {
    if (resumeSave){ const sv = resumeSave; resumeSave = null; $('lbStart').disabled = true; G.begin(sv.snap); return; }
    started = true; unlock(); $('lbStart').disabled = true;
    for (let i = 0; i < 4; i++) if (!seats()[i]) seats()[i] = {kind:'cpu', name:''};
    const snap = G.newSnap(Math.floor(Math.random()*2**31), turns, region);
    Net.broadcast({t:'snap', snap:{...snap, got:[]}, seats:seats()});
    G.begin(snap);
  };
  function hostTimers(){
    setInterval(() => Net.broadcast({t:'ping'}), 2500);
  }

  /* ---------- 방장 새로고침 후 이어하기 ---------- */
  let saved = null; try { saved = JSON.parse(store.get('mp_host_save') || 'null'); } catch (e) {}
  if (saved && saved.snap && Date.now() - saved.snap.t < 12*3600e3 && !QS.get('room')){
    $('lbResume').hidden = false; $('lbResume').textContent = `이어하기 (방 ${saved.code} · ${saved.snap.state.turn}턴)`;
  }
  $('lbResume').onclick = async () => {
    unlock(); err(''); busy(true); $('lbResume').textContent = '방 다시 여는 중…';
    for (let k = 0; k < 8; k++){
      try { await Net.createRoom(saved.code); break; }
      catch (e) { if (k === 7){ err('예전 방 코드를 다시 열지 못했어요. 잠시 뒤 다시 눌러 주세요.'); busy(false); $('lbResume').textContent = '이어하기'; Net.mode = 'local'; return; } await wait(2500); }
    }
    started = true; resumeSave = saved;
    Net.seats = saved.seats.map(s => s && s.kind === 'human' && s.cid !== Net.me ? {...s, kind:'away'} : s);
    const mine = Net.seats.findIndex(s => s && s.host); if (mine >= 0) Net.seats[mine].cid = Net.me;
    turns = saved.snap.turns;
    showRoom(); hostTimers();
    $('lbStart').textContent = '이어하기 시작'; $('lbNote').textContent = '친구들 화면이 다시 연결되면(자동) 이어하기 시작을 누르세요. 안 들어온 자리는 CPU가 맡아요.';
  };

  /* ---------- 참가자 ---------- */
  async function doJoin(auto){
    const name = myName(); if (!name) return; const code = $('lbCode').value.trim().toUpperCase();
    if (code.length !== 4){ err('방 코드 4글자를 적어 주세요.'); return; }
    unlock(); err(''); busy(true); $('lbJoinBtn').textContent = '들어가는 중…';
    try { await Net.join(code, name); showRoom(); watchdog(); }
    catch (e) {
      busy(false); $('lbJoinBtn').textContent = '참가';
      if (auto){ err('방장 화면을 다시 찾는 중이에요…'); await wait(3000); return doJoin(true); }
      err('방에 들어가지 못했어요. 코드가 맞는지, 방장 화면이 켜져 있는지 확인해 주세요.');
    }
  }
  $('lbJoinBtn').onclick = () => doJoin(false);
  $('lbCode').addEventListener('keydown', e => { if (e.key === 'Enter') doJoin(false); });
  Net.on('lobby', m => { if (Net.mode !== 'guest') return; Net.seats = m.seats; turns = m.turns; region = m.region || region; renderSeats(); });
  Net.on('seats', m => { if (Net.mode !== 'guest') return; Net.seats = m.seats; G.seatsChanged(); });
  Net.on('snap', m => { if (Net.mode !== 'guest') return; Net.seats = m.seats; started = true; $('lbNote').textContent = '시작해요!'; G.begin(m.snap); });
  Net.on('full', m => { err(m.started ? '이미 시작한 게임이라 들어갈 자리가 없어요.' : '방이 꽉 찼어요 (4명).'); $('lbNote').textContent = ''; });
  Net.on('wait', m => { started = true; if (m.seats) Net.seats = m.seats; if (m.turns) turns = m.turns; renderSeats();
    $('lbNote').textContent = m.resume ? '방장이 「이어하기 시작」을 누르면 이어서 해요.' : `게임 진행 중 (${m.turn}/${m.turns}턴). 지금 차례가 끝나면 바로 내 자리로 돌아가요. 그동안은 CPU가 대신해요.`; });
  let lastMsg = performance.now();
  for (const t of ['ping','d','mp','in','seats','snap','lobby']) Net.on(t, () => { lastMsg = performance.now(); });
  function watchdog(){
    setInterval(() => { if (Net.mode === 'guest' && performance.now() - lastMsg > 12000) Net.emit('lost'); }, 2000);
  }
  let reloading = false;
  Net.on('lost', () => {
    if (Net.mode !== 'guest' || reloading) return; reloading = true;
    $('netLost').classList.add('on');
    setTimeout(() => { const u = new URL(location.href); u.searchParams.set('room', Net.code); u.searchParams.set('auto', '1'); location.replace(u.toString()); }, 2500);
  });
  // 화면이 꺼졌다 켜졌을 때 연결이 죽어 있으면 바로 다시
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Net.mode === 'guest' && Net.host && !Net.host.open) Net.emit('lost'); });
  if (QS.get('auto') === '1' && QS.get('room') && store.get('mp_name')) doJoin(true);

  /* ---------- 한 기기 ---------- */
  $('lbLocal').querySelectorAll('button').forEach(b => b.onclick = () => {
    unlock(); const n = +b.dataset.n; Net.mode = 'local';
    Net.seats = [0,1,2,3].map(i => i < n ? {kind:'human', cid:Net.me, name:''} : {kind:'cpu', name:''});
    started = true; $('lbHome').hidden = true;
    G.begin(G.newSnap(Math.floor(Math.random()*2**31), turns, region));
  });
  // 예전 시험용: ?solo=4 이면 바로 한 기기 4명
  if (QS.get('solo')){ const b = $('lbLocal').querySelector(`[data-n="${QS.get('solo')}"]`); b && b.click(); }
}
