// VOX – Formant-Chor für SAW·CHIP: singende Stimmen ohne Samples und ohne Filter.
// Jeder Formant (Resonanz des Vokaltrakts) entsteht per „Modified FM“ (Lazzarini/Timoney, JAES 2010):
// ein Träger auf den beiden Harmonischen neben der Formantfrequenz, in der Lautstärke geformt von
// exp(k·(cos θ − 1)). Das ergibt einen glockenförmigen Buckel im Spektrum, der beim Gleiten der Tonhöhe
// stehen bleibt – wie bei einer echten Stimme. Fünf Formanten je Sänger, Tabellen für Bass, Tenor und Sopran
// (Csound-Handbuch, Anhang „Formant Values“), dazwischen wird stufenlos übergeblendet.
// Ein Ton = bis zu drei leicht verstimmte Sänger mit eigenem Vibrato und eigener Unruhe, im Stereobild verteilt.
// HAUCH verrauscht die Phase der Träger: aus dem Ton wird Rauschen in Vokalform, bis hin zum Flüstern.

const TAU = Math.PI * 2;
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);
const NF = 5;

// [Frequenzen Hz], [Pegel dB], [Bandbreiten Hz] – Vokale in der Reihenfolge U O A E I (von dunkel nach hell)
const FORMANTS = [
  [ // Bass
    [[350, 600, 2400, 2675, 2950], [0, -20, -32, -28, -36], [40, 80, 100, 120, 120]],
    [[400, 750, 2400, 2600, 2900], [0, -11, -21, -20, -40], [40, 80, 100, 120, 120]],
    [[600, 1040, 2250, 2450, 2750], [0, -7, -9, -9, -20], [60, 70, 110, 120, 130]],
    [[400, 1620, 2400, 2800, 3100], [0, -12, -9, -12, -18], [40, 80, 100, 120, 120]],
    [[250, 1750, 2600, 3050, 3340], [0, -30, -16, -22, -28], [60, 90, 100, 120, 120]],
  ],
  [ // Tenor
    [[350, 600, 2700, 2900, 3300], [0, -20, -17, -14, -26], [40, 60, 100, 120, 120]],
    [[400, 800, 2600, 2800, 3000], [0, -10, -12, -12, -26], [40, 80, 100, 120, 120]],
    [[650, 1080, 2650, 2900, 3250], [0, -6, -7, -8, -22], [80, 90, 120, 130, 140]],
    [[400, 1700, 2600, 3200, 3580], [0, -14, -12, -14, -20], [70, 80, 100, 120, 120]],
    [[290, 1870, 2800, 3250, 3540], [0, -15, -18, -20, -30], [40, 90, 100, 120, 120]],
  ],
  [ // Sopran
    [[325, 700, 2700, 3800, 4950], [0, -16, -35, -40, -60], [50, 60, 170, 180, 200]],
    [[450, 800, 2830, 3800, 4950], [0, -11, -22, -22, -50], [70, 80, 100, 130, 135]],
    [[800, 1150, 2900, 3900, 4950], [0, -6, -32, -20, -50], [80, 90, 120, 130, 140]],
    [[350, 2000, 2800, 3600, 4950], [0, -20, -15, -40, -56], [60, 100, 120, 150, 200]],
    [[270, 2140, 2950, 3900, 4950], [0, -12, -26, -26, -44], [60, 90, 100, 120, 120]],
  ],
];
export const VOWELS = ['U', 'O', 'A', 'E', 'I'];

// Tabellen: Kosinus über eine Periode und exp(-x) für x = 0 … 32
const CN = 4096, COS = new Float32Array(CN + 1);
for (let i = 0; i <= CN; i++) COS[i] = Math.cos(TAU * i / CN);
const EN = 4096, EMAX = 32, ESCALE = EN / EMAX, EXP = new Float32Array(EN + 2);
for (let i = 0; i <= EN; i++) EXP[i] = Math.exp(-i / ESCALE);
EXP[EN] = 0; EXP[EN + 1] = 0;

const SINGERS = 4; // 0 = Mitte, 1 und 2 = Chor links/rechts, 3 = Bass eine Oktave tiefer
const DETUNE = [0, 1, -1.3, 0.4], VIBRATE = [5.3, 5.9, 4.8, 5.1], PANS = [0, -0.8, 0.8, 0];
const NOISE_HI = [0.6, 1, 1.4, 1.6, 1.6]; // obere Formanten rauschen stärker (Hauch ist hell)

class Env { // wie in SAW·CHIP
  constructor() { this.v = 0; this.stage = 0; }
  on() { this.stage = 1; }
  off() { if (this.stage) this.stage = 3; }
  step(a, d, s, r) {
    switch (this.stage) {
      case 1: this.v += a * (1.2 - this.v); if (this.v >= 1) { this.v = 1; this.stage = 2; } break;
      case 2: this.v += d * (s - this.v); break;
      case 3: this.v -= r * this.v; if (this.v < 1e-3) { this.v = 0; this.stage = 0; } break;
    }
    return this.v;
  }
}

