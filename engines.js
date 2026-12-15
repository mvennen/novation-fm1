// Die Engines des eigenen Synths (SAW·CHIP-Modus): Namen, Farben, Regler-Belegung und Presets.
// S.saw.wave ist der Index in ENGINES. Supersaw und 8-Bit teilen sich eine Preset-Bank (in app.js),
// KRISTALL, VOX und KIESEL bringen je acht eigene Presets mit. Klangerzeugung: supersaw-worklet.js,
// kristall-engine.js, vox-engine.js und kiesel-engine.js (+ kiesel.wasm).
const pick = names => v => names[Math.min(names.length - 1, Math.round(v * (names.length - 1)))];
const MATERIAL = ['HOLZ', 'SAITE', 'METALL', 'ROEHRE', 'GLOCKE', 'SCHALE'];
const VOWEL = ['U', 'U-O', 'O', 'O-A', 'A', 'A-E', 'E', 'E-I', 'I'];
const VOICE = ['BASS', 'BARITON', 'TENOR', 'ALT', 'SOPRAN'];
const KANAL = ['PULS', 'WAVE', 'RAUSCH'];
const KIESEL_TABLE_NAMES = ['AUS', 'DUR', 'MOLL', 'OKTAVE', 'AKZENT', 'TRILLER', 'DUTY', 'ECHO'];
const KIESEL_WAVES = ['DREIECK', 'SAEGE', 'SAEGE AB', 'SINUS', 'RECHT50', 'RECHT25', 'HALBSIN', 'ORGEL',
  'GLOCKE', 'BASS', 'STUFEN', 'DOPPEL', 'HOHL', 'PULS12', 'VOKAL', 'KIES'];
const pct = v => Math.round(v * 100) + '%';
// FORM zeigt je nach Kanal Tastgrad, Wellenform oder Rausch-Modus (p = alle SAW·CHIP-Parameter)
const kieselForm = (v, p) => {
  const ch = Math.min(2, Math.round((p?.kanal ?? 0) * 2));
  if (ch === 1) return pick(KIESEL_WAVES)(v);
  if (ch === 2) return v >= 0.5 ? '7 BIT' : '15 BIT';
  return pick(['12,5%', '25%', '50%', '75%'])(v);
};
const kieselHuelle = v => v < 0.05 ? 'ADSR' : 'CHIP ' + (7 - Math.min(6, Math.round(v * 6)));
const kieselSweep = v => Math.abs(v - 0.5) < 0.06 ? 'AUS' : (v < 0.5 ? 'AB ' : 'AUF ') + (8 - Math.max(1, Math.min(7, Math.round(Math.abs(v - 0.5) * 14))));

// Fader liegen bei allen Engines gleich; nur die Namen sagen, was der Regler dort bewirkt
const KRISTALL_FADERS = [['volume', 'VOLUME'], ['sub', 'KOERPER'], ['decay', 'NACHKLANG'], ['sustain', 'BOGEN'],
  ['glide', 'GLIDE'], ['vibrato', 'TREMOLO'], ['delay', 'DELAY'], ['reverb', 'REVERB']];
