// ============================================================
// ui/controls.js — बटन, स्टीयरिंग-व्हील, कीबोर्ड, सेटिंग पैनल
// ============================================================
// ---------- इनपुट / UI ----------
const input = { fwd: false, back: false, left: false, right: false };
const ctrl = { thr: 0, brake: 0, steer: 0, dir: 1 };
const lightState = { head: false, hazard: false, night: false };
let steerIn = 0, mode = 'drive';                       // drive | fly | view
let hoodOpenReq = false;

function bindToggle(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener('click', () => el.classList.toggle('on', !!fn()));
}
bindToggle('btn-head', () => (lightState.head = !lightState.head));
bindToggle('btn-hazard', () => (lightState.hazard = !lightState.hazard));
bindToggle('btn-night', () => {
  lightState.night = !lightState.night;
  scene.background.setHex(lightState.night ? 0x0a1226 : 0xa2d5f7);
  hemiLight.intensity = lightState.night ? 0.14 : 0.8;
  sunLight.intensity = lightState.night ? 0.1 : 1.55;
  return lightState.night;
});
bindToggle('btn-hood', () => (hoodOpenReq = !hoodOpenReq));
bindToggle('btn-dir', () => {
  ctrl.dir = -ctrl.dir;
  document.getElementById('btn-dir').innerHTML = ctrl.dir > 0 ? '⬆️<small>आगे</small>' : '⬇️<small>पीछे</small>';
  return ctrl.dir < 0;
});
document.getElementById('btn-start').addEventListener('click', () => {
  audioInit();
  const v = active;
  if (v && v.sim.eng.state === 'off') { v.sim.startEngine(); showStatus('इंजन स्टार्ट हो रहा है...', 'info', 1500); }
});
document.getElementById('btn-stop').addEventListener('click', () => { if (active) { active.sim.stopEngine(); showStatus('इंजन बंद', 'info', 1500); } });
document.getElementById('btn-reset').addEventListener('click', () => {
  if (active) { active.sim.activate(active.def.start ? active.def.start.x * MT : active.sim.S.p[0], active.def.start ? active.def.start.z * MT : active.sim.S.p[2], active.def.start ? active.def.start.yaw : active.sim.S.yaw, !active.def.start); }
});
document.getElementById('btn-set').addEventListener('click', () => {
  const p = document.getElementById('setPanel');
  p.style.display = p.style.display === 'block' ? 'none' : 'block';
});

const hpEl = document.getElementById('set-hp'), massEl = document.getElementById('set-mass');
const sandEl = document.getElementById('set-sand'), awdEl = document.getElementById('set-awd'), volEl = document.getElementById('set-vol');
function refreshLabels() {
  document.getElementById('lab-hp').textContent = hpEl.value + ' HP';
  document.getElementById('lab-mass').textContent = massEl.value + ' kg';
  document.getElementById('lab-vol').textContent = Math.round(volEl.value * 100) + '%';
}
hpEl.addEventListener('input', () => { refreshLabels(); if (active) active.sim.S.hp = +hpEl.value; });
massEl.addEventListener('change', () => { refreshLabels(); if (active) active.sim.setMass(+massEl.value); });
massEl.addEventListener('input', refreshLabels);
sandEl.addEventListener('change', () => { world.sand = SANDS[sandEl.value]; });
awdEl.addEventListener('change', () => { if (active) active.sim.S.awd = awdEl.checked; });
volEl.addEventListener('input', () => { refreshLabels(); audio.vol = +volEl.value; if (audio.master) audio.master.gain.value = audio.vol; });
document.getElementById('set-clear').addEventListener('click', () => { clearTracks(); showStatus('पटरियाँ मिटा दीं', 'ok', 1500); });
refreshLabels();

const WHEEL_MAX = 2.1;
let ctrlMode = 'buttons';
try { if (localStorage.getItem('ctrlMode') === 'wheel') ctrlMode = 'wheel'; } catch (e) {}
const btnLeft = document.getElementById('btn-left'), btnRight = document.getElementById('btn-right');
const wheelUI = document.getElementById('wheelUI'), wheelG = document.getElementById('wheelG');
const btnMode = document.getElementById('btn-mode');
let wheelAng = 0, wheelActive = false, wheelPid = null, wheelLast = 0;
function applyMode() {
  const w = ctrlMode === 'wheel';
  btnLeft.style.display = w ? 'none' : 'flex';
  btnRight.style.display = w ? 'none' : 'flex';
  wheelUI.style.display = w ? 'block' : 'none';
  btnMode.innerHTML = w ? '🎡<small>स्टीयरिंग</small>' : '🎮<small>बटन</small>';
  input.left = false; input.right = false; wheelAng = 0;
  try { localStorage.setItem('ctrlMode', ctrlMode); } catch (e) {}
}
btnMode.addEventListener('click', () => { ctrlMode = ctrlMode === 'wheel' ? 'buttons' : 'wheel'; applyMode(); });
function pointerAngle(e) {
  const r = wheelUI.getBoundingClientRect();
  return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
}
wheelUI.addEventListener('pointerdown', (e) => {
  e.preventDefault(); wheelActive = true; wheelPid = e.pointerId;
  try { wheelUI.setPointerCapture(e.pointerId); } catch (_) {}
  wheelLast = pointerAngle(e);
});
wheelUI.addEventListener('pointermove', (e) => {
  if (!wheelActive || e.pointerId !== wheelPid) return;
  const a = pointerAngle(e);
  let d = a - wheelLast;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  wheelLast = a;
  wheelAng = Math.max(-WHEEL_MAX, Math.min(WHEEL_MAX, wheelAng + d));
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => wheelUI.addEventListener(ev, (e) => { if (e.pointerId === wheelPid) wheelActive = false; }));
function holdBtn(id, key) {
  const el = document.getElementById(id);
  const on = (e) => { e.preventDefault(); input[key] = true; el.classList.add('down'); try { el.setPointerCapture(e.pointerId); } catch (_) {} };
  const off = () => { input[key] = false; el.classList.remove('down'); };
  el.addEventListener('pointerdown', on);
  ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave'].forEach(ev => el.addEventListener(ev, off));
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}
holdBtn('btn-gas', 'fwd'); holdBtn('btn-brake', 'back'); holdBtn('btn-left', 'left'); holdBtn('btn-right', 'right');
const keyMap = { w: 'fwd', arrowup: 'fwd', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' };
window.addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if (keyMap[k]) input[keyMap[k]] = true;
  const tog = { l: 'btn-head', k: 'btn-hazard', n: 'btn-night', o: 'btn-hood', m: 'btn-mode', r: 'btn-dir', t: 'btn-start', y: 'btn-stop', v: 'btn-veh' };
  if (tog[k] && !e.repeat) document.getElementById(tog[k]).click();
});
window.addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); if (keyMap[k]) input[keyMap[k]] = false; });
applyMode();
