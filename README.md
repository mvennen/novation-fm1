# FM-1 + SAW·CHIP am Novation SL MkIII

Diese Seite lässt die **originale Klang-Engine des M-VAVE FM-1** im Browser laufen
(offizielle Open-Source-Firmware *FM1 Open V14*, nach WebAssembly kompiliert) und ergänzt
**SAW·CHIP**, einen eigenen Synth mit 7-fach-Supersaw, NES-artigem 8-Bit-Puls, Bitcrusher,
Arpeggiator und Akkord-Pads. Dazu kommen in SAW·CHIP drei weitere eigene Engines: **KRISTALL** (Modal-Synthese:
Marimba, Glocken, Klangschalen, Glasharfe), **VOX** (Formant-Chor, der Vokale singt) und **KIESEL**
(mehrstimmiger 8-Bit-Handheld-Chip, derselbe Klangkern wie das KIESEL-Plugin für GarageBand). Alles wird vom SL MkIII im InControl-Modus gesteuert.
Es braucht nur Chrome, sonst keine Software.

## Benutzen
1. `index.html` in Chrome öffnen (GitHub Pages oder `python3 -m http.server` im Ordner).
2. Die Seite startet von selbst und verbindet das SL MkIII (beim ersten Mal fragt Chrome nach MIDI-Zugriff). Chrome gibt den Ton erst nach einer ersten Eingabe frei: einmal eine Taste am Laptop drücken. Am SL MkIII die Taste **InControl** einschalten. Danach geht alles am Keyboard; das mittlere Display zeigt Spur, Seite und Projekt.
3. Einen Schnellstart wählen: *8-Bit-Demo*, *Supersaw spielen* oder *8-Bit-Arp + FM-1-Groove*.

Die Seite zeigt ein virtuelles SL MkIII, das live spiegelt, was auf Displays und LEDs steht.
Man kann es auch mit der Maus bedienen. Die Projekte des FM-1 (16 Speicherplätze, Samples,
DX7-Bibliothek) werden im Browser gespeichert (IndexedDB).

## Firmwares
Wählbar über das Menü auf der Seite oder am Keyboard im **Klang-Menü** (siehe unten):
- **FM1 OPEN**: die Original-Firmware V14, voll gemappt (Displays zeigen alle Parameter, Song-Speicher, Demos).
- **FELUCCA**: 9 Engines, z. B. Analog, 4-OP-FM, LOFI-Chiptune und Granular.
- **MELODEE**: Prophet-5, Casio CZ-1, DX7 und SID-Chip (C64).
- **X0X**: zwei TB-303, TR-909, TR-808 und Breakbeats.
- **JANGADA**: 13 Engines mit 4 Spuren, u. a. SUPER SAW (Analog) und LOFI (8-Bit), voll gemappt mit Parameternamen auf den SL-Displays.
- **LCD-4**: NES-/Gameboy-Leads, Juno, 303 und Drums, mit Game-&-Watch-Bildschirm.

**Jangada am SL:** Soft-Reihe 1 wählt die Seite (OSZ/FILTER, ENGINE 2, HÜLLE, LFO, ARP, SKALA, FX, MOD), die 8 Knobs regeln deren Parameter.
Soft-Reihe 2: ENG−, ENG+, PRESET−, PRESET+, OCT−, OCT+, PLAY, PANIC. Pads = 16 Presets der Engine (Pads ▲▼ blättern).
Fader 1–4 = Spur-Lautstärke, 5–7 = Delay-Mix, Delay-Feedback, Reverb, 8 = Master. Fader-Buttons 1–4 = Spuren stumm (Shift: Solo). Screen ▲▼ blättert die Seiten.

