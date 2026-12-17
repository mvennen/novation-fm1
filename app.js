// FM-1 + SAW·CHIP am Novation SL MkIII – Hauptprogramm
// Version aus index.html (app.js?v=…): hängt an jede Datei, die die Seite nachlädt (Module, Worklets, wasm).
// So holt Chrome nach einem Update alles neu, statt alte Firmware-Dateien oder Worklets aus dem Cache
// mit neuem app.js zu mischen (dann ginge z. B. die Spurwahl am SL nur bei FM1 OPEN).
const VERSION = new URL(import.meta.url).searchParams.get('v') || 'dev';
const v = f => `${f}?v=${encodeURIComponent(VERSION)}`;
const { SL, CC, LED, PAD_NOTES } = await import(v('./sl.js'));
const { ENGINES, ENGINE_DEFAULT, BANKS } = await import(v('./engines.js'));
// Dateien neu laden, wenn der Server eine neuere hat (sonst kommt 304 aus dem Cache, kostet fast nichts)
const fetchFile = (f, what = f) => fetch(v(f), { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(what + ' fehlt'); return r.arrayBuffer(); });

const $ = id => document.getElementById(id);
const sl = new SL();

// ---------------- FM-1-Konstanten ----------------
const SOURCES = ['DX7', '303', '808', 'PSG', 'PLUCK', 'SAMPLER'];
const SOURCE_COLOR = [[20, 60, 127], [127, 90, 0], [127, 10, 10], [10, 127, 30], [0, 110, 120], [110, 20, 120]];
const BTN = { octDown: 0, octUp: 1, fx: 2, sel: 3, env: 4, lfo: 5, edit: 6, glo: 7, home: 8, save: 9, arp: 10, seq: 11, play: 12, rec: 13 };
const ENC = { select: 0, algorithm: 1, k1: 2, k2: 3, k3: 4, k4: 5, presets: 6 };
const WHITE_KEYS = [0, 2, 4, 6, 7, 9, 11, 12, 14, 16, 18, 19, 21, 23, 24, 26];
const BLACK = { OP1: 1, OP2: 3, OP3: 5, OP4: 8, OP5: 10, OP6: 13, PITCH: 15, GLOBAL: 17, MONO: 20, POLY: 22 };
// Soft-Buttons über/unter den Displays (Reihe 1 = 1-8, Reihe 2 = 9-16) im FM-1-Modus
const FM_SOFT = [
  ['HOME', 'b', BTN.home], ['FX', 'b', BTN.fx], ['SEL', 'b', BTN.sel], ['ENV', 'b', BTN.env],
  ['LFO', 'b', BTN.lfo], ['EDIT', 'b', BTN.edit], ['GLO', 'b', BTN.glo], ['SAVE', 'b', BTN.save],
  ['ARP', 'b', BTN.arp], ['SEQ', 'b', BTN.seq], ['OCT -', 'b', BTN.octDown], ['OCT +', 'b', BTN.octUp],
  ['MONO', 'k', BLACK.MONO], ['POLY', 'k', BLACK.POLY], ['PITCH', 'k', BLACK.PITCH], ['GLOBAL', 'k', BLACK.GLOBAL],
];
const PAD_BANK_B_TOP = ['OP1', 'OP2', 'OP3', 'OP4', 'OP5', 'OP6', 'TAP', 'PANIC'];

// ---------------- SAW·CHIP ----------------
const SAW_DEFAULT = {
  wave: 0, detune: 0.5, mix: 0.8, cutoff: 0.8, reso: 0.2, attack: 0.01, decay: 0.4, sustain: 0.8, release: 0.3,
  envAmt: 0.15, sub: 0.2, glide: 0, duty: 0.3, crush: 0.4, vibrato: 0, arp: 0, arpRate: 0.6, arpOct: 1, arpMode: 0,
  mono: 0, volume: 0.7, delay: 0.35, reverb: 0.35, ...ENGINE_DEFAULT,
};
const PRESETS = [
  ['TRANCE', {}],
  ['HOOVER', { detune: 0.78, mix: 0.92, cutoff: 0.55, reso: 0.1, attack: 0.45, decay: 0.6, sustain: 0.9, release: 0.6, envAmt: 0.1, sub: 0.3, delay: 0.2, reverb: 0.65 }],
  ['PLUCK', { detune: 0.4, mix: 0.7, cutoff: 0.3, reso: 0.3, attack: 0, decay: 0.3, sustain: 0, release: 0.3, envAmt: 0.55, sub: 0.1, delay: 0.45, reverb: 0.4 }],
  ['SAW ARP', { detune: 0.35, cutoff: 0.45, reso: 0.35, attack: 0, decay: 0.25, sustain: 0.2, release: 0.2, envAmt: 0.45, arp: 1, arpRate: 0.7, arpOct: 2, delay: 0.3, reverb: 0.3 }],
  ['CHIPLEAD', { wave: 1, duty: 0.3, crush: 0.35, mix: 0.3, cutoff: 1, reso: 0, attack: 0, decay: 0.3, sustain: 0.7, release: 0.1, envAmt: 0, sub: 0, vibrato: 0.25, delay: 0.25, reverb: 0.15, mono: 1, glide: 0.15 }],
  ['CHIP ARP', { wave: 1, duty: 0.05, crush: 0.4, mix: 0.2, cutoff: 1, reso: 0, attack: 0, decay: 0.2, sustain: 0.6, release: 0.05, envAmt: 0, sub: 0, arp: 1, arpRate: 0.9, arpOct: 2, delay: 0.2, reverb: 0.2 }],
  ['CHIPBASS', { wave: 1, duty: 0.6, crush: 0.3, mix: 0, cutoff: 0.7, reso: 0.1, attack: 0, decay: 0.3, sustain: 0.8, release: 0.05, envAmt: 0.1, sub: 0.4, mono: 1, glide: 0.05, delay: 0, reverb: 0.05 }],
  ['GAMEBOY', { wave: 1, duty: 0.3, crush: 0.8, mix: 0.5, cutoff: 1, reso: 0, attack: 0, decay: 0.4, sustain: 0.5, release: 0.15, envAmt: 0, sub: 0, vibrato: 0.4, delay: 0.3, reverb: 0.2 }],
];
const SAW_KNOBS = p => ENGINES[p.wave]?.knobs || [
  p.wave ? ['duty', 'DUTY'] : ['detune', 'DETUNE'], p.wave ? ['crush', 'CRUSH'] : ['mix', 'MIX'],
  ['cutoff', 'CUTOFF'], ['reso', 'RESO'], ['attack', 'ATTACK'], ['release', 'RELEASE'], ['envAmt', 'FLT ENV'], ['arpRate', 'ARP RATE'],
];
const SAW_FADERS = [['volume', 'VOLUME'], ['sub', 'SUB OSC'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'],
  ['glide', 'GLIDE'], ['vibrato', 'VIBRATO'], ['delay', 'DELAY'], ['reverb', 'REVERB']];
const SAW_ROW2 = ['ENGINE', 'MONO', 'ARP', 'ARP OCT', 'ARP MODE', 'KEY -', 'KEY +', 'SCALE'];
// Engines des eigenen Synths: Supersaw, 8-Bit, KRISTALL, VOX (engines.js). Jede Bank hat 8 Presets.
const ownEng = () => ENGINES[S.saw.wave] || ENGINES[0];
const bank = () => BANKS[ownEng().bank] || PRESETS;
const sawFaders = () => ownEng().faders || SAW_FADERS;
const engColor = () => ownEng().color;
const ownName = () => (ownEng().bank ? ownEng().name : 'SAW-CHIP');
const fmtParam = ([k, , fmt]) => (fmt ? fmt(S.saw[k], S.saw) : String(Math.round(S.saw[k] * 100)));
const ARP_MODES = ['GESPIELT', 'AUF', 'AUF+AB', 'ZUFALL'];
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'H'];
const SCALES = [['Dur', [0, 2, 4, 5, 7, 9, 11]], ['Moll', [0, 2, 3, 5, 7, 8, 10]]];

