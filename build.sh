#!/usr/bin/env bash
# Baut fm1/fm1.wasm aus den mitgelieferten FM1-Open-Quellen (M-VAVE, V14,
# Commit 4c7496daac04a95ff10d1afdcc8f9ead2dbabc41) plus src/sl_bridge.c.
# Braucht WASI SDK 27: https://github.com/WebAssembly/wasi-sdk/releases/tag/wasi-sdk-27
# Aufruf: WASI_SDK=/pfad/zu/wasi-sdk-27.0 ./fm1/build.sh
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
v="$here/vendor/fm1_open"
: "${WASI_SDK:?WASI_SDK auf das entpackte wasi-sdk-27 setzen}"
mapfile -t files < <(cd "$v" && find app web third_party/synth -type f -name '*.c' ! -path 'app/board/*' | sort)
cd "$v"
"$WASI_SDK/bin/clang" --sysroot="$WASI_SDK/share/wasi-sysroot" --target=wasm32-wasip1 \
  -std=c11 -O2 -fwrapv -fno-fast-math -ffp-contract=off -DFM1_HOST_TEST -DFM1_OPEN_WEB \
  -Wall -Wextra -Werror -Wno-unused-function -Wno-array-parameter -mexec-model=reactor \
  -Iweb/engine -Iweb/synth -Ithird_party/synth -Isdk/include -Iapp/synth -Iapp \
  "${files[@]}" "$here/src/sl_bridge.c" \
  -Wl,--strip-all -Wl,-z,stack-size=131072 -Wl,--initial-memory=4194304 -Wl,--max-memory=33554432 \
  -o "$here/fm1.wasm"
echo "OK: $here/fm1.wasm"