Bei den Community-Firmwares steuert das SL MkIII das FM-1-Panel: Knobs, Buttons, Pads als Tasten bzw. Schritte, Tastatur per MIDI; Spurwahl, Fader und Fader-Buttons wie in der Grundbedienung oben.
Die SL-Displays zeigen bei allen Firmwares, was die Knobs 1–4 gerade regeln (Name, Wert, Balken), und im Mitteldisplay Engine und Seite.
Dafür sind die Community-Firmwares mit einem kleinen Zusatz-Export neu gebaut (siehe `firmwares/sl-patch/`).
Felucca speichert seine Projekte im Browser.
Knobs 5–8 regeln bei den Community-Firmwares die nächste Seite derselben Familie (z. B. ENV DEST neben ENV), so hat man 8 Parameter auf einmal.
Anschlagdynamik wirkt bei allen Engines (bei Melodees Prophet-5 kaum, wie beim Original ohne Anschlag). X0X und LCD-4 spielen über die ganze Tastatur mit Anschlag: die Noten gehen an die gewählte Spur (Drums nach General MIDI, C1 = Bassdrum).

## Grundbedienung: bei jeder Firmware gleich
Egal welche Firmware läuft, die Basis geht immer über dieselben Tasten (im FM-1-Modus):

| SL MkIII | Funktion |
|---|---|
| Track ◀ ▶ | Spur wählen, die Tastatur spielt die gewählte Spur |
| Fader 1–n | Lautstärke der Spuren (FM1 OPEN 8, X0X 5, sonst 4); hat die Firmware weniger als 8 Spuren, ist Fader 8 der Master (Jangada: 5–7 Delay/Reverb) |
| Buttons unter Fadern | Mute der Spur, mit Shift: Solo. LEDs: gewählte Spur hell, stumm rot, solo gelb |
| Pads ▼ (Bank B), untere Reihe | Spur direkt wählen (nicht bei Jangada, dort sind die Pads Presets) |
| Screen ▲▼ | Seite blättern (FM1 OPEN: Zusatz-Parameter) |
| ◀◀ ▶▶ | Preset/Sound bzw. Projekt zurück/vor |
| Knobs 5–8 ohne Zusatz-Parameter | Spur · Seite · Preset · Master |
| Shift + Knob 8 | Master |
| Klang-Menü, Fader-Buttons | Spur wählen |

Intern wählt FM1 OPEN die Spur mit SELECT, die Felucca-Familie (Felucca, Melodee, X0X, LCD-4) mit ALGORITHM,
Jangada über seine Parameter-API; das übersetzt `app.js`. Mixer und direkte Spurwahl kommen bei den Community-Firmwares
über einen kleinen Zusatz-Export (`sl_mix_*`, `sl_track_set`, siehe `firmwares/sl-patch/`). Felucca, Melodee, X0X und LCD-4
haben selbst kein dauerhaftes Solo; Solo schaltet dort die anderen Spuren stumm. Mute wirkt wie das Mute der Firmware
(bei Felucca und X0X auf neue Noten bzw. den Sequencer).

## Klang-Menü: Firmware und Engine wechseln
**Scene ▲** drücken (wenn die Regler schon das FM-1 steuern; sonst zweimal) oder **Shift + Scene ▲**. Die acht Displays
wechseln dann ins Box-Layout mit drei farbigen Kästen:
- **Obere/mittlere Kästen = Soft-Reihe 1:** FM1 OPEN · FELUCCA · MELODEE · JANGADA · LCD-4 · X0X · SAW-CHIP · FERTIG. Gefüllt = aktiv.
- **Untere Kästen = Soft-Reihe 2:** die Engine der gewählten Spur. FM1 OPEN: DX7, 303, 808, PSG, PLUCK, SAMPLER.
  JANGADA: 13 Engines (Screen ▲▼ blättert zur zweiten Reihe). SAW-CHIP: SUPERSAW, 8-BIT, KRISTALL, VOX (das Menü bleibt nach der Wahl von SAW-CHIP offen). Felucca, Melodee, X0X und LCD-4 wählen ihre Engine in der Firmware selbst, das Menü zeigt sie nur an.
