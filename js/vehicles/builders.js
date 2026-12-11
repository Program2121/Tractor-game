// ============================================================
// vehicles/builders.js — मॉडल से गाड़ी बनाना: ट्रैक्टर, लोडर (पहिये चीरना), ट्रक (rig से बॉडी)
// ============================================================
// ---------- गाड़ियाँ: बिल्डर ----------
const Y_AXIS = new THREE.Vector3(0, 1, 0), tmpQ = new THREE.Quaternion();
function findMat(root, name) {
  let found = null;
  root.traverse((o) => {
    if (!o.isMesh || found) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m && m.name === name) found = m; });
  });
  return found;
}
function meshesWithMat(root, name) {
  const r = [];
  root.traverse((o) => { if (o.isMesh && (Array.isArray(o.material) ? o.material : [o.material]).some(m => m && m.name === name)) r.push(o); });
  return r;
}
function setGlow(mat, hex, k) { if (mat && mat.emissive) { mat.emissive.setHex(hex); mat.emissiveIntensity = k; } }
function shadowAll(root) { root.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; c.frustumCulled = false; } }); }
function qrotArr(q, x, y, z) {
  const tx = 2 * (q[1] * z - q[2] * y), ty = 2 * (q[2] * x - q[0] * z), tz = 2 * (q[0] * y - q[1] * x);
  return [x + q[3] * tx + (q[1] * tz - q[2] * ty), y + q[3] * ty + (q[2] * tx - q[0] * tz), z + q[3] * tz + (q[0] * ty - q[1] * tx)];
}
// सभी गाड़ियों के लिए साझा पोज़ + कंपन (vibration)
function applyPose(v, dt, running, load, thr) {
  const S = v.sim.S, q = S.q;
  const o = qrotArr(q, v.cfg.com[0], v.cfg.com[1], v.cfg.com[2]);
  let jx = 0, jy = 0;
  if (running) {
    const amp = (0.006 + 0.010 * load + 0.004 * thr) * (v.def.vibe || 1);
    jx = (Math.random() - 0.5) * amp; jy = (Math.random() - 0.5) * amp;
  }
  v.group.position.set((S.p[0] - o[0] + jx) * FT, (S.p[1] - o[1] + jy) * FT, (S.p[2] - o[2]) * FT);
  v.group.quaternion.set(q[0], q[1], q[2], q[3]);
}