class Voice {
  constructor() {
    this.note = -1; this.freq = 440; this.target = 440; this.vel = 0; this.age = 0;
    this.env = new Env();
    this.ph = new Float64Array(SINGERS).map(() => Math.random());
    this.lfo = new Float64Array(SINGERS).map(() => Math.random());
    this.drift = new Float64Array(SINGERS); this.noise = new Float64Array(SINGERS);
    this.k = new Float64Array(NF + 1);
  }
  get active() { return this.env.stage !== 0; }
}

export class Vox {
  constructor(sr) {
    this.sr = sr;
    this.voices = Array.from({ length: 8 }, () => new Voice());
    this.fc = new Float64Array(NF); this.am = new Float64Array(NF); this.bw = new Float64Array(NF);
    this.vowel = 0.5; this.morph = 0; this.dc = [0, 0, 0, 0];
    this.tl = new Float32Array(128); this.tr = new Float32Array(128);
  }
  get activeCount() { let n = 0; for (const v of this.voices) if (v.active) n++; return n; }
  noteOn(note, vel, legato, p) {
    let v;
    if (p.mono) v = this.voices[0];
    else v = this.voices.find(x => x.note === note && x.active)
      || this.voices.find(x => !x.active)
      || this.voices.reduce((a, b) => (a.age > b.age ? a : b));
    const glide = p.mono && (legato || p.glide > 0.01) && v.active;
    v.target = mtof(note);
    if (!glide) v.freq = v.target;
    if (!glide || v.env.stage === 3) { v.env.on(); if (!v.active || v.env.v < 0.05) v.age = 0; }
    v.note = note; v.vel = vel;
  }
  noteOff(note, p) {
    for (const v of this.voices) if (v.note === note && v.env.stage && v.env.stage !== 3) v.env.off();
    if (p?.mono) this.voices[0].env.off();
  }
  allOff() { for (const v of this.voices) v.env.off(); }
  panic() { for (const v of this.voices) { v.env.stage = 0; v.env.v = 0; v.note = -1; } }

  formants(p, block) { // Vokal und Stimmlage überblenden
    this.morph += block * (p.bpm || 120) / 240; this.morph -= Math.floor(this.morph); // ein Durchlauf pro Takt
    const tri = 1 - 4 * Math.abs(this.morph - 0.5);
    const wheel = p.wheel || 0;
    const want = Math.max(0, Math.min(1, p.vowel + wheel * (1 - p.vowel) + tri * p.morph * 0.5));
    this.vowel += (want - this.vowel) * (1 - Math.exp(-block / 0.03));
    const x = Math.min(0.9999, this.vowel) * 4, vi = x | 0, vf = x - vi;
    const y = Math.max(0, Math.min(0.9999, p.voice)) * 2, si = y | 0, sf = y - si;
    const tilt = 1.5 - p.bright; // HELL: obere Formanten weniger stark absenken
    for (let i = 0; i < NF; i++) {
      let f = 0, d = 0, b = 0;
      for (let s = 0; s < 2; s++) for (let v = 0; v < 2; v++) {
        const w = (s ? sf : 1 - sf) * (v ? vf : 1 - vf), F = FORMANTS[si + s][vi + v];
        f += w * Math.log(F[0][i]); d += w * F[1][i]; b += w * F[2][i];
      }
      this.fc[i] = Math.exp(f); this.am[i] = Math.pow(10, d * tilt / 20); this.bw[i] = b;
    }
  }

