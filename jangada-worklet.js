// SPDX-License-Identifier: GPL-3.0-only
// Jangada (zednaked/jangada, Felucca-Fork) als AudioWorklet: die DSP der Firmware (web/studio/engine.c),
// selbst gebaut mit clang/wasm32 aus Commit b546675f. Nach web/studio/worklet.js von Jangada.
// Der Hauptthread schickt Aufrufe [fn, ...args] (nur st_*), das Worklet schickt 20x pro Sekunde einen Zustand
// mit Namen und Werten der gerade angezeigten Parameter.
class Jangada extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.x = new WebAssembly.Instance(new WebAssembly.Module(options.processorOptions.wasm), {}).exports;
    this.x.st_init();
    this.block = this.x.st_block(); this.ratio = this.x.st_rate() / sampleRate;
    this.index = this.block; this.position = 1; this.a = [0, 0]; this.b = [0, 0]; this.frames = 0;
    this.ids = []; this.dirty = true;
    this.port.onmessage = ({ data }) => {
      if (data.type === 'stop') { this.dead = true; return; }
      if (data.type === 'snap') { // Song-Speicher: Engines, Presets, alle Parameter und die globalen Werte
        const x = this.x;
        const tracks = [0, 1, 2, 3].map(t => ({ e: x.st_track_engine(t), p: x.st_track_preset(t), v: Array.from({ length: 128 }, (_, id) => x.st_param_get(t, id)),
          s: x.st_step_set ? Array.from({ length: 64 }, (_, i) => x.st_step_on(t, i) ? x.st_step_note(t, i) : -1) : null }));
        this.port.postMessage({ type: 'snap', id: data.id, data: { kind: 'jg', tracks, g: Array.from({ length: 64 }, (_, id) => x.st_global_get(id)) } });
        return;
      }
      if (data.type === 'restore') {
        const x = this.x, d = data.data;
        d.tracks.forEach((t, i) => { x.st_engine(i, t.e); x.st_preset(i, t.p); t.v.forEach((v, id) => x.st_param(i, id, v)); if (t.s && x.st_step_set) t.s.forEach((n, k) => x.st_step_set(i, k, n < 0 ? 0 : n, n >= 0 ? 1 : 0)); });
        d.g.forEach((v, id) => x.st_global(id, v));
        this.port.postMessage({ type: 'restored', id: data.id }); this.dirty = true; return;
      }
      if (data.ids) this.ids = data.ids;
      for (const [fn, ...args] of data.calls || []) if (fn.startsWith('st_') && typeof this.x[fn] === 'function') this.x[fn](...args);
      this.dirty = true;
    };
    this.port.postMessage({ type: 'ready', engines: Array.from({ length: this.x.st_engines() }, (_, e) => ({
      name: this.str(this.x.st_engine_name(e)), color: this.x.st_engine_color(e),
      presets: Array.from({ length: this.x.st_presets(e) }, (_, p) => this.str(this.x.st_preset_name(e, p))),
    })) });
  }
  str(p) { if (!p) return ''; const b = new Uint8Array(this.x.memory.buffer, p, 64); let s = ''; for (let i = 0; i < 64 && b[i]; i++) s += String.fromCharCode(b[i]); return s; }
  snapshot() {
    const x = this.x, sel = x.st_selected();
    const tracks = [0, 1, 2, 3].map(t => ({ engine: x.st_track_engine(t), preset: x.st_track_preset(t), drum: x.st_is_drum(t),
      level: x.st_param_get(t, 0), mute: x.st_param_get(t, 40), step: x.st_step(t) }));
    const params = this.ids.map(id => ({ id, label: this.str(x.st_param_label(sel, id)), text: this.str(x.st_param_text(sel, id)),
      v: x.st_param_get(sel, id), min: x.st_param_min(sel, id), max: x.st_param_max(sel, id) }));
    const g = [0, 7, 5, 8].map(id => ({ id, v: x.st_global_get(id), max: x.st_global_max(id), min: x.st_global_min(id), text: this.str(x.st_global_text(id)) }));
    const steps = Array.from({ length: 16 }, (_, i) => x.st_step_on(sel, i));
    this.port.postMessage({ type: 'state', sel, tracks, steps, params, globals: g, playing: x.st_playing(), octave: x.st_octave_get(), voices: x.st_voices() });
  }
  next() {
    if (this.index === this.block) { this.samples = new Int32Array(this.x.memory.buffer, this.x.st_render(), this.block * 2); this.index = 0; }
    const i = this.index++ * 2;
    this.b[0] = Math.max(-1, Math.min(1, this.samples[i] / 32768)); this.b[1] = Math.max(-1, Math.min(1, this.samples[i + 1] / 32768));
  }
  process(inputs, outputs) {
    if (this.dead) return false;
    const out = outputs[0]; if (!out.length) return true;
    const n = out[0].length;
    for (let i = 0; i < n; i++) {
      while (this.position >= 1) { this.a[0] = this.b[0]; this.a[1] = this.b[1]; this.next(); this.position--; }
      for (let c = 0; c < out.length; c++) out[c][i] = this.a[c & 1] + (this.b[c & 1] - this.a[c & 1]) * this.position;
      this.position += this.ratio;
    }
    this.frames += n;
    if (this.frames >= sampleRate / 20 || (this.dirty && this.frames >= sampleRate / 60)) { this.frames = 0; this.dirty = false; this.snapshot(); }
    return true;
  }
}
registerProcessor('jangada-dsp', Jangada);
