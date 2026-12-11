// ============================================================
// world/terrain_data.js — ऊँचाई-ग्रिड, पटरी (deformation) ग्रिड, physics के लिए world (मीटर)
// ============================================================
// =====================================================================
//  खेत का डेटा-लेयर (बिना THREE): ऊँचाई-ग्रिड, पटरी (deformation) ग्रिड, world (मीटर में)
//  1 unit (खेत का) = 1 फुट,  physics = मीटर
// =====================================================================
const FT = 3.28084, MT = 0.3048;
const T_MINX = -HALF_MAIN, T_MAXX = HALF_MAIN, T_MINZ = crZMin, T_MAXZ = HALF_MAIN;
const CSTEP = 2.0;                                   // मोटा ग्रिड (वही जो पहले था)
const CNX = Math.ceil((T_MAXX - T_MINX) / CSTEP), CNZ = Math.ceil((T_MAXZ - T_MINZ) / CSTEP);
const CW = CNX + 1, CHH = CNZ + 1;
const cH = new Float32Array(CW * CHH), cValid = new Uint8Array(CW * CHH), cCol = new Float32Array(CW * CHH * 3);

(function buildCoarseGrid() {
  const hex = (h) => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
  const cLow = hex(0xdab588), cMid = hex(0xc29460), cHigh = hex(0x986938), cPaal = hex(0xc4935c), cDug = hex(0xa67746);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const tOutHx = topHx + TARP_EXT_X, tOutHz = topHz + TARP_EXT_Z;
  for (let iz = 0; iz <= CNZ; iz++) {
    const z = T_MINZ + iz * CSTEP;
    for (let ix = 0; ix <= CNX; ix++) {
      const x = T_MINX + ix * CSTEP;
      const g = iz * CW + ix;
      let y = getDiggiAndPaalBaseY(x, z);
      const dx = Math.abs(x - diggiCenterX), dz = Math.abs(z - diggiCenterZ);
      if (dx <= tOutHx + 0.6 && dz <= tOutHz + 0.6) y -= 0.45;
      cH[g] = y;
      cValid[g] = isInsideField(x, z) ? 1 : 0;
      const extDist = Math.max(Math.max(0, dx - topHx), Math.max(0, dz - topHz));
      let c;
      if (dx < topHx && dz < topHz) c = cDug;
      else if (extDist <= PAAL_FLAT_WIDTH) c = cPaal;
      else if (y < 6) c = cLow;
      else if (y < 30) c = lerp3(cLow, cMid, (y - 6) / 24);
      else c = lerp3(cMid, cHigh, Math.min(1, (y - 30) / 28));
      cCol[g * 3] = c[0]; cCol[g * 3 + 1] = c[1]; cCol[g * 3 + 2] = c[2];
    }
  }
})();

// ---- मोटे ग्रिड से ऊँचाई (वही triangulation: a-c-b, b-c-d) ----
function baseSoilFt(x, z) {
  const fx = (x - T_MINX) / CSTEP, fz = (z - T_MINZ) / CSTEP;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= CNX || iz >= CNZ) return getDiggiAndPaalBaseY(x, z);
  const i0 = iz * CW + ix;
  if (!(cValid[i0] && cValid[i0 + 1] && cValid[i0 + CW] && cValid[i0 + CW + 1])) return getDiggiAndPaalBaseY(x, z);
  const tx = fx - ix, tz = fz - iz;
  const a = cH[i0], b = cH[i0 + 1], c = cH[i0 + CW], d = cH[i0 + CW + 1];
  if (tx + tz <= 1) return a + tx * (b - a) + tz * (c - a);
  return d + (1 - tx) * (c - d) + (1 - tz) * (b - d);
}
const _col = [0.8, 0.7, 0.5];
function colorAt(x, z) {
  const fx = (x - T_MINX) / CSTEP, fz = (z - T_MINZ) / CSTEP;
  let ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0) ix = 0; if (iz < 0) iz = 0; if (ix >= CNX) ix = CNX - 1; if (iz >= CNZ) iz = CNZ - 1;
  const tx = Math.min(1, Math.max(0, fx - ix)), tz = Math.min(1, Math.max(0, fz - iz));
  const i0 = iz * CW + ix;
  for (let k = 0; k < 3; k++) {
    const a = cCol[i0 * 3 + k], b = cCol[(i0 + 1) * 3 + k], c = cCol[(i0 + CW) * 3 + k], d = cCol[(i0 + CW + 1) * 3 + k];
    _col[k] = (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
  }
  return _col;
}

