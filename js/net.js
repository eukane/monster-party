// 온라인: 방장 기기가 중심(별 모양 연결). 모든 기기가 같은 시드로 같은 계산을 하고,
// "누가 무엇을 골랐는지"만 방장을 거쳐 모두에게 전달한다.
const QS = new URLSearchParams(location.search);
const PREFIX = 'monparty-v1-';
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function cid(){
  try { let v = localStorage.getItem('mp_cid'); if (!v){ v = Math.random().toString(36).slice(2, 10); localStorage.setItem('mp_cid', v); } return v; }
  catch (e) { return Math.random().toString(36).slice(2, 10); }
}

export const Net = {
  mode:'local',            // local(한 기기) | host(방장) | guest(참가자)
  me:cid(), code:null, peer:null, host:null,
  conns:new Map(),         // 방장: peerId -> {conn, cid, name}
  seats:[null, null, null, null], // {kind:'human'|'cpu'|'away', cid, name}
  handlers:{},
  on(t, fn){ (this.handlers[t] ||= []).push(fn); },
  emit(t, m, from){ for (const f of this.handlers[t] || []) f(m, from); },

  isHostSide(){ return this.mode !== 'guest'; },
  isLocal(i){ const s = this.seats[i]; return !!s && s.kind === 'human' && s.cid === this.me; },
  isCpu(i){ const s = this.seats[i]; return !s || s.kind !== 'human'; },
  mySeats(){ return [0,1,2,3].filter(i => this.isLocal(i)); },
  online(){ return this.mode !== 'local'; },

  peerOpts(){
    const ps = QS.get('ps');
    const o = {debug:0, config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}, {urls:'stun:stun1.l.google.com:19302'}]}};
    if (ps){ const [host, port] = ps.split(':'); Object.assign(o, {host, port:+port || 9000, path:'/', secure:false}); }
    return o;
  },
  async lib(){ return (await import('peerjs')).Peer; },

  /* ---------- 방장 ---------- */
  async createRoom(code){
    const Peer = await this.lib();
    this.code = code || Array.from({length:4}, () => CODE_CHARS[Math.floor(Math.random()*CODE_CHARS.length)]).join('');
    this.mode = 'host';
    return new Promise((res, rej) => {
      const p = new Peer(PREFIX + this.code, this.peerOpts()); this.peer = p;
      let opened = false;
      p.on('open', () => { opened = true; res(this.code); });
      p.on('error', e => { if (!opened){ if (e.type === 'unavailable-id' && !code) { p.destroy(); this.createRoom().then(res, rej); } else rej(e); } else this.emit('neterr', e); });
      p.on('disconnected', () => { try { p.reconnect(); } catch (e) {} });
      p.on('connection', conn => {
        conn.on('open', () => {});
        conn.on('data', m => this.hostRecv(conn, m));
        conn.on('close', () => this.hostDrop(conn));
        conn.on('error', () => this.hostDrop(conn));
      });
    });
  },
  hostRecv(conn, m){
    if (!m || typeof m !== 'object') return;
    if (m.t === 'hello'){
      const name = String(m.name || '친구').slice(0, 6);
      this.conns.set(conn.peer, {conn, cid:m.cid, name});
      this.emit('hello', {cid:m.cid, name, peer:conn.peer});
      return;
    }
    const c = this.conns.get(conn.peer); if (!c) return;
    this.emit(m.t, m, c);
  },
  hostDrop(conn){
    const c = this.conns.get(conn.peer); if (!c) return;
    this.conns.delete(conn.peer);
    this.emit('drop', c);
  },
  sendTo(cidv, m){ for (const c of this.conns.values()) if (c.cid === cidv && c.conn.open) c.conn.send(m); },
  broadcast(m, exceptCid){ for (const c of this.conns.values()) if (c.cid !== exceptCid && c.conn.open) c.conn.send(m); },
  connected(cidv){ for (const c of this.conns.values()) if (c.cid === cidv && c.conn.open) return true; return false; },

  /* ---------- 참가자 ---------- */
  async join(code, name){
    const Peer = await this.lib();
    this.code = code.toUpperCase(); this.mode = 'guest';
    return new Promise((res, rej) => {
      const p = new Peer(undefined, this.peerOpts()); this.peer = p; let done = false;
      const fail = e => { if (!done){ done = true; rej(e); } else this.emit('lost', e); };
      p.on('error', e => fail(e));
      p.on('open', () => {
        const conn = p.connect(PREFIX + this.code, {reliable:true, serialization:'json'}); this.host = conn;
        const to = setTimeout(() => fail(new Error('방을 찾지 못했어요')), 12000);
        conn.on('open', () => { clearTimeout(to); conn.send({t:'hello', cid:this.me, name}); done = true; res(); });
        conn.on('data', m => { if (m && typeof m === 'object') this.emit(m.t, m); });
        conn.on('close', () => this.emit('lost'));
        conn.on('error', e => fail(e));
      });
    });
  },
  toHost(m){ if (this.mode === 'guest'){ if (this.host && this.host.open) this.host.send(m); } else this.hostRecvLocal(m); },
  hostRecvLocal(m){ this.emit(m.t, m, {cid:this.me, name:'방장', local:true}); }
};

