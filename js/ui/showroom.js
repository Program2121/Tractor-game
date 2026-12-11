// ============================================================
// ui/showroom.js — गाड़ी चुनने की सूची + शोरूम बार
// ============================================================
// ---------- गाड़ी बदलो: सूची + शोरूम ----------
const listEl = document.getElementById('vehList'), cardsEl = document.getElementById('vehCards'), showBar = document.getElementById('showBar');
let showIdx = 0;
function buildCards() {
  cardsEl.innerHTML = '';
  vehicles.forEach((v, i) => {
    const c = document.createElement('div'); c.className = 'vcard' + (v === active ? ' cur' : '');
    c.innerHTML = '<span class="vi">' + v.def.icon + '</span><span class="vt"><b>' + v.def.name + '</b><br><small>' + v.def.sub + (v === active ? ' • अभी चालू' : '') + '</small></span>';
    c.addEventListener('click', () => { listEl.style.display = 'none'; showVehicle(i); });
    cardsEl.appendChild(c);
  });
}
function showVehicle(i) {
  audioInit();
  showIdx = (i + vehicles.length) % vehicles.length;
  const v = vehicles[showIdx];
  document.getElementById('showName').textContent = v.def.icon + ' ' + v.def.name;
  document.getElementById('showSub').textContent = v.def.sub + (v === active ? '  (अभी चालू)' : '');
  showBar.style.display = 'flex';
  const vp = viewPose(v);
  flyTo(vp.pos, vp.tgt, 1.9, () => { mode = 'view'; controls.autoRotate = true; });
}
function closeShow() {
  showBar.style.display = 'none'; controls.autoRotate = false;
  const cp = chasePose(active);
  flyTo(cp.pos, cp.tgt, 1.5, () => { mode = 'drive'; document.body.classList.remove('showmode'); prevYaw = active.sim.S.yaw; });
}
function driveVehicle(i) {
  const nv = vehicles[i];
  if (nv !== active) {
    active.sim.stopEngine(); active.sim.deactivate();
    active.update(0, lightsView, false, false);
    nv.sim.activate(0, 0, 0, true);
    active = nv; activeIndex = i; dustScale = 4 / nv.cfg.wheels.length;
    setRanges(nv); buildCards();
    const vv = document.getElementById('btn-start'); vv.classList.remove('on');
  }
  showBar.style.display = 'none'; controls.autoRotate = false;
  const cp = chasePose(active);
  flyTo(cp.pos, cp.tgt, 1.8, () => { mode = 'drive'; document.body.classList.remove('showmode'); prevYaw = active.sim.S.yaw; });
  showStatus(active.def.name + ' तैयार — 🔑 स्टार्ट दबाओ', 'ok', 4000);
}
document.getElementById('btn-veh').addEventListener('click', () => { audioInit(); buildCards(); listEl.style.display = listEl.style.display === 'block' ? 'none' : 'block'; });
document.getElementById('veh-close').addEventListener('click', () => { listEl.style.display = 'none'; });
document.getElementById('show-prev').addEventListener('click', () => showVehicle(showIdx - 1));
document.getElementById('show-next').addEventListener('click', () => showVehicle(showIdx + 1));
document.getElementById('show-drive').addEventListener('click', () => driveVehicle(showIdx));
document.getElementById('show-close').addEventListener('click', closeShow);
