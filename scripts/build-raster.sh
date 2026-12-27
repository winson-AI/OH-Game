#!/usr/bin/env bash
# Optional regeneration. Ordinary npm builds use the checked-in module.
set -eu
cd "$(dirname "$0")/.."
"${CLANG:-clang}" --target=wasm32 -std=c11 -O3 -ffast-math -mbulk-memory -nostdlib \
  -Wl,--no-entry,--strip-all,--export=init,--export=begin,--export=instances,--export=skin,--export=__heap_base \
  -o src/game/three/arena.wasm scripts/arena-raster.c
chmod 644 src/game/three/arena.wasm
