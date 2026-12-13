#!/bin/sh
# SPDX-License-Identifier: GPL-3.0-only
# Baut Felucca, Melodee, X0X und LCD-4 mit dem Zusatz-Export sl_labels() (Reglernamen, Werte, Seite fürs SL MkIII).
# Erwartet die Quellen (mit Submodulen, Commits siehe ../README.md) als ./felucca ./melodee ./x0x ./lcd4 neben diesen
# Dateien, Emscripten (emcc) und Python mit Pillow + fontTools. Ergebnis: ./<name>.wasm
set -e
cd "$(dirname "$0")"
python3 patch.py felucca/firmware/src/ui_draw.c label val unit
python3 patch.py melodee/firmware/src/ui_draw.c label0 val0 unit0
(cd lcd4 && git apply ../lcd4-velocity.patch)
(cd ../jangada 2>/dev/null && git apply ../sl-patch/jangada-steps.patch) || true
gen() { (cd "$1" && python3 -c 'import sys; sys.path.insert(0, "tools"); sys.argv = ["build.py"]; import build; build.generate()' >/dev/null); }
gen felucca; gen melodee; (cd melodee && python3 tools/gen_909_tables.py build/gen/x0x_drum_tables.h >/dev/null)
V=$(sed -n 's/^#define FELUCCA_VERSION "\([^"]*\)".*/\1/p' felucca/firmware/src/felucca.c | head -n 1)
(cd felucca && emcc -O2 -ffp-contract=off -std=gnu99 -w -include ../sl_cap.h "-DFELUCCA_VERSION=\"$V\"" -Ibuild/gen -Ifirmware/src \
  -Ifirmware/hal -Ifirmware/bsp/chip -Ifirmware/bsp/boards/fm1 --no-entry -sSTANDALONE_WASM -sSTACK_SIZE=1048576 \
  -sINITIAL_MEMORY=33554432 -sFILESYSTEM=0 -o ../felucca.wasm ../felucca_sl.c)
(cd melodee && emcc -O2 -ffp-contract=off -std=gnu99 -w -include ../sl_cap.h -Ibuild/gen -Ifirmware/src -Itests --no-entry \
  -sSTANDALONE_WASM -sSTACK_SIZE=1048576 -sINITIAL_MEMORY=67108864 -sALLOW_MEMORY_GROWTH=1 -sFILESYSTEM=0 -o ../melodee.wasm ../melodee_sl.c)
(cd x0x && mkdir -p build/gen && python3 tools/gen_font.py build/gen/felucca_font.h >/dev/null && \
  python3 tools/gen_drum_samples.py build/gen/x0x_drum_samples.h >/dev/null && \
  python3 tools/gen_words.py firmware/words.tsv web/words build/gen/ann_words.h >/dev/null && sh tools/gen_builtin_break.sh build/gen >/dev/null && \
  emcc -O2 -ffp-contract=off -std=gnu99 -w -DX0X_HOST -DX0X_WEB '-DX0X_VERSION="DEV"' -Ifirmware/src -Ifirmware/src/dsp -Ibuild/gen \
  --no-entry -sSTANDALONE_WASM -sSTACK_SIZE=1048576 -sINITIAL_MEMORY=33554432 -sFILESYSTEM=0 -o ../x0x.wasm -include ../sl_cap.h ../x0x_sl.c \
  firmware/src/dsp/drum909.c firmware/src/dsp/drum808.c firmware/src/dsp/bass303.c firmware/src/dsp/breaks.c firmware/src/dsp/fxbus.c \
  firmware/src/dsp/master.c firmware/src/seq/sequencer.c firmware/src/seq/tb3po.c firmware/src/seq/pattern.c firmware/src/seq/motion.c \
  firmware/src/app/engine.c)
(cd lcd4 && mkdir -p build/gen && python3 tools/gen_font.py build/gen/felucca_font.h >/dev/null && \
  emcc -O2 -ffp-contract=off -std=gnu99 -w -DEN_HOST -DEN_WEB '-DEN_VERSION="DEV"' -Ifirmware/src -Ifirmware/src/dsp -Ibuild/gen \
  --no-entry -sSTANDALONE_WASM -sSTACK_SIZE=1048576 -sINITIAL_MEMORY=33554432 -sFILESYSTEM=0 -o ../lcd4.wasm -include ../sl_cap.h ../lcd4_sl.c \
  firmware/src/dsp/lcd4.c)
echo OK