function buildTractorKind(gltf, def) {
  const root = gltf.scene; shadowAll(root); root.updateMatrixWorld(true);
  const get = (n) => root.getObjectByName(n);
  const names = ['Wheel_FL', 'Wheel_FR', 'Wheel_RL', 'Wheel_RR'];
  const nodes = names.map(get), sFL = get('Steer_FL'), sFR = get('Steer_FR');
  if (nodes.some(n => !n) || !sFL || !sFR) throw new Error(def.name + ': Wheel_/Steer_ पार्ट्स नहीं मिले');
  const wp = new THREE.Vector3();
  const wcfg = nodes.map((node, i) => {
    node.getWorldPosition(wp);
    const bb = new THREE.Box3().setFromObject(node), sz = new THREE.Vector3(); bb.getSize(sz);
    return { name: names[i], front: names[i].charAt(6) === 'F', local: [wp.x, wp.y, wp.z], R: sz.y / 2, b: Math.max(0.12, sz.x * 0.92) };
  });
  const box = new THREE.Box3().setFromObject(root);
  const zF = (wcfg[0].local[2] + wcfg[1].local[2]) / 2, zR = (wcfg[2].local[2] + wcfg[3].local[2]) / 2;
  const W = box.max.x - box.min.x, Lg = box.max.z - box.min.z;
  const com = [0, def.comY, zR + def.comFrac * (zF - zR)];
  const hull = [];
  [-1, 1].forEach((sx) => {
    hull.push([sx * W * 0.40, box.min.y + 0.4, box.max.z - 0.1]);
    hull.push([sx * W * 0.44, box.min.y + 0.45, box.min.z + 0.1]);
    hull.push([sx * W * 0.36, box.max.y - 0.05, zR + 0.2]);
  });
  const cfg = Object.assign({}, def.phys, { com, wheels: wcfg, hull, halfExtents: [W * 0.42, def.halfY || 0.55, Lg * 0.40] });
  const mats = { head: findMat(root, 'headlamp_lens'), tail: findMat(root, 'tail_lens'), brake: findMat(root, 'brake_lens'),
                 rev: findMat(root, 'reverse_lens'), amber: findMat(root, 'amber_lens'), tell: findMat(root, 'tell_headlights') };
  sFL.userData.baseQ = sFL.quaternion.clone(); sFR.userData.baseQ = sFR.quaternion.clone();
  // हेडलाइट की जगह: लेंस की bounding box से
  const spots = [];
  const lens = meshesWithMat(root, 'headlamp_lens');
  let sx = 0.17, sy = 0.85, sz = box.max.z - 0.05;
  if (lens.length) { const lb = new THREE.Box3(); lens.forEach(m => lb.expandByObject(m)); sx = Math.max(0.12, (lb.max.x - lb.min.x) / 2 - 0.05); sy = (lb.min.y + lb.max.y) / 2; sz = lb.max.z; }
  [-sx, sx].forEach((x) => {
    const s = new THREE.SpotLight(0xfff2cc, 0, 170, 0.6, 0.55, 1);
    s.position.set(x, sy, sz);
    const t = new THREE.Object3D(); t.position.set(x * 0.5, 0.25, sz + 6);
    root.add(s); root.add(t); s.target = t; spots.push(s);
  });
  let exhaust = [0.3, box.max.y * 0.6, zF + 0.3];
  const mf = meshesWithMat(root, 'muffler_steel');
  if (mf.length) { const mb = new THREE.Box3(); mf.forEach(m => mb.expandByObject(m)); exhaust = [(mb.min.x + mb.max.x) / 2, mb.max.y, (mb.min.z + mb.max.z) / 2]; }
  let mixer = null, hoodAction = null, hoodDur = 1, hoodT = 0;
  const hoodClip = (gltf.animations || []).find(c => c.name === 'Hood_Open');
  if (hoodClip) { mixer = new THREE.AnimationMixer(root); hoodAction = mixer.clipAction(hoodClip); hoodDur = hoodClip.duration || 1; hoodAction.play(); hoodAction.paused = true; hoodAction.time = 0; mixer.update(0); }
  const steerNode = get('SteeringWheel');
  const group = new THREE.Group(); group.scale.setScalar(FT); group.add(root);
  const v = { def, cfg, group, root, exhaust, hoodState: false };
  v.update = (dt, L, hoodReq, isActive) => {
    const S = v.sim.S, e = v.sim.eng;
    applyPose(v, dt, e.state === 'run', e.load, e.thr);
    tmpQ.setFromAxisAngle(Y_AXIS, S.steer);
    sFL.quaternion.copy(sFL.userData.baseQ).multiply(tmpQ); sFR.quaternion.copy(sFR.userData.baseQ).multiply(tmpQ);
    if (steerNode) steerNode.rotation.z = (S.steer / (cfg.dmax || 0.6)) * 2.6;
    for (let i = 0; i < 4; i++) nodes[i].rotation.x = -v.sim.wheels[i].angle;
    if (hoodAction) {
      const target = (isActive && hoodReq) ? 1 : (isActive ? 0 : hoodT);
      if (hoodT !== target) { hoodT = hoodT < target ? Math.min(target, hoodT + dt / 1.2) : Math.max(target, hoodT - dt / 1.2); hoodAction.time = hoodT * hoodDur; mixer.update(0); }
    }
    const blink = Math.floor(performance.now() / 285) % 2 === 0;
    const braking = L.brake > 0.2 && Math.abs(S.fwdSpeed) > 0.3, on = L.head && isActive;
    const reversing = isActive && L.dir < 0 && e.state === 'run';
    spots.forEach((s) => { s.intensity = on ? 2.8 : 0; });
    setGlow(mats.head, 0xfff2c0, on ? 1.8 : 0); setGlow(mats.tell, 0x33ff66, on ? 1.4 : 0);
    setGlow(mats.tail, 0xff1a10, braking && isActive ? 2.4 : (on ? 0.9 : 0)); setGlow(mats.brake, 0xff2a1a, braking && isActive ? 2.2 : (on ? 0.5 : 0));
    setGlow(mats.rev, 0xffffff, reversing ? 1.8 : 0); setGlow(mats.amber, 0xff8a00, (L.hazard && blink && isActive) ? 2.4 : 0);
  };
  return v;
}

