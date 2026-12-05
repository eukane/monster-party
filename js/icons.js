// 상점·가방 물건 그림: 3D 물건을 작은 그림으로 한 번 찍어 둔다
import * as THREE from 'three';
import {renderer, toon} from './world.js';
import {makeBall} from './fx.js';

const S = 160;
export const ICON = {};
function dieFace(n){ const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#ff7a1a'; const P = {1:[[32,32]], 2:[[18,18],[46,46]], 3:[[16,16],[32,32],[48,48]]}[n]; for (const [x, y] of P){ g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
function build(id){
  const g = new THREE.Group();
  if (id === 'superball' || id === 'hyperball' || id === 'poke'){ const b = makeBall(id); b.scale.setScalar(2.8); b.rotation.set(.25, -.5, 0); g.add(b); }
  if (id === 'berry'){ // 빨간 열매 + 잎
    const b = new THREE.Mesh(new THREE.SphereGeometry(.42, 24, 16), toon('#e0466a')); b.scale.set(1, .92, 1); g.add(b);
    const shine = new THREE.Mesh(new THREE.SphereGeometry(.1, 12, 8), new THREE.MeshBasicMaterial({color:'#ffd6e0'})); shine.position.set(-.16, .16, .34); g.add(shine);
    for (const s of [-1, 1]){ const leaf = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 8), toon('#3fae4a')); leaf.scale.set(1, .35, .6); leaf.position.set(s*.16, .44, 0); leaf.rotation.z = s*.5; g.add(leaf); }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(.03, .04, .2, 8), toon('#6a4220')); stem.position.y = .46; g.add(stem); g.rotation.x = .2;
  }
  if (id === 'dice2'){ for (const [x, y, r, n] of [[-.28, -.08, .5, 2], [.3, .1, -.6, 3]]){ const mats = [1,2,3,1,2,3].map(k => new THREE.MeshLambertMaterial({map:dieFace(k === 1 ? n : k)}));
    const d = new THREE.Mesh(new THREE.BoxGeometry(.46, .46, .46), mats); d.position.set(x, y, 0); d.rotation.set(.5, r, .2); g.add(d); } }
  if (id === 'candy'){ // 사탕 포장
    const body = new THREE.Mesh(new THREE.SphereGeometry(.3, 24, 16), toon('#5ac8fa')); body.scale.set(1.3, 1, 1); g.add(body);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(.3, .05, 8, 30), toon('#ffffff')); stripe.rotation.y = Math.PI/2; g.add(stripe);
    for (const s of [-1, 1]){ const w = new THREE.Mesh(new THREE.ConeGeometry(.22, .34, 12), toon('#9fe0ff')); w.rotation.z = s*Math.PI/2; w.position.x = s*.5; g.add(w); }
    g.rotation.set(.2, .3, .25);
  }
  return g;
}
export function makeIcons(){
  const sc = new THREE.Scene(); sc.add(new THREE.HemisphereLight('#ffffff', '#8a8aa0', 1.4)); const d = new THREE.DirectionalLight('#ffffff', 2.2); d.position.set(2, 3, 4); sc.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 20); cam.position.set(0, 0, 3.6); cam.lookAt(0, 0, 0);
  const rt = new THREE.WebGLRenderTarget(S, S, {colorSpace:THREE.SRGBColorSpace}); const buf = new Uint8Array(S*S*4);
  const prevTarget = renderer.getRenderTarget(), prevColor = new THREE.Color(); renderer.getClearColor(prevColor); const prevA = renderer.getClearAlpha();
  for (const id of ['poke','superball','hyperball','berry','dice2','candy']){
    const g = build(id); sc.add(g);
    renderer.setRenderTarget(rt); renderer.setClearColor('#000000', 0); renderer.clear(); renderer.render(sc, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, S, S, buf);
    const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), img = x.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(buf.subarray((S - 1 - y)*S*4, (S - y)*S*4), y*S*4);
    x.putImageData(img, 0, 0); ICON[id] = c.toDataURL(); sc.remove(g);
  }
  renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevColor, prevA); rt.dispose();
}
