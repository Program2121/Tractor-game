// ============================================================
// world/terrain.js — रेत का मेश: मोटा + पास में महीन (पटरियाँ दिखाने के लिए)
// ============================================================
// ---------- टेरेन: चंक मेश (मोटा + पास में महीन) ----------
const terrainMat = new THREE.MeshStandardMaterial({
  map: soilMap, bumpMap: soilBump, bumpScale: 0.22, vertexColors: true, roughness: 0.94, metalness: 0.01
});
const UVS = 1 / MAIN_SIZE;
const chunkList = [];
const terrainGroup = new THREE.Group();
scene.add(terrainGroup);

function buildCoarse(cx, cz) {
  const ix0 = cx * 16, iz0 = cz * 16;
  const pos = [], nor = [], col = [], uv = [], idx = [];
  const loc = new Int32Array(17 * 17).fill(-1);
  let n = 0;
  for (let j = 0; j <= 16; j++) {
    for (let i = 0; i <= 16; i++) {
      const ix = ix0 + i, iz = iz0 + j;
      if (ix > CNX || iz > CNZ) continue;
      const g = iz * CW + ix;
      const x = T_MINX + ix * CSTEP, z = T_MINZ + iz * CSTEP;
      pos.push(x, cH[g], z);
      const xa = cH[iz * CW + Math.max(0, ix - 1)], xb = cH[iz * CW + Math.min(CNX, ix + 1)];
      const za = cH[Math.max(0, iz - 1) * CW + ix], zb = cH[Math.min(CNZ, iz + 1) * CW + ix];
      let nx = -(xb - xa) / (2 * CSTEP), nz = -(zb - za) / (2 * CSTEP);
      const il = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
      nor.push(nx * il, il, nz * il);
      col.push(cCol[g * 3], cCol[g * 3 + 1], cCol[g * 3 + 2]);
      uv.push((x - T_MINX) * UVS, (z - T_MINZ) * UVS);
      loc[j * 17 + i] = n++;
    }
  }
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      const ix = ix0 + i, iz = iz0 + j;
      if (ix >= CNX || iz >= CNZ) continue;
      const g = iz * CW + ix;
      const A = cValid[g], B = cValid[g + 1], C = cValid[g + CW], D = cValid[g + CW + 1];
      const a = loc[j * 17 + i], b = loc[j * 17 + i + 1], c = loc[(j + 1) * 17 + i], d = loc[(j + 1) * 17 + i + 1];
      if (A && B && C) idx.push(a, c, b);
      if (B && C && D) idx.push(b, c, d);
    }
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setIndex(idx);
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, terrainMat);
  mesh.receiveShadow = true;
  terrainGroup.add(mesh);
  return mesh;
}
for (let cz = 0; cz < NCZ; cz++) for (let cx = 0; cx < NCX; cx++) {
  chunkList.push({ cx, cz, coarse: buildCoarse(cx, cz), fine: null });
}