// ---- Caterpillar व्हील-लोडर: मर्ज्ड पहियों को बाएँ/दाएँ में चीरकर अलग पहिये बनाना ----
function halfOfMesh(mesh, sign) {
  const g = mesh.geometry.clone();
  g.applyMatrix4(mesh.matrixWorld);
  const pos = g.attributes.position, src = g.index ? g.index.array : null, keep = [];
  const cnt = src ? src.length : pos.count;
  for (let t = 0; t < cnt; t += 3) {
    const a = src ? src[t] : t, b = src ? src[t + 1] : t + 1, c = src ? src[t + 2] : t + 2;
    const cx = (pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3;
    if ((cx > 0) === (sign > 0)) keep.push(a, b, c);
  }
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
  const bb = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let i = 0; i < keep.length; i++) { v.fromBufferAttribute(pos, keep[i]); bb.expandByPoint(v); }
  return { g, bb };
}
function buildLoaderKind(gltf, def) {
  const root = gltf.scene; shadowAll(root); root.updateMatrixWorld(true);
  const parts = { front: ['Plane013', 'Plane015'], rear: ['Plane012', 'Plane014'] };
  const wheelsV = [], wcfg = [];
  const order = [['FL', 'front', 1], ['FR', 'front', -1], ['RL', 'rear', 1], ['RR', 'rear', -1]];
  order.forEach(([nm, axle, sign]) => {
    const tireM = root.getObjectByName(parts[axle][0]), rimM = root.getObjectByName(parts[axle][1]);
    if (!tireM || !rimM) throw new Error('Loader: पहिये के मेश नहीं मिले');
    const th = halfOfMesh(tireM, sign), rh = halfOfMesh(rimM, sign);
    const c = new THREE.Vector3(); th.bb.getCenter(c);
    const sz = new THREE.Vector3(); th.bb.getSize(sz);
    const steerG = new THREE.Group(); steerG.position.copy(c);
    const spinG = new THREE.Group(); steerG.add(spinG);
    [[th.g, tireM.material], [rh.g, rimM.material]].forEach(([g, m]) => {
      g.translate(-c.x, -c.y, -c.z);
      const me = new THREE.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; me.frustumCulled = false; spinG.add(me);
    });
    root.add(steerG);
    wheelsV.push({ steerG, spinG, front: axle === 'front' });
    wcfg.push({ name: nm, front: axle === 'front', local: [c.x, c.y, c.z], R: sz.y / 2, b: Math.max(0.3, sz.x * 0.95) });
  });
  ['Plane012', 'Plane013', 'Plane014', 'Plane015'].forEach(n => { const o = root.getObjectByName(n); if (o) o.visible = false; });
  const zF = (wcfg[0].local[2] + wcfg[1].local[2]) / 2, zR = (wcfg[2].local[2] + wcfg[3].local[2]) / 2;
  const com = [0, 1.3, zR + 0.45 * (zF - zR)];
  const hull = [[1.3, 0.7, 4.5], [-1.3, 0.7, 4.5], [1.5, 0.9, -3.6], [-1.5, 0.9, -3.6], [1.0, 3.9, 0.5], [-1.0, 3.9, 0.5]];
  const cfg = Object.assign({}, def.phys, { com, wheels: wcfg, hull, halfExtents: [1.4, 1.0, 3.5] });
  const spots = [];
  [-0.9, 0.9].forEach((x) => {
    const s = new THREE.SpotLight(0xfff2cc, 0, 190, 0.6, 0.55, 1); s.position.set(x, 2.6, 3.9);
    const t = new THREE.Object3D(); t.position.set(x * 0.6, 0.5, 12); root.add(s); root.add(t); s.target = t; spots.push(s);
  });
  const group = new THREE.Group(); group.scale.setScalar(FT); group.add(root);
  const v = { def, cfg, group, root, exhaust: [-0.9, 3.6, -1.9] };
  v.update = (dt, L, hoodReq, isActive) => {
    const S = v.sim.S, e = v.sim.eng;
    applyPose(v, dt, e.state === 'run', e.load, e.thr);
    for (let i = 0; i < 4; i++) {
      const w = wheelsV[i];
      w.steerG.rotation.y = w.front ? S.steer : 0;
      w.spinG.rotation.x = v.sim.wheels[i].angle;
    }
    const on = L.head && isActive;
    spots.forEach((s) => { s.intensity = on ? 3.2 : 0; });
  };
  return v;
}

