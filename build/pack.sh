#!/bin/bash
# Baut TheVoyager-<Version>.mcaddon, vergleicht den Inhalt und löscht erst danach ältere Fassungen. In Git Bash: bash build/pack.sh
set -e; cd "$(dirname "$0")/.."
node build/packs.js; v=$(node -p "JSON.parse(fs.readFileSync('VoyagerBP/manifest.json')).header.version.join('.')"); new=TheVoyager-$v.mcaddon
tar=/c/Windows/System32/tar.exe; check=$(mktemp -d); trap 'rm -rf "$check" t.zip' EXIT # das tar von Git Bash kann kein zip
"$tar" -a -cf t.zip VoyagerBP VoyagerRP; "$tar" -xf t.zip -C "$(cygpath -w "$check")"
diff -r VoyagerBP "$check/VoyagerBP"; diff -r VoyagerRP "$check/VoyagerRP"
mv t.zip "$new"; for f in TheVoyager-*.mcaddon; do [ "$f" = "$new" ] || rm "$f"; done; echo "Fertig: $new"
