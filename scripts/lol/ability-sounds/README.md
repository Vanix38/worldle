# Sons de compétence LoL (mode « Son de compétence »)

Source : les fichiers du jeu installé (`Game/DATA/FINAL/Champions/<Champion>.wad.client`), banques Wwise
SFX du skin de base uniquement (pas de VO, donc pas de réplique qui donne le nom).

1. Sur le PC (Python sans pip, `zstd` en CLI) :
   - `extract_all.py <Champions> out` : skin0.bin + banques SFX de base (`wad_extract.py`, xxh64 maison).
   - `bnk_events.py out wems` : événements `Play_sfx_*` → arbre de sons (wem), sans attaques/danses/rappel…
   - `select.py wems spells.json sel` : par touche, l'événement de lancement (+ un impact) ; ids des sorts
     Data Dragon (`spells.json`) + quelques exceptions (`OVERRIDES`). → `sel/selection.json` + .wem.
2. Dans le cloud : `build_sounds.py sel <vgmstream-cli> .` décode (vgmstream), mixe lancement + impact
   (+0,45 s), coupe à 4 s, normalise, mp3 mono 64 kb/s → `public/universes/league-of-legends/ability-sounds/`
   et `data/ability-sounds/league-of-legends.json`. Les sons de moins de 0,5 s ont été retirés à la main.
