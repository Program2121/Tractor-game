// ============================================================
// main.js — लोडिंग (Jolt + गाड़ियाँ) और मुख्य लूप
// ============================================================
if (location.protocol === 'file:') showError('यह गेम file:// से नहीं चलेगा. GitHub Pages / Acode का सर्वर / python -m http.server से खोलो');

// ---------- लोडिंग ----------
let ready = false;
async function bootstrap() {
  showStatus('Jolt Physics लोड हो रहा है...', 'info', 60000);
  let tries = 0;
  while (!window.__initJolt && tries < 300) { await new Promise(r => setTimeout(r, 100)); tries++; }
  if (!window.__initJolt) { showError('Jolt Physics load नहीं हुआ. Internet चालू करके पेज दोबारा खोलो.'); return; }
  const Jolt = await window.__initJolt();
  const PW = createPhysicsWorld(Jolt);
  for (let i = 0; i < VEH_DEFS.length; i++) {
    const def = VEH_DEFS[i];
    showStatus('गाड़ियाँ लोड हो रही हैं (' + (i + 1) + '/' + VEH_DEFS.length + '): ' + def.name, 'info', 60000);
    try {
      const gltf = await parseGLB(def);
      const v = def.build(gltf, def);
      v.sim = createVehicleSim(PW, v.cfg, world);
      scene.add(v.group);
      vehicles.push(v);
    } catch (err) { showError(def.name + ': ' + (err.message || err)); console.error(err); }
  }
  if (!vehicles.length) return;
  // पार्क की गई गाड़ियाँ रेत में बैठें (settle), फिर चालू गाड़ी
  for (const v of vehicles) {
    if (v.def.start) continue;
    v.sim.activate(v.def.park.x * MT, v.def.park.z * MT, v.def.park.yaw, false);
    for (let k = 0; k < 150; k++) v.sim.step(1 / 120, { thr: 0, brake: 1, steer: 0, dir: 1 });
    v.sim.deactivate();
    v.update(0, lightsView, false, false);
  }
  active = vehicles.find(v => v.def.start) || vehicles[0];
  activeIndex = vehicles.indexOf(active); dustScale = 4 / active.cfg.wheels.length;
  const st = active.def.start || active.def.park;
  active.sim.activate(st.x * MT, st.z * MT, st.yaw, false);
  setRanges(active); buildCards();
  const cp = chasePose(active); camera.position.copy(cp.pos); controls.target.copy(cp.tgt);
  ready = true;
  showStatus('तैयार! 🔑 स्टार्ट दबाओ, एक्सीलरेटर दबाओ. 🚜 "बदलो" से दूसरी गाड़ी चुनो', 'ok', 7000);
}

// ---------- मुख्य लूप ----------
const clock = new THREE.Clock();
const PH = 1 / 120;
let acc = 0, frameNo = 0, prevYaw = 0;
const hud = document.getElementById('hud');
const _off = new THREE.Vector3(), shakeOff = new THREE.Vector3();
let smokeAcc = 0;

