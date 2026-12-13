// SPDX-License-Identifier: GPL-3.0-only
// Aufnahme: schickt den Summen-Ausgang in Blöcken an den Hauptthread, solange 'on' gesetzt ist
class Rec extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.l = []; this.r = []; this.n = 0;
    this.port.onmessage = ({ data }) => { this.on = !!data.on; if (!this.on) this.flush(); }; }
  flush() { if (this.n) { this.port.postMessage({ l: this.l, r: this.r }); this.l = []; this.r = []; this.n = 0; } }
  process(inputs) {
    const i = inputs[0];
    if (this.on && i && i.length) {
      this.l.push(i[0].slice()); this.r.push((i[1] || i[0]).slice()); this.n += i[0].length;
      if (this.n >= 44100) this.flush();
    }
    return true;
  }
}
registerProcessor('musiktool-rec', Rec);