  render(L, R, N, p) {
    let any = false;
    for (const v of this.voices) if (v.active) { any = true; break; }
    if (!any) return;
    const sr = this.sr, block = N / sr;
    this.formants(p, block);
    const fc = this.fc, am = this.am, bw = this.bw;
    if (this.tl.length < N) { this.tl = new Float32Array(N); this.tr = new Float32Array(N); }
    const tl = this.tl, tr = this.tr; tl.fill(0, 0, N); tr.fill(0, 0, N);
    const tc = s => 1 - Math.exp(-1 / Math.max(1, s * sr));
    const aC = tc(0.001 + p.attack * p.attack * 4), dC = tc(0.01 + p.decay * p.decay * 3);
    const rC = tc(0.01 + p.release * p.release * 5);
    const glideC = 1 - Math.exp(-block / (0.005 + p.glide * p.glide * 0.6));
    const chor = p.chor, cents = chor * chor * 22, width = Math.min(1, chor * 2);
    const pressure = p.pressure || 0;
    const vibAmt = Math.min(1, p.vibrato + pressure * 0.6);
    const breath = p.breath, noiseAmt = breath * breath * 6;
    const tonal = 1 - breath * breath;                 // der Stimmton tritt beim Flüstern zurück
    const sharp = (1 - breath) * (1 - breath);         // … und die Pulse verschwimmen
    const nC = 1 - Math.exp(-TAU * 250 / sr);
    const am0 = new Float64Array(NF);
    for (const v of this.voices) {
      if (!v.active) continue;
      v.age += N;
      v.freq += (v.target - v.freq) * glideC;
      const f0 = v.freq;
      const vibIn = Math.min(1, v.age / (sr * 0.45));  // Vibrato setzt wie beim Singen verzögert ein
      const bright = 0.55 + 0.45 * v.vel + pressure * 0.3;
      for (let i = 0; i < NF; i++) {
        // Bandbreite → Index k (breiter als in der Tabelle: die Flanken eines Gauß-Buckels fallen steiler)
        const g = Math.exp(-f0 / (bw[i] * 2.2)), k = Math.min(400, 2 * g / ((1 - g) * (1 - g)));
        v.k[i] = k * sharp * ESCALE;
        am0[i] = am[i] * (i >= 2 ? bright : 1) * (fc[i] + f0 < sr * 0.45 ? 1 : 0);
        if (am0[i] < 0.003) am0[i] = 0; // unhörbar leise Formanten (Sopran F5) auslassen
      }
      v.k[NF] = 1.3 * sharp * ESCALE; // Grundton der Stimmlippen: weicher Puls auf der 1. Harmonischen
      const src = 0.4 * tonal;
      const nSing = chor < 0.02 ? 1 : 3;
      const level = 0.45 * (0.35 + 0.65 * v.vel) / Math.sqrt(nSing);
      const k = v.k, env = v.env;
      // Hüllkurve einmal je Block rechnen und über die Sänger teilen
      const e0 = env.v; let e1 = e0;
      for (let i = 0; i < N; i++) e1 = env.step(aC, dC, p.sustain, rC);
      const eStep = (e1 - e0) / N;
      for (let s = 0; s < SINGERS; s++) {
        const sub = s === 3;
        if (sub ? p.sub < 0.01 : s >= nSing) continue;
        v.lfo[s] += VIBRATE[s] * block; if (v.lfo[s] >= 1) v.lfo[s] -= 1;
        v.drift[s] += ((Math.random() * 2 - 1) - v.drift[s]) * 0.02; // langsame Unruhe, wenige Cent
        const centsOff = DETUNE[s] * cents + v.drift[s] * 30 * (0.3 + chor)
          + Math.sin(TAU * v.lfo[s]) * vibAmt * vibIn * 35;
        const f = f0 * Math.pow(2, centsOff / 1200) * (sub ? 0.5 : 1), dt = f / sr, inv = 1 / f;
        const pan = PANS[s] * width, gain = level * (sub ? p.sub * 1.4 : 1);
        const gl = gain * (1 - pan) * 0.5 * 1.4, gr = gain * (1 + pan) * 0.5 * 1.4;
        let ph = v.ph[s], nz = v.noise[s], e = e0;
        for (let i = 0; i < N; i++) {
          ph += dt; if (ph >= 1) ph -= 1;
          let t = ph * CN, j = t | 0;
          const c = COS[j] + (COS[j + 1] - COS[j]) * (t - j), d = 1 - c;
          let jit = 0;
          if (noiseAmt > 0) { nz += (Math.random() * 2 - 1 - nz) * nC; jit = nz * noiseAmt; }
          // Grundton
          t = d * k[NF]; j = t | 0;
          let sum = j >= EN ? 0 : (EXP[j] + (EXP[j + 1] - EXP[j]) * (t - j)) * c * src;
          for (let q = 0; q < NF; q++) {
            if (am0[q] === 0) continue;
            let r = fc[q] * inv, n = r | 0, a = r - n;
            if (n < 1) { n = 1; a = 0; }
            let p1 = ph * n + jit * NOISE_HI[q]; p1 -= p1 | 0; if (p1 < 0) p1 += 1;
            let p2 = p1 + ph; if (p2 >= 1) p2 -= 1;
            t = p1 * CN; j = t | 0; const c1 = COS[j] + (COS[j + 1] - COS[j]) * (t - j);
            t = p2 * CN; j = t | 0; const c2 = COS[j] + (COS[j + 1] - COS[j]) * (t - j);
            t = d * k[q]; j = t | 0;
            if (j < EN) sum += am0[q] * (EXP[j] + (EXP[j + 1] - EXP[j]) * (t - j)) * (c1 + a * (c2 - c1));
          }
          e += eStep; sum *= e;
          tl[i] += sum * gl; tr[i] += sum * gr;
        }
        v.ph[s] = ph; v.noise[s] = nz;
      }
    }
    // Gleichanteil entfernen (die Pulse sind nicht mittelwertfrei)
    let [xl, yl, xr, yr] = this.dc;
    for (let i = 0; i < N; i++) {
      yl = tl[i] - xl + 0.995 * yl; xl = tl[i]; L[i] += yl;
      yr = tr[i] - xr + 0.995 * yr; xr = tr[i]; R[i] += yr;
    }
    this.dc = [xl, yl, xr, yr];
  }
}