function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.1);
  frameNo++;
  camera.position.sub(shakeOff); shakeOff.set(0, 0, 0);
  if (ready) {
    const driving = (mode === 'drive');
    let tgt = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    if (ctrlMode === 'wheel') {
      if (!wheelActive) wheelAng *= Math.pow(0.004, dt);
      if (!tgt) tgt = -wheelAng / WHEEL_MAX;
      wheelG.style.transform = 'rotate(' + wheelAng + 'rad)';
    }
    steerIn += (tgt - steerIn) * Math.min(1, dt * 7);
    if (driving) { ctrl.steer = steerIn; ctrl.thr = input.fwd ? 1 : 0; ctrl.brake = input.back ? 1 : 0; }
    else { ctrl.steer = 0; ctrl.thr = 0; ctrl.brake = 1; }
    lightsView.brake = ctrl.brake; lightsView.dir = ctrl.dir; lightsView.head = lightState.head; lightsView.hazard = lightState.hazard;

    const sim = active.sim, S = sim.S;
    acc += dt;
    let steps = 0;
    while (acc >= PH && steps < 5) { sim.step(PH, ctrl); acc -= PH; steps++; }
    if (acc > PH) acc = 0;
    active.update(dt, lightsView, hoodOpenReq, true);

    const pxF = S.p[0] * FT, pzF = S.p[2] * FT;
    // शोरूम में खड़ी गाड़ियों का LOD भी चाहिए
    let lx = pxF, lz = pzF;
    if (!driving) { lx = controls.target.x; lz = controls.target.z; }
    if (frameNo % 5 === 0) updateLOD(lx, lz, driving ? 3 : 4);
    processDirty();

    // इंजन का धुआँ
    if (sim.eng.state !== 'off' && sim.eng.rpm > 100) {
      smokeAcc += dt * (3 + 22 * sim.eng.load * (0.3 + sim.eng.thr) + (sim.eng.state === 'crank' ? 18 : 0));
      while (smokeAcc >= 1) {
        smokeAcc -= 1;
        const ex = qrotArr(S.q, active.exhaust[0] - active.cfg.com[0], active.exhaust[1] - active.cfg.com[1], active.exhaust[2] - active.cfg.com[2]);
        const dark = Math.min(1, 0.25 + sim.eng.load * 0.9);
        emit(2, S.p[0] + ex[0], S.p[1] + ex[1], S.p[2] + ex[2], (Math.random() - 0.5) * 0.4 + 0.3, 1.1 + Math.random() * 0.8, (Math.random() - 0.5) * 0.4,
          1.0 + Math.random() * 0.8, 0.25, 1.5, 0.28 - 0.12 * dark + 0.1, 0.28 - 0.12 * dark + 0.1, 0.30 - 0.12 * dark + 0.1, 0.18 + 0.4 * dark);
      }
    }
    updateParticles(dt);
    audioUpdate(active, driving ? 1 : 0.35);

    // कैमरा
    if (mode === 'fly') updateFly(dt);
    else if (mode === 'view') { const v = vehicles[showIdx]; const vp = vehPos(v); controls.target.set(vp.x, vp.y + v.def.view.h * 0.32, vp.z); }
    else {
      const dyaw = S.yaw - prevYaw; prevYaw = S.yaw;
      _off.copy(camera.position).sub(controls.target);
      if (Math.abs(dyaw) < 1) _off.applyAxisAngle(Y_AXIS, dyaw);
      controls.target.set(pxF, S.p[1] * FT + 3.2, pzF);
      camera.position.copy(controls.target).add(_off);
    }
    sunLight.position.set(controls.target.x + 120, 230, controls.target.z + 90);
    sunLight.target.position.set(controls.target.x, controls.target.y, controls.target.z);

    if (frameNo % 6 === 0) {
      const sl = Math.abs(S.pitchDeg);
      hud.innerHTML = '<b>' + active.def.name + '</b><br>' +
        'गति <b>' + Math.abs(S.fwdSpeed * 3.6).toFixed(0) + '</b> km/h &nbsp; RPM <b>' + sim.eng.rpm.toFixed(0) + '</b>' + (active.cfg.gears ? ' &nbsp; गियर <b>' + S.gear + '</b>' : '') +
        ' &nbsp; लोड <b>' + Math.round(Math.min(1, sim.eng.load) * 100) + '%</b><br>' +
        'ढलान <b>' + sl.toFixed(0) + '°</b> &nbsp; धँसाव <b>' + (S.sinkRear * 39.37).toFixed(1) + '″</b> &nbsp; स्लिप <b>' + Math.round(S.wheelSlipAvg * 100) + '%</b>' +
        (S.stuck ? '<br><span style="color:#fca5a5">⚠ फँस गया! पीछे हटाओ / HP बढ़ाओ</span>' : '') +
        (sim.eng.state === 'off' ? '<br><span style="color:#fde68a">इंजन बंद है — 🔑 स्टार्ट दबाओ</span>' : '');
    }
  }
  controls.update();
  if (ready && active) {
    // इंजन-कंपन/झटके से कैमरा हल्का हिले
    if (mode === 'drive' && active.sim.eng.state === 'run') {
      const S = active.sim.S, e = active.sim.eng;
      let spin = 0; for (const w of active.sim.wheels) spin = Math.max(spin, Math.min(4, Math.abs(w.spin || 0)));
      const a = (0.012 + 0.03 * e.load + 0.012 * spin) * (active.def.vibe || 1) * (active.def.id === 'truck' ? 0.5 : 1);
      shakeOff.set((Math.random() - 0.5) * a, (Math.random() - 0.5) * a, (Math.random() - 0.5) * a);
      camera.position.add(shakeOff);
    }
    const gy = world.surface(camera.position.x * MT, camera.position.z * MT, 0) * FT + 3;
    if (camera.position.y < gy) camera.position.y = gy;
  } else if (camera.position.y < 2) camera.position.y = 2;
  renderer.render(scene, camera);
}
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateScale();
});
window.__dbg = { get active() { return active; }, vehicles, defGrid, chunkList, camera, controls, get mode() { return mode; }, driveVehicle, showVehicle, emitCount: () => pLife.filter(x => x > 0).length };
frame();
bootstrap();
