// 기술별 연출: 타입마다 다른 이펙트와 효과음. 맞는 순간(impact)에 resolve하고, 뒷정리는 알아서 이어진다.
import * as THREE from 'three';
import {Sound} from './audio.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const rr = (a, b) => a + Math.random()*(b - a);
// 상대에게 달려가 부딪히는 기술
export const CONTACT = new Set(['몸통박치기','바위깨기','깨트리다','물기','메탈크로우','쪼기','핥기','벌레먹음','시저크로스','역린','누르기']);
// 강한 기술(센 기술)은 이펙트도 크게
const BIG = new Set(['화염방사','파도타기','잎날가르기','10만볼트','냉동빔','깨트리다','오물폭탄','지진','에어슬래시','사이코키네시스','시저크로스','스톤샤워','섀도볼','용의파동','악의파동','러스터캐논','매지컬샤인','누르기','불대문자','하이드로펌프','솔라빔','역린','물의파동']);

// a: 공격하는 쪽 위치(입 높이), b: 맞는 쪽 중심, hb: 맞는 쪽 키
export async function moveFx(fx, mv, a, b, hb){
  const big = BIG.has(mv.n), t = mv.t, dir = b.clone().sub(a).normalize();
  const imp = b.clone(); const low = b.clone().setY(.05);
  switch (t){
    case '불꽃': {
      Sound.play('fx_fire', {vol:.9, rate:big ? .9 : 1.15});
      if (mv.n === '불대문자'){ await fx.orb(a, b, {c0:'#ffd36b', c1:'#ff5a1f', r:.32, dur:.55, trail:6}); burstFire(fx, imp, 2.2); fiveStar(fx, imp); }
      else { await fx.stream(a, b, {c0:'#fff3a0', c1:'#ff4a12', s0:big ? .35 : .22, s1:big ? 1.1 : .6, spread:big ? .9 : .5, rate:big ? 9 : 5, dur:big ? .75 : .4, travel:.32, smokeC:big ? '#3b2a24' : null}); burstFire(fx, imp, big ? 1.6 : 1); }
      fx.flash(imp, '#ff8a3a', big ? 8 : 4); break; }
    case '물': {
      Sound.play('fx_water', {vol:.9, rate:big ? .85 : 1.1});
      if (mv.n === '물의파동'){ await fx.orb(a, b, {c0:'#bfe6ff', c1:'#3d8bff', r:.3, dur:.5}); fx.ring(imp, '#7cc4ff', {r1:2.6}); fx.ring(imp, '#ffffff', {r1:1.8, dur:.35}); }
      else await fx.stream(a, b, {c0:'#8fd0ff', c1:'#1e5fd8', s0:big ? .42 : .3, s1:big ? .7 : .45, spread:big ? .45 : .25, rate:big ? 12 : 8, dur:big ? .75 : .45, travel:.25});
      splash(fx, imp, big ? 1.6 : 1); fx.ring(low, '#9fd8ff', {face:'up', r1:big ? 3 : 2}); break; }
    case '풀': {
      Sound.play('fx_wind', {vol:.8, rate:1.15});
      if (mv.n === '솔라빔'){ charge(fx, a, '#fff8b0'); await wait(500); Sound.play('fx_beam', {vol:.9}); fx.beam(a, b, '#c8ff6b', {w:.3, dur:.8}); await wait(250); }
      else if (mv.n === '덩굴채찍'){ for (let k = 0; k < 2; k++){ fx.slash(imp.clone().add(new THREE.Vector3(0, .1 - k*.25, 0)), '#6bd04a', {r:.6, rot:k ? -.6 : .6}); Sound.play('hit_light', {delay:k*.12}); await wait(140); } }
      else { await leafStorm(fx, a, b, big ? 26 : 14); }
      leafBurst(fx, imp, big ? 16 : 8); fx.emit({at:imp, n:big ? 30 : 14, spread:3, life:.5, c0:'#d9ff9a', c1:'#3fae4a', s0:.25, s1:.02}); break; }
    case '전기': {
      Sound.play('fx_elec', {vol:.95, rate:big ? .9 : 1.2});
      const reps = big ? 5 : 3;
      for (let k = 0; k < reps; k++){ fx.bolt(a, b, '#fff36b', {w:big ? .045 : .03, jag:big ? .5 : .3}); if (big && k % 2) fx.bolt(b.clone().add(new THREE.Vector3(rr(-.4, .4), 3.5, rr(-.4, .4))), b, '#fff36b', {w:.05, jag:.4}); Sound.play('fx_zap', {vol:.5, rate:rr(.9, 1.3)}); fx.flash(imp, '#fff4a0', 7, .12); await wait(90); }
      fx.emit({at:imp, n:big ? 50 : 24, spread:5, life:.35, c0:'#ffffff', c1:'#ffd21c', s0:.18, s1:.02, drag:3}); fx.ring(imp, '#fff36b', {r1:big ? 2.6 : 1.6}); break; }
    case '얼음': {
      Sound.play('fx_ice', {vol:.9, rate:1.1});
      if (mv.n === '냉동빔'){ Sound.play('fx_beam', {vol:.7, rate:1.3}); fx.beam(a, b, '#9ff4ff', {w:.2, dur:.7}); await wait(300); }
      else { await shards(fx, a, b, 5); }
      fx.debris(imp, {n:big ? 14 : 8, geo:new THREE.OctahedronGeometry(.1), mat:new THREE.MeshLambertMaterial({color:'#dff9ff', emissive:'#4fc3d9', transparent:true, opacity:.9}), speed:4, life:.8});
      fx.emit({at:imp, n:30, spread:2.5, life:.6, c0:'#ffffff', c1:'#7fe3ff', s0:.25, s1:.05}); fx.ring(low, '#bff4ff', {face:'up', r1:2.4}); Sound.play('fx_ice', {vol:.7, rate:.8, delay:.05}); break; }
    case '격투': {
      punch(fx, imp, big); Sound.play('hit_heavy', {vol:1, rate:big ? .8 : 1}); break; }
    case '독': {
      Sound.play('fx_slime', {vol:.9});
      if (big){ await fx.orb(a, b, {c0:'#d58bff', c1:'#6a1b9a', r:.3, dur:.55, arc:1.2, trail:5}); }
      else { for (let k = 0; k < 3; k++){ fx.orb(a, b.clone().add(new THREE.Vector3(rr(-.2, .2), rr(-.2, .2), 0)), {c0:'#e0a6ff', c1:'#7b1fa2', r:.07, dur:.3, arc:.2, trail:1}); await wait(90); } await wait(220); }
      fx.emit({at:imp, n:big ? 40 : 18, spread:2.5, life:.8, grav:4, c0:'#e7b7ff', c1:'#7b1fa2', s0:.35, s1:.15}); fx.emit({at:imp, n:12, spread:1, life:1.2, smoke:true, c0:'#8e44ad', c1:'#4a235a', s0:.4, s1:.9, a:.5}); break; }
    case '땅': {
      if (mv.n === '지진'){ Sound.play('fx_rock', {vol:1, rate:.7}); Sound.play('fx_ko', {vol:.6, rate:1.3}); fx.shakeIt(.5, 1.1);
        for (let k = 0; k < 3; k++){ fx.ring(low.clone().setY(.2), '#6d4c2f', {face:'up', r0:.5, r1:6, dur:.7}); fx.debris(low, {n:14, geo:new THREE.DodecahedronGeometry(.13, 0), color:'#7a5a3a', box:1.6, speed:3.5, lift:3.5, life:1.1, floor:.16}); fx.emit({at:low.clone().setY(.3), n:18, spread:2.5, life:1.2, smoke:true, c0:'#b89a72', c1:'#7a5a3a', s0:.5, s1:1.4, a:.6}); await wait(220); } }
      else { Sound.play('fx_slime', {vol:.8, rate:.8}); await fx.orb(a, b, {c0:'#a1887f', c1:'#5d4037', r:.18, dur:.45, arc:.9, trail:4}); fx.debris(imp, {n:10, color:'#6d4c41', speed:3, life:.8}); }
      fx.emit({at:low, n:24, spread:2, life:1, smoke:true, c0:'#c8b08a', c1:'#8d6e4f', s0:.4, s1:1.1, a:.55}); break; }
    case '비행': {
      Sound.play('fx_wind', {vol:.9, rate:1.3});
      const reps = big ? 3 : 1;
      for (let k = 0; k < reps; k++){ const m = crescent('#e8f4ff'); m.position.copy(a); m.lookAt(b); fx.add(m, .3, (q, m) => { m.position.lerpVectors(a, b, q); m.scale.setScalar(.6 + q*.6); m.material.opacity = 1 - q*.3; }); await wait(110); }
      await wait(200); fx.slash(imp, '#ffffff', {r:.8}); fx.emit({at:imp, n:20, spread:3, life:.4, c0:'#ffffff', c1:'#bcd7ff', s0:.2, s1:.02}); break; }
    case '에스퍼': {
      Sound.play('fx_psy', {vol:.9});
      for (let k = 0; k < (big ? 5 : 3); k++){ fx.ring(imp, k % 2 ? '#ff9ad5' : '#f95587', {r0:2.6, r1:.2, dur:.5}); await wait(110); }
      if (big) fx.spiral(low, '#ff7ab8', {r:1, h:hb + .4});
      fx.flash(imp, '#ff6bb0', 6); fx.emit({at:imp, n:26, spread:2, life:.6, c0:'#ffe0f0', c1:'#f95587', s0:.3, s1:.05}); break; }
    case '벌레': {
      Sound.play('hit_light', {vol:.9, rate:1.3});
      fx.slash(imp, '#c6e04a', {r:.75, rot:.8}); await wait(90); fx.slash(imp, '#a6b91a', {r:.75, rot:-.8});
      fx.emit({at:imp, n:18, spread:3, life:.4, c0:'#efffa0', c1:'#a6b91a', s0:.2, s1:.02}); break; }
    case '바위': {
      Sound.play('fx_rock', {vol:.9, rate:1.1});
      const n = big ? 7 : 3;
      for (let k = 0; k < n; k++){ const p = b.clone().add(new THREE.Vector3(rr(-.7, .7), 0, rr(-.7, .7))), top = p.clone().setY(p.y + 4 + Math.random());
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(rr(.18, .3), 0), new THREE.MeshLambertMaterial({color:'#9c8a5a'}));
        fx.add(rock, .35, (q, m) => { m.position.lerpVectors(top, p, q*q); m.rotation.x += .2; }, () => { fx.debris(p, {n:6, color:'#b6a136', speed:3, life:.7}); fx.emit({at:p.clone().setY(.1), n:8, spread:1.5, life:.8, smoke:true, c0:'#d8c9a0', c1:'#a89a72', s0:.35, s1:.8, a:.5}); Sound.play('hit_light', {vol:.6, rate:.7}); });
        await wait(big ? 90 : 140); }
      await wait(300); fx.shakeIt(.25, .3); break; }
    case '고스트': {
      Sound.play('fx_psy', {vol:.8, rate:.7});
      if (mv.n === '섀도볼'){ await fx.orb(a, b, {c0:'#b48cff', c1:'#2b0f4a', r:.34, dur:.6, arc:.3, trail:7}); fx.emit({at:imp, n:36, spread:2.6, life:.7, c0:'#c9a6ff', c1:'#2b0f4a', s0:.4, s1:.1}); fx.emit({at:imp, n:14, spread:1.4, life:1.2, smoke:true, c0:'#3b2459', c1:'#150a24', s0:.5, s1:1.2, a:.6}); fx.ring(imp, '#7d4dd6', {r1:2.4}); }
      else { fx.slash(imp, '#b48cff', {r:.5}); fx.emit({at:imp, n:14, spread:1.5, life:.5, c0:'#e4d0ff', c1:'#735797', s0:.25, s1:.02}); }
      break; }
    case '드래곤': {
      if (mv.n === '용의파동'){ charge(fx, a, '#b9a2ff'); await wait(350); Sound.play('fx_beam', {vol:.95, rate:.8}); fx.beam(a, b, '#7c4dff', {w:.32, dur:.85}); fx.spiral(a.clone().setY(a.y - .6), '#9f8aff', {r:.5, h:1.2, n:30}); await wait(280); fx.flash(imp, '#7c4dff', 9); }
      else if (mv.n === '역린'){ punch(fx, imp, true, '#8a5cff'); fx.emit({at:imp, n:30, spread:3.5, life:.7, c0:'#ffb36b', c1:'#6f35fc', s0:.4, s1:.05}); }
      else { Sound.play('fx_fire', {vol:.8, rate:1.3}); await fx.stream(a, b, {c0:'#c9f2ff', c1:'#6f35fc', s0:.22, s1:.7, spread:.6, rate:6, dur:.45, travel:.3}); }
      fx.emit({at:imp, n:big ? 40 : 18, spread:3, life:.6, c0:'#d7c8ff', c1:'#6f35fc', s0:.3, s1:.05}); fx.ring(imp, '#8f6bff', {r1:big ? 3 : 2}); break; }
    case '악': {
      Sound.play('fx_psy', {vol:.8, rate:.6});
      if (mv.n === '악의파동'){ for (let k = 0; k < 4; k++){ fx.ring(a.clone().lerp(b, k/4), '#3e2723', {r0:.3, r1:1.6, dur:.4}); await wait(80); } fx.emit({at:imp, n:24, spread:1.6, life:1.1, smoke:true, c0:'#3e2723', c1:'#000000', s0:.6, s1:1.3, a:.65}); }
      else { jaws(fx, imp); Sound.play('hit_heavy', {vol:.8, rate:1.2}); }
      fx.emit({at:imp, n:18, spread:2, life:.5, c0:'#ffb0b0', c1:'#4a2b2b', s0:.25, s1:.03}); break; }
    case '강철': {
      if (mv.n === '러스터캐논'){ charge(fx, a, '#e6ecff'); await wait(380); Sound.play('fx_beam', {vol:.9, rate:1.1}); fx.beam(a, b, '#cfd8ff', {w:.34, dur:.75}); await wait(280); fx.flash(imp, '#ffffff', 10); fx.ring(imp, '#ffffff', {r1:3}); }
      else { Sound.play('fx_metal', {vol:1}); fx.slash(imp.clone().add(new THREE.Vector3(.12, 0, 0)), '#e6ecff', {r:.6, rot:1.1}); fx.slash(imp.clone().add(new THREE.Vector3(-.12, 0, 0)), '#e6ecff', {r:.6, rot:1.1}); }
      fx.emit({at:imp, n:24, spread:4, life:.35, c0:'#ffffff', c1:'#8f8fae', s0:.15, s1:.02, drag:2}); break; }
    case '페어리': {
      Sound.play('fx_psy', {vol:.7, rate:1.5});
      if (mv.n === '매지컬샤인'){ fx.flash(a, '#ffd6f0', 12, .6); for (let k = 0; k < 3; k++){ fx.ring(a, '#ffb3dc', {r0:.3, r1:6, dur:.6}); await wait(120); } fx.emit({at:a, n:80, spread:6, life:.7, c0:'#ffffff', c1:'#ff8cc8', s0:.3, s1:.05, drag:2}); await wait(200); }
      else { for (let k = 0; k < 18; k++){ const p = a.clone().lerp(b, k/18); p.y += Math.sin(k*.9)*.35; fx.emit({at:p, n:3, spread:.5, life:.5, c0:'#ffffff', c1:'#ff8cc8', s0:.28, s1:.05}); await wait(16); } }
      fx.spiral(low, '#ffb3dc', {r:.8, h:hb + .3, n:30, s0:.3}); fx.emit({at:imp, n:30, spread:2.5, life:.7, c0:'#ffffff', c1:'#ff8cc8', s0:.3, s1:.02}); break; }
    default: { // 노말
      punch(fx, imp, big, '#ffffff'); Sound.play(big ? 'hit_heavy' : 'hit_light', {vol:1}); }
  }
  fx.shakeIt(big ? .3 : .16, big ? .45 : .28);
}

