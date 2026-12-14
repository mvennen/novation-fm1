# Community-Firmwares für das FM-1 (Browser-Builds)

Diese `.wasm`-Dateien sind Browser-Emulator-Builds der jeweiligen Projekte und laufen in `../alt-worklet.js` (Jangada in
`../jangada-worklet.js`). Felucca, Melodee, X0X und LCD-4 sind selbst gebaut, aus denselben Quell-Commits wie die
`gh-pages`-Builds, mit einer kleinen Ergänzung: dem Export `sl_labels()`, der Reglernamen, Werte und Seite für die SL-Displays
liefert. Alle vier melden außerdem die gewählte Spur (`sl_track()`), damit die SL-Tastatur sie spielt, und haben dieselbe Mixer-Schnittstelle für die Grundbedienung am SL (`sl_ntracks`, `sl_track_set`, `sl_mix_get`, `sl_mix_level`, `sl_mix_mute`, `sl_mix_solo`; Felucca/Melodee in `sl-patch/sl_mix_fel.h`). Felucca, Melodee und LCD-4 melden und setzen außerdem die Engine bzw. den Sound der gewählten Spur fürs Klang-Menü (`sl_eng_n`, `sl_eng_name`, `sl_eng_cur`, `sl_eng_set`; Felucca/Melodee in `sl-patch/sl_eng_fel.h`). LCD-4 zusätzlich mit stufenlosem Anschlag statt nur Akzent (`sl-patch/lcd4-velocity.patch`). Patch und Build-Skript liegen in `sl-patch/` (Emscripten 7.0.5). Alle stehen unter **GPL-3.0**, siehe `../COPYING-GPL-3.txt`.
Der vollständige Quellcode liegt in den verlinkten Repositories. Die Engines bringen eigene Lizenzen mit (MIT, MPL-2.0 u. a.),
siehe die LICENSE-/CREDITS-Dateien dort.

| Datei | Projekt | Quelle (Commit) | ursprünglicher Build (gh-pages-Commit) |
|---|---|---|---|
| felucca.wasm | Felucca von Leo Kuroshita / Hügelton Instruments | https://github.com/hugelton/Felucca (f5b8b5d8) | 062b02fb, `webapp/try/felucca.wasm` |
| melodee.wasm | Melodee von keremimo (Felucca-Fork: Prophet-5, CZ-1, FM6, SID) | https://github.com/keremimo/melodee (73b54d49) | fe6c1d9c, `emu/melodee.wasm` |
| x0x.wasm | X0X von Charles Vestal (Felucca-Fork: 2× TB-303, TR-909, TR-808) | https://github.com/charlesvestal/fm1-x0x (7badd547) | 2d67e4a2, `emu/x0x.wasm` |
| jangada.wasm | Jangada (Felucca-Fork, 13 Engines inkl. Supersaw) | https://github.com/zednaked/jangada (b546675f) | selbst gebaut: Studio-DSP (`tools/build_studio.py`) mit clang-18 für wasm32, läuft in `../jangada-worklet.js` |
| lcd4.wasm | LCD-4 (Felucca-Fork: NES/Gameboy, Juno, 303) | https://github.com/devrvega/LCD-4 (0a3a790e) | selbst gebaut: `web/emu/build.sh` mit Emscripten |

Weitere Firmwares der Felucca-Familie mit gleicher Browser-Schnittstelle (`web_render`, `web_buttons`, `web_keys`,
`web_enc`, `web_master`, `web_midi`, Bildschirm-Puffer) lassen sich so ergänzen: `.wasm` hierher legen und in
`FIRMWARES` in `../app.js` eintragen. Eine Übersicht aller FM-1-Firmwares gibt es unter https://github.com/aroum/fm1-custom-fw.
