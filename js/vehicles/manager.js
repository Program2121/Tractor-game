// ============================================================
// vehicles/manager.js — गाड़ियों की सूची, चालू गाड़ी, पोज़/कैमरा-पोज़
// ============================================================
const vehicles = [];
let active = null, activeIndex = 0;
const lightsView = { brake: 0, dir: 1, head: false, hazard: false };

function parseGLB(def) {
  return fetch(def.file).then((r) => {
    if (!r.ok) throw new Error(def.name + ': ' + def.file + ' नहीं मिली (' + r.status + ')');
    return r.arrayBuffer();
  }).then((buf) => new Promise((resolve, reject) => {
    const loader = new THREE.GLTFLoader();
    if (def.draco) {
      if (!THREE.DRACOLoader) return reject(new Error('DRACOLoader load नहीं हुआ'));
      const dl = new THREE.DRACOLoader(); dl.setDecoderPath('libs/draco/'); loader.setDRACOLoader(dl);
    }
    loader.parse(buf, '', resolve, reject);
  }));
}

function setRanges(v) {
  hpEl.min = v.def.ranges.hp[0]; hpEl.max = v.def.ranges.hp[1]; hpEl.value = v.sim.S.hp;
  massEl.min = v.def.ranges.mass[0]; massEl.max = v.def.ranges.mass[1]; massEl.value = v.cfg.mass;
  awdEl.checked = v.sim.S.awd; refreshLabels();
}
function vehPos(v) { const S = v.sim.S; return new THREE.Vector3(S.p[0] * FT, S.p[1] * FT, S.p[2] * FT); }
function poseRel(v, lx, ly, lz) {                                     // गाड़ी के yaw के हिसाब से ऑफ़सेट (फुट)
  const y = v.sim.S.yaw, c = Math.cos(y), s = Math.sin(y), p = vehPos(v);
  return new THREE.Vector3(p.x + lx * c + lz * s, p.y + ly, p.z - lx * s + lz * c);
}
function viewPose(v) { const d = v.def.view.d; return { pos: poseRel(v, d * 0.55, v.def.view.h, d * 0.85), tgt: poseRel(v, 0, v.def.view.h * 0.32, 0) }; }
function chasePose(v) { const d = v.def.chase.d; return { pos: poseRel(v, d * 0.12, v.def.chase.h, -d), tgt: poseRel(v, 0, 3.2, 0) }; }