const KIESEL_FADERS = [['volume', 'VOLUME'], ['sub', 'UNISONO'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'],
  ['glide', 'GLIDE'], ['vibrato', 'VIBRATO'], ['delay', 'DELAY'], ['reverb', 'REVERB']];
const VOX_FADERS = [['volume', 'VOLUME'], ['sub', 'BASS'], ['decay', 'DECAY'], ['sustain', 'SUSTAIN'],
  ['glide', 'GLIDE'], ['vibrato', 'VIBRATO'], ['delay', 'DELAY'], ['reverb', 'REVERB']];

export const ENGINES = [
  { id: 'saw', name: 'SUPERSAW', short: 'SAW', color: [127, 30, 100], bank: 0 },
  { id: 'chip', name: '8-BIT', short: 'CHIP', color: [10, 127, 30], bank: 0 },
  { id: 'kristall', name: 'KRISTALL', short: 'KRISTALL', color: [0, 90, 127], bank: 1,
    info: 'Modal-Synthese: Holz, Saite, Metall, Röhre, Glocke, Klangschale – geschlagen oder gestrichen',
    knobs: [['material', 'MATERIAL', pick(MATERIAL)], ['hard', 'HAERTE'], ['pos', 'POSITION'], ['bright', 'HELL'],
      ['attack', 'BOGEN ATT'], ['release', 'DAEMPFER'], ['beat', 'SCHWEBUNG'], ['arpRate', 'ARP RATE']],
    faders: KRISTALL_FADERS },
  { id: 'vox', name: 'VOX', short: 'VOX', color: [127, 75, 10], bank: 2,
    info: 'Formant-Chor: singende Stimmen von Bass bis Sopran, Vokale U–O–A–E–I, Hauch bis Flüstern',
    knobs: [['vowel', 'VOKAL', pick(VOWEL)], ['voice', 'STIMME', pick(VOICE)], ['chor', 'CHOR'], ['breath', 'HAUCH'],
      ['attack', 'ATTACK'], ['release', 'RELEASE'], ['morph', 'MORPH'], ['arpRate', 'ARP RATE']],
    faders: VOX_FADERS },
  { id: 'kiesel', name: 'KIESEL', short: 'KIESEL', color: [60, 127, 20], bank: 3,
    info: '8-Bit-Handheld-Chip: Puls, Wave und Rauschen mit Chip-Hüllkurve und Sweep, mehrstimmig (KIESEL-Klangkern)',
    knobs: [['kanal', 'KANAL', pick(KANAL)], ['form', 'FORM', kieselForm], ['huelle', 'HUELLE', kieselHuelle],
      ['sweep', 'SWEEP', kieselSweep], ['lofi', 'LO-FI', pct], ['modus', 'MODUS', pick(['POLY', 'ECHT', 'CHIP-ARP'])],
      ['tabelle', 'TABELLE', pick(KIESEL_TABLE_NAMES)], ['arpRate', 'ARP RATE']],
    faders: KIESEL_FADERS },
];

// Zusätzliche Parameter der neuen Engines (kommen zu den SAW·CHIP-Parametern dazu)
export const ENGINE_DEFAULT = {
  material: 0.4, hard: 0.5, pos: 0.3, bright: 0.5, beat: 0.2,
  vowel: 0.5, voice: 0.5, chor: 0.5, breath: 0.1, morph: 0,
  kanal: 0, form: 0.33, huelle: 0, sweep: 0.5, lofi: 0, modus: 0, tabelle: 0,
};

const K = { wave: 2, sub: 0, sustain: 0, glide: 0, vibrato: 0, attack: 0.1, arp: 0, mono: 0 };
const KRISTALL_PRESETS = [
  ['MARIMBA', { ...K, material: 0, hard: 0.45, pos: 0.85, bright: 0.5, decay: 0.6, release: 0.7, beat: 0, sub: 0.15, delay: 0.1, reverb: 0.3 }],
  ['KALIMBA', { ...K, material: 0.2, hard: 0.7, pos: 0.25, bright: 0.35, decay: 0.62, release: 0.75, beat: 0.15, delay: 0.3, reverb: 0.35 }],
  ['VIBRAFON', { ...K, material: 0.34, hard: 0.3, pos: 0.8, bright: 0.25, decay: 0.72, release: 0.45, beat: 0.1, vibrato: 0.45, delay: 0.15, reverb: 0.45 }],
  ['SPIELUHR', { ...K, material: 0.4, hard: 0.9, pos: 0.15, bright: 0.6, decay: 0.5, release: 1, beat: 0.2, delay: 0.4, reverb: 0.4, arp: 1, arpRate: 0.7, arpOct: 2 }],
  ['ROEHREN', { ...K, material: 0.6, hard: 0.6, pos: 0.3, bright: 0.55, decay: 0.75, release: 0.9, beat: 0.25, delay: 0.1, reverb: 0.6 }],
  ['KIRCHE', { ...K, material: 0.8, hard: 0.75, pos: 0.2, bright: 0.6, decay: 0.85, release: 1, beat: 0.45, delay: 0, reverb: 0.7 }],
  ['SCHALE', { ...K, material: 1, hard: 0.25, pos: 0.4, bright: 0.5, decay: 0.9, release: 1, beat: 0.6, sub: 0.1, delay: 0.2, reverb: 0.6 }],
  ['GLASHARFE', { ...K, material: 0.95, hard: 0.05, pos: 0.6, bright: 0.2, decay: 0.5, release: 0.6, beat: 0.35, sustain: 0.9, attack: 0.45, delay: 0.25, reverb: 0.75 }],
];
const V = { wave: 3, sub: 0, glide: 0, vibrato: 0.3, decay: 0.5, sustain: 0.85, arp: 0, mono: 0, bright: 0.5, morph: 0 };
const VOX_PRESETS = [
  ['CHOR AAH', { ...V, vowel: 0.5, voice: 0.5, chor: 0.65, breath: 0.15, attack: 0.35, release: 0.5, delay: 0.1, reverb: 0.7 }],
  ['CHOR OOH', { ...V, vowel: 0.2, voice: 0.6, chor: 0.7, breath: 0.2, attack: 0.4, release: 0.55, delay: 0.1, reverb: 0.75 }],
  ['MOENCHE', { ...V, vowel: 0.3, voice: 0, chor: 0.55, breath: 0.1, attack: 0.3, release: 0.5, sub: 0.5, vibrato: 0.15, delay: 0, reverb: 0.85 }],
  ['SOPRAN', { ...V, vowel: 0.55, voice: 1, chor: 0.3, breath: 0.1, attack: 0.25, release: 0.4, vibrato: 0.55, bright: 0.6, delay: 0.2, reverb: 0.6 }],
  ['SOLO', { ...V, vowel: 0.5, voice: 0.5, chor: 0, breath: 0.05, attack: 0.08, release: 0.25, mono: 1, glide: 0.35, vibrato: 0.5, bright: 0.7, delay: 0.3, reverb: 0.35 }],
  ['FLUESTERN', { ...V, vowel: 0.6, voice: 0.6, chor: 0.6, breath: 0.95, attack: 0.3, release: 0.5, vibrato: 0, delay: 0.35, reverb: 0.6 }],
  ['MORPH', { ...V, vowel: 0.5, voice: 0.4, chor: 0.6, breath: 0.2, attack: 0.5, release: 0.6, morph: 0.9, vibrato: 0.2, delay: 0.3, reverb: 0.7 }],
  ['VOX ARP', { ...V, vowel: 0.75, voice: 0.7, chor: 0.25, breath: 0.05, attack: 0, decay: 0.3, sustain: 0.3, release: 0.2, vibrato: 0, morph: 0.7, bright: 0.7, arp: 1, arpRate: 0.7, arpOct: 2, delay: 0.4, reverb: 0.35 }],
];
const KI = { wave: 4, kanal: 0, form: 0.33, huelle: 0, sweep: 0.5, lofi: 0, modus: 0, tabelle: 0, sub: 0, glide: 0,
  vibrato: 0, attack: 0, decay: 0.4, sustain: 0.7, release: 0.2, arp: 0, mono: 0, delay: 0.15, reverb: 0.2 };
const KIESEL_PRESETS = [
  ['PULS LEAD', { ...KI, form: 0.33, vibrato: 0.35, release: 0.25, delay: 0.25 }],
  ['BLIP', { ...KI, form: 0.67, huelle: 0.7, delay: 0.3 }],
  ['DUR-ARP', { ...KI, form: 0.33, tabelle: 1 / 7, sustain: 0.8 }],
  ['CHIP-ARP', { ...KI, form: 0.33, huelle: 1 / 6 * 0.9 + 0.05, modus: 1, arpRate: 0.85 }],
  ['WAVE BASS', { ...KI, kanal: 0.5, form: 9 / 15, mono: 1, glide: 0.2, sustain: 0.85, release: 0.1, reverb: 0.05, delay: 0 }],
  ['ORGEL', { ...KI, kanal: 0.5, form: 7 / 15, attack: 0.15, sustain: 1, release: 0.35, sub: 0.3, reverb: 0.35 }],
  ['LASER', { ...KI, form: 0.67, huelle: 0.55, sweep: 0.15, delay: 0.35 }],
  ['LO-FI FLAECHE', { ...KI, form: 1, attack: 0.45, sustain: 0.75, release: 0.6, lofi: 0.5, sub: 0.4, reverb: 0.6 }],
];
// Index = bank; Bank 0 (SAW·CHIP) steht in app.js
export const BANKS = [null, KRISTALL_PRESETS, VOX_PRESETS, KIESEL_PRESETS];