// ---- पटरी / गड्ढे का महीन ग्रिड (मीटर में ऊँचाई-बदलाव) ----
const FS = 0.5;                                      // 0.5 फुट ≈ 15 cm
const FW = Math.floor((T_MAXX - T_MINX) / FS) + 2, FHn = Math.floor((T_MAXZ - T_MINZ) / FS) + 2;
const defGrid = new Float32Array(FW * FHn);
const CHF = 32, FCELLS = 64;                         // chunk = 32 फुट = 64 महीन cells
const NCX = Math.ceil((T_MAXX - T_MINX) / CHF), NCZ = Math.ceil((T_MAXZ - T_MINZ) / CHF);
const dirtyChunks = new Set();
function markDirty(gx, gz) {
  const cx = Math.min(NCX - 1, Math.floor(gx / FCELLS)), cz = Math.min(NCZ - 1, Math.floor(gz / FCELLS));
  dirtyChunks.add(cz * NCX + cx);
  if (gx % FCELLS === 0 && cx > 0) dirtyChunks.add(cz * NCX + cx - 1);
  if (gz % FCELLS === 0 && cz > 0) dirtyChunks.add((cz - 1) * NCX + cx);
  if (gx % FCELLS === 0 && gz % FCELLS === 0 && cx > 0 && cz > 0) dirtyChunks.add((cz - 1) * NCX + cx - 1);
}
function defAtFt(x, z) {
  const fx = (x - T_MINX) / FS, fz = (z - T_MINZ) / FS;
  const ix = Math.floor(fx), iz = Math.floor(fz);
  if (ix < 0 || iz < 0 || ix >= FW - 1 || iz >= FHn - 1) return 0;
  const tx = fx - ix, tz = fz - iz, i0 = iz * FW + ix;
  return (defGrid[i0] * (1 - tx) + defGrid[i0 + 1] * tx) * (1 - tz) + (defGrid[i0 + FW] * (1 - tx) + defGrid[i0 + FW + 1] * tx) * tz;
}
function clearTracks() { defGrid.fill(0); for (let i = 0; i < NCX * NCZ; i++) dirtyChunks.add(i); }

function inTarpFt(x, z) {
  return Math.abs(x - diggiCenterX) <= topHx + TARP_EXT_X && Math.abs(z - diggiCenterZ) <= topHz + TARP_EXT_Z;
}