const FN = FCELLS + 1, HN = FCELLS + 3;
const Yh = new Float32Array(HN * HN);
function createFine(ch) {
  const x0 = T_MINX + ch.cx * CHF, z0 = T_MINZ + ch.cz * CHF;
  const baseHalo = new Float32Array(HN * HN), baseCol = new Float32Array(FN * FN * 3);
  const pos = new Float32Array(FN * FN * 3), nor = new Float32Array(FN * FN * 3), col = new Float32Array(FN * FN * 3), uv = new Float32Array(FN * FN * 2);
  for (let j = -1; j <= FCELLS + 1; j++) for (let i = -1; i <= FCELLS + 1; i++) baseHalo[(j + 1) * HN + i + 1] = baseSoilFt(x0 + i * FS, z0 + j * FS);
  for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) {
    const x = x0 + i * FS, z = z0 + j * FS, k = j * FN + i;
    pos[k * 3] = x; pos[k * 3 + 2] = z;
    uv[k * 2] = (x - T_MINX) * UVS; uv[k * 2 + 1] = (z - T_MINZ) * UVS;
    const c = colorAt(x, z);
    baseCol[k * 3] = c[0]; baseCol[k * 3 + 1] = c[1]; baseCol[k * 3 + 2] = c[2];
  }
  const idx = [];
  for (let j = 0; j < FCELLS; j++) for (let i = 0; i < FCELLS; i++) {
    const xc = x0 + (i + 0.5) * FS, zc = z0 + (j + 0.5) * FS;
    const ix = Math.floor((xc - T_MINX) / CSTEP), iz = Math.floor((zc - T_MINZ) / CSTEP);
    if (ix < 0 || iz < 0 || ix >= CNX || iz >= CNZ) continue;
    const g = iz * CW + ix;
    if (!(cValid[g] && cValid[g + 1] && cValid[g + CW] && cValid[g + CW + 1])) continue;
    const a = j * FN + i, b = a + 1, c = a + FN, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1));
  const pA = new THREE.BufferAttribute(pos, 3), nA = new THREE.BufferAttribute(nor, 3), cA = new THREE.BufferAttribute(col, 3);
  pA.setUsage(THREE.DynamicDrawUsage); nA.setUsage(THREE.DynamicDrawUsage); cA.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pA); geo.setAttribute('normal', nA); geo.setAttribute('color', cA);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geo, terrainMat);
  mesh.receiveShadow = true;
  terrainGroup.add(mesh);
  const f = { mesh, geo, baseHalo, baseCol, pos, nor, col, pA, nA, cA };
  refreshFine(f, ch.cx, ch.cz);
  geo.computeBoundingSphere();
  return f;
}
function refreshFine(f, cx, cz) {
  const gx0 = cx * FCELLS, gz0 = cz * FCELLS;
  for (let jj = 0; jj < HN; jj++) {
    const gz = gz0 + jj - 1;
    for (let ii = 0; ii < HN; ii++) {
      const gx = gx0 + ii - 1;
      const d = (gx >= 0 && gx < FW && gz >= 0 && gz < FHn) ? defGrid[gz * FW + gx] : 0;
      Yh[jj * HN + ii] = f.baseHalo[jj * HN + ii] + d * FT;
    }
  }
  const pos = f.pos, nor = f.nor, col = f.col, bc = f.baseCol;
  for (let j = 0; j < FN; j++) {
    for (let i = 0; i < FN; i++) {
      const k = j * FN + i, hi = (j + 1) * HN + i + 1;
      pos[k * 3 + 1] = Yh[hi];
      const nx = -(Yh[hi + 1] - Yh[hi - 1]) / (2 * FS), nz = -(Yh[hi + HN] - Yh[hi - HN]) / (2 * FS);
      const il = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
      nor[k * 3] = nx * il; nor[k * 3 + 1] = il; nor[k * 3 + 2] = nz * il;
      const gx = gx0 + i, gz = gz0 + j;
      const d = (gx < FW && gz < FHn) ? defGrid[gz * FW + gx] : 0;
      let s = 1;
      if (d < -0.004) s = 1 - Math.min(0.30, -d * 2.6);
      else if (d > 0.004) s = 1 + Math.min(0.10, d * 1.2);
      col[k * 3] = bc[k * 3] * s; col[k * 3 + 1] = bc[k * 3 + 1] * s; col[k * 3 + 2] = bc[k * 3 + 2] * s;
    }
  }
  f.pA.needsUpdate = true; f.nA.needsUpdate = true; f.cA.needsUpdate = true;
}
function disposeFine(ch) {
  if (!ch.fine) return;
  terrainGroup.remove(ch.fine.mesh);
  ch.fine.geo.dispose();
  ch.fine = null;
  if (ch.coarse) ch.coarse.visible = true;
}
const FINE_ON = 120, FINE_OFF = 165;
function updateLOD(pxF, pzF, budget) {
  let made = 0;
  for (let k = 0; k < chunkList.length; k++) {
    const ch = chunkList[k];
    const cxF = T_MINX + (ch.cx + 0.5) * CHF, czF = T_MINZ + (ch.cz + 0.5) * CHF;
    const d = Math.hypot(cxF - pxF, czF - pzF);
    if (!ch.fine && d < FINE_ON && made < budget) {
      const f = createFine(ch);
      if (f) { ch.fine = f; if (ch.coarse) ch.coarse.visible = false; made++; }
    } else if (ch.fine && d > FINE_OFF) disposeFine(ch);
  }
}
function processDirty() {
  let n = 0;
  for (const k of dirtyChunks) {
    const ch = chunkList[k];
    if (ch && ch.fine) { refreshFine(ch.fine, ch.cx, ch.cz); n++; }
    dirtyChunks.delete(k);
    if (n >= 6) break;
  }
}