- **Pads:** alle Engines auf einmal, in denselben Farben. **Buttons unter den Fadern** oder **Track ◀ ▶:** Spur wählen.
- **Scene ▲** schließt das Menü, **Scene ▼** springt zu SAW·CHIP. Tastatur, Knobs und Fader spielen beim Wählen weiter.

Das Mitteldisplay zeigt im normalen Betrieb links Firmware und Spur/Engine, rechts Seite und Tempo.

## Was die SL-Displays können
Über InControl (SysEx, Novation SL MkIII Programmer's Guide) lassen sich nur **Text, Farben und Werte** setzen, keine Bilder oder Pixel:
- Knob-Layout: je Display 4 Textzeilen à 9 Zeichen, Knob-Symbol mit Wert 0–127, drei RGB-Farbbalken, „ausgewählt“-Rahmen.
- Box-Layout: je Display 3 Kästen mit je 2 Zeilen à 9 Zeichen, eigene RGB-Farbe, gefüllt oder nur umrandet (genutzt fürs Klang-Menü).
- Mitteldisplay: 4 Zeilen à 9 Zeichen, drei Farbbalken, dazu kurze Einblendungen mit 2 × 18 Zeichen.
- Dazu alle Tasten-, Pad- und Fader-LEDs in RGB (fest, blinkend, pulsierend) und die LEDs über den Klaviertasten.
Die Grafik der Firmwares (240 × 240 Pixel) erscheint deshalb nur im Browser.

## Belegung
| SL MkIII | FM-1-Modus (Scene ▲) | SAW·CHIP-Modus (Scene ▼) |
|---|---|---|
| Knobs 1–4 | K1–K4 des FM-1 (Funktion steht im Display) | Detune/Duty, Mix/Crush, Cutoff, Reso (KRISTALL und VOX: siehe unten) |
| Knobs 5–8 | Zusatz-Parameter der aktuellen FM-1-Seite (z. B. ALGORITHM, FEEDBACK, VOICE MODE, LFO WAVE), sonst SELECT, ALGORITHM, PRESETS, MASTER; Shift + Knob 8 = Master | Attack, Release, Filter-Env, Arp-Rate |
| Fader 1–8 | Lautstärke der Spuren (siehe Grundbedienung) | Volume, Sub, Decay, Sustain, Glide, Vibrato, Delay, Reverb |
| Buttons unter Fadern | Mute (Shift: Solo) der Spuren | Mute (Shift: Solo) der FM-1-Spuren |
| Soft-Reihe 1 | HOME FX SEL ENV LFO EDIT GLO SAVE | 8 Presets |
| Soft-Reihe 2 | ARP SEQ OCT− OCT+ MONO POLY PITCH GLOBAL | Engine (Supersaw → 8-Bit → KRISTALL → VOX), Mono, Arp, Arp-Oktaven, Arp-Modus, Tonart −/+, Dur/Moll |
| Pads | Bank A: 16 Schritte/Noten · Bank B: OP1–6, Tap, Panic, Spur 1–8 | Akkorde der Tonart (oben Dreiklänge, unten Vierklänge mit Bass) |
| Track ◀ ▶ | Spur wählen | Tonart |
| Screen ▲▼ | Seite blättern (FM1 OPEN: weitere Zusatz-Parameter, sonst ALGORITHM) | – |
| Scene ▲ / ▼ | Scene ▲ nochmal (oder Shift + Scene ▲) = Klang-Menü | Scene ▲ = zurück zum FM-1 |
| ◀◀ ▶▶ | Preset/Projekt zurück/vor; mit Shift: 16 Demo-Songs laden | dito |
| Play / Stop / Record / Loop | Sequencer, REC, Tap-Tempo | |
| Shift + Record | WAV-Aufnahme starten/stoppen (Datei wird heruntergeladen und unter „Aufnahmen“ gelistet) | dito |
| Shift + Loop | MIDI-Clock an alle anderen MIDI-Ausgänge (z. B. DIN-Out des SL) an/aus | dito |
| Shift halten | Hilfe: die Displays zeigen, was Shift + Taste macht | dito |
| Grid | Pad-Bank wechseln; bei Jangada: Pads = 16 Steps (Pad schaltet den Step mit der zuletzt gespielten Note) | |
| Options | Layer: Tastatur spielt beide Engines | |
| Clear | Panic | |
| Duplicate | Song-Speicher: Pad = Song laden, Shift + Pad = Song speichern (16 Plätze, bei jeder Firmware das ganze Projekt + SAW·CHIP-Sound + Tonart; ein Song lädt seine Firmware mit) | |

**Knob-Empfindlichkeit:** Im Menü „Knobs“ (neben Firmware) einstellbar: Sehr fein, Fein (Standard), Mittel oder Direkt (wie früher, jeder Tick ein Schritt). Die Beschleunigung des SL beim schnellen Drehen wird gedämpft.

Die Tastatur spielt die ausgewählte FM-1-Spur (Kanal wird automatisch umgesetzt) oder SAW·CHIP.
Arpeggiator und Delay von SAW·CHIP laufen im Tempo des FM-1.

## KRISTALL und VOX: die zwei weiteren Engines in SAW·CHIP
Beide wählt man mit dem ersten Button der Soft-Reihe 2 (ENGINE) oder im Klang-Menü unter SAW-CHIP. Die Bedienung
bleibt wie bei Supersaw und 8-Bit: Soft-Reihe 1 = 8 Presets der Engine, Pads = Akkorde, Fader an denselben Plätzen,
Knob 8 = Arp-Rate. Arpeggiator, Mono/Glide, Delay und Reverb gelten für alle vier.

**KRISTALL** (`kristall-engine.js`) ist Modal-Synthese: jede Stimme besteht aus 22 Resonatoren, die ein Schlägel
anschlägt oder ein Bogen anstreicht. Es gibt keine Samples, das Material wird stufenlos überblendet.
- Knobs: MATERIAL (Holz → Saite → Metall → Röhre → Glocke → Schale), HAERTE des Schlägels, POSITION des Anschlags,
  HELL, BOGEN ATT, DAEMPFER (wie schnell der Ton nach dem Loslassen stoppt, ganz auf = klingt aus), SCHWEBUNG, ARP RATE.
- Fader: VOLUME, KOERPER (Unteroktave), NACHKLANG, BOGEN (streicht, solange die Taste gehalten wird), GLIDE, TREMOLO, DELAY, REVERB.
- Presets: MARIMBA, KALIMBA, VIBRAFON, SPIELUHR, ROEHREN, KIRCHE, SCHALE, GLASHARFE. Anschlagstärke macht den Schlägel härter.

**VOX** (`vox-engine.js`) ist ein Chor aus Formanten (Modified-FM-Synthese): bis zu drei leicht verstimmte Sänger je Ton,
jeder mit eigenem Vibrato.
- Knobs: VOKAL (U–O–A–E–I), STIMME (Bass → Tenor → Sopran), CHOR (Breite des Ensembles, 0 = Solostimme),
  HAUCH (bis zum Flüstern), ATTACK, RELEASE, MORPH (der Vokal wandert im Takt), ARP RATE.
- Fader: VOLUME, BASS (Sänger eine Oktave tiefer), DECAY, SUSTAIN, GLIDE, VIBRATO, DELAY, REVERB.
- Das Modulationsrad öffnet den Vokal in Richtung I, Aftertouch gibt Vibrato und Glanz.
- Presets: CHOR AAH, CHOR OOH, MOENCHE, SOPRAN, SOLO, FLUESTERN, MORPH, VOX ARP.

## KIESEL: der 8-Bit-Handheld-Chip in SAW·CHIP
Wählbar wie KRISTALL und VOX (ENGINE-Button oder Klang-Menü unter SAW-CHIP). Der Klang kommt aus dem KIESEL-Klangkern
in C, als `kiesel.wasm` gebaut (Quelle: privates Repo `mvennen/kiesel`, Ordner `web/`, `WASI_SDK=… ./web/build.sh`).
`kiesel-engine.js` rechnet die SAW·CHIP-Regler auf die Chip-Parameter um.
- Knobs: KANAL (Puls, Wave, Rauschen), FORM (Tastgrad 12,5–75 %, eine von 16 Wellenformen oder 15/7-Bit-Rauschen),
  HUELLE (ganz links ADSR mit den Fadern, sonst Chip-Hüllkurve von langsam bis kurz), SWEEP (Mitte aus, links abwärts,
  rechts aufwärts), LO-FI, MODUS (Poly, Echt mit den Kanalgrenzen der Hardware, Chip-Arp), TABELLE (Frame-Tabellen:
  DUR, MOLL, OKTAVE, AKZENT, TRILLER, DUTY, ECHO), ARP RATE (auch das Tempo des Chip-Arp).
- Fader: VOLUME, UNISONO (zweiter verstimmter Kanal, Stereo), DECAY, SUSTAIN, GLIDE, VIBRATO, DELAY, REVERB.
- Presets: PULS LEAD, BLIP, DUR-ARP, CHIP-ARP, WAVE BASS, ORGEL, LASER, LO-FI FLAECHE.

## Diatonischer Modus (alle SAW·CHIP-Engines)
Taste „Diatonisch“ unter den Presets, am SL MkIII Shift + SCALE. Er nutzt die eingestellte Tonart (Grundton und Dur/Moll).
- **Einrasten:** Töne außerhalb der Tonart werden auf den nächsten Ton der Tonart gezogen (bei Gleichstand nach unten).
- **Weiße Tasten:** die weißen Tasten spielen der Reihe nach die Stufen der Tonart, C4 ist der Grundton; schwarze Tasten
  spielen wie die weiße links daneben. So spielt man jede Tonart, als wäre sie C-Dur.
Gilt für Tastatur und Computertastatur, auch mit Arpeggiator; die Akkord-Pads bleiben wie sie sind.

## Bauen
`fm1.wasm` ist fertig gebaut eingecheckt. Neu bauen (Linux/macOS, WASI SDK 27):
```
WASI_SDK=/pfad/zu/wasi-sdk-27.0 ./build.sh
```

**Version erhöhen:** Nach jeder Änderung an JS- oder wasm-Dateien in `index.html` die Version in `app.js?v=…` erhöhen.
Die Seite hängt sie an alle nachgeladenen Dateien (Module, Worklets, Firmwares), so mischt Chrome nach einem Update keine
alten Dateien aus dem Cache mit neuen. Die geladene Version steht unten auf der Seite. Findet die Seite eine Community-Firmware
ohne die SL-Exporte (Spurwahl, Mixer), meldet sie „veraltete Firmware-Datei“ (Abhilfe: Cmd+Shift+R).

## Lizenz
Die FM-1-Teile (`vendor/fm1_open/`, `fm1-worklet.js`, `src/sl_bridge.c`, `fm1.wasm`) stehen unter
GPLv3 mit der FM1-SDK-Linking-Ausnahme von M-VAVE (`vendor/fm1_open/LICENSE.md`, `COPYING-GPL-3.txt`);
Drittkomponenten (MSFA/Dexed, Open303, DaisySP, emu2149 …) siehe `vendor/fm1_open/THIRD_PARTY.md`.
Quelle: https://github.com/m-vave/fm1_open, Commit 4c7496daac04a95ff10d1afdcc8f9ead2dbabc41.
Der proprietäre Binär-SDK-Teil von M-VAVE ist nicht enthalten und wird für die Browser-Version nicht gebraucht.
