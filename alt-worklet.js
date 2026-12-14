// SPDX-License-Identifier: GPL-3.0-only
// AudioWorklet für Community-Firmwares des FM-1 (Felucca-Familie: Felucca, Melodee, X0X …).
// Die .wasm-Dateien sind die Browser-Builds der jeweiligen Projekte (GPL-3.0, Quellen siehe firmwares/README.md).
// Nach den worklet.js dieser Projekte (hugelton/Felucca, keremimo/melodee, charlesvestal/fm1-x0x).
// Einheitliche Eingabe wie in fm1-worklet.js: Buttons/Encoder in der Reihenfolge von FM1 Open,
// hier je Firmware übersetzt.

// FM1-Open-Reihenfolge: 0 OCT-, 1 OCT+, 2 FX, 3 SEL/SCL, 4 ENV, 5 LFO, 6 EDIT, 7 GLO, 8 HOME, 9 SAVE, 10 ARP, 11 SEQ, 12 PLAY, 13 REC
const BTN_FELUCCA = [12, 13, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
// Encoder FM1 Open: 0 SELECT, 1 ALGORITHM, 2-5 K1-K4, 6 PRESETS
const ENC_FELUCCA = [0, 1, 3, 4, 5, 6, 2];
const IDENT = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

class AltFirmware extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ex = null; this.queue = []; this.nextOk = 0; this.btn = 0; this.keys = 0;
    this.lastFrame = 0; this.sentDraws = -1; this.sentLeds = ''; this.sentWrites = -1;
    this.port.onmessage = e => this.onMessage(e.data);
  }
  async onMessage(m) {
    if (m.type === 'load') {
      try {
        const stub = new Proxy({
          clock_time_get: (id, prec, ptr) => { const v = new DataView(this.ex.memory.buffer); v.setBigUint64(ptr, BigInt(Math.round(currentTime * 1e9)), true); return 0; },
        }, { get: (t, k) => (k in t ? t[k] : () => 0) });
        const { instance } = await WebAssembly.instantiate(m.wasm, { env: stub, wasi_snapshot_preview1: stub });
        const ex = this.ex = instance.exports;
        ex._initialize?.();
        this.abi = ex.web_screen ? 'felucca' : ex.web_encoder ? 'melodee' : 'x0x';
        this.btnMap = this.abi === 'melodee' ? IDENT : BTN_FELUCCA;
        this.encMap = this.abi === 'melodee' ? [0, 1, 2, 3, 4, 5, 6] : ENC_FELUCCA;
        if (this.abi === 'felucca') {
          ex.web_nor_erase();
          const nor = new Uint8Array(ex.memory.buffer, ex.web_nor(), ex.web_nor_size());
          for (const [k, v] of Object.entries(m.sectors || {})) if (v.length === 4096) nor.set(v, +k);
          ex.web_master(m.master ?? 800); ex.web_boot();
          this.sentWrites = ex.web_flash_writes_count();
        } else if (this.abi === 'melodee') ex.web_boot(m.master ?? 800);
        else {
          const max = ex.web_store_max ? ex.web_store_max() : 0;
          for (const [obj, bytes] of Object.entries(m.store || {})) {
            const b = new Uint8Array(bytes).subarray(0, max);
            new Uint8Array(ex.memory.buffer, ex.web_store(+obj), b.length).set(b); ex.web_store_set_len(+obj, b.length);
          }
          if (ex.web_store_writes) this.sentWrites = ex.web_store_writes();
          ex.web_master(m.master ?? 2800); ex.web_boot();
        }
        this.port.postMessage({ type: 'ready', abi: this.abi, midi: !!(ex.web_midi || ex.web_midi_in), sl: !!(ex.sl_track && ex.sl_track_set && ex.sl_mix_get), eng: !!ex.sl_eng_set });
      } catch (err) { this.port.postMessage({ type: 'error', message: String(err?.message || err) }); }
      return;
    }
    if (m.type === 'stop') { this.dead = true; return; }
    const ex = this.ex; if (!ex) return;
    if (m.type === 'control') {
      if (m.kind === 0 && m.index < 14) {
        const bit = 1 << this.btnMap[m.index];
        this.queue.push({ b: true, mask: m.value ? (this.btn |= bit) : (this.btn &= ~bit) });
      } else if (m.kind === 1 && m.index < 27) {
        const bit = 1 << m.index;
        this.queue.push({ b: false, mask: m.value ? (this.keys |= bit) : (this.keys &= ~bit) });
      } else if (m.kind === 2) {
        const role = this.encMap[m.index];
        if (this.abi === 'melodee') ex.web_encoder(role, m.value | 0); else ex.web_enc(role, m.value | 0);
      } else if (m.kind === 3) ex.web_master(this.abi === 'x0x' ? Math.round(m.value * 4) : m.value | 0);
    } else if (m.type === 'midi') {
      const [s, a = 0, b = 0] = m.data;
      if (ex.web_midi) ex.web_midi(s, a, b);
      else if (ex.web_midi_in) ex.web_midi_in(s, a, b);
      else { // keine MIDI-Schnittstelle: Noten F3..G5 auf die 27 Tasten legen
        const t = s & 0xF0, k = a - 53;
        if ((t === 0x90 || t === 0x80) && k >= 0 && k < 27) {
          const on = t === 0x90 && b > 0;
          this.queue.push({ b: false, mask: on ? (this.keys |= 1 << k) : (this.keys &= ~(1 << k)) });
        }
      }
    } else if (m.type === 'snap') { // Song-Speicher: das Projekt der Firmware als Bytes
      let data = null;
      if (ex.sl_snap_buf) { const n = ex.sl_snap(); data = { kind: 'proj', bytes: new Uint8Array(ex.memory.buffer, ex.sl_snap_buf() >>> 0, n).slice() }; }
      else if (ex.sl_snap && ex.web_store) {
        ex.sl_snap(); const objs = {};
        for (let o = 0; o < ex.web_nobj(); o++) { const n = ex.web_store_len(o); if (n >= 0) objs[o] = new Uint8Array(ex.memory.buffer, ex.web_store(o), n).slice(); }
        data = { kind: 'store', objs };
      }
      this.port.postMessage({ type: 'snap', id: m.id, data });
    } else if (m.type === 'restore') {
      const d = m.data; let rc = -1;
      if (d?.kind === 'proj' && ex.sl_snap_buf) { new Uint8Array(ex.memory.buffer, ex.sl_snap_buf() >>> 0, d.bytes.length).set(d.bytes); rc = ex.sl_restore(); }
      else if (d?.kind === 'store' && ex.sl_restore) {
        const max = ex.web_store_max ? ex.web_store_max() : 1 << 20;
        for (const [o, bytes] of Object.entries(d.objs)) { const b = bytes.subarray(0, max); new Uint8Array(ex.memory.buffer, ex.web_store(+o), b.length).set(b); ex.web_store_set_len(+o, b.length); }
        rc = ex.sl_restore();
      }
      this.port.postMessage({ type: 'restored', id: m.id, rc });
    } else if (m.type === 'knob2') { if (ex.sl_knob2) ex.sl_knob2(m.slot | 0, m.value | 0);
    } else if (m.type === 'track') { if (ex.sl_track_set) ex.sl_track_set(m.value | 0); this.publish(); // Spur direkt wählen, sofort melden
    } else if (m.type === 'engine') { if (ex.sl_eng_set) ex.sl_eng_set(m.value | 0); this.publish(); // Engine der gewählten Spur (Klang-Menü)
    } else if (m.type === 'mix') { // Mixer: Pegel 0..127, Mute bzw. Solo umschalten
      if (m.op === 'level' && ex.sl_mix_level) ex.sl_mix_level(m.track | 0, m.value | 0);
      else if (m.op === 'mute' && ex.sl_mix_mute) ex.sl_mix_mute(m.track | 0);
      else if (m.op === 'solo' && ex.sl_mix_solo) ex.sl_mix_solo(m.track | 0);
      this.publish();
    } else if (m.type === 'release') { this.btn = this.keys = 0; this.queue.push({ b: true, mask: 0 }, { b: false, mask: 0 }); }
  }
  input() { // jede Änderung bleibt ≥ 24 ms Gerätezeit stehen (Entprellung der Firmware)
    const now = currentTime * 1000;
    while (this.queue.length && now >= this.nextOk) {
      const q = this.queue.shift();
      if (q.b) this.ex.web_buttons(q.mask >>> 0); else this.ex.web_keys(q.mask >>> 0);
      this.nextOk = now + 24;
    }
  }
  publish() {
    const ex = this.ex, mem = ex.memory.buffer, msg = { type: 'frame' }, transfer = [];
    let lb, lk;
    if (this.abi === 'melodee') { lb = ex.web_led_buttons() >>> 0; lk = ex.web_led_keys() >>> 0; }
    else { lb = ex.web_lit_buttons() >>> 0; lk = ex.web_lit_keys() >>> 0; }
    // LED-Buttons auf FM1-Open-Reihenfolge zurückübersetzen
    let leds = 0; this.btnMap.forEach((bit, i) => { if ((lb >> bit) & 1) leds |= 1 << i; });
    const playing = ex.web_playing ? ex.web_playing() : (lb >> (this.abi === 'melodee' ? 12 : 10)) & 1;
    const key = leds + ',' + lk + ',' + playing;
    if (key !== this.sentLeds) { this.sentLeds = key; msg.leds = leds; msg.keys = lk; msg.playing = playing; }
    const draws = this.abi === 'felucca' ? ex.web_screen_draws() : this.abi === 'melodee' ? ex.web_fb_gen() : ex.web_blits();
    if (draws !== this.sentDraws) {
      this.sentDraws = draws;
      msg.fb = new Uint16Array(mem, this.abi === 'felucca' ? ex.web_screen() : ex.web_fb(), 240 * 240).slice();
      msg.swap = true; // alle Felucca-Builds speichern RGB565 mit dem High-Byte zuerst
      transfer.push(msg.fb.buffer);
    }
    if (this.abi === 'felucca') {
      const w = ex.web_flash_writes_count();
      if (w !== this.sentWrites) {
        this.sentWrites = w;
        const nor = new Uint8Array(mem, ex.web_nor(), ex.web_nor_size()), out = {};
        for (const [a, b] of [[0x97000, 0xE0000], [0xE5000, 0xE8000], [0xFC000, 0x100000]])
          for (let o = a; o < b; o += 4096) { const s = nor.subarray(o, o + 4096); if (s.some(v => v !== 0xFF)) out[o] = s.slice(); }
        msg.sectors = out;
      }
    }
    if (this.abi === 'x0x' && ex.web_store_writes) {
      const w = ex.web_store_writes();
      if (w !== this.sentWrites) {
        this.sentWrites = w; msg.store = {};
        for (let o = 0; o < ex.web_nobj(); o++) { const n = ex.web_store_len(o); if (n >= 0) msg.store[o] = new Uint8Array(mem, ex.web_store(o), n).slice(); }
      }
    }
    if (ex.sl_labels && (this.labelTick = (this.labelTick || 0) + 1) % 4 === 0) { // Reglernamen (selbst gebaute Builds)
      const b = new Uint8Array(mem, ex.sl_labels() >>> 0, 32 + 8 * 44);
      let sig = ''; for (let i = 0; i < b.length; i++) sig += String.fromCharCode(b[i]);
      if (sig !== this.sentLabels) {
        this.sentLabels = sig;
        const str = (o, n) => { let t = ''; for (let j = 0; j < n && b[o + j]; j++) t += String.fromCharCode(b[o + j] < 128 ? b[o + j] : 63); return t.trim(); };
        const dv = new DataView(b.buffer, b.byteOffset, b.length);
        msg.labels = { title: str(0, 32), cols: [0, 1, 2, 3, 4, 5, 6, 7].map(c => { const o = 32 + c * 44; return { label: str(o, 16), value: str(o + 16, 16), unit: str(o + 32, 8), ratio: dv.getInt32(o + 40, true) }; }) };
      }
    }
    if (ex.sl_track) { const t = ex.sl_track() & 7; if (t !== this.sentTrack) { this.sentTrack = msg.track = t; } } // gewählte Spur
    if (ex.sl_mix_get) { // Mixer aller Spuren: Pegel 0..127 | Mute << 8 | Solo << 9
      const mix = []; for (let t = 0, n = Math.min(8, ex.sl_ntracks()); t < n; t++) mix.push(ex.sl_mix_get(t));
      const sig = mix.join(','); if (sig !== this.sentMix) { this.sentMix = sig; msg.mix = mix; }
    }
    if (ex.sl_eng_n) { // wählbare Engines der gewählten Spur und die aktuelle (Klang-Menü am SL)
      const names = [], mem8 = new Uint8Array(mem);
      for (let i = 0, n = Math.min(32, ex.sl_eng_n()); i < n; i++) {
        let at = ex.sl_eng_name(i) >>> 0, t = '';
        while (at && mem8[at] && t.length < 16) t += String.fromCharCode(mem8[at++]);
        names.push(t);
      }
      const cur = ex.sl_eng_cur(), sig = names.join('|') + '#' + cur;
      if (sig !== this.sentEng) { this.sentEng = sig; msg.eng = { names, cur }; }
    }
    if (msg.leds !== undefined || msg.fb || msg.sectors || msg.store || msg.labels || msg.track !== undefined || msg.mix || msg.eng) this.port.postMessage(msg, transfer);
  }
  process(_, outputs) {
    if (this.dead) return false;
    const ex = this.ex; if (!ex) return true;
    if (this.queue.length) this.input();
    const out = outputs[0], n = out[0].length;
    ex.web_render(n);
    out[0].set(new Float32Array(ex.memory.buffer, ex.web_out_l(), n));
    if (out[1]) out[1].set(new Float32Array(ex.memory.buffer, ex.web_out_r(), n));
    if (currentTime - this.lastFrame >= 1 / 30) { this.lastFrame = currentTime; this.publish(); }
    return true;
  }
}
registerProcessor('fm1-alt', AltFirmware);
