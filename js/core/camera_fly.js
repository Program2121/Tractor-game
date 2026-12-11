// ============================================================
// core/camera_fly.js — शोरूम की कैमरा-उड़ान (घूमते हुए गाड़ी तक)
// ============================================================
// ---------- कैमरा उड़ान (FS-स्टाइल: घूमते हुए गाड़ी की ओर) ----------
let fly = null;
function flyTo(toPos, toTgt, dur, onDone) {
  fly = { t: 0, dur, fromPos: camera.position.clone(), fromTgt: controls.target.clone(), toPos, toTgt, onDone };
  controls.autoRotate = false; mode = 'fly'; document.body.classList.add('showmode');
}
function updateFly(dt) {
  if (!fly) return;
  fly.t += dt;
  const u = Math.min(1, fly.t / fly.dur), e = u * u * u * (u * (u * 6 - 15) + 10);
  const tgt = fly.fromTgt.clone().lerp(fly.toTgt, e);
  const o0 = fly.fromPos.clone().sub(fly.fromTgt), o1 = fly.toPos.clone().sub(fly.toTgt);
  const r0 = Math.hypot(o0.x, o0.z), r1 = Math.hypot(o1.x, o1.z);
  const a0 = Math.atan2(o0.x, o0.z);
  let da = Math.atan2(o1.x, o1.z) - a0;
  while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  if (Math.abs(da) < 1.0) da += (da >= 0 ? 1 : -1) * 2 * Math.PI * 0.45;              // आधा-चक्कर घूमते हुए पहुँचो
  const ang = a0 + da * e, r = r0 + (r1 - r0) * e;
  const y = o0.y + (o1.y - o0.y) * e + 14 * Math.sin(Math.PI * e);
  camera.position.set(tgt.x + r * Math.sin(ang), tgt.y + y, tgt.z + r * Math.cos(ang));
  controls.target.copy(tgt);
  if (u >= 1) { const cb = fly.onDone; fly = null; if (cb) cb(); }
}
