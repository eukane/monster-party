// 그래프형 말판 만들기: 지방 말판 정의(마을·갈림목 좌표 + 길) → 칸 좌표, 다음 칸, 칸 종류, 구역
// 모든 기기가 같은 정의로 같은 말판을 만들므로 온라인 동기화에 영향이 없다.
import * as THREE from 'three';
import {POS, KINDS, NEXTS, ZONE_OF, OUT, BOARD} from './data.js';

// 결정적 난수(말판 배치용, 게임 난수와 별개)
function mkRnd(seed){ let s = seed >>> 0 || 1; return () => (s = (s*16807) % 2147483647) / 2147483647; }

export function buildGraph(def){
  const S = def.scale || 1, P = ([x, z]) => new THREE.Vector3(x*S, 0, z*S);
  POS.length = 0; KINDS.length = 0; NEXTS.length = 0; ZONE_OF.length = 0; OUT.length = 0;
  const jId = {}, edges = [];
  const node = (p, zone) => { POS.push(p); KINDS.push('blue'); NEXTS.push([]); ZONE_OF.push(zone); OUT.push(new THREE.Vector3(0, 0, 1)); return POS.length - 1; };
  const J = k => { if (jId[k] == null){ const j = def.points[k]; jId[k] = node(P(j.at), j.zone ?? 0); } return jId[k]; };
  J(def.start);
  for (const e of def.edges){
    const a = J(e.from), b = J(e.to);
    const pts = [POS[a].clone(), ...(e.via || []).map(P), POS[b].clone()];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', .5);
    const len = curve.getLength(), sp = (def.spacing || 2.4)*(e.spread || 1), n = Math.max(1, Math.round(len/sp));
    const ids = [a];
    for (let k = 1; k < n; k++) ids.push(node(curve.getPointAt(k/n), e.zone));
    ids.push(b);
    for (let k = 0; k < ids.length - 1; k++) NEXTS[ids[k]].push(ids[k + 1]);
    edges.push({...e, a, b, ids, curve, len, first:ids[1]});
  }
  // 칸의 바깥 방향(길과 수직, 지정이 없으면 지도 중심 반대쪽)
  const center = new THREE.Vector3(...(def.center || [0, 0, 0]));
  const prevOf = POS.map(() => []); NEXTS.forEach((ns, i) => ns.forEach(n => prevOf[n].push(i)));
  for (let i = 0; i < POS.length; i++){
    const p = prevOf[i][0] ?? i, n = NEXTS[i][0] ?? i, t = POS[n].clone().sub(POS[p]).setY(0);
    if (t.lengthSq() < 1e-4) t.set(1, 0, 0); t.normalize();
    const side = new THREE.Vector3(-t.z, 0, t.x), away = POS[i].clone().sub(center).setY(0);
    OUT[i].copy(side.dot(away) >= 0 ? side : side.negate());
  }
  for (const e of edges) if (e.out) for (const id of e.ids.slice(1, -1)){ const t = e.curve.getTangentAt(.5); const side = new THREE.Vector3(-t.z, 0, t.x).normalize(); if (e.out === 'R') side.negate(); OUT[id].copy(side); }
  // 칸 종류
  const rnd = mkRnd(def.seed || 7), fixed = new Set();
  const set = (i, k) => { KINDS[i] = k; fixed.add(i); };
  const gymNodes = [];
  for (const [k, j] of Object.entries(def.points)) if (j.gym) { gymNodes.push(jId[k]); set(jId[k], 'gym'); }
  fixed.add(jId[def.start]);
  for (const k of Object.keys(def.points)) if (!def.points[k].gym && NEXTS[jId[k]].length > 1) fixed.add(jId[k]); // 갈림목은 파랑
  const nearestFree = ([x, z]) => { let b = -1, bd = 1e9; for (let i = 0; i < POS.length; i++){ if (fixed.has(i)) continue; const d = Math.hypot(POS[i].x - x*S, POS[i].z - z*S); if (d < bd){ bd = d; b = i; } } return b; };
  for (const [kind, list] of Object.entries(def.place || {})) for (const at of list){ const i = nearestFree(at); if (i >= 0) set(i, kind); }
  const near = i => [...NEXTS[i], ...prevOf[i]];
  const scatter = (kind, count, weight = () => 1) => {
    for (let n = 0, guard = 0; n < count && guard < 4000; guard++){
      const i = Math.floor(rnd()*POS.length); if (fixed.has(i)) continue;
      if (rnd() > weight(i)) continue;
      if (kind !== 'grass' && near(i).some(j => fixed.has(j) && !['blue', 'grass'].includes(KINDS[j]))) continue;
      set(i, kind); n++;
    }
  };
  const q = def.quota || {};
  scatter('grass', q.grass ?? 16, i => (def.grassZone || [1, .6, .35, .5, 1])[ZONE_OF[i]]);
  for (const k of ['luck', 'red', 'villain', 'trade']) scatter(k, q[k] ?? 0);
  // 다른 상태
  Object.assign(BOARD, {def, edges, gymNodes, start:jId[def.start], jId, prevOf, gates:{}});
  for (const g of def.gates || []){ const e = edges.find(x => x.from === g.from && x.to === g.to); BOARD.gates[g.key] = {...g, edge:e, at:jId[g.from], first:e.first}; }
  return BOARD;
}

// 길 위 한 칸 → 그 칸을 지나가는 길(첫 번째)
export const edgeOfNode = i => BOARD.edges.find(e => e.ids.includes(i) && e.ids.indexOf(i) < e.ids.length - 1) || BOARD.edges.find(e => e.ids.includes(i));
// 갈림목에서 n쪽으로 가는 길
export const edgeFrom = (at, n) => BOARD.edges.find(e => e.a === at && e.first === n) || (BOARD.dw && BOARD.dw.edges.find(e => e.a === at && e.first === n));