/* ---------- 결정 전달 ----------
   모든 기기가 같은 순서로 decide()를 부른다. n번째 결정의 값은 한 기기(그 자리 주인, CPU면 방장)만 정하고
   방장이 모두에게 뿌린다. */
export const D = {
  n:0, got:new Map(), wait:new Map(), pending:null,
  reset(n = 0){ this.n = n; this.got.clear(); this.wait.clear(); this.pending = null; },
  next(){ return ++this.n; },
  resolve(n, v){ if (this.got.has(n)) return false; this.got.set(n, v); const w = this.wait.get(n); if (w){ this.wait.delete(n); w(v); } return true; },
  waitFor(n){ return this.got.has(n) ? Promise.resolve(this.got.get(n)) : new Promise(r => this.wait.set(n, r)); },
  post(n, v){
    if (Net.mode === 'guest'){ this.resolve(n, v); Net.toHost({t:'d', n, v}); return; }
    if (this.resolve(n, v)) Net.broadcast({t:'d', n, v});
  },
  // 이후 결정(스냅샷 이후 이미 도착한 것) 목록
  after(n){ return [...this.got].filter(([k]) => k > n); }
};
Net.on('d', (m, from) => {
  if (Net.mode === 'guest'){ D.resolve(m.n, m.v); return; }
  if (D.resolve(m.n, m.v)) Net.broadcast({t:'d', n:m.n, v:m.v});
});

// seat: 0~3 또는 'host'. ui(): 이 기기가 정할 때 화면. cpu(): 방장이 CPU 몫으로 정할 때. watch(): 남이 정하는 걸 볼 때(끝나면 부를 함수를 돌려줌)
export async function decide(seat, ui, cpu, watch){
  const n = D.next();
  if (D.got.has(n)){ return D.got.get(n); }
  const hostSeat = seat === 'host';
  if (hostSeat ? Net.isHostSide() : Net.isLocal(seat)){
    const v = await ui(); D.post(n, v); return v;
  }
  if (!hostSeat && Net.isHostSide() && Net.isCpu(seat)){
    const stop = watch && watch(); const v = await cpu(); stop && stop(v); D.post(n, v); return v;
  }
  const stop = watch && watch();
  if (Net.isHostSide()) D.pending = {n, seat, cpu};
  const v = await D.waitFor(n);
  if (D.pending && D.pending.n === n) D.pending = null;
  stop && stop(v); return v;
}
// 방장: 연결이 끊긴 자리가 기다리던 결정을 CPU가 대신
export async function takeOverPending(seat){
  const p = D.pending; if (!p || p.seat !== seat || D.got.has(p.n)) return;
  const v = await p.cpu(); D.post(p.n, v);
}

// 모두가 같은 지점에 올 때까지 기다리기(방장이 최대 ms까지)
export async function barrier(ms = 5000){
  const n = D.next();
  if (D.got.has(n)) return;
  if (Net.mode === 'guest'){ Net.toHost({t:'at', n}); await D.waitFor(n); return; }
  const need = () => Net.seats.filter(s => s && s.kind === 'human' && s.cid !== Net.me && Net.connected(s.cid)).map(s => s.cid);
  const arrived = BARRIER.get(n) || new Set(); BARRIER.set(n, arrived);
  const t0 = performance.now();
  while (performance.now() - t0 < ms && need().some(c => !arrived.has(c))) await new Promise(r => setTimeout(r, 40));
  BARRIER.delete(n);
  D.post(n, true);
}
const BARRIER = new Map();
Net.on('at', (m, from) => { if (Net.mode === 'guest') return; const s = BARRIER.get(m.n) || new Set(); s.add(from.cid); BARRIER.set(m.n, s); });

/* ---------- 같은 난수 ---------- */
export const RNG = {
  s:1,
  seed(v){ this.s = (v >>> 0) || 1; },
  next(){ let t = this.s = (this.s + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0)/4294967296; }
};
export const rnd = () => RNG.next();
export const rint = n => Math.floor(rnd()*n);
export const rpick = a => a[rint(a.length)];