// ---------------- Zustand ----------------
const store = {
  get(k, d) { try { const v = localStorage.getItem('musiktool:v1:fm1:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('musiktool:v1:fm1:' + k, JSON.stringify(v)); } catch {} },
};
const S = {
  extraOffset: 0,
  firmware: store.get('firmware', 'open'),
  mode: store.get('mode', 'fm1'),     // welche Engine die Regler steuern: 'fm1' | 'saw'
  layer: store.get('layer', false),   // Tastatur spielt beide Engines
  padBank: 0,                         // FM-1: 0 = Schritte/Noten, 1 = OP/Spuren
  shift: false,
  saw: { ...SAW_DEFAULT, ...store.get('saw', {}) },
  sawPreset: store.get('sawPreset', 0),
  key: store.get('key', 9), scale: store.get('scale', 1), // A-Moll: klingt sofort nach Trance
  diatonic: store.get('diatonic', 0), sawMap: new Map(), sawCount: new Map(), // diatonischer Modus der Tastatur in SAW·CHIP
  knobSens: store.get('knobSens', 1), // Index in KNOB_SENS (Standard: Fein)
  master: 1023,
  fm: null,          // letzter Frame der FM-1-Engine
  held: new Map(),   // gehaltene Tasten (Note -> Ziel)
  pedal: false, sustained: new Map(), // per Pedal gehaltene Noten: Note -> Ziele (mit Kanal)
  padNotes: new Map(),
};
let ctx, fmNode, sawNode, fx = {}, audioReady = false, reqId = 0;
const pending = new Map();

// ---------------- IndexedDB für den FM-1-Flash (Projekte, Samples, DX7-Bibliothek) ----------------
const idb = {
  db: null,
  async open() {
    if (this.db) return this.db;
    this.db = await new Promise((res, rej) => {
      const r = indexedDB.open('musiktool-fm1', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return this.db;
  },
  async get(k) { const db = await this.open(); return new Promise(res => { const r = db.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); }); },
  async set(k, v) { const db = await this.open(); return new Promise(res => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); },
};
let flashTimer;
function saveFlash(bytes) { clearTimeout(flashTimer); flashTimer = setTimeout(() => idb.set('flash', bytes).catch(() => {}), 1500); }

// ---------------- Audio ----------------
async function startAudio() {
  if (audioReady) { if (ctx.state !== 'running') await ctx.resume(); return; }
  say('Lade FM-1-Engine …');
  // 44,1 kHz wie das FM-1: die Community-Firmwares rechnen fest mit dieser Rate
  try { ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: 44100 }); } catch { ctx = new AudioContext({ latencyHint: 'interactive' }); }
  await ctx.audioWorklet.addModule(v('fm1-worklet.js'));
  await ctx.audioWorklet.addModule(v('alt-worklet.js'));
  await ctx.audioWorklet.addModule(v('supersaw-worklet.js'));
  await ctx.audioWorklet.addModule(v('rec-worklet.js'));
  const master = fx.master = ctx.createGain(); master.gain.value = 0.9;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -6; comp.ratio.value = 4;
  fx.analyser = ctx.createAnalyser(); fx.analyser.fftSize = 1024;
  master.connect(comp).connect(fx.analyser).connect(ctx.destination);
  fx.rec = new AudioWorkletNode(ctx, 'musiktool-rec', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
  fx.analyser.connect(fx.rec);
  fx.rec.port.onmessage = e => { if (S.rec) { S.rec.l.push(...e.data.l); S.rec.r.push(...e.data.r); } };

  const ready = loadFirmware(S.firmware);

  sawNode = new AudioWorkletNode(ctx, 'saw-chip', { numberOfInputs: 0, outputChannelCount: [2] });
  sawNode.port.onmessage = e => { if (e.data.type === 'meter') S.sawMeter = e.data; };
  // KIESEL-Klangkern (WebAssembly) ins SAW·CHIP-Worklet schicken; ohne Datei bleibt nur KIESEL stumm
  fetchFile('kiesel.wasm', 'KIESEL-Klangkern').then(b => sawNode.port.postMessage({ type: 'kiesel-wasm', bytes: new Uint8Array(b) }))
    .catch(e => console.warn(e.message));
  // Effekte nur für SAW·CHIP (FM-1 hat eigene Reverb/Delay)
  fx.dry = ctx.createGain(); fx.delaySend = ctx.createGain(); fx.revSend = ctx.createGain();
  fx.dl = ctx.createDelay(2); fx.dr = ctx.createDelay(2); fx.fb = ctx.createGain(); fx.fb.gain.value = 0.42;
  const merger = ctx.createChannelMerger(2), lp = ctx.createBiquadFilter(); lp.frequency.value = 5000;
  fx.delaySend.connect(fx.dl); fx.dl.connect(fx.dr); fx.dr.connect(lp).connect(fx.fb).connect(fx.dl);
  fx.dl.connect(merger, 0, 0); fx.dr.connect(merger, 0, 1); merger.connect(master);
  fx.rev = ctx.createConvolver(); fx.rev.buffer = impulse(ctx, 3.2); fx.revSend.connect(fx.rev).connect(master);
  sawNode.connect(fx.dry).connect(master); sawNode.connect(fx.delaySend); sawNode.connect(fx.revSend);
  audioReady = true;
  sendSaw();
  ready.then(() => say('Bereit. Viel Spaß!'));
  requestAnimationFrame(drawMeter);
}
function impulse(ctx, secs) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5); }
  return b;
}
// ---------------- Firmwares: Original (FM1 Open) oder Community-Firmwares der Felucca-Familie ----------------
const FIRMWARES = [
  { id: 'open', name: 'FM1 OPEN', color: [30, 80, 127], tags: ['DX7 303', '808 PSG'], desc: 'Original-Firmware V14: DX7-FM, 303, 808, PSG (8-Bit), Pluck, Sampler – 8 Spuren' },
  { id: 'felucca', name: 'FELUCCA', color: [0, 110, 100], tags: ['ANALOG FM', 'GRANULAR'], file: 'firmwares/felucca.wasm', desc: 'Felucca (hugelton): 9 Engines – Analog, 4-OP-FM, Phase, LOFI-Chiptune, Sample, Voice, Trio, Orgel, Granular' },
  { id: 'melodee', name: 'MELODEE', color: [100, 30, 127], tags: ['PROPHET', 'CZ FM SID'], file: 'firmwares/melodee.wasm', desc: 'Melodee (keremimo): Prophet-5, Casio CZ-1, DX7/FM6 und SID-Chip (C64) – 8-Bit pur' },
  { id: 'jangada', name: 'JANGADA', color: [127, 80, 0], tags: ['13 ENGINE', 'SUPERSAW'], file: 'firmwares/jangada.wasm', desc: 'Jangada (zednaked): 13 Engines mit 250 Presets – SUPER SAW, LOFI-8-Bit, 6-OP-FM, Physical Modeling, Granular. Alle Parameter mit Namen auf den SL-Displays.' },
  { id: 'lcd4', name: 'LCD-4', color: [40, 127, 20], tags: ['NES GB', 'JUNO 303'], file: 'firmwares/lcd4.wasm', desc: 'LCD-4 (devrvega): Pocket-Groovebox mit NES/Gameboy-Leads, Juno, 303, 808/909 und Game-&-Watch-Grafik' },
  { id: 'x0x', name: 'X0X', color: [127, 20, 20], tags: ['2x 303', '909 808'], file: 'firmwares/x0x.wasm', desc: 'X0X (charlesvestal): zwei TB-303, TR-909, TR-808 und Breakbeats – Acid-Groovebox' },
];
const isAlt = () => S.firmware !== 'open';
async function loadFirmware(id) {
  const fw = FIRMWARES.find(f => f.id === id) || FIRMWARES[0];
  S.firmware = fw.id; store.set('firmware', fw.id); S.altLabels = null; S.altLeds = null; S.altTrack = 0; S.altMix = null;
  if (fmNode) { const old = fmNode; old.port.onmessage = null; try { old.port.postMessage({ type: 'release' }); old.port.postMessage({ type: 'stop' }); old.disconnect(); } catch {} fmNode = null; }
  for (const p of pending.values()) p.rej(new Error('Firmware gewechselt')); pending.clear();
  S.fm = null; S.alt = null;
  say(`Lade Firmware ${fw.name} …`);
  if (fw.id === 'open') {
    const [wasm, flash] = await Promise.all([
      fetchFile('fm1.wasm'),
      idb.get('flash').catch(() => undefined),
    ]);
    const node = fmNode = new AudioWorkletNode(ctx, 'fm1-engine', {
      numberOfInputs: 0, outputChannelCount: [2],
      processorOptions: { wasm: new Uint8Array(wasm), flash: flash instanceof Uint8Array ? flash : undefined },
    });
    const ready = new Promise(res => node.port.addEventListener('message', e => { if (e.data.type === 'ready') res(); }));
    node.port.onmessage = e => onFm(e.data);
    node.connect(fx.master);
    renderFirmwareUi();
    return ready;
  }
  if (fw.id === 'jangada') return loadJangada(fw);
  const [wasm, sectors] = await Promise.all([
    fetchFile(fw.file),
    idb.get('sectors:' + fw.id).catch(() => undefined),
  ]);
  const storeObjs = await idb.get('store:' + fw.id).catch(() => undefined);
  const node = fmNode = new AudioWorkletNode(ctx, 'fm1-alt', { numberOfInputs: 0, outputChannelCount: [2] });
  const ready = new Promise((res, rej) => node.port.addEventListener('message', e => {
    if (e.data.type === 'ready') { S.altInfo = e.data; res(); } else if (e.data.type === 'error') rej(new Error(e.data.message));
  }));
  node.port.onmessage = e => onAlt(e.data);
  node.onprocessorerror = e => console.warn('Worklet-Absturz', e.message || e);
  node.port.postMessage({ type: 'load', wasm, sectors, store: storeObjs, master: S.master });
  node.connect(fx.master);
  S.fm = altState(0, 0, 0);
  renderFirmwareUi();
  ready.then(() => {
    // Spurwahl und Mixer am SL brauchen die SL-Exporte der Firmware; fehlen sie, ist eine alte Datei im Cache
    if (!S.altInfo?.sl) { say(`${fw.name}: veraltete Firmware-Datei im Browser-Cache. Bitte Seite mit Cmd+Shift+R neu laden.`); sl.notify('ALTE DATEI', 'CMD+SHIFT+R LADEN'); return; }
    sl.notify('FIRMWARE', fw.name); say(`${fw.name} läuft.`);
  }).catch(e => say('Firmware-Fehler: ' + e.message));
  return ready;
}
// ---------------- Jangada: DSP mit Parameter-API, voll auf das SL MkIII gemappt ----------------
const JG_PAGES = [
  ['OSZ/FILTER', [64, 65, 66, 67, 68, 69, 70, 71]], ['ENGINE 2', [72, 73, 74, 75, 76, 77, 78, 79]],
  ['HUELLE', [0, 1, 2, 3, 4, 5, 6, 7]], ['LFO', [8, 9, 10, 11, 12, 13, 14, 15]],
  ['ARP', [17, 18, 19, 20, 21, 22, 23, 24]], ['SKALA', [25, 26, 27, 28, 61, 37, 38, 44]],
  ['FX', [33, 34, 35, 36, 39, 29, 30, 31]], ['MOD', [49, 50, 51, 52, 53, 54, 55, 56]],
];
const JG_ROW2 = ['ENG -', 'ENG +', 'PRESET -', 'PRESET +', 'OCT -', 'OCT +', 'PLAY', 'PANIC'];
S.jg = { page: 0, presetBank: 0, state: null, engines: [], solo: 0 };
const isJg = () => S.firmware === 'jangada';
function jg(calls, extra = {}) { fmNode?.port.postMessage({ calls, ...extra }); }
async function loadJangada(fw) {
  const wasm = await fetchFile(fw.file);
  if (!jgModuleAdded) { await ctx.audioWorklet.addModule(v('jangada-worklet.js')); jgModuleAdded = true; }
  const node = fmNode = new AudioWorkletNode(ctx, 'jangada-dsp', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { wasm } });
  const ready = new Promise(res => node.port.addEventListener('message', e => { if (e.data.type === 'ready') res(); }));
  node.port.onmessage = e => onJg(e.data);
  node.connect(fx.master);
  S.fm = altState(0, 0, 0);
  renderFirmwareUi();
  jg([], { ids: JG_PAGES[S.jg.page][1] });
  ready.then(() => { sl.notify('FIRMWARE', 'JANGADA'); say('Jangada läuft: Pads wählen Presets, Soft-Reihe 1 die Parameter-Seiten.'); });
  return ready;
}
let jgModuleAdded = false;
function onJg(m) {
  if (m.type === 'ready') { S.jg.engines = m.engines; return; }
  if (m.type !== 'state') return;
  S.jg.state = m;
  const st = S.fm.state; st[14] = m.playing ? 1 : 0;
  drawJgLcd(); refreshSL();
}
const jgEngine = () => { const st = S.jg.state; return st ? S.jg.engines[st.tracks[st.sel].engine] : null; };
function jgSetPage(p) { S.jg.page = p; jg([], { ids: JG_PAGES[p][1] }); sl.notify('SEITE', JG_PAGES[p][0]); }
function jgKnob(i, d) {
  const st = S.jg.state; if (!st) return;
  const par = st.params[i]; if (!par || !par.label || par.label === '-') return;
  const range = par.max - par.min, step = range > 40 ? d : Math.sign(d);
  const v = Math.max(par.min, Math.min(par.max, par.v + step));
  par.v = v; jg([['st_param', st.sel, par.id, v]]);
}
function jgFader(i, v) {
  const st = S.jg.state; if (!st) return;
  if (i < 4) return jg([['st_param', i, 0, v]]);
  if (i === 7) { S.master = Math.round(v * 1023 / 127); return jg([['st_master', Math.round(v * 4096 / 127)]]); }
  const g = st.globals[i - 3]; // 4: Delay-Mix, 5: Delay-Feedback, 6: Reverb-Größe
  if (g) jg([['st_global', g.id, Math.round(g.min + (g.max - g.min) * v / 127)]]);
}
function jgSoft(i, down) {
  const st = S.jg.state; if (!st || !down) return;
  if (i < 8) return jgSetPage(i);
  const tr = st.tracks[st.sel], ne = S.jg.engines.length;
  switch (i - 8) {
    case 0: case 1: { const e = (tr.engine + (i === 8 ? -1 : 1) + ne) % ne; jg([['st_engine', st.sel, e], ['st_preset', st.sel, 0]]); sl.notify('ENGINE', S.jg.engines[e]?.name || ''); break; }
    case 2: case 3: { const n = S.jg.engines[tr.engine]?.presets.length || 1, p = (tr.preset + (i === 10 ? -1 : 1) + n) % n; jg([['st_preset', st.sel, p]]); sl.notify('PRESET', S.jg.engines[tr.engine]?.presets[p] || ''); break; }
    case 4: case 5: jg([['st_octave', st.octave + (i === 12 ? -1 : 1)]]); break;
    case 6: jg([['st_play', st.playing ? 0 : 1]]); break;
    case 7: jg([['st_panic'], ['st_drone_off']]); break;
  }
}
function jgPad(p, down) {
  const st = S.jg.state; if (!st || !down) return;
  if (S.jg.steps) { // Step-Modus: Pad = Step an/aus mit der zuletzt gespielten Note
    const on = !st.steps?.[p], note = S.lastNote ?? (st.tracks[st.sel].drum ? 36 : 60);
    jg([['st_step_set', st.sel, p, note, on ? 1 : 0]]);
    if (st.steps) st.steps[p] = on ? 1 : 0;
    sl.notify(`STEP ${p + 1}`, on ? NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1) : 'aus'); return refreshSL();
  }
  const tr = st.tracks[st.sel], presets = S.jg.engines[tr.engine]?.presets || [];
  const idx = S.jg.presetBank * 16 + p;
  if (idx >= presets.length) return;
  jg([['st_preset', st.sel, idx]]); sl.notify(`PRESET ${idx + 1}`, presets[idx]);
}
const rgbOf = c => [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(x => x >> 1);
function drawJgSL() {
  const st = S.jg.state; if (!st) return;
  const eng = jgEngine(), tr = st.tracks[st.sel], col = eng ? rgbOf(eng.color) : WHITE;
  st.params.forEach((p, i) => {
    const ok = p.label && p.label !== '-';
    const norm = ok && p.max > p.min ? Math.round((p.v - p.min) * 127 / (p.max - p.min)) : null;
    sl.column(i, ok ? [p.label, p.text, JG_PAGES[i][0].slice(0, 9), JG_ROW2[i]] : ['', '', JG_PAGES[i][0].slice(0, 9), JG_ROW2[i]], col, norm, false);
  });
  // Mitteldisplay: je Zeile max. 9 Zeichen (links Firmware/Spur, rechts Preset/Seite)
  sl.column(8, ['JANGADA', `T${st.sel + 1} ${eng?.name || ''}`, eng?.presets[tr.preset] || '', JG_PAGES[S.jg.page][0]], [(FIRMWARES.find(f => f.id === S.firmware) || FIRMWARES[0]).color, col, col]);
  for (let i = 0; i < 8; i++) sl.rgb(LED.soft + i, i === S.jg.page ? [127, 127, 127] : dim(col, 0.25));
  const row2 = [[60, 40, 127], [60, 40, 127], [127, 80, 0], [127, 80, 0], [0, 80, 127], [0, 80, 127], st.playing ? [0, 127, 0] : [0, 30, 0], [127, 0, 0]];
  row2.forEach((c, i) => sl.rgb(LED.soft + 8 + i, c));
  drawMixerLeds();
  const presets = eng?.presets || [];
  if (S.jg.steps) {
    const play = st.playing ? st.tracks[st.sel].step % 16 : -1;
    for (let p = 0; p < 16; p++) sl.rgb(LED.pad + p, p === play ? [127, 127, 127] : st.steps?.[p] ? col : dim(col, p % 4 === 0 ? 0.15 : 0.05));
  } else for (let p = 0; p < 16; p++) {
    const idx = S.jg.presetBank * 16 + p;
    sl.rgb(LED.pad + p, idx >= presets.length ? OFF : idx === tr.preset ? [127, 127, 127] : dim(col, /SUPER|8BIT|PULSE|CHIP|ARP/.test(presets[idx]) ? 0.9 : 0.3));
  }
  sl.rgb(LED.play, st.playing ? [0, 127, 0] : [0, 25, 0]);
  sl.rgb(LED.padsUp, S.jg.presetBank ? [127, 127, 127] : [20, 20, 20]);
  sl.rgb(LED.padsDown, presets.length > (S.jg.presetBank + 1) * 16 ? [127, 127, 127] : [20, 20, 20]);
}
function drawJgLcd() {
  const st = S.jg.state; if (!st) return;
  const eng = jgEngine(), tr = st.tracks[st.sel], c = eng ? '#' + eng.color.toString(16).padStart(6, '0') : '#888';
  const g = lcd; g.fillStyle = '#05070b'; g.fillRect(0, 0, 240, 240);
  g.fillStyle = c; g.fillRect(0, 0, 240, 3);
  g.font = 'bold 15px monospace'; g.fillStyle = '#fff'; g.fillText(`T${st.sel + 1} ${eng?.name || ''}`, 6, 22);
  g.font = '12px monospace'; g.fillStyle = c; g.fillText(eng?.presets[tr.preset] || '', 6, 40);
  g.fillStyle = '#8b93ab'; g.fillText(`${JG_PAGES[S.jg.page][0]} · ${st.globals[0].text} · ${st.playing ? 'PLAY' : 'STOP'}`, 6, 56);
  st.params.forEach((p, i) => {
    const x = 6 + (i % 4) * 58, y = 74 + Math.floor(i / 4) * 52;
    g.fillStyle = '#11141c'; g.fillRect(x, y, 54, 46);
    if (!p.label || p.label === '-') return;
    g.fillStyle = '#8b93ab'; g.font = '10px monospace'; g.fillText(p.label, x + 3, y + 12);
    g.fillStyle = '#fff'; g.font = '11px monospace'; g.fillText(p.text.slice(0, 8), x + 3, y + 28);
    g.fillStyle = c; g.fillRect(x + 3, y + 36, 48 * (p.v - p.min) / Math.max(1, p.max - p.min), 4);
  });
  st.tracks.forEach((t, i) => {
    const x = 6 + i * 58, y = 186;
    g.fillStyle = i === st.sel ? '#26304f' : '#11141c'; g.fillRect(x, y, 54, 44);
    g.fillStyle = t.mute ? '#633' : '#fff'; g.font = '10px monospace';
    g.fillText(`${i + 1} ${(S.jg.engines[t.engine]?.name || '').slice(0, 6)}`, x + 3, y + 14);
    g.fillStyle = '#8b93ab'; g.fillText((S.jg.engines[t.engine]?.presets[t.preset] || '').slice(0, 8), x + 3, y + 28);
    g.fillStyle = '#' + (S.jg.engines[t.engine]?.color || 0x888888).toString(16).padStart(6, '0'); g.fillRect(x + 3, y + 36, 48 * t.level / 127, 3);
  });
}

// ---------------- Klang-Menü: Firmware und Engine am SL wählen (Box-Layout der Displays) ----------------
// Scene ▲ (im FM-1-Modus) oder Shift + Scene ▲ öffnet es. Obere Kästen/Soft-Reihe 1 = Firmware bzw. SAW·CHIP,
// untere Kästen/Soft-Reihe 2 = Engine der gewählten Spur, Pads = alle Engines auf einmal, Fader-Buttons = Spur.
const MENU_ITEMS = [...FIRMWARES,
  { id: 'saw', name: 'SAW-CHIP', color: [127, 30, 100], tags: ['SAW 8-BIT', 'KRIST VOX'] },
  { id: 'close', name: 'FERTIG', color: [70, 70, 70], tags: ['SCENE ^', 'ZURUECK'] }];
S.menu = false; S.menuPage = 0; S.menuLoading = null;
function menuEngines() {
  if (S.mode === 'saw') return { // eigener Synth: Supersaw, 8-Bit, KRISTALL, VOX
    tracks: 0, track: 0, cur: S.saw.wave,
    list: ENGINES.map(e => ({ name: e.name, color: e.color })), set: i => setEngine(i),
  };
  if (S.firmware === 'open') {
    const t = S.fm?.state[0] ?? 0;
    return {
      tracks: 8, track: t, cur: S.fm ? S.fm.state[8 + t * 20] : -1,
      list: SOURCES.map((name, i) => ({ name, color: SOURCE_COLOR[i] })),
      set: i => fm('select', { track: t, source: i }).then(() => { sl.notify(`SPUR ${t + 1} ENGINE`, SOURCES[i]); refreshAll(); }).catch(() => {}),
      pick: selectTrack,
    };
  }
  const st = S.jg.state;
  if (isJg() && st) return {
    tracks: 4, track: st.sel, cur: st.tracks[st.sel].engine,
    list: S.jg.engines.map(e => ({ name: e.name, color: rgbOf(e.color) })),
    set: i => { jg([['st_engine', st.sel, i], ['st_preset', st.sel, 0]]); sl.notify(`SPUR ${st.sel + 1} ENGINE`, S.jg.engines[i]?.name || ''); },
    pick: selectTrack,
  };
  // Felucca, Melodee, X0X, LCD-4: Engine wird in der Firmware selbst gewählt; angezeigt wird die aktuelle
  return { tracks: trackCount(), track: currentTrack(), cur: -1, list: [], info: S.fm?.screen?.engine || '', pick: selectTrack };
}
const split9 = n => { n = String(n || '').toUpperCase(); if (n.length <= 9) return [n, '']; const k = n.lastIndexOf(' ', 9); return k > 0 ? [n.slice(0, k), n.slice(k + 1, k + 10)] : [n.slice(0, 9), n.slice(9, 18)]; };
function toggleMenu(on = !S.menu) {
  S.menu = on; S.songs = false;
  if (on) {
    const E = menuEngines(); S.menuPage = E.cur >= 8 ? 1 : 0;
    sl.notify('MENUE  Scene^ = zu', 'R1=Firmware R2=Eng');
  }
  refreshAll();
}
async function menuPickFirmware(i) {
  const it = MENU_ITEMS[i];
  if (it.id === 'close') return toggleMenu(false);
  if (it.id === 'saw') { S.menuPage = 0; return setMode('saw'); } // Menü bleibt offen: untere Kästen = Engine
  if (it.id !== S.firmware) {
    S.menuLoading = it.id; refreshSL();
    try { await loadFirmware(it.id); } catch (e) { sl.notify('FEHLER', e.message); }
    S.menuLoading = null; S.menuPage = 0;
  }
  if (S.mode !== 'fm1') { S.mode = 'fm1'; store.set('mode', 'fm1'); }
  sl.notify('FIRMWARE', it.name);
  refreshAll();
}
// true = Eingabe im Menü verbraucht; Knobs, Fader, Transport usw. arbeiten normal weiter
function menuCC(cc, value) {
  const down = value > 0;
  if (cc >= CC.soft && cc < CC.soft + 24) {
    if (!down) return true;
    const i = cc - CC.soft, E = menuEngines();
    if (i < 8) menuPickFirmware(i);
    else if (i < 16) { const e = S.menuPage * 8 + i - 8; if (E.list[e]) E.set(e); }
    else if (i - 16 < E.tracks) E.pick(i - 16);
    return true;
  }
  switch (cc) {
    case CC.sceneTop: if (down) toggleMenu(false); return true;
    case CC.sceneBottom: if (down) { toggleMenu(false); setMode('saw'); } return true;
    case CC.screenUp: case CC.screenDown: {
      if (!down) return true;
      const pages = Math.max(1, Math.ceil(menuEngines().list.length / 8));
      S.menuPage = Math.max(0, Math.min(pages - 1, S.menuPage + (cc === CC.screenUp ? -1 : 1)));
      refreshSL(); return true;
    }
    case CC.trackLeft: case CC.trackRight: if (down) trackStep(cc === CC.trackLeft ? -1 : 1); return true;
    case CC.duplicate: case CC.grid: case CC.padsUp: case CC.padsDown: return true;
  }
  return false;
}
function menuPad(p, down) {
  if (!down) return;
  const E = menuEngines();
  if (E.list[p]) { E.set(p); S.menuPage = p >= 8 ? 1 : 0; }
}
function drawMenuSL() {
  const E = menuEngines(), page = S.menuPage, fw = FIRMWARES.find(f => f.id === S.firmware) || FIRMWARES[0];
  const pages = Math.ceil(E.list.length / 8);
  for (let i = 0; i < 8; i++) {
    const it = MENU_ITEMS[i];
    const active = it.id === 'saw' ? S.mode === 'saw' : it.id === S.firmware && S.mode !== 'saw';
    const loading = S.menuLoading === it.id;
    const ei = page * 8 + i, e = E.list[ei];
    let lower;
    if (e) lower = { texts: split9(e.name), color: e.color, solid: ei === E.cur };
    else if (!E.list.length && i === 0) lower = { texts: ['ENGINE', String(E.info || '-').slice(0, 9)], color: fw.color, solid: true };
    else if (!E.list.length && i === 1) lower = { texts: ['WAHL IN', 'DER FW'], color: [50, 50, 50] };
    else lower = { texts: ['', ''], color: [0, 0, 0] };
    sl.box(i, [
      { texts: it.tags, color: dim(it.color, 0.5) },
      { texts: [loading ? 'LADE ...' : it.name, active ? '> AKTIV <' : ''], color: it.color, solid: active || loading },
      lower,
    ]);
    sl.rgb(LED.soft + i, active ? [127, 127, 127] : dim(it.color, 0.35));
    sl.rgb(LED.soft + 8 + i, !e ? OFF : ei === E.cur ? [127, 127, 127] : dim(e.color, 0.35));
    sl.rgb(LED.soft + 16 + i, i >= E.tracks ? OFF : i === E.track ? [127, 127, 127] : [25, 25, 25]);
  }
  for (let p = 0; p < 16; p++) { const e = E.list[p]; sl.rgb(LED.pad + p, !e ? OFF : p === E.cur ? [127, 127, 127] : dim(e.color, 0.4)); }
  const eng = E.list[E.cur], ec = eng?.color || fw.color;
  sl.column(8, ['KLANGWAHL', S.mode === 'saw' ? 'SAW-CHIP' : fw.name, E.tracks ? `SPUR ${E.track + 1}` : 'ENGINE', (eng?.name || E.info || '-').slice(0, 9)], [[127, 127, 127], fw.color, ec]);
  sl.rgb(LED.sceneTop, [127, 127, 127]);
  sl.rgb(LED.screenUp, page > 0 ? [127, 127, 127] : [10, 10, 10]);
  sl.rgb(LED.screenDown, page < pages - 1 ? [127, 127, 127] : [10, 10, 10]);
  for (const id of [LED.grid, LED.padsUp, LED.padsDown, LED.duplicate]) sl.rgb(id, OFF);
}
// Community-Firmwares liefern nur LEDs und Bild: daraus ein Zustand im Format von FM1 Open
function altState(leds, keys, playing) {
  const st = new Uint8Array(225);
  for (let i = 0; i < 14; i++) st[168 + i] = (leds >> i) & 1;
  for (let k = 0; k < 27; k++) st[182 + k] = (keys >> k) & 1;
  st[14] = playing ? 1 : 0; st[18] = 0;
  st[0] = S.altTrack || 0; // gewählte Spur der Firmware: die Tastatur spielt auf deren Kanal
  const fw = FIRMWARES.find(f => f.id === S.firmware);
  const L = S.altLabels;
  const knobs = L ? L.cols.slice(0, 4).map((c, i) => [c.label ? c.label.toUpperCase() : '', (c.value + (c.unit ? ' ' + c.unit : '')).trim(), c.ratio]) : [['K1', ''], ['K2', ''], ['K3', ''], ['K4', '']];
  const [eng = '', page = ''] = (L?.title || '').split('|');
  const next = L ? L.cols.slice(4).map(c => c.label ? { label: c.label.toUpperCase(), value: (c.value + (c.unit ? ' ' + c.unit : '')).trim(), ratio: c.ratio } : null) : [];
  return { state: st, alt: true, screen: { knobs, next, targets: [], engine: eng.toUpperCase(), page: page.toUpperCase() }, workspace: { name: fw?.name || '' } };
}
let altImg;
function onAlt(m) {
  if (m.type === 'error') console.warn('Firmware-Fehler', m.message);
  if (m.type !== 'frame') return;
  S.altFrames = (S.altFrames || 0) + 1; if (m.fb) S.altFb = (S.altFb || 0) + 1;
  if (m.fb) {
    altImg ??= lcd.createImageData(240, 240);
    const d = altImg.data;
    for (let i = 0; i < 57600; i++) {
      let v = m.fb[i]; if (m.swap) v = ((v >> 8) | (v << 8)) & 0xFFFF;
      const at = i * 4; d[at] = ((v >> 11) * 255 / 31) | 0; d[at + 1] = (((v >> 5) & 63) * 255 / 63) | 0; d[at + 2] = ((v & 31) * 255 / 31) | 0; d[at + 3] = 255;
    }
    lcd.putImageData(altImg, 0, 0);
  }
  if (m.sectors) idb.set('sectors:' + S.firmware, m.sectors).catch(() => {});
  if (m.store) idb.set('store:' + S.firmware, m.store).catch(() => {});
  if (m.labels) S.altLabels = m.labels;
  if (m.leds !== undefined) S.altLeds = [m.leds, m.keys, m.playing];
  if (m.track !== undefined) S.altTrack = m.track;
  if (m.mix) { const first = !S.altMix; S.altMix = m.mix; if (first) renderMap(); }
  if (m.leds !== undefined || m.labels || m.track !== undefined || m.mix) { S.fm = altState(...(S.altLeds || [0, 0, 0])); renderFmUi(); refreshSL(); }
}
function renderFirmwareUi() {
  const sel = $('firmware'); if (!sel) return;
  if (!sel.options.length) sel.innerHTML = FIRMWARES.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
  sel.value = S.firmware;
  const fw = FIRMWARES.find(f => f.id === S.firmware);
  $('firmware-desc').textContent = fw.desc;
  document.body.classList.toggle('alt-fw', isAlt());
}

function fm(type, extra = {}, transfer = []) {
  if (!fmNode) return Promise.resolve();
  if (isAlt() && !['control', 'midi', 'release'].includes(type)) return Promise.reject(new Error('Nur mit der Original-Firmware (FM1 OPEN)'));
  const id = ++reqId;
  return new Promise((res, rej) => { pending.set(id, { res, rej }); fmNode.port.postMessage({ type, id, ...extra }, transfer); });
}
const fmFire = (type, extra = {}) => {
  if (!fmNode) return;
  if (isJg()) { // Jangada: MIDI und die wichtigsten Panel-Funktionen über die Parameter-API
    const st = S.jg.state;
    if (type === 'midi') return jg([['st_midi', extra.data[0], extra.data[1] ?? 0, extra.data[2] ?? 0]]);
    if (type === 'panic') return jg([['st_panic'], ['st_drone_off']]);
    if (type === 'control' && st) {
      const { kind, index, value } = extra;
      if (kind === 2 && index === ENC.select) jg([['st_select', Math.max(0, Math.min(3, st.sel + Math.sign(value)))]]);
      else if (kind === 2 && index === ENC.presets) jgSoft(value < 0 ? 10 : 11, true);
      else if (kind === 0 && index === BTN.play && value) jg([['st_play', st.playing ? 0 : 1]]);
      else if (kind === 3) jg([['st_master', Math.round(value * 4)]]);
    }
    return;
  }
  if (isAlt()) { // Community-Firmwares: nur Panel und MIDI
    if (type === 'panic') { fmNode.port.postMessage({ type: 'release' }); for (let ch = 0; ch < 16; ch++) fmNode.port.postMessage({ type: 'midi', data: [0xB0 | ch, 123, 0] }); return; }
    if (!['control', 'midi', 'release', 'knob2'].includes(type)) return;
    if (type === 'midi') extra = { data: Array.from(extra.data) };
  }
  fmNode.port.postMessage({ type, ...extra });
};
const control = (kind, index, value) => fmFire('control', { kind, index, value });
const bridge = (fn, ...args) => !isAlt() && fmFire('bridge', { fn, args });
function tapButton(i) { control(0, i, 1); setTimeout(() => control(0, i, 0), 60); }

// ---------------- Frames der FM-1-Engine ----------------
const lcd = $('lcd').getContext('2d'), img = lcd.createImageData(240, 240);
for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255;
function onFm(m) {
  if (isAlt()) return;
  if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error)) : p.res(m.data); return; }
  if (m.type !== 'frame') return;
  if (m.pixels) {
    for (let band = 0, src = 0; band < 15;) {
      if (!(m.pixelBands & (1 << band))) { band++; continue; }
      const first = band; while (band < 15 && (m.pixelBands & (1 << band))) band++;
      for (let i = first * 3840; i < band * 3840; i++) {
        const v = m.pixels[src++], at = i * 4;
        img.data[at] = ((v >> 11) * 255 / 31) | 0; img.data[at + 1] = (((v >> 5) & 63) * 255 / 63) | 0; img.data[at + 2] = ((v & 31) * 255 / 31) | 0;
      }
      lcd.putImageData(img, 0, 0, 0, first * 16, 240, (band - first) * 16);
    }
  }
  if (m.flash) saveFlash(m.flash);
  const before = S.fm;
  S.fm = m;
  const tempo = m.state[18] | (m.state[19] << 8);
  if (tempo && tempo !== S.saw.bpm) { S.saw.bpm = tempo; sendSaw(true); }
  if (!before || before.state[0] !== m.state[0]) { const t = m.state[0]; sl.notify(`FM-1 Spur ${t + 1}`, SOURCES[m.state[8 + t * 20]] || ''); }
  renderFmUi();
  refreshSL();
}

