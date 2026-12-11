// ============================================================
// fx/particles.js — रेत उड़ना, धूल, इंजन का धुआँ
// ============================================================
// ---------- कण (रेत उड़ना / धूल / इंजन का धुआँ) ----------
const NP = 1500;
const pW = new Float32Array(NP * 3), pV = new Float32Array(NP * 3), pLife = new Float32Array(NP), pLife0 = new Float32Array(NP).fill(1);
const pS0 = new Float32Array(NP), pS1 = new Float32Array(NP), pC = new Float32Array(NP * 4), pT = new Uint8Array(NP);
const gPos = new Float32Array(NP * 3).fill(-9999), gCol = new Float32Array(NP * 4), gSize = new Float32Array(NP);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
pGeo.setAttribute('pcolor', new THREE.BufferAttribute(gCol, 4));
pGeo.setAttribute('size', new THREE.BufferAttribute(gSize, 1));
const pMat = new THREE.ShaderMaterial({
  uniforms: { uScale: { value: 600 } }, transparent: true, depthWrite: false,
  vertexShader: 'attribute float size; attribute vec4 pcolor; varying vec4 vC; uniform float uScale;\n' +
    'void main(){ vC = pcolor; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'varying vec4 vC; void main(){ float d = length(gl_PointCoord - vec2(0.5)); float a = smoothstep(0.5, 0.12, d); gl_FragColor = vec4(vC.rgb, vC.a * a); }'
});
const pPts = new THREE.Points(pGeo, pMat);
pPts.frustumCulled = false;
scene.add(pPts);
function updateScale() { pMat.uniforms.uScale.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
updateScale();
let pHead = 0;
function emit(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a) {
  const i = (pHead++) % NP;
  pW[i * 3] = x; pW[i * 3 + 1] = y; pW[i * 3 + 2] = z; pV[i * 3] = vx; pV[i * 3 + 1] = vy; pV[i * 3 + 2] = vz;
  pLife[i] = life; pLife0[i] = life; pS0[i] = s0; pS1[i] = s1; pC[i * 4] = r; pC[i * 4 + 1] = g; pC[i * 4 + 2] = b; pC[i * 4 + 3] = a; pT[i] = type;
}
world.spray = (cx, cy, cz, dx, dz, spin, dt, N) => {
  const n = Math.min(8, Math.floor(spin * 45 * dt + Math.random()));
  for (let k = 0; k < n; k++) {
    const sp = 1.2 + Math.random() * 0.5 * spin;
    emit(0, cx + (Math.random() - 0.5) * 0.2, cy + 0.05, cz + (Math.random() - 0.5) * 0.2,
      dx * sp + (Math.random() - 0.5) * 1.6, 1.6 + Math.random() * 2.6, dz * sp + (Math.random() - 0.5) * 1.6,
      0.7 + Math.random() * 0.7, 0.45, 0.4, 0.78, 0.65, 0.42, 0.95);
  }
};
let dustScale = 1;
world.dust = (cx, cy, cz, fx, fz, speed, spin, dt, b) => {
  const rate = Math.min(45, 4.5 * speed + 10 * spin) * Math.min(1.4, 0.5 + b) * dustScale;
  let n = rate * dt; n = Math.floor(n + Math.random());
  for (let k = 0; k < n; k++) {
    emit(1, cx + (Math.random() - 0.5) * b, cy + 0.08, cz + (Math.random() - 0.5) * b,
      -fx * 0.25 * speed + (Math.random() - 0.5) * 0.7, 0.5 + Math.random() * 0.9, -fz * 0.25 * speed + (Math.random() - 0.5) * 0.7,
      0.9 + Math.random() * 0.9, 0.7, 2.6 + b * 2, 0.86, 0.76, 0.58, 0.30);
  }
};
function updateParticles(dt) {
  for (let i = 0; i < NP; i++) {
    if (pLife[i] > 0) {
      const t = pT[i];
      if (t === 0) pV[i * 3 + 1] -= 9.81 * dt;
      else { const dr = Math.exp(-dt * (t === 1 ? 1.6 : 0.8)); pV[i * 3] *= dr; pV[i * 3 + 2] *= dr; pV[i * 3 + 1] = pV[i * 3 + 1] * dr + (t === 1 ? 0.25 : 0.9) * dt; }
      pW[i * 3] += pV[i * 3] * dt; pW[i * 3 + 1] += pV[i * 3 + 1] * dt; pW[i * 3 + 2] += pV[i * 3 + 2] * dt;
      pLife[i] -= dt;
      if (t === 0 && pW[i * 3 + 1] < world.surface(pW[i * 3], pW[i * 3 + 2], 0)) pLife[i] = 0;
    }
    if (pLife[i] > 0) {
      const f = 1 - pLife[i] / pLife0[i];
      gPos[i * 3] = pW[i * 3] * FT; gPos[i * 3 + 1] = pW[i * 3 + 1] * FT; gPos[i * 3 + 2] = pW[i * 3 + 2] * FT;
      gSize[i] = (pS0[i] + (pS1[i] - pS0[i]) * f);
      gCol[i * 4] = pC[i * 4]; gCol[i * 4 + 1] = pC[i * 4 + 1]; gCol[i * 4 + 2] = pC[i * 4 + 2];
      gCol[i * 4 + 3] = pC[i * 4 + 3] * (pT[i] === 0 ? Math.min(1, (1 - f) * 2) : Math.pow(1 - f, 1.3));
    } else gPos[i * 3 + 1] = -9999;
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.pcolor.needsUpdate = true; pGeo.attributes.size.needsUpdate = true;
}
