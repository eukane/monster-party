// 포켓몬 모델: 불러오기, 툰 재질 + 외곽선, 동작 재생
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone as skClone} from 'three/addons/utils/SkeletonUtils.js';
import {ramp} from './world.js';
import {assetUrl} from './assets.js';

const loader = new GLTFLoader();
const cache = new Map();
export function fetchMon(file, onProgress){
  if (!cache.has(file)) cache.set(file, loader.loadAsync(assetUrl(file), onProgress).catch(e => { cache.delete(file); throw e; }));
  return cache.get(file);
}
// 실패해도 진행이 갈리지 않게: 3번 다시 시도하고, 그래도 안 되면 빈 모형으로 대신한다
export async function fetchMonSafe(file){
  for (let k = 0; k < 3; k++){ try { return await fetchMon(file); } catch (e) { await new Promise(r => setTimeout(r, 600*(k + 1))); } }
  const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(.5, 20, 14), new THREE.MeshToonMaterial({color:'#d9d9e6', gradientMap:ramp})); m.position.y = .5; g.add(m);
  return {scene:g, animations:[], stub:true};
}
function outlineMat(thick){
  const m = new THREE.MeshBasicMaterial({color:'#1d1a26', side:THREE.BackSide});
  m.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n transformed += normalize(normal) * ${thick.toFixed(5)};`); };
  return m;
}
export class Actor {
  constructor(gltf, height, ringColor){
    const model = skClone(gltf.scene);
    const box = new THREE.Box3().setFromObject(model), h = isFinite(box.max.y - box.min.y) && box.max.y > box.min.y ? box.max.y - box.min.y : 1;
    // 옆으로 넓은 포켓몬(꼬마돌 등)이 키 기준으로 너무 커지지 않게
    const wide = isFinite(box.max.x - box.min.x) ? Math.max(box.max.x - box.min.x, box.max.z - box.min.z) : 0, s = height / Math.max(h, wide*.4);
    const extra = [];
    model.traverse(o => {
      if (!o.isMesh) return;
      o.castShadow = true; o.frustumCulled = false;
      if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
      const old = o.material, eye = /eye/i.test(old.name || '') || (old.alphaTest || 0) > 0;
      o.material = new THREE.MeshToonMaterial({map:old.map, gradientMap:ramp, alphaTest:old.alphaTest || 0, transparent:false});
      if (o.isSkinnedMesh && !eye){ const ol = new THREE.SkinnedMesh(o.geometry, outlineMat(0.011 / s)); ol.bind(o.skeleton, o.bindMatrix); ol.frustumCulled = false; extra.push([o, ol]); }
    });
    for (const [src, ol] of extra){ ol.position.copy(src.position); ol.quaternion.copy(src.quaternion); ol.scale.copy(src.scale); src.parent.add(ol); }
    model.scale.setScalar(s); model.position.y = -box.min.y * s;
    this.model = model; this.height = height; this.dims = {h:h*s, w:(wide || h)*s};
    this.wrap = new THREE.Group(); this.wrap.add(model);
    if (ringColor){
      const ring = new THREE.Mesh(new THREE.RingGeometry(.42, .53, 36), new THREE.MeshBasicMaterial({color:ringColor, transparent:true, opacity:.9, depthWrite:false}));
      ring.rotation.x = -Math.PI/2; ring.position.y = .025; this.wrap.add(ring); this.ring = ring;
    }
    this.mixer = new THREE.AnimationMixer(model); this.acts = {};
    for (const c of gltf.animations) this.acts[c.name] = this.mixer.clipAction(c);
    // 떠다니는·헤엄치는 포켓몬은 대기/걷기 동작 이름이 다르다
    for (const [k, alts] of [['idle', ['flyidle', 'swimidle', 'battleidle']], ['walk', ['flywalk', 'swimwalk']]]) if (!this.acts[k]) for (const a of alts) if (this.acts[a]){ this.acts[k] = this.acts[a]; break; }
    if (this.acts.walk) this.acts.walk.timeScale = 1.35;
    this.now = null; this.after = null;
    this.mixer.addEventListener('finished', e => { if (e.action === this.acts[this.now] && this.after) this.play(this.after); });
    this.play('idle');
  }
  has(name){ return !!this.acts[name]; }
  play(name, once = false, after = 'idle'){
    const a = this.acts[name] || this.acts.idle; if (!a) return 0.8;
    const prev = this.acts[this.now];
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.enabled = true;
    if (prev && prev !== a) a.crossFadeFrom(prev, 0.18, false);
    a.play(); this.now = name; this.after = once ? after : null;
    return a.getClip().duration / (a.timeScale || 1);
  }
  update(dt){ this.mixer.update(dt); }
  faceTo(v){ const d = v.clone().sub(this.wrap.position); this.wrap.rotation.y = Math.atan2(d.x, d.z); }
}
