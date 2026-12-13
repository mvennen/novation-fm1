// Novation SL MkIII im InControl-Modus: Eingänge lesen, Displays und LEDs ansteuern.
// Quellen: Novation SL MkIII Programmer's Guide; Light-Guide-Befehl aus DrivenByMoss.
const HDR = [0xF0, 0x00, 0x20, 0x29, 0x02, 0x0A, 0x01];

export const CC = {
  knob: 21, fader: 41, soft: 51, // Knob 1-8: 21-28, Fader 1-8: 41-48, Soft-Buttons 1-24: 51-74
  screenUp: 81, screenDown: 82, sceneTop: 83, sceneBottom: 84, padsUp: 85, padsDown: 86,
  rightUp: 87, rightDown: 88, grid: 89, options: 90, shift: 91, duplicate: 92, clear: 93,
  trackLeft: 102, trackRight: 103,
  rewind: 112, forward: 113, stop: 114, play: 115, loop: 116, record: 117,
};
export const PAD_NOTES = [96, 97, 98, 99, 100, 101, 102, 103, 112, 113, 114, 115, 116, 117, 118, 119];

// LED-IDs für RGB-SysEx (Programmer's Guide, Tabelle "LED Index")
export const LED = {
  padsUp: 0, padsDown: 1, sceneTop: 2, sceneBottom: 3, soft: 4, rightUp: 28, rightDown: 29,
  trackLeft: 30, trackRight: 31, record: 32, rewind: 33, forward: 34, stop: 35, play: 36, loop: 37,
  pad: 38, fader: 54, screenUp: 62, screenDown: 63, grid: 64, options: 65, duplicate: 66, clear: 67,
};

export function ascii(s, n) {
  return String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss')
    .replace(/[^\x20-\x7E]/g, '').slice(0, n);
}
const bytes = (s, n) => [...ascii(s, n)].map(c => c.charCodeAt(0));

export class SL extends EventTarget {
  constructor() {
    super();
    this.access = null; this.out = null; this.keysIn = []; this.ctlIn = null;
    this.sysex = true; this.virtual = true;
    this.ledCache = new Map(); this.screenCache = new Map(); this.keyLedCache = new Map();
    this.outId = null; this.diag = [];
    this.lowestKey = 36; // C2 = linke Taste beim 61er ohne Oktavverschiebung
    this.layoutId = 1; // 1 = Knob-Layout, 2 = Box-Layout (Programmer's Guide: Set Screen Layout)
    this.model = { cols: [], leds: {}, keys: {}, layout: 1 }; // Spiegel fürs virtuelle SL am Bildschirm
  }
  get connected() { return !!this.out || this.virtual; }

  async connect() {
    if (!navigator.requestMIDIAccess) throw new Error('Dieser Browser kann kein Web MIDI. Bitte Chrome verwenden.');
    try { this.access = await navigator.requestMIDIAccess({ sysex: true }); this.sysex = true; }
    catch { this.access = await navigator.requestMIDIAccess(); this.sysex = false; }
    this.access.onstatechange = e => this.wire(e);
    this.wire();
  }
  // Protokoll der Port-Ereignisse (für die Fehlersuche: __musiktool.sl.diag)
  log(what, extra = '') {
    this.diag.push(`${new Date().toISOString().slice(11, 23)} ${what} ${extra}`.trim());
    if (this.diag.length > 300) this.diag.splice(0, this.diag.length - 300);
  }
  wire(e) {
    if (e?.port) this.log('statechange', `${e.port.type} "${e.port.name}" ${e.port.state}/${e.port.connection}`);
    this.keysIn = [];
    this.ctlIn = null;
    for (const input of this.access.inputs.values()) {
      input.onmidimessage = null;
      if (input.state !== 'connected' || /din/i.test(input.name)) continue;
      const ctl = /incontrol/i.test(input.name);
      input.onmidimessage = e => this.onMessage(e.data, ctl);
      if (ctl) this.ctlIn = input; else this.keysIn.push(input);
    }
    const out = [...this.access.outputs.values()].find(o => o.state === 'connected' && /incontrol/i.test(o.name)) || null;
    // Neu einrichten (Light Guide an, alle LEDs und Displays neu senden) nur, wenn das SL wirklich
    // gewechselt hat oder weg war. macOS meldet bei jeder MIDI-Änderung im System (anderes Programm,
    // virtueller Port, Bluetooth) ein statechange; Chrome kann dabei neue Port-Objekte für dasselbe
    // Gerät liefern. Früher löste das jedes Mal eine Neueinrichtung aus, und das SL zeigte kurz
    // seine eigenen Tasten-LEDs (alle blau).
    const changed = (out?.id ?? null) !== this.outId;
    if (changed) this.log('SL-Ausgang', out ? `"${out.name}" (${out.id})` : 'weg');
    this.out = out; this.outId = out?.id ?? null;
    if (changed) { this.ledCache.clear(); this.screenCache.clear(); this.keyLedCache.clear(); }
    this.dispatchEvent(new CustomEvent('ports', {
      detail: { inputs: [...this.access.inputs.values()].map(p => p.name), sl: !!out, changed },
    }));
  }
  onMessage(data, fromControl) {
    if (fromControl) {
      const [st, a, b] = data;
      if ((st & 0xF0) === 0xB0) this.dispatchEvent(new CustomEvent('cc', { detail: { cc: a, value: b } }));
      else if ((st & 0xF0) === 0x90 || (st & 0xF0) === 0x80) {
        const vel = (st & 0xF0) === 0x80 ? 0 : b;
        this.dispatchEvent(new CustomEvent('pad', { detail: { pad: PAD_NOTES.indexOf(a), note: a, velocity: vel } }));
      }
    } else if (data[0] !== 0xF8 && data[0] !== 0xFE) {
      this.dispatchEvent(new CustomEvent('keys', { detail: { data } }));
    }
  }
  send(b) { if (this.out) { try { this.out.send(b); } catch (e) { this.log('Sendefehler', e.message); console.warn('MIDI senden fehlgeschlagen', e); } } }