// ---------------- SAW·CHIP-Parameter ----------------
function sendSaw(quiet) {
  if (!sawNode) return;
  const p = S.saw;
  sawNode.port.postMessage({ type: 'params', p });
  const t = ctx.currentTime;
  fx.dry.gain.setTargetAtTime(1, t, 0.02);
  fx.delaySend.gain.setTargetAtTime(p.delay * 0.7, t, 0.02);
  fx.revSend.gain.setTargetAtTime(p.reverb * 0.9, t, 0.02);
  const beat = 60 / (p.bpm || 120);
  fx.dl.delayTime.setTargetAtTime(beat * 0.75, t, 0.05); // punktierte Achtel
  fx.dr.delayTime.setTargetAtTime(beat * 0.75, t, 0.05);
  if (!quiet) { store.set('saw', { ...p, bpm: undefined }); renderSawUi(); refreshSL(); }
}
function setSaw(k, v) { S.saw[k] = v; sendSaw(); }
function loadPreset(i, b = bank()) {
  S.sawPreset = i; store.set('sawPreset', i);
  const bpm = S.saw.bpm;
  S.saw = { ...SAW_DEFAULT, ...b[i][1], bpm };
  sawNode?.port.postMessage({ type: 'panic' }); S.sawMap.clear(); S.sawCount.clear();
  sendSaw(); sl.notify(ownName(), b[i][0]);
}
// Engine wechseln: Supersaw und 8-Bit teilen sich die Presets, KRISTALL und VOX laden ihr erstes Preset
function setEngine(w) {
  w = (w + ENGINES.length) % ENGINES.length;
  if (w === S.saw.wave) return;
  if (ENGINES[w].bank === ownEng().bank) setSaw('wave', w);
  else { const b = BANKS[ENGINES[w].bank] || PRESETS; loadPreset(Math.max(0, b.findIndex(x => (x[1].wave ?? 0) === w)), b); }
  sl.notify('ENGINE', ENGINES[w].name); refreshAll();
}

