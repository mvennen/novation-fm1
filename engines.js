// Die Engines des eigenen Synths (SAW·CHIP-Modus): Namen, Farben, Regler-Belegung und Presets.
// S.saw.wave ist der Index in ENGINES. Supersaw und 8-Bit teilen sich eine Preset-Bank (in app.js),
// KRISTALL und VOX bringen je acht eigene Presets mit. Klangerzeugung: supersaw-worklet.js,
// kristall-engine.js und vox-engine.js.
const pick = names => v => names[Math.min(names.length - 1, Math.round(v * (names.length - 1)))];
const MATERIAL = ['HOLZ', 'SAITE', 'METALL', 'ROEHRE', 'GLOCKE', 'SCHALE'];
const VOWEL = ['U', 'U-O', 'O', 'O-A', 'A', 'A-E', 'E', 'E-I', 'I'];
const VOICE = ['BASS', 'BARITON', 'TENOR', 'ALT', 'SOPRAN'];

// Fader liegen bei allen Engines gleich; nur die Namen sagen, was der Regler dort bewirkt
const KRISTALL_FADERS = [['volume', 'VOLUME'], ['sub', 'KOERPER'], ['decay', 'NACHKLANG'], ['sustain', 'BOGEN'],
  ['glide', 'GLIDE'], ['vibrato', 'TREMOLO'], ['delay', 'DELAY'], ['reverb', 'REVERB']];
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
];

// Zusätzliche Parameter der neuen Engines (kommen zu den SAW·CHIP-Parametern dazu)
export const ENGINE_DEFAULT = {
  material: 0.4, hard: 0.5, pos: 0.3, bright: 0.5, beat: 0.2,
  vowel: 0.5, voice: 0.5, chor: 0.5, breath: 0.1, morph: 0,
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
// Index = bank; Bank 0 (SAW·CHIP) steht in app.js
export const BANKS = [null, KRISTALL_PRESETS, VOX_PRESETS];