// ---- 6x6 ट्रक: gltf.glb में सिर्फ़ rig है (कोई मेश नहीं) → rig की पहिया-जगहों पर सादा बॉडी बनाई ----
function buildTruckKind(gltf, def) {
  const SC = 1.9;
  let pts = null;
  try {
    const r = gltf.scene; r.updateMatrixWorld(true);
    const names = ['DEF-WheelFtL', 'DEF-WheelFtR', 'DEF-WheelBkL', 'DEF-WheelBkR', 'DEF-WheelBkL001', 'DEF-WheelBkR001'];
    const wp = new THREE.Vector3(); const arr = [];
    for (const n of names) { const o = r.getObjectByName(n); if (!o) throw new Error('missing ' + n); o.getWorldPosition(wp); arr.push(wp.clone()); }
    const zc = (arr[0].z + arr[1].z) / 2;
    pts = arr.map(p => ({ x: (p.z - zc) * SC, y: Math.max(0.3, p.y * SC), z: -p.x * SC }));      // rig का आगे -X है → हमारा आगे +Z
  } catch (e) { pts = null; }
  if (!pts) pts = [{ x: 0.9, y: 0.42, z: 2.24 }, { x: -0.9, y: 0.42, z: 2.24 }, { x: 0.9, y: 0.42, z: -1.2 }, { x: -0.9, y: 0.42, z: -1.2 }, { x: 0.9, y: 0.42, z: -2.17 }, { x: -0.9, y: 0.42, z: -2.17 }];
  // हर पहिये को बाएँ(+x)/दाएँ में तय करो और क्रम: आगे L,R, फिर पीछे
  const front = pts.slice(0, 2).sort((a, b) => b.x - a.x), mid = pts.filter((p, i) => i === 2 || i === 3).sort((a, b) => b.x - a.x), rear = pts.filter((p, i) => i === 4 || i === 5).sort((a, b) => b.x - a.x);
  const ordered = [front[0], front[1], mid[0], mid[1], rear[0], rear[1]];
  const R = 0.42, bW = 0.30;
  const group = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.35, metalness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.4 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.1, metalness: 0.8 });
  const tireM = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.95 }), rimM = new THREE.MeshStandardMaterial({ color: 0xc7ccd1, roughness: 0.3, metalness: 0.8 });
  const headM = new THREE.MeshStandardMaterial({ color: 0xf5f5dc, emissive: 0x000000 }), tailM = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0x000000 });
  const revM = new THREE.MeshStandardMaterial({ color: 0xdddddd, emissive: 0x000000 }), amberM = new THREE.MeshStandardMaterial({ color: 0x9a5b00, emissive: 0x000000 });
  const box = (w, h, d, m, x, y, z) => { const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; group.add(me); return me; };
  box(1.7, 0.45, 5.7, paint, 0, 0.78, -0.3);          // चेसिस/बॉडी
  box(1.62, 0.95, 1.9, paint, 0, 1.45, 0.95);         // केबिन
  box(1.5, 0.5, 0.05, glass, 0, 1.55, 1.92);          // विंडस्क्रीन
  box(1.64, 0.40, 1.5, paint, 0, 1.05, 2.15);         // बोनट
  box(1.7, 0.12, 2.7, dark, 0, 1.05, -1.7);           // ट्रॉली-फ़र्श
  box(0.08, 0.4, 2.7, paint, 0.85, 1.25, -1.7); box(0.08, 0.4, 2.7, paint, -0.85, 1.25, -1.7); box(1.7, 0.4, 0.08, paint, 0, 1.25, -3.0);
  box(1.8, 0.22, 0.2, dark, 0, 0.55, 3.1); box(1.8, 0.2, 0.2, dark, 0, 0.55, -3.1);
  [-0.62, 0.62].forEach(x => { box(0.3, 0.14, 0.06, headM, x, 0.98, 2.92); box(0.3, 0.14, 0.06, tailM, x, 0.98, -3.03); box(0.12, 0.1, 0.05, revM, x * 0.7, 0.62, -3.03); box(0.12, 0.1, 0.05, amberM, x * 1.12, 1.0, -3.03); });
  const wv = [];
  ordered.forEach((p, i) => {
    const steerG = new THREE.Group(); steerG.position.set(p.x, p.y, p.z);
    const spinG = new THREE.Group(); steerG.add(spinG);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(R, R, bW, 24), tireM); tire.rotation.z = Math.PI / 2; tire.castShadow = true; spinG.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.58, R * 0.58, bW + 0.02, 12), rimM); rim.rotation.z = Math.PI / 2; spinG.add(rim);
    const nut = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.04, 0.08, 0.5 * R), dark); spinG.add(nut);        // घूमता हुआ दिखे इसलिए निशान
    group.add(steerG); wv.push({ steerG, spinG, front: i < 2 });
  });
  const wcfg = ordered.map((p, i) => ({ name: ['FL', 'FR', 'ML', 'MR', 'RL', 'RR'][i], front: i < 2, local: [p.x, p.y, p.z], R, b: bW }));
  const com = [0, 0.85, (wcfg[0].local[2] * 0.45 + wcfg[2].local[2] * 0.3 + wcfg[4].local[2] * 0.25)];
  const hull = [[0.85, 0.45, 3.1], [-0.85, 0.45, 3.1], [0.9, 0.5, -3.0], [-0.9, 0.5, -3.0], [0.8, 2.0, 0.5], [-0.8, 2.0, 0.5]];
  const cfg = Object.assign({}, def.phys, { com, wheels: wcfg, hull, halfExtents: [0.9, 0.5, 2.7] });
  const spots = [];
  [-0.62, 0.62].forEach((x) => {
    const s = new THREE.SpotLight(0xfff2cc, 0, 190, 0.5, 0.5, 1); s.position.set(x, 1.0, 3.0);
    const t = new THREE.Object3D(); t.position.set(x * 0.7, 0.5, 14); group.add(s); group.add(t); s.target = t; spots.push(s);
  });
  const outer = new THREE.Group(); outer.scale.setScalar(FT); outer.add(group);
  const v = { def, cfg, group: outer, root: group, exhaust: [-0.6, 0.55, -2.9] };
  v.update = (dt, L, hoodReq, isActive) => {
    const S = v.sim.S, e = v.sim.eng;
    applyPose(v, dt, e.state === 'run', e.load, e.thr);
    for (let i = 0; i < 6; i++) { wv[i].steerG.rotation.y = wv[i].front ? S.steer : 0; wv[i].spinG.rotation.x = v.sim.wheels[i].angle; }
    const blink = Math.floor(performance.now() / 285) % 2 === 0;
    const braking = L.brake > 0.2 && Math.abs(S.fwdSpeed) > 0.3, on = L.head && isActive;
    spots.forEach((s) => { s.intensity = on ? 3.0 : 0; });
    setGlow(headM, 0xfff2c0, on ? 2.2 : 0);
    setGlow(tailM, 0xff1a10, (braking && isActive) ? 2.6 : (on ? 1.0 : 0));
    setGlow(revM, 0xffffff, (isActive && L.dir < 0 && e.state === 'run') ? 2.0 : 0);
    setGlow(amberM, 0xff8a00, (L.hazard && blink && isActive) ? 2.6 : 0);
  };
  return v;
}