// ---------------- Noten-Routing ----------------
// ---------------- Gemeinsame Grundbedienung aller Firmwares ----------------
// Spur, Seite, Preset und Mixer liegen bei jeder Firmware auf denselben SL-Tasten; übersetzt wird hier.
// FM1 OPEN wählt die Spur mit SELECT, die Felucca-Familie (Felucca, Melodee, X0X, LCD-4) mit ALGORITHM
// (SELECT blättert dort die Seiten), Jangada über seine Parameter-API.
const clampTrack = t => Math.max(0, Math.min(trackCount() - 1, t));
function trackCount() {
  if (S.firmware === 'open') return 8;
  if (isJg()) return S.jg.state?.tracks.length ? Math.min(4, S.jg.state.tracks.length) : 4;
  return S.altMix?.length || 4;
}
function currentTrack() { return isJg() ? S.jg.state?.sel ?? 0 : S.fm ? S.fm.state[0] : 0; }
function trackColor(t) {
  if (S.firmware === 'open') return sourceColor(t);
  if (isJg()) { const tr = S.jg.state?.tracks[t]; return tr ? rgbOf(S.jg.engines[tr.engine]?.color ?? 0x808080) : WHITE; }
  return (FIRMWARES.find(f => f.id === S.firmware) || FIRMWARES[0]).color;
}
function selectTrack(t) {
  t = clampTrack(t);
  if (S.firmware === 'open') return fm('select', { track: t, source: 6 }).catch(() => {});
  if (isJg()) return jg([['st_select', t]]);
  if (S.altMix) return fmNode?.port.postMessage({ type: 'track', value: t });
  const d = t - currentTrack(); if (d) control(2, ENC.algorithm, Math.sign(d)); // ältere Builds: einen Schritt
}
function trackStep(d) {
  if (S.firmware === 'open') return control(2, ENC.select, d);
  if (isJg() || S.altMix) return selectTrack(currentTrack() + d);
  control(2, ENC.algorithm, d);
}
// Screen ▲▼: Seite blättern (FM1 OPEN: erst die Zusatz-Parameter der Seite, sonst ALGORITHM)
function pageStep(d) {
  if (isJg()) return jgSetPage((S.jg.page + d + JG_PAGES.length) % JG_PAGES.length);
  if (isAlt()) return control(2, ENC.select, d);
  const n = allExtras().length;
  if (n > 4) { S.extraOffset = (S.extraOffset + d * 4 + n) % n; S.extraOffset -= S.extraOffset % 4; return refreshSL(); }
  control(2, ENC.algorithm, d);
}
// Mixer: Fader = Lautstärke der Spur, Button darunter = Mute, mit Shift = Solo
function mixLevel(t, v) {
  if (S.firmware === 'open') return bridge('sl_track_volume', t, v);
  if (isJg()) return jg([['st_param', t, 0, v]]);
  fmNode?.port.postMessage({ type: 'mix', op: 'level', track: t, value: v });
}
function mixToggle(t, solo) {
  if (S.firmware === 'open') return bridge('sl_mix_toggle', t, solo ? 1 : 0);
  if (isJg()) { // Jangada kennt nur Mute: Solo = alle anderen Spuren stumm
    const st = S.jg.state; if (!st) return;
    if (!solo) { S.jg.solo = 0; return jg([['st_param', t, 40, st.tracks[t].mute ? 0 : 1]]); }
    S.jg.solo = (S.jg.solo || 0) ^ (1 << t);
    return jg(st.tracks.slice(0, 4).map((_, i) => ['st_param', i, 40, S.jg.solo && !((S.jg.solo >> i) & 1) ? 1 : 0]));
  }
  fmNode?.port.postMessage({ type: 'mix', op: solo ? 'solo' : 'mute', track: t });
}
// Zustand einer Spur fürs Licht: Pegel 0..127, stumm, solo
function trackMix(t) {
  if (S.firmware === 'open') { const v = S.fm?.tracks?.[t] ?? 0; return { level: v & 255, mute: (v >> 12) & 1, solo: (v >> 13) & 1 }; }
  if (isJg()) { const tr = S.jg.state?.tracks[t]; return tr ? { level: tr.level, mute: tr.mute, solo: (S.jg.solo >> t) & 1 } : null; }
  const v = S.altMix?.[t]; return v == null || v < 0 ? null : { level: v & 255, mute: (v >> 8) & 1, solo: (v >> 9) & 1 };
}
const fmChannel = () => { if (isJg()) return S.jg.state?.sel ?? 0; const t = S.fm ? S.fm.state[0] : 0; return t === 7 ? 9 : t; };
function targets() { return S.layer ? ['fm1', 'saw'] : [S.mode]; }
// Diatonischer Modus (nur SAW·CHIP, nur Tastatur): 0 aus, 1 fremde Töne auf den nächsten Ton der Tonart
// (Gleichstand nach unten), 2 weiße Tasten spielen der Reihe nach die Stufen, C4 = Grundton.
const DIATONIC_NAMES = ['Aus', 'Einrasten', 'Weiße Tasten'];
function diatonicNote(note) {
  const st = SCALES[S.scale][1], key = S.key;
  let out = note;
  if (S.diatonic === 1) {
    const rel = note - key, oct = Math.floor(rel / 12), pc = rel - 12 * oct;
    let best = 0, dist = 99;
    for (const c of [...st, 12]) { const d = Math.abs(c - pc); if (d < dist) { dist = d; best = c; } }
    out = key + 12 * oct + best;
  } else if (S.diatonic === 2) {
    const oct = Math.floor((note - 60) / 12), w = oct * 7 + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][note - 60 - 12 * oct];
    const so = Math.floor(w / 7);
    out = 60 + key + 12 * so + st[w - 7 * so];
  }
  while (out < 0) out += 12;
  while (out > 127) out -= 12;
  return out;
}
const mapsKeys = from => from === 'keys' || from === 'pc';
function sawOn(note, vel, from) {
  const n = mapsKeys(from) ? diatonicNote(note) : note;
  if (mapsKeys(from)) S.sawMap.set(note, n);
  S.sawCount.set(n, (S.sawCount.get(n) || 0) + 1);
  sawNode?.port.postMessage({ type: 'on', note: n, vel });
}
function sawOff(note, from) {
  let n = note;
  if (mapsKeys(from) || from === 'pedal') { n = S.sawMap.get(note) ?? note; S.sawMap.delete(note); }
  const c = (S.sawCount.get(n) || 1) - 1;
  if (c > 0) { S.sawCount.set(n, c); return; } // eine andere Taste hält denselben Ton noch
  S.sawCount.delete(n);
  sawNode?.port.postMessage({ type: 'off', note: n });
}
function noteOn(note, vel, from = 'keys') {
  if (from === 'keys') S.lastNote = note;
  const tg = targets(), ch = fmChannel();
  tg.ch = ch; // Note-Off später auf denselben Kanal, auch wenn inzwischen die Spur gewechselt wurde
  S.held.set(note + ':' + from, tg);
  S.sustained.delete(note);
  for (const t of tg) {
    if (t === 'fm1') fmFire('midi', { data: new Uint8Array([0x90 | ch, note, Math.max(1, vel)]) });
    else sawOn(note, vel / 127, from);
  }
  keyLeds();
}
function noteOff(note, from = 'keys', sustainedTg) {
  const k = note + ':' + from, tg = sustainedTg || S.held.get(k) || targets();
  S.held.delete(k);
  if (S.pedal && from === 'keys') { S.sustained.set(note, tg); keyLeds(); return; }
  for (const t of tg) {
    if (t === 'fm1') fmFire('midi', { data: new Uint8Array([0x80 | (tg.ch ?? fmChannel()), note, 0]) });
    else sawOff(note, from);
  }
  keyLeds();
}
function pedal(down) {
  S.pedal = down;
  if (targets().includes('fm1')) fmFire('midi', { data: new Uint8Array([0xB0 | fmChannel(), 64, down ? 127 : 0]) });
  if (!down) {
    // Pedal los: gehaltene Noten beenden, auch in den Engines (nicht jede Firmware wertet CC 64 aus)
    const sus = [...S.sustained]; S.sustained.clear();
    for (const [n, tg] of sus) if (![...S.held.keys()].some(k => k.startsWith(n + ':'))) noteOff(n, 'pedal', tg);
    keyLeds();
  }
}
function panic() {
  fmFire('panic'); sawNode?.port.postMessage({ type: 'panic' }); S.sawMap.clear(); S.sawCount.clear();
  S.held.clear(); S.sustained.clear(); S.padNotes.clear(); keyLeds();
  sl.notify('PANIC', 'Alle Noten aus');
}
sl.addEventListener('keys', e => {
  unlockAudio();
  const d = e.detail.data, st = d[0] & 0xF0;
  if (st === 0x90 && d[2] > 0) return noteOn(d[1], d[2]);
  if (st === 0x80 || (st === 0x90 && d[2] === 0)) return noteOff(d[1]);
  if (st === 0xB0 && d[1] === 64) return pedal(d[2] >= 64);
  if (st === 0xB0 && d[1] === 1 && targets().includes('saw')) { // Modulationsrad: Vibrato, bei VOX der Vokal
    S.saw.vibratoWheel = d[2] / 127;
    sawNode?.port.postMessage({ type: 'params', p: ownEng().id === 'vox' ? { wheel: d[2] / 127 } : { wheel: d[2] / 127, vibrato: Math.max(S.saw.vibrato, d[2] / 127) } });
  }
  if (st === 0xD0 && targets().includes('saw')) sawNode?.port.postMessage({ type: 'params', p: { pressure: d[1] / 127 } }); // Aftertouch (VOX)
  if (targets().includes('fm1') && (st === 0xB0 || st === 0xE0 || st === 0xD0 || st === 0xA0)) {
    const data = new Uint8Array(d.length); data.set(d); data[0] = st | fmChannel();
    fmFire('midi', { data });
  }
});

// ---------------- Akkord-Pads (SAW-Modus) ----------------
function chordFor(pad) {
  const sc = SCALES[S.scale][1], deg = pad % 8 === 7 ? 7 : pad % 8;
  const at = i => sc[i % 7] + 12 * Math.floor(i / 7);
  const base = 48 + S.key;
  const notes = [at(deg), at(deg + 2), at(deg + 4)].map(n => n + base);
  if (pad >= 8) { notes.push(at(deg + 6) + base); notes.unshift(at(deg) + base - 12); }
  return notes;
}
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'I+'];