  // ---- LEDs ----
  rgb(id, [r, g, b], behaviour = 1) {
    this.model.leds[id] = [r, g, b];
    if (!this.sysex) return;
    const key = `${r},${g},${b},${behaviour}`;
    if (this.ledCache.get(id) === key) return;
    this.ledCache.set(id, key);
    this.send([...HDR, 0x03, id, behaviour, r & 127, g & 127, b & 127, 0xF7]);
  }
  lightGuide(on) { this.log('Light Guide', on ? 'an' : 'aus'); if (this.sysex) this.send([...HDR, 0x05, on ? 1 : 0, 0xF7]); this.keyLedCache.clear(); }
  keyLed(note, color) {
    const i = note - this.lowestKey;
    if (i < 0 || i > 60) return;
    this.model.keys[i] = color;
    if (this.keyLedCache.get(i) === color) return;
    this.keyLedCache.set(i, color);
    this.send([0x9F, i, color]);
  }

  // ---- Displays ----
  // Layout der 8 Knob-Displays: 1 = Knob (Name, Wert, Knob-Symbol, 2 Zeilen darunter), 2 = Box (3 Kästen mit je 2 Zeilen).
  // Das Mitteldisplay (Spalte 8) hat immer dasselbe Layout. Bilder/Pixel kann das SL nicht anzeigen, nur Text, Farben, Werte.
  layout(id, force = false) {
    this.model.layout = id;
    if (!force && this.layoutId === id) return;
    this.layoutId = id;
    if (this.sysex) { this.send([...HDR, 0x01, id, 0xF7]); this.screenCache.clear(); }
  }
  layoutKnob() { this.layout(1, true); }
  // Spalte 0-7 (über Knob 1-8) oder 8 (Mitte). texts: bis zu 4 Zeilen à 9 Zeichen, color: [r,g,b] für alle drei Balken
  // oder [[r,g,b] x3] je Balken (Mitte: links, rechts oben, rechts unten), value 0-127
  column(col, texts, color = [40, 40, 40], value = null, selected = false) {
    const colors = Array.isArray(color[0]) ? color : [color, color, color];
    this.model.cols[col] = { kind: 'knob', texts, color: colors[0], colors, value, selected };
    if (!this.sysex) return;
    const key = JSON.stringify(['k', texts, colors, value, selected]);
    if (this.screenCache.get(col) === key) return;
    this.screenCache.set(col, key);
    const p = [];
    texts.forEach((t, i) => p.push(col, 0x01, i, ...bytes(t, 9), 0));
    for (let i = 0; i < 3; i++) p.push(col, 0x04, i, ...colors[i].map(c => c & 127));
    if (col < 8) p.push(col, 0x03, 0, value == null ? 0 : Math.max(0, Math.min(127, value | 0)), col, 0x03, 1, selected ? 1 : 0);
    this.send([...HDR, 0x02, ...p, 0xF7]);
  }
  // Box-Layout, Spalte 0-7: boxes = 3 Kästen (oben, Mitte, unten) als { texts: [2 Zeilen], color: [r,g,b], solid }
  // solid = Kasten ganz in der Farbe gefüllt, sonst nur farbiger Rahmen.
  box(col, boxes) {
    this.model.cols[col] = { kind: 'box', boxes };
    if (!this.sysex) return;
    const key = JSON.stringify(['b', boxes]);
    if (this.screenCache.get(col) === key) return;
    this.screenCache.set(col, key);
    const p = [];
    boxes.forEach((b, i) => {
      const [t0 = '', t1 = ''] = b.texts || [];
      p.push(col, 0x01, i * 2, ...bytes(t0, 9), 0, col, 0x01, i * 2 + 1, ...bytes(t1, 9), 0);
      p.push(col, 0x04, i, ...(b.color || [0, 0, 0]).map(c => c & 127), col, 0x03, i, b.solid ? 1 : 0);
    });
    this.send([...HDR, 0x02, ...p, 0xF7]);
  }
  notify(a, b = '') { if (this.sysex) this.send([...HDR, 0x04, ...bytes(a, 18), 0, ...bytes(b, 18), 0, 0xF7]); }
}
