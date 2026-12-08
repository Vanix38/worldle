#!/usr/bin/env bash
# Télécharge les JSON fr_fr des sets Legends of Runeterra (miroir GitHub, joignable depuis le cloud).
set -euo pipefail
OUT=${1:-/tmp/lor-fr}
mkdir -p "$OUT"
TMP=$(mktemp -d)
for s in Set1 Set2 Set3 Set4 Set5 Set6 Set6CDE Set7 Set7B Set8 Set9; do
  git clone -q --filter=blob:none --no-checkout --depth 1 "https://github.com/noxelisdev/LoR_DDragon_$s" "$TMP/$s"
  f=$(git -C "$TMP/$s" ls-tree -r --name-only HEAD | grep -i 'fr_fr.*\.json$' | head -1)
  git -C "$TMP/$s" show "HEAD:$f" > "$OUT/$s-fr_fr.json"
done
# Chemin des champions (TPOC) : cartes supplémentaires (Mel, Ambessa, Nunu…)
git clone -q --filter=blob:none --no-checkout --depth 1 "https://github.com/noxelisdev/LoR_DDragon_TPOC" "$TMP/TPOC"
git -C "$TMP/TPOC" show "HEAD:data/tpoc-fr_fr.json" > "$OUT/TPOC-fr_fr.json"
rm -rf "$TMP"
echo "JSON fr_fr dans $OUT"