// ---------------- SL MkIII Eingaben ----------------
const rel = v => (v < 64 ? v : v - 128);
// Die Encoder des SL MkIII senden pro Umdrehung sehr viele Ticks und beschleunigen beim schnellen Drehen.
// Ticks werden je Knob gesammelt und geteilt, damit ein Parameterschritt mehr Drehweg braucht.
const KNOB_SENS = [['Sehr fein', 0.15], ['Fein', 0.3], ['Mittel', 0.5], ['Direkt', 1]];
const KNOB_MAX_TICKS = 4; // Beschleunigung des SL kappen: höchstens so viele Ticks pro Nachricht
const knobAcc = new Array(8).fill(0), knobLast = new Array(8).fill(0);
function slowKnob(i, d) {
  const f = (KNOB_SENS[S.knobSens] || KNOB_SENS[1])[1];
  if (f >= 1) return d;
  const now = performance.now();
  // Richtungswechsel oder längere Pause: Rest verwerfen, damit nichts nachläuft
  if (Math.sign(d) !== Math.sign(knobAcc[i]) || now - knobLast[i] > 400) knobAcc[i] = 0;
  knobLast[i] = now;
  knobAcc[i] += Math.sign(d) * Math.min(Math.abs(d), KNOB_MAX_TICKS) * f;
  const out = Math.trunc(knobAcc[i]); knobAcc[i] -= out; return out;
}
sl.addEventListener('cc', e => {
  const { cc, value, virtual } = e.detail, down = value > 0;
  if (cc === CC.shift) { S.shift = down; return refreshSL(); }
  if (cc >= CC.knob && cc < CC.knob + 8) {
    const i = cc - CC.knob, d = virtual ? rel(value) : slowKnob(i, rel(value)); // Maus am virtuellen SL bleibt direkt
    return d && knob(i, d);
  }
  if (cc >= CC.fader && cc < CC.fader + 8) return fader(cc - CC.fader, value);
  if (cc >= CC.soft && cc < CC.soft + 24) return soft(cc - CC.soft, down);
  if (!down && ![CC.play, CC.record].includes(cc)) return;
  if (S.menu && menuCC(cc, value)) return;
  switch (cc) {
    case CC.sceneTop: return S.shift || S.mode === 'fm1' ? toggleMenu(true) : setMode('fm1');
    case CC.sceneBottom: return setMode('saw');
    case CC.options: S.layer = !S.layer; store.set('layer', S.layer); sl.notify('LAYER', S.layer ? 'FM-1 + SAW-CHIP' : 'aus'); return refreshAll();
    case CC.clear: return panic();
    case CC.padsUp: case CC.padsDown:
      if (isJg()) { const n = jgEngine()?.presets.length || 16; S.jg.presetBank = Math.max(0, Math.min(Math.ceil(n / 16) - 1, S.jg.presetBank + (cc === CC.padsUp ? -1 : 1))); sl.notify('PRESETS', `Bank ${S.jg.presetBank + 1}`); return refreshSL(); }
      // fallthrough
    case CC.grid:
      if (isJg() && S.mode !== 'saw') { S.jg.steps = !S.jg.steps; sl.notify('PADS', S.jg.steps ? 'STEPS: Pad = an/aus' : 'PRESETS'); return refreshSL(); }
      S.padBank = cc === CC.padsUp ? 0 : cc === CC.padsDown ? 1 : 1 - S.padBank;
      sl.notify('PADS', S.padBank ? 'OP1-6 / Spuren 1-8' : 'Noten / Schritte'); return refreshAll();
    case CC.trackLeft: case CC.trackRight: {
      const d = cc === CC.trackLeft ? -1 : 1;
      if (S.mode === 'saw') { S.key = (S.key + d + 12) % 12; store.set('key', S.key); sl.notify('TONART', NOTE_NAMES[S.key] + ' ' + SCALES[S.scale][0]); return refreshAll(); }
      return trackStep(d);
    }
    case CC.screenUp: case CC.screenDown: if (S.mode === 'saw') return; return pageStep(cc === CC.screenUp ? -1 : 1);
    case CC.rewind: case CC.forward: {
      const d = cc === CC.rewind ? -1 : 1;
      if (S.shift) { // Shift + ◀◀/▶▶: Demo-Projekte durchblättern und laden
        const n = $('factory').options.length || 16;
        S.demo = ((S.demo ?? -1) + d + n) % n;
        return loadFactory(S.demo).then(() => sl.notify('DEMO ' + (S.demo + 1), $('factory').options[S.demo]?.text || ''));
      }
      return control(2, ENC.presets, d);
    }
    case CC.play: return down && !playing() && tapButton(BTN.play);
    case CC.stop: return playing() ? tapButton(BTN.play) : panic();
    case CC.record: if (S.shift) return down && toggleRecording(); return control(0, BTN.rec, down ? 1 : 0);
    case CC.loop: if (S.shift) return toggleClock(); return fmFire('tapTempo');
    case CC.duplicate: return toggleSongs();
  }
});
const playing = () => !!(S.fm && S.fm.state[14]);
function knob(i, d) {
  if (S.mode !== 'saw' && i === 7 && S.shift) { S.master = Math.max(0, Math.min(1023, S.master + d * 12)); control(3, 0, S.master); return refreshSL(); }
  if (S.mode !== 'saw' && isJg()) return jgKnob(i, d);
  if (S.mode === 'saw') {
    const [k] = SAW_KNOBS(S.saw)[i];
    return setSaw(k, Math.max(0, Math.min(1, S.saw[k] + d / (S.shift ? 400 : 100))));
  }
  if (i < 4) return control(2, ENC.k1 + i, d);
  if (isAlt() && S.altLabels?.cols[i]?.label) return fmFire('knob2', { slot: i - 4, value: d });
  const ex = pageExtras()[i - 4];
  if (ex) return fm('lcd', { context: S.fm.screen.context, action: ex.action, index: ex.index, owner: ex.owner, delta: d }).catch(() => {});
  // ohne Zusatz-Parameter, bei allen Firmwares gleich: Knob 5 = Spur, 6 = Seite (FM1 OPEN: ALGORITHM), 7 = Preset, 8 = Master
  if (i === 4) return trackStep(Math.sign(d));
  if (i === 5) return control(2, isAlt() ? ENC.select : ENC.algorithm, d);
  if (i === 6) return control(2, ENC.presets, d);
  S.master = Math.max(0, Math.min(1023, S.master + d * 12)); control(3, 0, S.master); refreshSL();
}
// Zusatz-Parameter der aktuellen FM-1-Seite (z. B. ALGORITHM, FEEDBACK, VOICE MODE auf der LFO-Seite)
function pageExtras() {
  const list = (S.fm?.screen?.targets || []).filter(t => t.label && t.label !== 'BPM' && !/^T\d /.test(t.label));
  if (S.extraOffset >= list.length) S.extraOffset = 0;
  return list.slice(S.extraOffset, S.extraOffset + 4);
}
function allExtras() { return (S.fm?.screen?.targets || []).filter(t => t.label && t.label !== 'BPM' && !/^T\d /.test(t.label)); }
const PAGE_NAMES = { 0: 'HOME', 1: 'SEQ', 2: 'SELECT', 3: 'ENVELOPE', 4: 'LFO', 6: 'GLOBAL', 8: 'SAVE', 10: 'FX', 15: 'EDIT', 16: 'PRESETS' };
// Fader 1–n = Lautstärke der Spuren; hat die Firmware weniger als 8 Spuren, ist Fader 8 der Master
function fader(i, v) {
  if (S.mode === 'saw') return setSaw(sawFaders()[i][0], v / 127);
  if (isJg()) return jgFader(i, v);
  if (i < trackCount() && (!isAlt() || S.altMix)) return mixLevel(i, v);
  if (i === 7) { S.master = Math.round(v * 1023 / 127); control(3, 0, S.master); refreshSL(); }
}
function soft(i, down) {
  if (S.menu) return menuCC(CC.soft + i, down ? 127 : 0);
  if (i >= 16) { // Buttons unter den Fadern, bei allen Firmwares: Mute (mit Shift: Solo)
    if (down && i - 16 < trackCount()) mixToggle(i - 16, S.shift);
    return;
  }
  if (isJg() && S.mode !== 'saw') return jgSoft(i, down);
  if (S.mode === 'saw') {
    if (!down) return;
    if (i < 8) return loadPreset(i);
    const p = S.saw;
    switch (i - 8) {
      case 0: setEngine(p.wave + 1); break;
      case 1: setSaw('mono', 1 - p.mono); break;
      case 2: setSaw('arp', 1 - p.arp); break;
      case 3: setSaw('arpOct', (p.arpOct % 3) + 1); break;
      case 4: setSaw('arpMode', (p.arpMode + 1) % 4); break;
      case 5: case 6: S.key = (S.key + (i === 13 ? -1 : 1) + 12) % 12; store.set('key', S.key); refreshAll(); break;
      case 7:
        if (S.shift) { setDiatonic((S.diatonic + 1) % 3); return sl.notify('DIATONISCH', DIATONIC_NAMES[S.diatonic].toUpperCase()); }
        S.scale = 1 - S.scale; store.set('scale', S.scale); refreshAll(); break;
    }
    if (i >= 13) sl.notify('TONART', NOTE_NAMES[S.key] + ' ' + SCALES[S.scale][0]);
    return;
  }
  const [, kind, idx] = FM_SOFT[i];
  control(kind === 'b' ? 0 : 1, idx, down ? 1 : 0);
}
sl.addEventListener('pad', e => {
  const { pad, velocity } = e.detail; if (pad < 0) return;
  const down = velocity > 0;
  if (S.menu) return menuPad(pad, down);
  if (S.songs) { if (down) (S.shift ? saveSong(pad) : loadSong(pad)).catch(err => sl.notify('FEHLER', err.message)); return; }
  if (S.mode === 'saw') {
    if (down) {
      const notes = chordFor(pad); S.padNotes.set(pad, notes);
      for (const n of notes) noteOn(n, velocity, 'pad' + pad);
      sl.notify(ROMAN[pad % 8] + (pad >= 8 ? '7' : ''), notes.map(n => NOTE_NAMES[n % 12]).join(' '));
    } else { for (const n of S.padNotes.get(pad) || []) noteOff(n, 'pad' + pad); S.padNotes.delete(pad); }
    return;
  }
  if (isJg()) return jgPad(pad, down);
  if (S.padBank === 0) return control(1, WHITE_KEYS[pad], down ? 1 : 0);
  if (pad < 6) return control(1, BLACK['OP' + (pad + 1)], down ? 1 : 0);
  if (!down) return;
  if (pad === 6) return fmFire('tapTempo');
  if (pad === 7) return panic();
  if (pad - 8 < trackCount()) selectTrack(pad - 8);
});

// ---------------- Aufnahme als WAV (Shift + Record) ----------------
S.recordings = [];
function toggleRecording() {
  if (!fx.rec) return;
  if (!S.rec) { S.rec = { l: [], r: [], t0: Date.now() }; fx.rec.port.postMessage({ on: true }); sl.notify('AUFNAHME', 'laeuft: Shift+Rec = Stopp'); say('Aufnahme läuft.'); return refreshSL(); }
  fx.rec.port.postMessage({ on: false });
  setTimeout(() => {
    const rec = S.rec; S.rec = null;
    const n = rec.l.reduce((a, b) => a + b.length, 0);
    if (!n) return refreshSL();
    const buf = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => [...t].forEach((c, i) => buf.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); buf.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); buf.setUint32(16, 16, true); buf.setUint16(20, 1, true);
    buf.setUint16(22, 2, true); buf.setUint32(24, ctx.sampleRate, true); buf.setUint32(28, ctx.sampleRate * 4, true); buf.setUint16(32, 4, true);
    buf.setUint16(34, 16, true); w(36, 'data'); buf.setUint32(40, n * 4, true);
    let o = 44; const s16 = v => Math.max(-32768, Math.min(32767, Math.round(v * 32767)));
    rec.l.forEach((L, k) => { const R = rec.r[k]; for (let i = 0; i < L.length; i++) { buf.setInt16(o, s16(L[i]), true); buf.setInt16(o + 2, s16(R[i]), true); o += 4; } });
    const d = new Date(rec.t0), name = `fm1-${d.toISOString().slice(0, 19).replace(/[T:]/g, '-')}.wav`;
    const url = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
    S.recordings.unshift({ name, url, secs: Math.round(n / ctx.sampleRate) });
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    sl.notify('GESPEICHERT', `${Math.round(n / ctx.sampleRate)} s WAV`); say(`Aufnahme gespeichert: ${name}`);
    renderRecordings(); refreshSL();
  }, 150);
}
function renderRecordings() {
  const host = $('recordings'); if (!host) return;
  host.innerHTML = S.recordings.map(r => `<a href="${r.url}" download="${r.name}">⬇ ${r.name} (${r.secs} s)</a>`).join('') || '<small>Noch keine Aufnahme. Shift + ● am Keyboard startet und stoppt.</small>';
}

// ---------------- MIDI-Clock an andere Geräte (Shift + Loop) ----------------
function currentBpm() {
  if (S.mode === 'saw') return S.saw.bpm || 120;
  if (isJg()) return S.jg.state?.globals?.[0]?.v || 120;
  if (!isAlt() && S.fm) return (S.fm.state[18] | (S.fm.state[19] << 8)) || 120;
  return S.clockBpm || 120;
}
function clockOutputs() { return sl.access ? [...sl.access.outputs.values()].filter(o => o.state === 'connected' && !/incontrol|daw/i.test(o.name)) : []; }
function toggleClock() {
  S.clock = !S.clock;
  const outs = clockOutputs();
  if (S.clock) {
    outs.forEach(o => o.send([0xFA]));
    let next = performance.now();
    const tick = () => {
      if (!S.clock) return;
      const now = performance.now(), step = 60000 / currentBpm() / 24;
      while (next < now + 50) { clockOutputs().forEach(o => o.send([0xF8], next)); next += step; }
      S.clockTimer = setTimeout(tick, 20);
    };
    tick();
  } else { clearTimeout(S.clockTimer); outs.forEach(o => o.send([0xFC])); }
  sl.notify('MIDI-CLOCK', S.clock ? `an (${outs.length} Ausgaenge)` : 'aus');
  say(S.clock ? `MIDI-Clock läuft an: ${outs.map(o => o.name).join(', ') || 'keinen Ausgang'}.` : 'MIDI-Clock aus.');
  refreshSL();
}

