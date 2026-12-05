// 소리: 첫 터치에서 켜고, 브금은 앞뒤 무음을 잘라 끊김 없이 반복
const SFX = ['dice','tick','step1','step2','coin','coins','lose','banner','question','select','balldrop','wobble','catch','fail','badge','appear','win','signal','falsestart','throw','confirm','sparkle','fx_ballopen','fx_beam','fx_boom','fx_elec','fx_fire','fx_ice','fx_ko','fx_metal','fx_psy','fx_rock','fx_slime','fx_water','fx_wind','fx_zap','hit_heavy','hit_light'];
let ctx = null, master, musicBus, sfxBus, muted = false;
const buffers = {}, loops = {};
let current = null;
try { muted = localStorage.getItem('mp_muted') === '1'; } catch (e) {}

async function load(name){
  if (buffers[name]) return buffers[name];
  const res = await fetch(`audio/${name}.mp3`);
  const buf = await ctx.decodeAudioData(await res.arrayBuffer());
  buffers[name] = buf; return buf;
}
function trim(buf){
  const d = buf.getChannelData(0); const th = 0.0015;
  let a = 0, b = d.length - 1;
  while (a < d.length && Math.abs(d[a]) < th) a++;
  while (b > a && Math.abs(d[b]) < th) b--;
  return [a / buf.sampleRate, (b + 1) / buf.sampleRate];
}

export const Sound = {
  get ready(){ return !!ctx; },
  get muted(){ return muted; },
  async unlock(){
    if (ctx) { if (ctx.state === 'suspended') await ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = muted ? 0 : 1; master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.55; musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    if (ctx.state === 'suspended') await ctx.resume();
    Promise.all(SFX.map(n => load(n).catch(() => null)));
  },
  play(name, {vol = 1, rate = 1, delay = 0} = {}){
    if (!ctx || !buffers[name]) { if (ctx) load(name).catch(()=>{}); return; }
    const src = ctx.createBufferSource(); src.buffer = buffers[name]; src.playbackRate.value = rate;
    const g = ctx.createGain(); g.gain.value = vol; src.connect(g); g.connect(sfxBus);
    src.start(ctx.currentTime + delay);
  },
  async music(name, fade = 1.2){
    if (!ctx) return;
    if (current && current.name === name) return;
    const old = current; current = {name};
    if (old && old.gain){ const t = ctx.currentTime; old.gain.gain.cancelScheduledValues(t); old.gain.gain.setValueAtTime(old.gain.gain.value, t); old.gain.gain.linearRampToValueAtTime(0, t + fade); setTimeout(() => { try { old.src.stop(); } catch(e) {} }, fade * 1000 + 100); }
    if (!name) { current = null; return; }
    let buf; try { buf = await load(name); } catch (e) { return; }
    if (!current || current.name !== name) return;
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const [a, b] = loops[name] || (loops[name] = trim(buf)); src.loopStart = a; src.loopEnd = b;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(musicBus);
    src.start(0, a); g.gain.linearRampToValueAtTime(1, ctx.currentTime + fade);
    current.src = src; current.gain = g;
  },
  duck(on){ if (!ctx) return; const t = ctx.currentTime; musicBus.gain.cancelScheduledValues(t); musicBus.gain.setValueAtTime(musicBus.gain.value, t); musicBus.gain.linearRampToValueAtTime(on ? 0.18 : 0.55, t + 0.25); },
  toggleMute(){
    muted = !muted; try { localStorage.setItem('mp_muted', muted ? '1' : '0'); } catch (e) {}
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.05);
    return muted;
  }
};
