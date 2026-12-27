#!/bin/bash
# Alle Tests, sechs gleichzeitig, etwa eine halbe Minute. In Git Bash: bash build/test-all.sh
cd "$(dirname "$0")/.." || exit 1
export LOGS=$(mktemp -d)
one() { local log="$LOGS/$(echo "$*" | tr -c 'a-z0-9\n' _).log"; node build/"$@" > "$log" 2>&1 && echo "[ok] $*" || { echo "[FEHLER] $* $(grep -a Error "$log" | tail -1 | cut -c1-300) -> $log"; false; }; }
export -f one
printf '%s\n' "test-chaos.mjs "{elaria,firststar,tides,warden,human,above,shard{0..7}}" 1" "test-above.mjs "{"human 1","above 1","globe 2"} test.mjs test-king.mjs "test-king.mjs ersatz" test-story.mjs test-princess.mjs test-camera.mjs test-debug.mjs test-early.mjs test-orvan.mjs "test-multi.mjs 1" "test-realm.mjs palast" | xargs -P 6 -I{} bash -c 'one {}' && echo "Alles bestanden" || { echo "Es gibt Fehler"; exit 1; }