// ---------------- Song-Speicher (16 Plätze, nur am Keyboard bedienbar) ----------------
// Ein Song = FM-1-Projekt (Spuren, Pattern, Sounds, Tempo) + SAW·CHIP-Sound + Tonart.
S.songList = [];
renderRecordings?.();
idb.get('songs').then(v => { if (Array.isArray(v)) S.songList = v; renderSongs(); }).catch(() => {});
function toggleSongs(on = !S.songs) {
  S.songs = on; if (on) S.menu = false;
  if (on) sl.notify('SONGS', 'Pad=laden Shift+Pad=sichern');
  refreshAll();
}
// Community-Firmwares und Jangada: Projekt-Schnappschuss über das Worklet
function altReq(type, extra = {}) {
  if (!fmNode) return Promise.reject(new Error('keine Firmware'));
  const id = ++reqId, node = fmNode;
  return new Promise((res, rej) => {
    const on = e => { if (e.data.id === id) { node.port.removeEventListener('message', on); res(e.data); } };
    node.port.addEventListener('message', on); node.port.start?.();
    setTimeout(() => { node.port.removeEventListener('message', on); rej(new Error('Firmware antwortet nicht')); }, 3000);
    node.port.postMessage({ type, id, ...extra });
  });
}
async function saveSong(slot) {
  const fw = FIRMWARES.find(f => f.id === S.firmware);
  let fmData = null, fwData = null;
  if (isAlt()) {
    fwData = (await altReq('snap').catch(() => ({}))).data;
    if (!fwData) { sl.notify('SPEICHERN', 'geht hier nicht'); toggleSongs(false); return; }
  } else fmData = await fm('export');
  const name = isAlt() ? `${fw.name} ${slot + 1}` : (S.fm?.workspace?.name || 'SONG').trim() || 'SONG ' + (slot + 1);
  S.songList[slot] = { name, firmware: S.firmware, fwData, fm: fmData, saw: { ...S.saw, bpm: undefined }, sawPreset: S.sawPreset, key: S.key, scale: S.scale, mode: S.mode, layer: S.layer, date: Date.now() };
  await idb.set('songs', S.songList);
  S.currentSong = slot;
  sl.notify(`GESPEICHERT ${slot + 1}`, name);
  say(`Song „${name}“ auf Platz ${slot + 1} gespeichert.`);
  toggleSongs(false); renderSongs();
}
async function loadSong(slot) {
  const song = S.songList[slot];
  if (!song) { sl.notify(`PLATZ ${slot + 1} LEER`, 'Shift+Pad = sichern'); return; }
  const want = song.firmware || 'open';
  if (want !== S.firmware) { await loadFirmware(want); refreshAll(); }
  panic();
  if (want === 'open') await fm('import', { data: song.fm.slice() });
  else await altReq('restore', { data: song.fwData }).catch(e => sl.notify('LADEN', e.message.slice(0, 18)));
  Object.assign(S, { key: song.key ?? S.key, scale: song.scale ?? S.scale, sawPreset: song.sawPreset ?? S.sawPreset, layer: !!song.layer });
  S.saw = { ...SAW_DEFAULT, ...song.saw, bpm: S.saw.bpm };
  sendSaw();
  S.currentSong = slot;
  sl.notify(`GELADEN ${slot + 1}`, song.name);
  say(`Song „${song.name}“ von Platz ${slot + 1} geladen.`);
  toggleSongs(false); setMode(song.mode || S.mode);
}
function renderSongs() {
  const host = $('songs'); if (!host) return;
  host.innerHTML = Array.from({ length: 16 }, (_, i) => {
    const s = S.songList[i];
    return `<button data-song="${i}" class="${s ? 'used' : ''} ${S.currentSong === i ? 'on' : ''}" title="Klick = laden, Shift+Klick = speichern"><small>${i + 1}</small>${s ? s.name : '–'}</button>`;
  }).join('');
  host.querySelectorAll('button').forEach(b => b.onclick = e => start().then(() => (e.shiftKey ? saveSong : loadSong)(+b.dataset.song)));
}

function setMode(m) {
  S.mode = m; store.set('mode', m);
  sl.notify(m === 'fm1' ? 'FM-1' : ownName(), m === 'fm1' ? 'Original-Engine' : bank()[S.sawPreset]?.[0] || '');
  refreshAll();
}

// ---------------- SL MkIII Ausgaben ----------------
const dim = (c, f) => c.map(x => Math.round(x * f));
const WHITE = [100, 100, 100], OFF = [0, 0, 0];
function sourceColor(t) { return S.fm ? SOURCE_COLOR[S.fm.state[8 + t * 20]] || WHITE : WHITE; }
function numericValue(v) {
  const m = /^-?\d+/.exec(String(v).trim()); if (!m) return null;
  const n = parseInt(m[0], 10); return /%/.test(v) ? Math.round(n * 1.27) : Math.max(0, Math.min(127, n));
}
let slTimer;
function refreshSL() { if (!slTimer) slTimer = setTimeout(() => { slTimer = null; drawSL(); renderVirtual(); }, 30); }
function refreshAll() { renderSawUi(); renderFmUi(); refreshSL(); keyLeds(); }
function drawCommonSL() {
  const saw = S.mode === 'saw', sawColor = engColor();
  sl.rgb(LED.stop, [40, 40, 40]); sl.rgb(LED.loop, [60, 40, 0]); sl.rgb(LED.record, [25, 0, 0]);
  for (const id of [LED.rewind, LED.forward, LED.trackLeft, LED.trackRight, LED.screenUp, LED.screenDown, LED.clear, LED.grid]) sl.rgb(id, [30, 30, 30]);
  sl.rgb(LED.duplicate, S.songs ? [0, 127, 80] : [0, 30, 20]);
  sl.rgb(LED.sceneTop, saw ? [30, 30, 30] : [127, 127, 127]);
  sl.rgb(LED.sceneBottom, saw ? sawColor : dim(sawColor, 0.25));
  sl.rgb(LED.options, S.layer ? [127, 0, 127] : [20, 0, 20]);
}
function drawSL() {
  if (!sl.connected) return;
  sl.layout(S.menu ? 2 : 1);
  if (S.menu) { drawCommonSL(); drawMenuSL(); return; }
  drawSLMain();
  if (S.shift && !S.songs) { // Shift gehalten: was Shift + Taste macht
    const H = [
      ['SCENE ^', 'Menue:', 'Firmware', '+ Engine'], ['SHIFT +', 'Record', 'WAV-Aufnahme', S.rec ? 'LAEUFT' : ''],
      ['SHIFT +', 'Loop', 'MIDI-Clock', S.clock ? 'AN' : 'aus'], ['SHIFT +', '<< >>', 'Demo laden', '(FM1 OPEN)'],
      ['DUPLICATE', 'Songs', 'Pad = laden', 'Shift+Pad=sich.'], ['GRID', isJg() ? 'Pads: Steps' : 'Pad-Bank', isJg() ? 'Pad = Step' : '', ''],
      ['SHIFT +', 'Fader-Btn', 'Solo', ''], ['SHIFT +', 'Knob 8', 'Master', ''],
    ];
    H.forEach((t, i) => sl.column(i, t, [127, 110, 0]));
    sl.column(8, ['SHIFT', 'HILFE', 'Clear=', 'Panik'], [127, 110, 0]);
  }
  if (S.rec) sl.rgb(LED.record, [127, 0, 0]);
  if (S.clock) sl.rgb(LED.loop, [127, 90, 0]);
}
function drawSLMain() {
  if (isJg() && S.mode !== 'saw' && !S.songs) { drawJgSL(); drawCommonSL(); return; }
  const saw = S.mode === 'saw';
  const leds = S.fm ? S.fm.state.subarray(168, 209) : new Uint8Array(41);
  const t = S.fm ? S.fm.state[0] : 0, tc = sourceColor(t);
  const sawColor = engColor();
  // Displays
  if (S.songs) {
    const nm = i => S.songList[i]?.name?.slice(0, 9) || '-';
    for (let i = 0; i < 8; i++) sl.column(i, [`${i + 1} ${nm(i)}`.slice(0, 9), '', `${i + 9} ${nm(i + 8)}`.slice(0, 9), ''], S.currentSong === i || S.currentSong === i + 8 ? [127, 127, 127] : [0, 90, 60]);
    sl.column(8, ['SONGS', 'Pad=laden', 'Shift+Pad', '=sichern'], [0, 127, 80]);
  } else if (saw) {
    const kn = SAW_KNOBS(S.saw);
    for (let i = 0; i < 8; i++) {
      const [k, name] = kn[i];
      sl.column(i, [name, fmtParam(kn[i]), bank()[i][0], sawRow2Label(i)], i === S.sawPreset ? [127, 127, 127] : sawColor, Math.round(S.saw[k] * 127), i === S.sawPreset);
    }
    sl.column(8, [ownName(), bank()[S.sawPreset]?.[0] || '', `${NOTE_NAMES[S.key]} ${SCALES[S.scale][0]}`, S.saw.arp ? `ARP ${S.saw.bpm || 120}` : `${S.saw.bpm || 120} BPM`], sawColor);
  } else {
    const knobs = S.fm?.screen?.knobs || [];
    for (let i = 0; i < 4; i++) {
      const [label = '', value = '', ratio] = knobs[i] || [];
      sl.column(i, [label || `K${i + 1}`, value, FM_SOFT[i][0], FM_SOFT[i + 8][0]], tc, ratio >= 0 ? Math.round(ratio * 127 / 1000) : numericValue(value));
    }
    const ws = S.fm?.workspace;
    const extra = S.fm?.alt ? [['SPUR', `${t + 1}`], ['SEITE', '< >'], ['PRESETS', '< >'], ['MASTER', String(Math.round(S.master / 10.23))]] : [['SPUR', `${t + 1} ${SOURCES[S.fm?.state[8 + t * 20]] || ''}`], ['ALGO', '<  >'], ['PRESET', ws?.name || ''], ['MASTER', String(Math.round(S.master / 10.23))]];
    const ex = S.fm?.alt ? (S.fm.screen.next || []) : pageExtras();
    for (let i = 4; i < 8; i++) {
      const e = ex[i - 4];
      if (e) sl.column(i, [e.label, e.value, FM_SOFT[i][0], FM_SOFT[i + 8][0]], [127, 127, 127], e.ratio >= 0 ? Math.round(e.ratio * 127 / 1000) : numericValue(e.value));
      else sl.column(i, [extra[i - 4][0], extra[i - 4][1], FM_SOFT[i][0], FM_SOFT[i + 8][0]], i === 4 ? tc : [60, 60, 60], i === 7 ? Math.round(S.master / 8.06) : null);
    }
    const tempo = S.fm ? S.fm.state[18] | (S.fm.state[19] << 8) : 120;
    const page = PAGE_NAMES[S.fm?.state[1]] || 'SEITE ' + (S.fm?.state[1] ?? '');
    const more = allExtras().length > 4 ? ` ${Math.floor(S.extraOffset / 4) + 1}/${Math.ceil(allExtras().length / 4)}` : '';
    // Mitteldisplay: je Zeile max. 9 Zeichen; links Firmware + Engine/Spur, rechts Seite + Tempo
    const fwCol = (FIRMWARES.find(f => f.id === S.firmware) || FIRMWARES[0]).color;
    const eng = S.fm?.screen?.engine || '-', engLine = /^(TRACK|DRUMS)/.test(eng) ? eng : `T${t + 1} ${eng}`;
    if (S.fm?.alt) sl.column(8, [ws?.name || '', engLine.slice(0, 9), S.fm.screen.page || '', playing() ? 'PLAY' : 'STOP'], [fwCol, [127, 127, 127], [127, 127, 127]]);
    else sl.column(8, ['FM1 OPEN', `T${t + 1} ${SOURCES[S.fm?.state[8 + t * 20]] || ''}`, `${page.slice(0, 9 - more.length)}${more}`, playing() ? `PLAY ${tempo}` : `${tempo} BPM`], [fwCol, tc, tc]);
  }
  // Soft-Buttons 1-16
  for (let i = 0; i < 16; i++) {
    let c;
    if (saw) {
      if (i < 8) c = i === S.sawPreset ? [127, 127, 127] : dim(ownEng().bank ? sawColor : i < 4 ? [127, 30, 100] : [10, 127, 30], 0.25);
      else { const on = sawRow2On(i - 8); c = on ? sawColor : dim(sawColor, 0.15); }
    } else {
      const [, kind, idx] = FM_SOFT[i];
      const lit = kind === 'b' ? leds[idx] : leds[14 + idx];
      c = lit ? [127, 127, 127] : dim(i < 8 ? [60, 80, 127] : [127, 80, 20], 0.25);
    }
    sl.rgb(LED.soft + i, c);
  }
  // Fader-LEDs und Buttons darunter: Spuren
  if (saw) for (let i = 0; i < 8; i++) { sl.rgb(LED.fader + i, dim(sawColor, 0.2 + 0.8 * S.saw[sawFaders()[i][0]])); sl.rgb(LED.soft + 16 + i, OFF); }
  else drawMixerLeds();
  // Pads
  for (let p = 0; p < 16; p++) {
    let c;
    if (S.songs) {
      c = S.currentSong === p ? [127, 127, 127] : S.songList[p] ? [0, 110, 60] : [8, 8, 8];
    } else if (saw) {
      const held = S.padNotes.has(p);
      c = held ? [127, 127, 127] : dim(p >= 8 ? [127, 40, 0] : sawColor, p % 8 === 0 || p % 8 === 7 ? 0.9 : 0.35);
    } else if (S.padBank === 0) {
      c = leds[14 + WHITE_KEYS[p]] ? [127, 127, 127] : dim(tc, p % 4 === 0 ? 0.35 : 0.12);
    } else if (p < 6) c = leds[14 + BLACK['OP' + (p + 1)]] ? [127, 127, 127] : [0, 50, 90];
    else if (p === 6) c = [100, 70, 0];
    else if (p === 7) c = [127, 0, 0];
    else c = p - 8 < trackCount() ? dim(trackColor(p - 8), p - 8 === t ? 1 : 0.3) : OFF;
    sl.rgb(LED.pad + p, c);
  }
  // Transport und Navigation
  sl.rgb(LED.play, playing() ? [0, 127, 0] : [0, 25, 0]);
  sl.rgb(LED.stop, [40, 40, 40]);
  sl.rgb(LED.record, leds[BTN.rec] ? [127, 0, 0] : [25, 0, 0]);
  sl.rgb(LED.loop, [60, 40, 0]);
  for (const id of [LED.rewind, LED.forward, LED.trackLeft, LED.trackRight, LED.screenUp, LED.screenDown, LED.clear]) sl.rgb(id, [30, 30, 30]);
  sl.rgb(LED.duplicate, S.songs ? [0, 127, 80] : [0, 30, 20]);
  sl.rgb(LED.sceneTop, saw ? dim(tc, 0.25) : tc);
  sl.rgb(LED.sceneBottom, saw ? sawColor : dim(sawColor, 0.25));
  sl.rgb(LED.options, S.layer ? [127, 0, 127] : [20, 0, 20]);
  sl.rgb(LED.grid, [40, 40, 40]);
  sl.rgb(LED.padsUp, !saw && S.padBank === 0 ? [127, 127, 127] : [20, 20, 20]);
  sl.rgb(LED.padsDown, !saw && S.padBank === 1 ? [127, 127, 127] : [20, 20, 20]);
}
// Fader und Buttons darunter, bei allen Firmwares gleich: Spurfarbe nach Pegel, gewählte Spur hell, stumm rot, solo gelb
function drawMixerLeds() {
  const n = trackCount(), sel = currentTrack();
  for (let i = 0; i < 8; i++) {
    const m = i < n ? trackMix(i) : null;
    if (!m) { // keine Spur: Fader 8 ist dann der Master
      sl.rgb(LED.fader + i, i === 7 && n < 8 && !isJg() ? dim([127, 127, 127], 0.1 + 0.9 * S.master / 1023) : isJg() && i > 3 ? [30, 30, 50] : OFF);
      sl.rgb(LED.soft + 16 + i, OFF); continue;
    }
    const col = trackColor(i);
    sl.rgb(LED.fader + i, m.mute ? [20, 0, 0] : dim(col, 0.1 + 0.9 * m.level / 127));
    sl.rgb(LED.soft + 16 + i, m.solo ? [127, 110, 0] : m.mute ? [40, 0, 0] : dim(col, i === sel ? 1 : 0.35));
  }
}
function sawRow2Label(i) {
  const p = S.saw;
  return [ownEng().short, p.mono ? 'MONO' : 'POLY', p.arp ? 'ARP AN' : 'ARP AUS', `OKT ${p.arpOct}`, ARP_MODES[p.arpMode].slice(0, 9), 'KEY -', 'KEY +', SCALES[S.scale][0].toUpperCase()][i];
}
function sawRow2On(i) { const p = S.saw; return [p.wave, p.mono, p.arp, p.arpOct > 1, p.arpMode, 0, 0, S.scale][i]; }

