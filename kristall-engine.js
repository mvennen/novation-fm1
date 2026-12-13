// KRISTALL – Modal-Synthese für SAW·CHIP: angeschlagene und gestrichene Klangkörper.
// Jede Stimme ist eine Bank aus 11 Resonatoren (10 Eigenschwingungen + Körper eine Oktave tiefer).
// Ein Schlägel (kurzer Impuls, Härte = Impulslänge) oder ein Bogen (Rauschen, solange die Taste gehalten wird)
// regt sie an. Jede Eigenschwingung ist doppelt vorhanden und leicht verstimmt (Schwebung wie bei echten
// Glocken und Klangschalen), die beiden Hälften liegen links und rechts im Stereobild.
// Frequenzverhältnisse nach der Literatur: Stäbe mit freien Enden (1 : 2,756 : 5,404 …), gestimmte
// Marimba-Platten (1 : 4 : 10), Röhrenglocken ((2n+1)², Schlagton = fehlender Grundton unter 2 : 3 : 4),
// Kirchenglocke (Unterton 0,5, Prime 1, Mollterz 1,2, Quinte 1,5, Oberoktave 2 …), Klangschale.
// Siehe z. B. Csound-Handbuch, Anhang „Modal Frequency Ratios“, und Fletcher/Rossing, The Physics of Musical Instruments.

const TAU = Math.PI * 2;
const NM = 11;        // Moden je Stimme (die letzte ist der Körper)
const NR = NM * 2;    // Resonatoren (jede Mode als verstimmtes Paar)
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

// hf = wie stark hohe Moden schneller abklingen, dec = Faktor auf die Nachklingzeit
export const MATERIALS = [
  { name: 'HOLZ', ratio: [1, 3.98, 9.9, 17.6, 27.2, 38, 50, 64, 80, 97], amp: [1, 0.45, 0.2, 0.1, 0.06, 0.04, 0.03, 0.02, 0.015, 0.01], hf: 0.9, dec: 0.6 },
  { name: 'SAITE', ratio: [1, 2.002, 3.008, 4.019, 5.037, 6.064, 7.102, 8.152, 9.216, 10.296], amp: [1, 0.5, 0.33, 0.25, 0.2, 0.17, 0.14, 0.125, 0.11, 0.1], hf: 0.22, dec: 0.7 },
  { name: 'METALL', ratio: [1, 2.756, 5.404, 8.933, 13.345, 18.64, 24.81, 31.87, 39.8, 48.6], amp: [1, 0.6, 0.4, 0.25, 0.15, 0.1, 0.07, 0.05, 0.03, 0.02], hf: 0.07, dec: 1 },
  { name: 'ROEHRE', ratio: [0.222, 0.617, 1.21, 2, 2.988, 4.173, 5.556, 7.136, 8.914, 10.89], amp: [0.04, 0.12, 0.45, 1, 0.9, 0.75, 0.55, 0.4, 0.3, 0.2], hf: 0.05, dec: 1.3 },
  { name: 'GLOCKE', ratio: [0.5, 1, 1.2, 1.5, 2, 2.5, 3, 4, 5.33, 6.67], amp: [0.55, 1, 0.7, 0.3, 0.9, 0.35, 0.5, 0.4, 0.25, 0.2], hf: 0.08, dec: 1.6 },
  { name: 'SCHALE', ratio: [1, 2.71, 5.12, 8.07, 11.5, 15.4, 19.7, 24.4, 29.5, 35], amp: [1, 0.6, 0.4, 0.25, 0.15, 0.1, 0.07, 0.05, 0.03, 0.02], hf: 0.03, dec: 2.2 },
];
// Verstimmung der Paare: je Mode etwas anders, damit die Schwebungen nicht im Gleichschritt laufen
const BEAT = [1, 0.62, 1.37, 0.81, 1.19, 0.55, 1.43, 0.93, 0.71, 1.27, 0.4];

