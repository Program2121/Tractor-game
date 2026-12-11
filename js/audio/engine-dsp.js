// ============================================================
// audio/engine-dsp.js — इंजन की आवाज़ का सिंथेसाइज़र (फायरिंग-पल्स)
// ============================================================
class EngineDSP {
  constructor(sr) {
    this.sr = sr; this.ph = 0; this.cyl = 0; this.seed = 987654321;
    this.r1 = [0, 0]; this.r2 = [0, 0]; this.r3 = [0, 0]; this.r4 = [0, 0];
    this.p1 = 0; this.p2 = 0; this.p3 = 0; this.p4 = 0;
    this.env = 0; this.nz1 = 0; this.nz2 = 0; this.rum = 0; this.sphase = 0; this.lp = 0; this.lp2 = 0;
    this.amp = [1.0, 0.82, 0.95, 0.88, 1.0, 0.9, 0.86, 0.93];
    this.p = { rpm: 0, load: 0, thr: 0, run: 0, crank: 0, cyl: 3, f1: 70, f2: 145, f3: 1500, f4: 0, k: 1, vol: 1, rasp: 0, turbo: 0 };
    this.s = { rpm: 0, load: 0, thr: 0, vol: 0 };
    this.c1 = this.coef(70, 0.035); this.c2 = this.coef(145, 0.02); this.c3 = this.coef(1500, 0.004); this.c4 = this.coef(520, 0.01);
    this.tf = 0;
  }
  coef(f, tau) {
    const r = Math.exp(-1 / (tau * this.sr));
    const th = 2 * Math.PI * f / this.sr;
    return [2 * r * Math.cos(th), -r * r, Math.sin(th)];
  }
  rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
  setParams(p) { for (const k in p) this.p[k] = p[k]; this.c1 = this.coef(this.p.f1, 0.035); this.c2 = this.coef(this.p.f2, 0.02); this.c3 = this.coef(this.p.f3, 0.004); this.c4 = this.coef(520, 0.012); }
  process(out, n) {
    const sr = this.sr, p = this.p, s = this.s;
    s.rpm += (p.rpm - s.rpm) * 0.35; s.load += (p.load - s.load) * 0.2; s.thr += (p.thr - s.thr) * 0.2; s.vol += (p.vol - s.vol) * 0.2;
    const fireHz = Math.max(0.5, s.rpm / 60 * p.cyl / 2);
    const dph = fireHz / sr;
    const level = Math.min(1, s.rpm / 220);
    const load = Math.min(1, Math.max(0, s.load));
    const envDec = Math.exp(-1 / (0.014 * sr));
    const gs = 1.9 / (1 + fireHz / 17);                 // तेज़ फायरिंग पर रेज़ोनेंस जमा न हो
    const drive = 0.9 + 0.5 * load + 0.2 * s.thr;
    const hissA = 0.010 + 0.02 * (s.rpm / 3000);
    const c1 = this.c1, c2 = this.c2, c3 = this.c3, c4 = this.c4;
    const lpA = Math.min(0.9, 0.07 + (s.rpm / 6500) * 0.5 + load * 0.15);
    for (let i = 0; i < n; i++) {
      this.ph += dph;
      let x1 = 0, x2 = 0, x3 = 0, x4 = 0;
      if (this.ph >= 1) {
        this.ph -= 1 + (this.rnd() - 0.5) * 0.07;
        this.cyl = (this.cyl + 1) % Math.max(1, p.cyl);
        let a = this.amp[this.cyl % 8] * (0.88 + 0.24 * this.rnd());
        if (p.crank > 0.5) a *= (this.rnd() < 0.55 ? 1 : 0.12);
        const ex = a * gs * (0.55 + 0.9 * load + 0.25 * s.thr);
        x1 = ex * 1.0; x2 = ex * 0.7;
        x3 = a * gs * p.k * (0.10 + 0.9 * load + 0.35 * s.thr) * (p.crank > 0.5 ? 0.3 : 1);
        x4 = a * gs * p.rasp * (0.3 + s.thr);
        this.env = a * (0.5 + 0.7 * load);
      }
      let y1 = c1[0] * this.r1[0] + c1[1] * this.r1[1] + x1 * c1[2]; this.r1[1] = this.r1[0]; this.r1[0] = y1;
      let y2 = c2[0] * this.r2[0] + c2[1] * this.r2[1] + x2 * c2[2]; this.r2[1] = this.r2[0]; this.r2[0] = y2;
      let y3 = c3[0] * this.r3[0] + c3[1] * this.r3[1] + x3 * c3[2]; this.r3[1] = this.r3[0]; this.r3[0] = y3;
      let y4 = c4[0] * this.r4[0] + c4[1] * this.r4[1] + x4 * c4[2]; this.r4[1] = this.r4[0]; this.r4[0] = y4;
      this.env *= envDec;
      const nz = this.rnd() * 2 - 1;
      this.nz1 += (nz - this.nz1) * 0.12;
      const chuff = this.nz1 * this.env * 0.9;
      this.rum += (nz - this.rum) * 0.004;
      const rumble = this.rum * 7 * (0.4 + 0.6 * Math.abs(Math.sin(Math.PI * this.ph)));
      const hiss = (nz - this.nz2) * hissA; this.nz2 = nz;
      let v = y1 * 0.55 + y2 * 0.30 + y3 * 0.16 + y4 * 0.14 + chuff * 0.30 + rumble * 0.10 + hiss * 0.5;
      if (p.crank > 0.5) {                               // स्टार्टर मोटर की घर्र-घर्र
        this.sphase += (110 + s.rpm * 0.55) / sr; if (this.sphase > 1) this.sphase -= 1;
        v += (Math.sin(6.2832 * this.sphase) * 0.5 + Math.sin(12.566 * this.sphase) * 0.2) * 0.08;
      }
      if (p.turbo > 0) { this.tf += (2200 + 3800 * s.thr * Math.min(1, load + 0.3)) / sr; if (this.tf > 1) this.tf -= 1; v += Math.sin(6.2832 * this.tf) * 0.05 * p.turbo * Math.min(1, s.thr + load); }
      v = Math.tanh(v * drive);
      this.lp += (v - this.lp) * lpA; this.lp2 += (this.lp - this.lp2) * Math.min(0.95, lpA * 1.6);
      out[i] = (this.lp * 0.6 + this.lp2 * 0.4) * level * s.vol * p.vol * 0.9;
    }
  }
}