/* ---------- 조각 연출 ---------- */
function burstFire(fx, at, s){
  fx.emit({at, n:Math.round(36*s), spread:2.6*s, life:.55, c0:'#fff3a0', c1:'#ff3d00', s0:.45*s, s1:.1, grav:-1.5});
  fx.emit({at, n:Math.round(12*s), spread:1.2, life:1.2, smoke:true, c0:'#4a3a33', c1:'#1a1412', s0:.4, s1:1.2*s, grav:-1.2, a:.55});
  fx.ring(at, '#ff8a3a', {r1:2*s});
}
function fiveStar(fx, at){ for (let k = 0; k < 5; k++){ const a = k/5*Math.PI*2 - Math.PI/2, v = new THREE.Vector3(Math.cos(a)*5, Math.sin(a)*5, 0).applyQuaternion(fx.cam.quaternion);
  fx.emit({at, v, n:14, life:.45, c0:'#fff3a0', c1:'#ff5a1f', s0:.5, s1:.15, drag:3, spread:.4}); } }
function splash(fx, at, s){
  fx.emit({at, n:Math.round(50*s), spread:3*s, v:new THREE.Vector3(0, 2.5, 0), life:.8, grav:9, c0:'#b8e2ff', c1:'#2a6fe0', s0:.26, s1:.14, drag:.6});
  fx.ring(at, '#bfe6ff', {r1:1.8*s});
}
function charge(fx, at, color){
  for (let k = 0; k < 30; k++){ const d = new THREE.Vector3(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(1.4);
    fx.emit({at:at.clone().add(d), v:d.clone().multiplyScalar(-3.2), n:1, life:.42, c0:color, c1:'#ffffff', s0:.12, s1:.3, drag:0}); }
  fx.flash(at, color, 5, .5);
}
function leafGeo(){ const sh = new THREE.Shape(); sh.moveTo(0, -.12); sh.quadraticCurveTo(.09, 0, 0, .12); sh.quadraticCurveTo(-.09, 0, 0, -.12); return new THREE.ShapeGeometry(sh); }
const LEAF = leafGeo();
async function leafStorm(fx, a, b, n){
  for (let k = 0; k < n; k++){
    const m = new THREE.Mesh(LEAF, new THREE.MeshLambertMaterial({color:k % 3 ? '#4caf50' : '#8bc34a', side:THREE.DoubleSide, emissive:'#1b5e20'}));
    const off = new THREE.Vector3(rr(-.9, .9), rr(-.6, .6), rr(-.9, .9)), ph = Math.random()*6;
    fx.add(m, .45, (q, m) => { m.position.lerpVectors(a, b, q).add(off.clone().multiplyScalar(Math.sin(q*Math.PI))); m.position.y += Math.sin(q*9 + ph)*.15; m.rotation.x += .4; m.rotation.z += .3; m.scale.setScalar(3.6); fx.emit({at:m.position, n:1, life:.25, c0:'#b6f07a', c1:'#2e7d32', s0:.18, s1:.02, glow:false}); });
    if (k % 3 === 0) Sound.play('hit_light', {vol:.25, rate:1.6});
    await wait(28);
  }
  await wait(380);
}
function leafBurst(fx, at, n){ fx.debris(at, {n, geo:LEAF, mat:new THREE.MeshLambertMaterial({color:'#66bb6a', side:THREE.DoubleSide, emissive:'#1b5e20'}), speed:3.5, lift:1.5, grav:3, life:1.1, scale:3}); }
async function shards(fx, a, b, n){
  for (let k = 0; k < n; k++){ const m = new THREE.Mesh(new THREE.ConeGeometry(.12, .6, 6), new THREE.MeshLambertMaterial({color:'#e8fcff', emissive:'#5ad1e6', transparent:true, opacity:.95}));
    m.geometry.rotateX(Math.PI/2); const off = new THREE.Vector3(rr(-.3, .3), rr(-.25, .25), 0);
    m.position.copy(a); m.lookAt(b); fx.add(m, .28, (q, m) => { m.position.lerpVectors(a.clone().add(off), b, q); });
    await wait(55); }
  await wait(260);
}
function punch(fx, at, big, color = '#fff3c4'){
  fx.flash(at, color, big ? 9 : 5, .18);
  fx.ring(at, color, {r0:.2, r1:big ? 2.8 : 1.8, dur:.32}); if (big) fx.ring(at, '#ffffff', {r0:.1, r1:1.6, dur:.22});
  // 별 모양 충격선
  for (let k = 0; k < (big ? 10 : 7); k++){ const ang = k/(big ? 10 : 7)*Math.PI*2 + Math.random()*.3; const v = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0).applyQuaternion(fx.cam.quaternion).multiplyScalar(big ? 7 : 5);
    fx.emit({at, v, n:3, life:.22, c0:'#ffffff', c1:color, s0:.35, s1:.05, drag:4}); }
}
function crescent(color){ return new THREE.Mesh(new THREE.TorusGeometry(.45, .06, 6, 30, Math.PI*.9), new THREE.MeshBasicMaterial({color, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending})); }
function jaws(fx, at){
  for (const s of [1, -1]){ const m = new THREE.Mesh(new THREE.TorusGeometry(.42, .05, 6, 24, Math.PI*.8), new THREE.MeshBasicMaterial({color:'#ffffff', transparent:true, depthWrite:false, blending:THREE.AdditiveBlending}));
    const g = new THREE.Group(); g.add(m); g.position.copy(at); g.lookAt(fx.cam.position); m.rotation.z = s > 0 ? Math.PI*1.1 : Math.PI*.1;
    fx.add(g, .3, (q, g) => { m.position.y = s*(.5 - Math.min(1, q*2.2)*.42); m.material.opacity = 1 - Math.max(0, q - .6)/.4; }); }
}