class Voice {
  constructor() {
    this.re = new Float64Array(NR); this.im = new Float64Array(NR);
    this.a = new Float64Array(NR); this.b = new Float64Array(NR);
    this.gin = new Float64Array(NR);   // Anregung durch den Schlägel
    this.gbow = new Float64Array(NR);  // Anregung durch den Bogen
    this.note = -1; this.freq = 440; this.target = 440; this.vel = 0;
    this.active = false; this.held = false; this.age = 0; this.bow = 0;
    this.pulse = null; this.pulsePos = 0; this.lfo = Math.random() * TAU;
  }
  clear() { this.re.fill(0); this.im.fill(0); this.active = false; this.held = false; this.note = -1; this.bow = 0; this.pulse = null; }
}

export class Kristall {
  constructor(sr) {
    this.sr = sr;
    this.voices = Array.from({ length: 10 }, () => new Voice());
    this.ratio = new Float64Array(NM); this.amp = new Float64Array(NM);
    this.hf = 0; this.dec = 1; this.matKey = -1; this.subKey = -1;
  }
  get activeCount() { let n = 0; for (const v of this.voices) if (v.active) n++; return n; }
  material(p) { // Material stufenlos überblenden (Frequenzverhältnisse logarithmisch)
    if (p.material === this.matKey && p.sub === this.subKey) return; this.matKey = p.material; this.subKey = p.sub;
    const x = Math.max(0, Math.min(0.9999, p.material)) * (MATERIALS.length - 1), i = x | 0, f = x - i;
    const A = MATERIALS[i], B = MATERIALS[i + 1];
    for (let k = 0; k < NM - 1; k++) {
      this.ratio[k] = Math.exp(Math.log(A.ratio[k]) * (1 - f) + Math.log(B.ratio[k]) * f);
      this.amp[k] = A.amp[k] * (1 - f) + B.amp[k] * f;
    }
    let e = 0; for (let k = 0; k < NM - 1; k++) e += this.amp[k] * this.amp[k]; // alle Materialien etwa gleich laut
    e = 1.25 / Math.sqrt(e); for (let k = 0; k < NM - 1; k++) this.amp[k] *= e;
    this.ratio[NM - 1] = 0.5; this.amp[NM - 1] = p.sub * 0.9;
    this.hf = A.hf * (1 - f) + B.hf * f; this.dec = A.dec * (1 - f) + B.dec * f;
  }
  strike(v, vel, p) {
    // Härte bestimmt die Impulslänge (4 ms Filz … 0,15 ms Metall); kräftiger Anschlag wirkt härter
    const hard = Math.max(0, Math.min(1, p.hard + (vel - 0.6) * 0.35));
    const n = Math.max(1, Math.round(this.sr * 0.004 * Math.pow(2, -hard * 4.7)));
    const amp = Math.pow(vel, 1.4), pulse = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const w = n === 1 ? 1 : (1 - Math.cos(TAU * (i + 0.5) / n)) / n; // Fläche 1
      pulse[i] = amp * w * (1 + hard * 0.5 * (Math.random() * 2 - 1));
    }
    v.pulse = pulse; v.pulsePos = 0;
  }
  noteOn(note, vel, legato, p) {
    let v;
    if (p.mono) v = this.voices[0];
    else v = this.voices.find(x => x.note === note && x.active)
      || this.voices.find(x => !x.active)
      || this.voices.reduce((a, b) => (a.age > b.age ? a : b));
    if (!v.active || (!p.mono && v.note !== note)) v.clear();
    v.target = mtof(note);
    if (!v.active || !p.mono || p.glide < 0.01) v.freq = v.target;
    const ringing = v.active;
    v.note = note; v.vel = vel; v.age = 0; v.active = true; v.held = true;
    if (!legato || !ringing) this.strike(v, vel, p); // Mono-Legato: nur die Tonhöhe gleitet, kein neuer Schlag
  }
  noteOff(note, p) {
    for (const v of this.voices) if (v.note === note) v.held = false;
    if (p?.mono) this.voices[0].held = false;
  }
  allOff() { for (const v of this.voices) v.held = false; }
  panic() { for (const v of this.voices) v.clear(); }

  render(L, R, N, p) {
    const sr = this.sr; let any = false;
    for (const v of this.voices) if (v.active) { any = true; break; }
    if (!any) return;
    this.material(p);
    const ratio = this.ratio, amp = this.amp;
    const block = N / sr;
    const T = 0.12 * Math.pow(2, p.decay * 6.6) * this.dec;                    // Nachklingzeit (T60) der Grundmode
    const damper = p.release > 0.98 ? 0 : 1 / (0.04 * Math.pow(2, p.release * 7)); // Dämpfer nach dem Loslassen
    const hfDamp = this.hf * (2.2 - 2 * p.bright);
    const pos = 0.04 + 0.46 * p.pos;
    const beat = p.beat * p.beat * 0.006;
    const wide = 0.5 + 0.5 * Math.min(1, p.beat * 3);                           // Stereobreite der Paare
    const vib = Math.max(p.vibrato, p.wheel || 0);
    const glideC = 1 - Math.exp(-block / (0.005 + p.glide * p.glide * 0.6));
    const bowUp = 1 - Math.exp(-block / (0.01 + p.attack * p.attack * 4));
    const bowDown = 1 - Math.exp(-block / 0.08);
    for (const v of this.voices) {
      if (!v.active) continue;
      v.age += N;
      v.freq += (v.target - v.freq) * glideC;
      v.lfo += TAU * 5.2 * block; if (v.lfo > TAU) v.lfo -= TAU;
      const s = Math.sin(v.lfo);
      const f0 = v.freq * (1 + vib * 0.004 * s), trem = 1 - vib * 0.3 * (1 + s);
      const bowT = v.held ? p.sustain : 0;
      v.bow += (bowT - v.bow) * (bowT > v.bow ? bowUp : bowDown);
      const bowing = v.bow > 1e-4;
      const Tkey = T * Math.max(0.3, Math.min(2, Math.pow(220 / f0, 0.3)));
      const { re, im, a, b, gin, gbow } = v;
      for (let k = 0; k < NM; k++) {
        const body = k === NM - 1;
        const g = amp[k] * (body ? 1 : 0.15 + 0.85 * Math.abs(Math.sin(Math.PI * (k + 1) * pos)));
        const Tk = Tkey / (1 + hfDamp * Math.max(0, ratio[k] - 1));
        const rate = 1 / Tk + (v.held ? 0 : damper);
        const r = Math.exp(-6.908 * rate / sr);
        const bg = bowing ? g * v.bow * 1.1 * Math.sqrt(1 - r * r) : 0;
        for (let h = 0; h < 2; h++) {
          const j = k * 2 + h, f = f0 * ratio[k] * (1 + (h ? beat : -beat) * BEAT[k]);
          if (f > sr * 0.45) { a[j] = b[j] = 0; gin[j] = gbow[j] = 0; re[j] = im[j] = 0; continue; }
          const w = TAU * f / sr;
          a[j] = r * Math.cos(w); b[j] = r * Math.sin(w); gin[j] = g; gbow[j] = bg;
        }
      }
      const pulse = v.pulse; let pp = v.pulsePos;
      const pn = pulse ? pulse.length : 0;
      const gA = 0.6 * trem * wide, gB = 0.6 * trem * (1 - wide);
      for (let i = 0; i < N; i++) {
        const x = pp < pn ? pulse[pp++] : 0;
        const n0 = bowing ? Math.random() * 2 - 1 : 0, n1 = bowing ? Math.random() * 2 - 1 : 0;
        let sa = 0, sb = 0;
        for (let j = 0; j < NR; j += 2) {
          // Resonator als gedämpfte Drehung in der komplexen Ebene: stabil, Amplitude unabhängig von der Frequenz
          let xr = re[j], xi = im[j];
          let t = a[j] * xr - b[j] * xi + gin[j] * x + gbow[j] * n0;
          xi = b[j] * xr + a[j] * xi; re[j] = t; im[j] = xi; sa += xi;
          xr = re[j + 1]; xi = im[j + 1];
          t = a[j + 1] * xr - b[j + 1] * xi + gin[j + 1] * x + gbow[j + 1] * n1;
          xi = b[j + 1] * xr + a[j + 1] * xi; re[j + 1] = t; im[j + 1] = xi; sb += xi;
        }
        L[i] += sa * gA + sb * gB; R[i] += sa * gB + sb * gA;
      }
      v.pulsePos = pp; if (pp >= pn) v.pulse = null;
      if (!bowing && !v.pulse) { // ausgeklungen?
        let e = 0; for (let j = 0; j < NR; j++) e += Math.abs(re[j]) + Math.abs(im[j]);
        if (e < 2e-4) v.clear();
      }
    }
  }
}