// Tasten-LEDs (Light Guide): gehaltene Noten hell, im SAW-Modus die Tonleiter gedimmt
const KEY_COL = { held: 3, root: 45, scale: 47, fm: 21 };
function keyLeds() {
  if (!sl.connected) return;
  const held = new Set([...S.held.keys()].map(k => parseInt(k, 10)).concat([...S.sustained.keys()]));
  const sc = SCALES[S.scale][1];
  for (let n = sl.lowestKey; n <= sl.lowestKey + 60; n++) {
    let c = 0;
    if (held.has(n)) c = S.mode === 'saw' ? KEY_COL.held : KEY_COL.fm;
    else if (S.mode === 'saw') { const r = (n - S.key + 120) % 12; c = r === 0 && sc ? KEY_COL.root : 0; }
    sl.keyLed(n, c);
  }
}

sl.addEventListener('ports', e => {
  const { sl: found, inputs, changed } = e.detail;
  $('midi-status').textContent = found ? 'SL MkIII verbunden (InControl)' : inputs.length ? 'MIDI: ' + inputs.join(', ') : 'Kein MIDI-Gerät gefunden';
  $('midi-status').className = found ? 'ok' : '';
  if (found && changed) { sl.lightGuide(true); sl.layout(S.menu ? 2 : 1, true); sl.notify('Scene ^ = MENUE', 'Firmware + Engine'); refreshAll(); }
});

// ---------------- Bildschirm-Oberfläche ----------------
function say(t) { $('status').textContent = t; }
function renderSawUi() {
  const host = $('saw-params'); if (!host) return;
  const p = S.saw;
  const kn = SAW_KNOBS(p);
  if (!host.dataset.built || host.dataset.wave !== String(p.wave)) {
    host.dataset.built = 1; host.dataset.wave = p.wave;
    host.innerHTML = '';
    const add = (k, name, where) => {
      const l = document.createElement('label'); l.className = 'param';
      l.innerHTML = `<span>${name}<small>${where}</small></span><input type="range" min="0" max="1" step="0.005" data-k="${k}">`;
      l.querySelector('input').oninput = e => setSaw(k, parseFloat(e.target.value));
      host.append(l);
    };
    kn.forEach(([k, n], i) => add(k, n, `Knob ${i + 1}`));
    sawFaders().forEach(([k, n], i) => add(k, n, `Fader ${i + 1}`));
    $('presets').innerHTML = ''; // Presets der Engine (Supersaw/8-Bit, KRISTALL, VOX oder KIESEL)
    bank().forEach(([n], i) => {
      const b = document.createElement('button'); b.textContent = n; b.dataset.preset = i;
      b.onclick = () => start().then(() => loadPreset(i)); $('presets').append(b);
    });
  }
  for (const inp of host.querySelectorAll('input')) inp.value = p[inp.dataset.k];
  document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', +b.dataset.preset === S.sawPreset));
  // Eine Taste je Engine, damit alle fünf sofort sichtbar sind (der Engine-Button schaltet weiter durch)
  const engHost = $('saw-engines');
  if (engHost && engHost.childElementCount !== ENGINES.length) {
    engHost.innerHTML = '';
    ENGINES.forEach((e, i) => {
      const b = document.createElement('button'); b.textContent = e.name; b.dataset.engine = i; b.title = e.info || e.name;
      b.onclick = () => start().then(() => setEngine(i)); engHost.append(b);
    });
  }
  engHost?.querySelectorAll('[data-engine]').forEach(b => b.classList.toggle('on', +b.dataset.engine === p.wave));
  $('saw-wave').textContent = 'Engine: ' + ownEng().name; $('saw-wave').title = ownEng().info || 'Klick = nächste Engine';
  $('saw-mono').textContent = p.mono ? 'Mono' : 'Poly';
  $('saw-arp').textContent = p.arp ? `Arp an (${ARP_MODES[p.arpMode]}, ${p.arpOct} Okt.)` : 'Arp aus';
  $('saw-arp').classList.toggle('on', !!p.arp);
  $('saw-key').textContent = `Tonart: ${NOTE_NAMES[S.key]} ${SCALES[S.scale][0]}`;
  $('saw-scale').textContent = SCALES[S.scale][0] === 'Dur' ? '→ Moll' : '→ Dur';
  $('saw-diat').textContent = 'Diatonisch: ' + DIATONIC_NAMES[S.diatonic];
  $('saw-diat').classList.toggle('on', S.diatonic > 0);
  $('mode-fm1').classList.toggle('on', S.mode === 'fm1');
  $('mode-saw').classList.toggle('on', S.mode === 'saw');
  $('layer').classList.toggle('on', S.layer);
  $('layer').textContent = S.layer ? 'Layer an: Tastatur spielt beide' : 'Layer aus';
  renderMap();
}
function renderFmUi() {
  if (!S.fm) return;
  const st = S.fm.state, t = st[0];
  const tiles = $('tracks');
  if (!tiles.children.length) for (let i = 0; i < 8; i++) {
    const b = document.createElement('button'); b.className = 'track';
    b.onclick = () => selectTrack(i);
    tiles.append(b);
  }
  [...tiles.children].forEach((b, i) => {
    const v = S.fm.tracks?.[i] ?? 0, src = SOURCES[(v >> 8) & 15] || '?';
    b.innerHTML = `<b>${i + 1}</b> ${src}<i style="width:${((v & 255) / 1.27) | 0}%"></i>`;
    b.classList.toggle('sel', i === t); b.classList.toggle('muted', !!((v >> 12) & 1));
    const c = SOURCE_COLOR[(v >> 8) & 15] || WHITE; b.style.setProperty('--c', `rgb(${c.map(x => x * 2).join(',')})`);
  });
  $('fm-play').textContent = st[14] ? '■ Stop' : '▶ Play';
  $('fm-project').textContent = S.fm.workspace?.name || '';
  const kn = S.fm.screen?.knobs || [];
  $('fm-knobs').innerHTML = kn.map(([l, v], i) => `<span><small>K${i + 1}</small>${l}<b>${v}</b></span>`).join('');
}
function renderMap() {
  const saw = S.mode === 'saw';
  if (S.menu) {
    $('map').innerHTML = [
      ['Klang-Menü', 'ist offen: die Displays zeigen Kästen statt Knobs'],
      ['Soft-Reihe 1 (obere Kästen)', MENU_ITEMS.map(x => x.name).join(' · ') + ' – Firmware laden bzw. SAW·CHIP'],
      ['Soft-Reihe 2 (untere Kästen)', 'Engine der gewählten Spur (FM1 OPEN: DX7 · 303 · 808 · PSG · PLUCK · SAMPLER, JANGADA: 13 Engines, SAW·CHIP: ' + ENGINES.map(e => e.name).join(' · ') + '). Screen ▲▼ blättert'],
      ['Pads', 'alle Engines auf einmal (gleiche Farben wie die Kästen)'],
      ['Buttons unter Fadern · Track ◀ ▶', 'Spur wählen'],
      ['Scene ▲ · Scene ▼', 'Menü schließen · SAW·CHIP'],
      ['Knobs, Fader, Tastatur, Transport', 'arbeiten normal weiter, man kann also beim Wählen spielen'],
    ].map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
    return;
  }
  // Grundbedienung: bei jeder Firmware dieselben Tasten für Spur, Seite, Preset und Mixer
  const n = trackCount(), base = [
    ['Track ◀ ▶', `Spur wählen (1–${n}); die Tastatur spielt die gewählte Spur`],
    ['Fader 1–' + Math.min(n, 8), 'Lautstärke der Spuren' + (n < 8 ? (isJg() ? '' : ' · Fader 8 = Master') : '')],
    ['Buttons unter Fadern', 'Mute der Spur, mit Shift: Solo'],
    ['Screen ▲▼ · ◀◀ ▶▶', isAlt() ? 'Seite blättern · Preset/Sound zurück/vor' : 'weitere Zusatz-Parameter blättern (sonst ALGORITHM) · Projekt zurück/vor'],
  ];
  const rows = !saw && isJg() ? [
    ['Knobs 1-8', 'Die 8 Parameter der aktuellen Seite, Namen und Werte stehen in den Displays'],
    ['Soft-Reihe 1', JG_PAGES.map(p => p[0]).join(' · ') + ' (Parameter-Seiten, auch mit Screen ▲▼)'],
    ['Soft-Reihe 2', JG_ROW2.join(' · ')],
    ['Pads', '16 Presets der Engine (helle Pads: Super-Saw/8-Bit), Pads ▲▼ = weitere Presets'],
    ['Track ◀ ▶', 'Spur 1–4 wählen (Spur 4 = Drums)'],
    ['Fader 1-4 · 5-8', 'Lautstärke Spur 1–4 · Delay-Mix, Delay-Feedback, Reverb-Größe, Master'],
    ['Buttons unter Fadern', 'Mute Spur 1–4, mit Shift: Solo'],
    ['Screen ▲▼ · ◀◀ ▶▶', 'Seite blättern · Preset zurück/vor'],
    ['Shift + Knob 8', 'Master'],
  ] : saw ? [
    ['Knobs 1-8', SAW_KNOBS(S.saw).map(x => x[1]).join(' · ')],
    ['Fader 1-8', sawFaders().map(x => x[1]).join(' · ')],
    ['Soft-Reihe 1', bank().map(x => x[0]).join(' · ') + ' (Presets)'],
    ['Soft-Reihe 2', SAW_ROW2.join(' · ') + ' (ENGINE: ' + ENGINES.map(e => e.name).join(' → ') + ')'],
    ['Pads', 'Akkorde der Tonart: oben Dreiklänge I–VII + I, unten Vierklänge mit Bass'],
    ['Track ◀ ▶', 'Tonart wechseln'],
    ['Shift + SCALE', 'Diatonisch: Aus → Einrasten (Töne außerhalb der Tonart werden gezogen) → Weiße Tasten (C4 = Grundton, weiße Tasten spielen die Stufen)'],
    ['Buttons unter Fadern', 'Mute der FM-1-Spuren (Shift: Solo)'],
  ] : [
    ...base,
    ['Knobs 1-4', 'K1–K4 (wie die vier FM-1-Regler, Funktion steht im Display)'],
    ['Knobs 5-8', (isAlt() ? 'die nächste Seite derselben Familie (Namen im Display)' : 'Zusatz-Parameter der aktuellen Seite (z. B. ALGORITHM · FEEDBACK · VOICE MODE · LFO WAVE)') +
      `, sonst Spur · ${isAlt() ? 'Seite' : 'ALGORITHM'} · Preset · Master. Shift + Knob 8 = Master`],
    ['Soft-Reihe 1', FM_SOFT.slice(0, 8).map(x => x[0]).join(' · ') + (isAlt() ? ' (FM-1-Panel)' : '')],
    ['Soft-Reihe 2', FM_SOFT.slice(8).map(x => x[0]).join(' · ') + (isAlt() ? ' (FM-1-Panel)' : '')],
    ['Pads', S.padBank ? `oben OP1–OP6 · TAP · PANIC, unten Spur 1–${Math.min(n, 8)} direkt wählen` : '16 Schritte / Noten (weiße FM-1-Tasten)'],
  ];
  rows.push(['Transport', 'Play/Stop = Sequencer · Record = REC · Shift + ◀◀ ▶▶ = Demo-Songs laden · Loop = Tap-Tempo'],
    ['Scene ▲ / ▼', 'FM-1 / SAW·CHIP steuern · Scene ▲ im FM-1-Modus (oder Shift + Scene ▲) = Klang-Menü: Firmware und Engine wählen'], ['Options', 'Layer (Tastatur spielt beide)'], ['Duplicate', 'Song-Speicher: Pad = Song laden, Shift + Pad = Song speichern (16 Plätze)'], ['Clear', 'Panic'], ['Grid / Pads ▲▼', 'Pad-Bank (FM-1)']);
  $('map').innerHTML = rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('');
}

