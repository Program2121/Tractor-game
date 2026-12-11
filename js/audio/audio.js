// ============================================================
// audio/audio.js — WebAudio जोड़-तोड़ (AudioWorklet + बैकअप), रेत/बीप की आवाज़
// ============================================================
// ---------- इंजन की आवाज़ (WebAudio: असली डीज़ल जैसी फायरिंग-पल्स सिंथेसिस) ----------
const audio = { ctx: null, master: null, vol: 0.8, node: null, dsp: null, sand: null, beep: null, beepG: null, ready: false, tSend: 0 };
function noiseBuffer(ctx) {
  const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
async function audioInit() {
  if (audio.ctx) { try { audio.ctx.resume(); } catch (e) {} return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC(); audio.ctx = ctx;
  const master = ctx.createGain(); master.gain.value = audio.vol; master.connect(ctx.destination); audio.master = master;
  const src = EngineDSP.toString();                  // engine-dsp.js की क्लास का सोर्स
  const EngineDSP = new Function(src + ';return EngineDSP;')();
  let done = false;
  try {
    if (ctx.audioWorklet && typeof AudioWorkletNode !== 'undefined') {
      const code = src + '\nclass EngineProc extends AudioWorkletProcessor { constructor(){ super(); this.d = new EngineDSP(sampleRate); this.port.onmessage = (e) => this.d.setParams(e.data); }\n' +
        ' process(inputs, outputs){ const o = outputs[0][0]; this.d.process(o, o.length); return true; } }\nregisterProcessor("engine-proc", EngineProc);';
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      audio.node = new AudioWorkletNode(ctx, 'engine-proc', { numberOfInputs: 0, outputChannelCount: [1] });
      audio.node.connect(master); done = true;
    }
  } catch (e) { done = false; }
  if (!done) {                                         // पुराने WebView के लिए बैकअप
    audio.dsp = new EngineDSP(ctx.sampleRate);
    const sp = ctx.createScriptProcessor(2048, 0, 1);
    sp.onaudioprocess = (e) => { audio.dsp.process(e.outputBuffer.getChannelData(0), 2048); };
    sp.connect(master); audio.node = sp;
  }
  const nb = noiseBuffer(ctx);
  const n2 = ctx.createBufferSource(); n2.buffer = nb; n2.loop = true; n2.start();
  const lp2 = ctx.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 1700;
  audio.sand = ctx.createGain(); audio.sand.gain.value = 0;
  n2.connect(lp2); lp2.connect(audio.sand); audio.sand.connect(master);
  const bo = ctx.createOscillator(); bo.type = 'square'; bo.frequency.value = 1050; bo.start();
  audio.beepG = ctx.createGain(); audio.beepG.gain.value = 0; bo.connect(audio.beepG); audio.beepG.connect(master);
  audio.ready = true;
}
function audioUpdate(v, factor) {
  if (!audio.ready || !v) return;
  const t = audio.ctx.currentTime, e = v.sim.eng, S = v.sim.S;
  audio.tSend += 1;
  if (audio.tSend % 2 === 0) {
    const p = Object.assign({}, v.def.snd, { rpm: e.rpm, load: Math.min(1, e.load), thr: e.thr, run: e.state === 'run' ? 1 : 0, crank: e.state === 'crank' ? 1 : 0 });
    p.vol = (v.def.snd.vol || 1) * factor;
    if (audio.dsp) audio.dsp.setParams(p); else audio.node.port.postMessage(p);
  }
  let spin = 0; for (const w of v.sim.wheels) spin = Math.max(spin, Math.abs(w.spin || 0));
  const sv = (Math.min(1, Math.abs(S.fwdSpeed) / 6) * 0.07 + Math.min(1, spin / 4) * 0.16) * factor;
  audio.sand.gain.setTargetAtTime(sv, t, 0.08);
  const beep = (v.def.beeper && e.state === 'run' && ctrl.dir < 0 && factor > 0.5 && (Math.floor(performance.now() / 450) % 2 === 0)) ? 0.05 : 0;
  audio.beepG.gain.setTargetAtTime(beep, t, 0.01);
}
