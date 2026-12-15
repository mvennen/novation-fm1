// SAW·CHIP – eigener Synth für das Musik Tool (Supersaw + 8-Bit-Puls + Arpeggiator)
// Läuft als AudioWorklet. Parameter kommen per port.postMessage({type:'params', p:{...}}).
// wave: 0 = Supersaw, 1 = 8-Bit-Puls, 2 = KRISTALL (Modal-Synthese), 3 = VOX (Formant-Chor),
// 4 = KIESEL (8-Bit-Handheld-Chip, Klangkern als WebAssembly, kommt per Nachricht 'kiesel-wasm').
// Die beiden neuen Engines liegen in eigenen Dateien; Arpeggiator, Mono und Akkord-Pads gelten für alle.
import { Kristall } from './kristall-engine.js';
import { Vox } from './vox-engine.js';
import { KieselEngine } from './kiesel-engine.js';

const TAU = Math.PI * 2;
// Verstimmung der 7 Sägezähne nach Analysen des JP-8000-Supersaw (Adam Szabo)
const DETUNE = [-0.11002313, -0.06288439, -0.01952356, 0, 0.01991221, 0.06216538, 0.10745242];
const PAN = [-1, 0.66, -0.33, 0, 0.33, -0.66, 1];

function polyblep(t, dt) {
  if (t < dt) { t /= dt; return t + t - t * t - 1; }
  if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; }
  return 0;
}
const mtof = n => 440 * Math.pow(2, (n - 69) / 12);

class SVF { // Zustandsvariablen-Filter (TPT, Andrew Simper)
  constructor() { this.ic1 = 0; this.ic2 = 0; }
  lp(x, g, k) {
    const a1 = 1 / (1 + g * (g + k)), a2 = g * a1, a3 = g * a2;
    const v3 = x - this.ic2, v1 = a1 * this.ic1 + a2 * v3, v2 = this.ic2 + a2 * this.ic1 + a3 * v3;
    this.ic1 = 2 * v1 - this.ic1; this.ic2 = 2 * v2 - this.ic2;
    return v2;
  }
}

class Env {
  constructor() { this.v = 0; this.stage = 0; } // 0 aus, 1 attack, 2 decay/sustain, 3 release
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
    this.phase = new Float64Array(8).map(() => Math.random());
    this.note = -1; this.freq = 440; this.target = 440; this.vel = 0;
    this.amp = new Env(); this.fenv = new Env();
    this.fl = new SVF(); this.fr = new SVF();
    this.age = 0; this.hold = 0; this.lfo = Math.random() * TAU;
  }
  start(note, vel, glide) {
    this.target = mtof(note);
    if (!glide || this.note < 0) this.freq = this.target;
    if (!glide || this.amp.stage === 0 || this.amp.stage === 3) { this.amp.on(); this.fenv.on(); }
    this.note = note; this.vel = vel; this.age = 0;
  }
  stop() { this.amp.off(); this.fenv.off(); }
  get active() { return this.amp.stage !== 0; }
}

