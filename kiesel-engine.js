// KIESEL – 8-Bit-Handheld-Chip für SAW·CHIP: Puls, Wave und Rauschen, mehrstimmig.
// Der Klang kommt aus dem KIESEL-Klangkern (C, als kiesel.wasm gebaut, Quelle: Repo mvennen/kiesel, web/).
// Das Wasm-Modul schickt app.js per Nachricht ins Worklet (attach); bis dahin bleibt die Engine stumm.
// Die SAW·CHIP-Parameter (0..1) werden hier auf die KIESEL-Parameter umgerechnet.

// Parameter-IDs wie in kiesel_core.h (kiesel_param)
const P = {
  GAIN: 0, CHANNEL: 1, DUTY: 2, WAVE_SHAPE: 3, WAVE_LEVEL: 4, NOISE_MODE: 5, ENV_MODE: 6, ENV_VOLUME: 7,
  ENV_DIR: 8, ENV_PACE: 9, ATTACK: 10, DECAY: 11, SUSTAIN: 12, RELEASE: 13, SWEEP_PACE: 14, SWEEP_DIR: 15,
  SWEEP_STEP: 16, OCTAVE: 17, FINE: 18, GLIDE: 19, VIB_DEPTH: 20, VIB_RATE: 21, VIB_DELAY: 22, BEND_RANGE: 23,
  MOD_VIB: 24, VOICE_MODE: 25, VOICES: 26, UNISON: 27, DETUNE: 28, ARP_SPEED: 29, LOFI: 30, HIGHPASS: 31,
  STEREO: 32, CLEAN_TUNING: 33,
};

// Frame-Tabellen zum Durchschalten mit dem Knob TABELLE: [Name, Tabelle, Text] (Text wie kiesel_parse_table)
export const KIESEL_TABLES = [
  ['AUS', -1, ''],
  ['DUR', 2, '| 0 0 4 4 7 7'],
  ['MOLL', 2, '| 0 0 3 3 7 7'],
  ['OKTAVE', 2, '| 0 0 12 12'],
  ['AKZENT', 2, '12 7 0'],
  ['TRILLER', 2, '| 0 0 0 2 2 2'],
  ['DUTY', 1, '| 0 1 2 3 2 1'],
  ['ECHO', 0, '15 15 15 15 15 15 15 15 15 15 6 6 6 6 6 6 6 6 6 6 2 2 2 2 2 2 2 2 2 0'],
];
export const KIESEL_WAVES = ['DREIECK', 'SAEGE', 'SAEGE AB', 'SINUS', 'RECHT50', 'RECHT25', 'HALBSIN', 'ORGEL',
  'GLOCKE', 'BASS', 'STUFEN', 'DOPPEL', 'HOHL', 'PULS12', 'VOKAL', 'KIES'];
export const KIESEL_DUTY = ['12,5%', '25%', '50%', '75%'];

const step = (v, n) => Math.min(n - 1, Math.max(0, Math.round(v * (n - 1))));

function parseTable(text) {
  const vals = []; let loop = -1;
  for (const tok of text.split(/\s+/).filter(Boolean)) {
    if (tok === '|') loop = vals.length; else vals.push(parseInt(tok, 10));
  }
  return { vals, loop };
}

export class KieselEngine {
  constructor(sr) {
    this.sr = sr;
    this.e = null;
    this.tableKey = -1;
  }

  attach(bytes) {
    try {
      const e = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
      e._initialize?.();
      e.kw_init(this.sr);
      this.e = e;
      this.tableKey = -1;
    } catch (err) {
      this.e = null;
      console.warn('KIESEL: Wasm-Modul nicht geladen', err);
    }
  }

  get activeCount() { return this.e ? this.e.kw_active() : 0; }