const world = {
  sand: SANDS.loose,
  spray: null,
  dust: null,
  isTarp(xm, zm) { return inTarpFt(xm * FT, zm * FT); },
  surface(xm, zm, depth) {
    const xf = xm * FT, zf = zm * FT;
    if (inTarpFt(xf, zf)) return getTarpaulinTopY(xf - diggiCenterX, zf - diggiCenterZ) * MT;
    // रेत की छोटी-छोटी गठानें/लहरें (1 cm तक) — ताकि चलते समय हल्के झटके महसूस हों
    const rough = 0.010 * Math.sin(xm * 9.1 + zm * 3.3) * Math.sin(zm * 8.3 - xm * 2.7) + 0.006 * Math.sin(xm * 23.0 + zm * 17.0);
    return baseSoilFt(xf, zf) * MT + rough + Math.min(defAtFt(xf, zf), -depth);
  },
  boundary(xm, zm) {
    const x = xm * FT, z = zm * FT;
    const m = 1.0;
    const clampv = (v, a, b) => v < a ? a : (v > b ? b : v);
    let best = null;
    const rects = [[-HALF_MAIN + m, HALF_MAIN - m, -HALF_MAIN - 2, HALF_MAIN - m], [crXMin + m, crXMax - m, crZMin + m, -HALF_MAIN + 2]];
    for (const r of rects) {
      const cx = clampv(x, r[0], r[1]), cz = clampv(z, r[2], r[3]);
      const dx = cx - x, dz = cz - z, d = Math.hypot(dx, dz);
      if (best === null || d < best.d) best = { d, dx, dz };
    }
    if (best.d <= 0) return null;
    return { nx: best.dx / best.d, nz: best.dz / best.d, dist: best.d * MT };
  },
  // पहिये के नीचे रेत दबाना + किनारे उभार (berm) + स्पिन में पीछे ढेर
  deform(cxm, czm, fx, fz, b, Lc, depth, dr, spin, N, dt, front) {
    if (depth < 0.004) return;
    const h = Math.hypot(fx, fz) || 1; fx /= h; fz /= h;
    const lx = -fz, lz = fx;
    const halfW = b * 0.5, halfL = Lc * 0.5;
    const ext = Math.hypot(halfW + 0.4, halfL + 0.7) * FT;
    const cxF = cxm * FT, czF = czm * FT;
    const gx0 = Math.max(0, Math.floor((cxF - ext - T_MINX) / FS)), gx1 = Math.min(FW - 1, Math.ceil((cxF + ext - T_MINX) / FS));
    const gz0 = Math.max(0, Math.floor((czF - ext - T_MINZ) / FS)), gz1 = Math.min(FHn - 1, Math.ceil((czF + ext - T_MINZ) / FS));
    const flank = [], heap = [];
    let removed = 0;
    const digging = spin > 0.8;
    for (let gz = gz0; gz <= gz1; gz++) {
      const vz = T_MINZ + gz * FS;
      for (let gx = gx0; gx <= gx1; gx++) {
        const vx = T_MINX + gx * FS;
        const px = vx * MT - cxm, pz = vz * MT - czm;
        const lon = px * fx + pz * fz, lat = px * lx + pz * lz;
        const alat = Math.abs(lat);
        const idx = gz * FW + gx;
        if (alat <= halfW + 0.08 && Math.abs(lon) <= halfL + 0.08) {
          if (!isInsideField(vx, vz) || inTarpFt(vx, vz)) continue;
          const wl = alat <= halfW - 0.02 ? 1 : Math.max(0, (halfW + 0.08 - alat) / 0.10);
          const wo = Math.abs(lon) <= halfL - 0.02 ? 1 : Math.max(0, (halfL + 0.08 - Math.abs(lon)) / 0.10);
          const w = wl * wo;
          if (w <= 0) continue;
          const target = -depth * w;
          const cur = defGrid[idx];
          if (target < cur) { removed += cur - target; defGrid[idx] = target; markDirty(gx, gz); }
        } else if (alat > halfW + 0.08 && alat <= halfW + 0.32 && Math.abs(lon) <= halfL) {
          if (isInsideField(vx, vz) && !inTarpFt(vx, vz)) flank.push(idx, gx, gz);
        } else if (digging && lon < -halfL - 0.05 && lon > -halfL - 0.65 && alat <= halfW + 0.12) {
          if (isInsideField(vx, vz) && !inTarpFt(vx, vz)) heap.push(idx, gx, gz);
        }
      }
    }
    if (removed > 0) {
      const nf = flank.length / 3, nh = heap.length / 3;
      const fShare = digging ? 0.25 : 0.5, hShare = digging ? 0.6 : 0;
      if (nf) { const add = fShare * removed / nf; for (let k = 0; k < flank.length; k += 3) { const i = flank[k]; if (defGrid[i] < 0.06) { defGrid[i] += add; markDirty(flank[k + 1], flank[k + 2]); } } }
      if (nh) { const add = hShare * removed / nh; for (let k = 0; k < heap.length; k += 3) { const i = heap[k]; if (defGrid[i] < 0.30) { defGrid[i] += add; markDirty(heap[k + 1], heap[k + 2]); } } }
    }
  }
};