// ---------------- Virtuelles SL MkIII (Spiegel der Hardware, mit der Maus bedienbar) ----------------
const css = c => `rgb(${(c || [0, 0, 0]).map(x => Math.min(255, x * 2)).join(',')})`;
function buildVirtual() {
  const v = $('vsl'); if (v.dataset.built) return; v.dataset.built = 1;
  const el = (tag, cls, parent, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; parent.append(e); return e; };
  const left = el('div', 'vleft', v), knobs = el('div', 'vknobs', left), screens = el('div', 'vscreens', left);
  const soft1 = el('div', 'vsoft', left), soft2 = el('div', 'vsoft', left), pads = el('div', 'vpads', left);
  const right = el('div', 'vright', v), center = el('div', 'vscreen center', right), faders = el('div', 'vfaders', right);
  const fbtn = el('div', 'vsoft small', right), trans = el('div', 'vtrans', right);
  const emit = (cc, value) => sl.dispatchEvent(new CustomEvent('cc', { detail: { cc, value, virtual: true } }));
  for (let i = 0; i < 8; i++) {
    const k = el('div', 'vknob', knobs, '<i></i>');
    k.title = 'Mausrad oder ziehen'; k.onwheel = e => { e.preventDefault(); emit(CC.knob + i, e.deltaY > 0 ? 127 : 1); };
    let y; k.onpointerdown = e => { y = e.clientY; k.setPointerCapture(e.pointerId); };
    k.onpointermove = e => { if (y == null) return; const d = Math.round((y - e.clientY) / 4); if (d) { emit(CC.knob + i, d > 0 ? Math.min(63, d) : 128 + Math.max(-64, d)); y = e.clientY; } };
    k.onpointerup = () => { y = null; };
    el('div', 'vscreen', screens);
  }
  const btn = (parent, id, cc, label = '') => { const b = el('button', 'vbtn', parent, label); b.dataset.led = id; b.onpointerdown = () => emit(cc, 127); b.onpointerup = b.onpointerleave = () => emit(cc, 0); return b; };
  for (let i = 0; i < 8; i++) btn(soft1, LED.soft + i, CC.soft + i);
  for (let i = 8; i < 16; i++) btn(soft2, LED.soft + i, CC.soft + i);
  for (let p = 0; p < 16; p++) {
    const b = el('button', 'vpad', pads); b.dataset.led = LED.pad + p;
    const send = vel => sl.dispatchEvent(new CustomEvent('pad', { detail: { pad: p, note: PAD_NOTES[p], velocity: vel } }));
    b.onpointerdown = () => send(110); b.onpointerup = b.onpointerleave = e => { if (e.type === 'pointerleave' && !e.buttons) return; send(0); };
  }
  for (let i = 0; i < 8; i++) {
    const f = el('div', 'vfader', faders, '<b></b><input type="range" min="0" max="127" value="100" orient="vertical">');
    f.querySelector('b').dataset.led = LED.fader + i;
    f.querySelector('input').oninput = e => emit(CC.fader + i, +e.target.value);
    btn(fbtn, LED.soft + 16 + i, CC.soft + 16 + i);
  }
  const shift = el('button', 'vbtn label', trans, 'Shift');
  shift.onpointerdown = () => emit(CC.shift, 127); shift.onpointerup = () => emit(CC.shift, 0);
  for (const [n, cc, id] of [['Scene ▲', CC.sceneTop, LED.sceneTop], ['Scene ▼', CC.sceneBottom, LED.sceneBottom], ['Options', CC.options, LED.options], ['Duplicate', CC.duplicate, LED.duplicate], ['Grid', CC.grid, LED.grid], ['Clear', CC.clear, LED.clear],
    ['Pads ▲', CC.padsUp, LED.padsUp], ['Pads ▼', CC.padsDown, LED.padsDown], ['◀ Track', CC.trackLeft, LED.trackLeft], ['Track ▶', CC.trackRight, LED.trackRight],
    ['◀◀', CC.rewind, LED.rewind], ['▶▶', CC.forward, LED.forward], ['■', CC.stop, LED.stop], ['▶', CC.play, LED.play], ['⟲', CC.loop, LED.loop], ['●', CC.record, LED.record]])
    btn(trans, id, cc, n).classList.add('label');
}
function renderVirtual() {
  const v = $('vsl'); if (!v) return; buildVirtual();
  const m = sl.model;
  for (const e of v.querySelectorAll('[data-led]')) { const c = m.leds[e.dataset.led]; e.style.setProperty('--led', css(c)); }
  const screens = [...v.querySelectorAll('.vscreens .vscreen'), v.querySelector('.vscreen.center')];
  screens.forEach((s, i) => {
    const c = m.cols[i]; if (!c) return;
    const esc = x => String(x ?? '').slice(0, 9).replace(/[<&]/g, ch => ch === '<' ? '&lt;' : '&amp;');
    const box = i < 8 && c.kind === 'box';
    s.classList.toggle('box', box);
    if (box) { // Box-Layout: drei Kästen, gefüllt = gewählt
      s.style.removeProperty('--bar');
      s.innerHTML = c.boxes.map(b => `<div class="bx${b.solid ? ' solid' : ''}" style="--c:${css(b.color)}">${(b.texts || []).map(esc).join('<br>')}</div>`).join('');
      s.classList.remove('sel'); return;
    }
    const t = c.texts.map(esc);
    s.style.setProperty('--bar', css(c.color));
    if (i === 8) { s.style.setProperty('--bar2', css(c.colors?.[1] || c.color)); s.style.setProperty('--bar3', css(c.colors?.[2] || c.color)); }
    s.innerHTML = i < 8
      ? `<b>${t[0] || ''}</b><span>${t[1] || ''}</span><em style="--v:${c.value == null ? 0 : c.value / 1.27}%"></em><small>${t[2] || ''}</small><small>${t[3] || ''}</small>`
      : `<div class="cl"><b>${t[0] || ''}</b><span>${t[1] || ''}</span></div><div class="cr"><b>${t[2] || ''}</b><span>${t[3] || ''}</span></div>`;
    s.classList.toggle('sel', !!c.selected);
  });
}

// Pegelanzeige
function drawMeter() {
  const c = $('meter'), g = c.getContext('2d'), a = fx.analyser, d = new Uint8Array(a.fftSize);
  a.getByteTimeDomainData(d);
  g.clearRect(0, 0, c.width, c.height); g.strokeStyle = S.mode === 'saw' ? '#ff4fd8' : '#4fb3ff'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i < d.length; i++) { const x = i / d.length * c.width, y = d[i] / 255 * c.height; i ? g.lineTo(x, y) : g.moveTo(x, y); }
  g.stroke(); requestAnimationFrame(drawMeter);
}

// Computertastatur als Notfall-Keyboard (A W S E D F T G Z H U J K)
const PC_KEYS = 'awsedftgzhujkolpö'; let pcOct = 4;
const pcDown = new Set();
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.metaKey || e.ctrlKey) return;
  if (e.key === 'y' || e.key === 'x') { pcOct = Math.max(1, Math.min(7, pcOct + (e.key === 'x' ? 1 : -1))); say(`Computertastatur: Oktave ${pcOct}`); return; }
  if (e.key === ' ') { e.preventDefault(); tapButton(BTN.play); return; }
  const i = PC_KEYS.indexOf(e.key.toLowerCase()); if (i < 0 || pcDown.has(e.key)) return;
  pcDown.add(e.key); start().then(() => noteOn(12 * pcOct + i, 100, 'pc'));
});
addEventListener('keyup', e => { const i = PC_KEYS.indexOf(e.key.toLowerCase()); if (i < 0 || !pcDown.delete(e.key)) return; noteOff(12 * pcOct + i, 'pc'); });

// ---------------- Start ----------------
let starting;
function start() {
  starting ??= (async () => {
    await startAudio();
    try { await sl.connect(); } catch (e) { $('midi-status').textContent = e.message; }
    document.body.classList.add('running');
    refreshAll();
    if (!isAlt()) fm('factories').then((names = []) => {
      $('factory').innerHTML = names.map((n, i) => `<option value="${i}">${n}</option>`).join('');
      $('factory').value = String(names.indexOf('CHIP PARADE'));
    });
  })().catch(e => { starting = null; say('Fehler: ' + e.message); throw e; });
  return starting.then(() => { if (ctx.state !== 'running') return ctx.resume(); });
}
// Automatisch starten: MIDI geht ohne Klick (Erlaubnis bleibt gespeichert). Den Ton erlaubt Chrome erst
// nach einer ersten Eingabe auf der Seite – dann reicht ein beliebiger Tastendruck oder Klick.
function unlockAudio() { if (ctx && ctx.state !== 'running') ctx.resume().then(audioState); }
function audioState() {
  const on = ctx?.state === 'running';
  document.body.classList.toggle('needs-unlock', !on);
  if (!on) { say('Ton noch gesperrt: einmal eine Taste am Laptop drücken oder klicken.'); sl.notify('TON AUS: 1x TASTE', 'AM LAPTOP DRUECKEN'); }
  else say('Bereit. Viel Spaß!');
}
addEventListener('pointerdown', unlockAudio, true);
addEventListener('keydown', unlockAudio, true);
start().then(() => { audioState(); ctx.onstatechange = audioState; }).catch(() => {});
const demoIndex = name => Math.max(0, [...$('factory').options].findIndex(o => o.text === name));
async function loadFactory(i) {
  if (isAlt()) { sl.notify('DEMOS NUR IN', 'FM1 OPEN (Shift+Scene)'); return; }
  const data = await fm('factory', { index: i });
  await fm('import', { data }, [data.buffer]);
  say(`Demo „${$('factory').options[i]?.text}“ geladen.`);
}
$('start').onclick = () => start();
$('quick-chip').onclick = async () => { await start(); setMode('fm1'); await loadFactory(demoIndex('CHIP PARADE')); if (!playing()) tapButton(BTN.play); };
$('quick-saw').onclick = async () => { await start(); setMode('saw'); loadPreset(0, PRESETS); say('Supersaw bereit: Pads spielen Akkorde, Tasten spielen Melodie.'); };
$('quick-sawchip').onclick = async () => { await start(); S.layer = true; store.set('layer', true); setMode('saw'); loadPreset(5, PRESETS); await loadFactory(demoIndex('NIGHT DRIVE')); if (!playing()) tapButton(BTN.play); say('8-Bit-Arp über dem FM-1-Demo – halte Pads oder Akkorde!'); };
$('factory-load').onclick = () => start().then(() => loadFactory(+$('factory').value));
$('fm-play').onclick = () => start().then(() => tapButton(BTN.play));
$('mode-fm1').onclick = () => setMode('fm1');
{
  const ks = $('knob-sens');
  ks.innerHTML = KNOB_SENS.map(([n], i) => `<option value="${i}">${n}</option>`).join('');
  ks.value = S.knobSens;
  ks.onchange = e => { S.knobSens = +e.target.value; store.set('knobSens', S.knobSens); knobAcc.fill(0); };
}
$('firmware').onchange = e => start().then(() => loadFirmware(e.target.value)).then(refreshAll);
$('mode-saw').onclick = () => setMode('saw');
$('layer').onclick = () => { S.layer = !S.layer; store.set('layer', S.layer); refreshAll(); };
$('panic').onclick = () => panic();
$('saw-wave').onclick = () => setEngine(S.saw.wave + 1);
$('saw-mono').onclick = () => setSaw('mono', 1 - S.saw.mono);
$('saw-arp').onclick = () => setSaw('arp', 1 - S.saw.arp);
$('saw-key').onclick = () => { S.key = (S.key + 1) % 12; store.set('key', S.key); refreshAll(); };
$('saw-scale').onclick = () => { S.scale = 1 - S.scale; store.set('scale', S.scale); refreshAll(); };
$('saw-diat').onclick = () => setDiatonic((S.diatonic + 1) % 3);
function setDiatonic(v) { S.diatonic = v; store.set('diatonic', v); refreshAll(); }
// FM-1-Panel am Bildschirm (für Maus): Buttons halten, Regler per Mausrad/Klick
for (const [name, idx] of Object.entries(BTN)) {
  if (name === 'play') continue;
  const b = document.createElement('button'); b.textContent = { octDown: 'OCT−', octUp: 'OCT+' }[name] || name.toUpperCase();
  b.onpointerdown = () => control(0, idx, 1); b.onpointerup = b.onpointerleave = () => control(0, idx, 0);
  $('fm-buttons').append(b);
}
for (const [name, idx] of Object.entries(ENC)) {
  const b = document.createElement('div'); b.className = 'enc'; b.innerHTML = `<button>−</button><span>${name.toUpperCase()}</span><button>+</button>`;
  const [m, , p] = b.children; m.onclick = () => control(2, idx, -1); p.onclick = () => control(2, idx, 1);
  b.onwheel = e => { e.preventDefault(); control(2, idx, e.deltaY > 0 ? -1 : 1); };
  $('fm-encoders').append(b);
}
renderSawUi();
// Für Tests im Headless-Browser
if ($('version')) $('version').textContent = 'Version ' + VERSION;
window.__musiktool = { version: VERSION, S, sl, fx, noteOn, noteOff, start, setMode, loadPreset, setEngine, fm, chordFor };