  apply(p) {
    const e = this.e, set = (id, v) => e.kw_param(id, v);
    const ch = step(p.kanal ?? 0, 3);
    set(P.GAIN, 0.8);
    set(P.CHANNEL, ch);
    // FORM: Tastgrad (Puls), Wellenform (Wave) oder Rausch-Modus
    const form = p.form ?? 0.33;
    set(P.DUTY, step(form, 4));
    set(P.WAVE_SHAPE, step(form, 16));
    set(P.NOISE_MODE, form >= 0.5 ? 1 : 0);
    // HUELLE: ganz links ADSR (Fader/Attack/Release), sonst Chip-Hüllkurve mit Schrittdauer 7 (langsam) .. 1 (kurz)
    const h = p.huelle ?? 0;
    if (h < 0.05) {
      set(P.ENV_MODE, 1);
      set(P.ATTACK, (p.attack ?? 0) ** 2 * 2);
      set(P.DECAY, 0.02 + (p.decay ?? 0.4) ** 2 * 3);
      set(P.SUSTAIN, p.sustain ?? 0.8);
      set(P.RELEASE, 0.01 + (p.release ?? 0.3) ** 2 * 3);
    } else {
      set(P.ENV_MODE, 0);
      set(P.ENV_DIR, 0);
      set(P.ENV_PACE, 8 - (1 + step(h, 7)));
    }
    set(P.ENV_VOLUME, 15);
    // SWEEP: Mitte aus, links abwärts, rechts aufwärts; je weiter weg, desto schneller
    const sw = (p.sweep ?? 0.5) - 0.5;
    if (Math.abs(sw) < 0.06) set(P.SWEEP_PACE, 0);
    else {
      set(P.SWEEP_PACE, 8 - Math.max(1, Math.min(7, Math.round(Math.abs(sw) * 14))));
      set(P.SWEEP_DIR, sw < 0 ? 1 : 0);
      set(P.SWEEP_STEP, 4);
    }
    set(P.LOFI, p.lofi ?? 0);
    set(P.VOICE_MODE, step(p.modus ?? 0, 3));
    set(P.VOICES, p.mono ? 1 : 10);
    set(P.GLIDE, (p.glide ?? 0) ** 2 * 0.6);
    set(P.VIB_DEPTH, (p.vibrato ?? 0) * 0.8);
    set(P.VIB_DELAY, 0.15);
    set(P.ARP_SPEED, 1 + Math.round((1 - (p.arpRate ?? 0.5)) * 7));
    // Fader SUB = Unisono (zweiter, verstimmter Kanal)
    const sub = p.sub ?? 0;
    set(P.UNISON, sub > 0.05 ? 1 : 0);
    set(P.DETUNE, 4 + sub * 30);
    set(P.STEREO, sub > 0.05 ? 1 : 0);
    e.kw_mod(p.wheel ?? 0);

    const ti = step(p.tabelle ?? 0, KIESEL_TABLES.length);
    if (ti !== this.tableKey) {
      this.tableKey = ti;
      for (let t = 0; t < 3; t++) e.kw_set_table(t, 0, -1);
      const [, id, text] = KIESEL_TABLES[ti];
      if (id >= 0) {
        const { vals, loop } = parseTable(text);
        new Int8Array(e.memory.buffer, e.kw_table_buf(), 32).set(vals.slice(0, 32));
        e.kw_set_table(id, Math.min(32, vals.length), loop);
      }
    }
  }

  noteOn(note, vel, legato, p) {
    if (!this.e) return;
    this.apply(p);
    this.e.kw_note_on(note, vel ?? 0.8);
  }

  noteOff(note) { this.e?.kw_note_off(note); }

  panic() { this.e?.kw_all_off(); }

  render(L, R, N, p) {
    const e = this.e;
    if (!e || !e.kw_active()) return;
    this.apply(p);
    for (let pos = 0; pos < N; pos += 1024) {
      const n = Math.min(1024, N - pos);
      e.kw_render(n);
      const l = new Float32Array(e.memory.buffer, e.kw_out_l(), n), r = new Float32Array(e.memory.buffer, e.kw_out_r(), n);
      for (let i = 0; i < n; i++) { L[pos + i] += l[i]; R[pos + i] += r[i]; }
    }
  }
}