class SawChip extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sr = sampleRate;
    this.voices = Array.from({ length: 10 }, () => new Voice());
    this.p = {
      wave: 0, detune: 0.45, mix: 0.75, cutoff: 0.75, reso: 0.15, attack: 0.02, decay: 0.4, sustain: 0.8,
      release: 0.35, envAmt: 0.25, sub: 0.0, glide: 0, duty: 0.25, crush: 0.5, vibrato: 0,
      arp: 0, arpRate: 0.5, arpOct: 1, arpMode: 0, mono: 0, volume: 0.7, bpm: 120, chord: 0,
      material: 0.4, hard: 0.5, pos: 0.3, bright: 0.5, beat: 0.2,           // KRISTALL
      vowel: 0.5, voice: 0.5, chor: 0.5, breath: 0.1, morph: 0,             // VOX
      wheel: 0, pressure: 0,
    };
    this.engines = [null, null, new Kristall(sampleRate), new Vox(sampleRate), new KieselEngine(sampleRate)];
    this.mixL = new Float32Array(128); this.mixR = new Float32Array(128);
    this.held = [];     // gedrückte Tasten in Reihenfolge
    this.arpStep = 0; this.arpClock = 0; this.arpNote = -1;
    this.crushHold = [0, 0]; this.crushPhase = 0;
    this.meter = 0; this.count = 0;
    this.port.onmessage = e => this.msg(e.data);
  }
  msg(m) {
    if (m.type === 'params') Object.assign(this.p, m.p);
    else if (m.type === 'kiesel-wasm') this.engines[4].attach(m.bytes);
    else if (m.type === 'on') this.noteOn(m.note, m.vel);
    else if (m.type === 'off') this.noteOff(m.note);
    else if (m.type === 'panic') { this.held = []; for (const v of this.voices) { v.amp.stage = 0; v.amp.v = 0; v.note = -1; } for (const e of this.engines) e?.panic(); }
  }
  noteOn(note, vel) {
    this.held = this.held.filter(n => n !== note); this.held.push(note);
    if (this.p.arp) { if (this.held.length === 1) { this.arpClock = 1e9; this.arpStep = 0; } return; }
    this.trigger(note, vel);
  }
  noteOff(note) {
    this.held = this.held.filter(n => n !== note);
    if (this.p.arp) { if (!this.held.length && this.arpNote >= 0) { this.release(this.arpNote); this.arpNote = -1; } return; }
    if (this.p.mono && this.held.length) { this.trigger(this.held[this.held.length - 1], 0.8, true); return; }
    this.release(note);
  }
  trigger(note, vel, legato = false) {
    const eng = this.engines[this.p.wave];
    if (eng) return eng.noteOn(note, vel ?? 0.8, legato, this.p);
    if (this.p.mono) {
      const v = this.voices[0];
      v.start(note, vel ?? v.vel, legato || this.p.glide > 0.01);
      return;
    }
    let v = this.voices.find(x => x.note === note && x.active)
      || this.voices.find(x => !x.active)
      || this.voices.reduce((a, b) => (a.age > b.age ? a : b));
    v.start(note, vel, false);
  }
  release(note) {
    for (const e of this.engines) e?.noteOff(note, this.p);
    for (const v of this.voices) if (v.note === note && v.amp.stage && v.amp.stage !== 3) v.stop();
    if (this.p.mono) this.voices[0].stop();
  }
  arpTick() {
    const order = [...this.held];
    if (this.p.arpMode === 1) order.sort((a, b) => a - b);
    const seq = [];
    for (let o = 0; o < Math.max(1, this.p.arpOct | 0); o++) for (const n of order) seq.push(n + 12 * o);
    if (this.p.arpMode === 2) for (let i = seq.length - 2; i > 0; i--) seq.push(seq[i]); // auf und ab
    if (!seq.length) return;
    if (this.arpNote >= 0) this.release(this.arpNote);
    const n = this.p.arpMode === 3 ? seq[(Math.random() * seq.length) | 0] : seq[this.arpStep++ % seq.length];
    this.arpNote = n; this.trigger(n, 0.85);
  }
  process(_, outputs) {
    const out = outputs[0], L = out[0], R = out[1] || out[0], N = L.length, p = this.p, sr = this.sr;
    const tc = s => 1 - Math.exp(-1 / Math.max(1, s * sr));
    const aC = tc(0.001 + p.attack * p.attack * 4), dC = tc(0.01 + p.decay * p.decay * 3);
    const rC = tc(0.01 + p.release * p.release * 5), s = p.sustain;
    const det = p.detune * p.detune * 1.2; // bis ca. ±0,13 relative Verstimmung
    const center = -0.55366 * p.mix + 0.99785, side = -0.73764 * p.mix * p.mix + 1.2841 * p.mix + 0.044372;
    const k = 2 - 1.95 * p.reso, glideC = tc(0.005 + p.glide * p.glide * 0.6);
    // Arp-Takt: Rate 1/4 .. 1/32 an BPM gekoppelt
    const divs = [1, 2, 3, 4, 6, 8];
    const stepLen = (60 / Math.max(30, p.bpm)) / divs[Math.min(5, (p.arpRate * 6) | 0)] * sr;
    const crushRate = 1 + Math.floor(p.crush * 7), bits = 16 - p.crush * 12, q = Math.pow(2, bits - 1);
    let peak = 0;
    for (let i = 0; i < N; i++) {
      if (p.arp && this.held.length) {
        if (++this.arpClock >= stepLen) { this.arpClock = 0; this.arpTick(); }
        else if (this.arpNote >= 0 && this.arpClock === ((stepLen * 0.6) | 0)) { this.release(this.arpNote); }
      }
      let l = 0, r = 0;
      for (const v of this.voices) {
        if (!v.active) continue;
        v.age++;
        v.freq += (v.target - v.freq) * glideC;
        v.lfo += TAU * 5.5 / sr;
        const vib = 1 + p.vibrato * 0.03 * Math.sin(v.lfo);
        const f = v.freq * vib;
        const amp = v.amp.step(aC, dC, s, rC) * (0.35 + 0.65 * v.vel);
        const fe = v.fenv.step(aC, dC, 0, rC);
        let vl = 0, vr = 0;
        if (p.wave === 0) { // Supersaw
          for (let j = 0; j < 7; j++) {
            const dt = f * (1 + DETUNE[j] * det) / sr;
            let ph = v.phase[j] + dt; if (ph >= 1) ph -= 1; v.phase[j] = ph;
            const x = (2 * ph - 1 - polyblep(ph, dt)) * (j === 3 ? center : side);
            const pan = PAN[j] * 0.8;
            vl += x * (1 - pan) * 0.5; vr += x * (1 + pan) * 0.5;
          }
          vl *= 0.55; vr *= 0.55;
        } else { // 8-Bit-Puls (NES-artige Tastgrade)
          const duty = [0.125, 0.25, 0.5, 0.75][Math.min(3, (p.duty * 4) | 0)];
          const dt = f / sr;
          let ph = v.phase[0] + dt; if (ph >= 1) ph -= 1; v.phase[0] = ph;
          let ph2 = ph + 1 - duty; if (ph2 >= 1) ph2 -= 1;
          let x = (2 * ph - 1 - polyblep(ph, dt)) - (2 * ph2 - 1 - polyblep(ph2, dt));
          // zweite Stimme eine Oktave höher, leise, für mehr "Chip"
          const dt2 = 2 * dt; let pb = v.phase[1] + dt2; if (pb >= 1) pb -= 1; v.phase[1] = pb;
          x += (pb < 0.5 ? 0.25 : -0.25) * p.mix * 0.6;
          vl = vr = x * 0.5;
        }
        if (p.sub > 0) { // Sub-Rechteck eine Oktave tiefer
          const dt = f * 0.5 / sr; let ph = v.phase[7] + dt; if (ph >= 1) ph -= 1; v.phase[7] = ph;
          const x = (ph < 0.5 ? 1 : -1) * p.sub * 0.5; vl += x; vr += x;
        }
        const cut = Math.min(sr * 0.45, 40 * Math.pow(2, (p.cutoff + p.envAmt * fe) * 9.3) * (0.6 + 0.4 * v.vel));
        const g = Math.tan(Math.PI * cut / sr);
        l += v.fl.lp(vl, g, k) * amp; r += v.fr.lp(vr, g, k) * amp;
      }
      if (p.wave === 1 && p.crush > 0.02) { // Bitcrusher + Sample-Rate-Reduktion
        if (++this.crushPhase >= crushRate) { this.crushPhase = 0; this.crushHold[0] = Math.round(l * q) / q; this.crushHold[1] = Math.round(r * q) / q; }
        l = this.crushHold[0]; r = this.crushHold[1];
      }
      L[i] = l; if (R !== L) R[i] = r;
    }
    // KRISTALL und VOX rechnen blockweise und mischen sich dazu (auch ausklingende Töne nach einem Engine-Wechsel)
    let extra = 0;
    for (const e of this.engines) if (e && e.activeCount) {
      if (!extra) { if (this.mixL.length < N) { this.mixL = new Float32Array(N); this.mixR = new Float32Array(N); } this.mixL.fill(0); this.mixR.fill(0); }
      extra += e.activeCount; e.render(this.mixL, this.mixR, N, p);
    }
    const gain = p.volume * 0.9;
    for (let i = 0; i < N; i++) {
      let l = L[i], r = R === L ? l : R[i];
      if (extra) { if (R === L) l += (this.mixL[i] + this.mixR[i]) * 0.5; else { l += this.mixL[i]; r += this.mixR[i]; } }
      l = Math.tanh(l * gain); L[i] = l; if (R !== L) R[i] = Math.tanh(r * gain);
      const a = Math.abs(l); if (a > peak) peak = a;
    }
    this.meter = Math.max(peak, this.meter * 0.9);
    if ((this.count += N) > sr / 15) { this.count = 0; this.port.postMessage({ type: 'meter', v: this.meter, voices: this.voices.filter(v => v.active).length + extra }); }
    return true;
  }
}
registerProcessor('saw-chip', SawChip);
