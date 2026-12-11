/**
 * Habillage visuel par univers (direction « Tableau de score néon »).
 * Les couleurs de feedback (vert / orange / rouge + symboles) ne changent jamais :
 * seul l'habillage (forme des cases, barre de recherche, avatars, modales) varie.
 */
export type UniverseSkin = "neon" | "op" | "cp" | "xm" | "nr" | "hx" | "mc" | "mr" | "db" | "iv" | "lol" | "ds" | "mha" | "aot" | "co" | "er" | "bc" | "ow" | "ap" | "csm" | "va" | "ar" | "tb" | "bl" | "jjk" | "ed" | "dso" | "dks" | "sk" | "d2" | "d3" | "bb" | "fs" | "dgb" | "frn" | "st" | "hq" | "sl" | "gi" | "dn" | "hd" | "twd" | "pk" | "pkd" | "sw" | "sy" | "xf" | "ff" | "rs" | "as" | "sv" | "mi" | "vs" | "hpt" | "tpn" | "rz" | "bex" | "sxf" | "onk" | "drs" | "trv";

const SKIN_BY_UNIVERSE: Record<string, UniverseSkin> = {
  "oshi-no-ko": "onk",
  "one-piece-manga": "op",
  "one-piece-anime": "op",
  cyberpunk: "cp",
  "cyberpunk-2077": "cp",
  "cyberpunk-edgerunners": "ed",
  xmen: "xm",
  naruto: "nr",
  hunterxhunter: "hx",
  "marvel-cineverse": "mc",
  mcu: "mc",
  ssu: "sy",
  "x-men-fox": "xf",
  "quatre-fantastiques-fox": "ff",
  "spider-man-raimi": "rs",
  "amazing-spider-man": "as",
  "spider-verse": "sv",
  "marvel-independants": "mi",
  "marvel-rivals": "mr",
  "dead-by-daylight": "db",
  invincible: "iv",
  "league-of-legends": "lol",
  "attack-on-titan": "aot",
  "my-hero-academia": "mha",
  "demon-slayer": "ds",
  "clair-obscur": "co",
  "elden-ring": "er",
  "dark-souls": "dks",
  "dark-souls-2": "d2",
  bloodborne: "bb",
  "black-clover": "bc",
  overwatch: "ow",
  "apex-legends": "ap",
  "chainsaw-man": "csm",
  valorant: "va",
  arcane: "ar",
  "the-boys": "tb",
  "stranger-things": "st",
  "harry-potter": "hpt",
  bleach: "bl",
  "jujutsu-kaisen": "jjk",
  "demons-souls": "dso",
  sekiro: "sk",
  "dark-souls-3": "d3",
  "from-software": "fs",
  "dragon-ball": "dgb",
  frieren: "frn",
  haikyu: "hq",
  "solo-leveling": "sl",
  "genshin-impact": "gi",
  "death-note": "dn",
  "dr-stone": "drs",
  "spy-family": "sxf",
  "vinland-saga": "vs",
  hades: "hd",
  "the-walking-dead": "twd",
  pokemon: "pk",
  "pokemon-dresseurs": "pkd",
  "star-wars": "sw",
  "tokyo-revengers": "trv",
  "blue-exorcist": "bex",
  "re-zero": "rz",
  "the-promised-neverland": "tpn",
};

export function getUniverseSkin(universeId: string | null | undefined): UniverseSkin {
  if (!universeId) return "neon";
  return SKIN_BY_UNIVERSE[universeId] ?? "neon";
}

export interface SkinCopy {
  /** Texte d'aide de la barre de recherche. */
  searchPlaceholder: string;
  /** Libellé de la touche de validation. */
  enterLabel: string;
  /** Pastille décorative à gauche de la recherche (vide = aucune). */
  deco?: string;
}

const COPY: Record<UniverseSkin, SkinCopy> = {
  neon: { searchPlaceholder: "Rechercher un personnage...", enterLabel: "Entrée" },
  op: { searchPlaceholder: "Quel pirate cherches-tu ?", enterLabel: "Entrée" },
  cp: { searchPlaceholder: "saisir un nom…", enterLabel: "⏎ ENTRÉE" },
  xm: { searchPlaceholder: "Qui est ce mutant ?!", enterLabel: "Entrée" },
  nr: { searchPlaceholder: "Quel ninja cherches-tu ?", enterLabel: "Entrée", deco: "忍" },
  hx: { searchPlaceholder: "Quel Hunter cherches-tu ?", enterLabel: "Entrée", deco: "×" },
  mc: { searchPlaceholder: "Quel personnage Marvel ?", enterLabel: "Entrée", deco: "Recherche" },
  mr: { searchPlaceholder: "Choisis un héros…", enterLabel: "Entrée" },
  db: { searchPlaceholder: "Qui rôde dans le brouillard ?", enterLabel: "Entrée" },
  iv: { searchPlaceholder: "Quel héros (ou vilain) ?", enterLabel: "Entrée" },
  lol: { searchPlaceholder: "Quel champion cherches-tu ?", enterLabel: "Entrée" },
  aot: { searchPlaceholder: "Qui se cache derrière les Murs ?", enterLabel: "Entrée", deco: "進撃" },
  mha: { searchPlaceholder: "Quel héros (ou vilain) cherches-tu ?", enterLabel: "Plus Ultra !" },
  ds: { searchPlaceholder: "Pourfendeur ou démon ?", enterLabel: "Entrée", deco: "滅" },
  co: { searchPlaceholder: "Expéditionnaire ou Nevron ?", enterLabel: "Peindre", deco: "33" },
  er: { searchPlaceholder: "Qui croises-tu dans l'Entre-terre ?", enterLabel: "Entrée", deco: "✦" },
  bc: { searchPlaceholder: "Quel mage cherches-tu ?", enterLabel: "Entrée", deco: "♣" },
  ow: { searchPlaceholder: "Quel héros rejoint la mêlée ?", enterLabel: "Valider" },
  ap: { searchPlaceholder: "Quelle légende rejoint ton escouade ?", enterLabel: "Sauter", deco: "▲" },
  csm: { searchPlaceholder: "Démon, hybride ou chasseur ?", enterLabel: "Vrrr !", deco: "🪚" },
  va: { searchPlaceholder: "Quel agent cherches-tu ?", enterLabel: "Verrouiller" },
  ar: { searchPlaceholder: "Piltover ou Zaun ?", enterLabel: "Entrée", deco: "✕" },
  tb: { searchPlaceholder: "Super ou simple humain ?", enterLabel: "Entrée", deco: "★" },
  st: { searchPlaceholder: "Qui se cache à Hawkins ?", enterLabel: "À vous", deco: "✦" },
  hpt: { searchPlaceholder: "Quel sorcier cherches-tu ?", enterLabel: "Accio !", deco: "ϟ" },
  bl: { searchPlaceholder: "Shinigami, Hollow ou Quincy ?", enterLabel: "Bankai !", deco: "死神" },
  jjk: { searchPlaceholder: "Exorciste ou fléau ?", enterLabel: "Exorciser", deco: "呪" },
  ed: { searchPlaceholder: "Quel edgerunner cherches-tu ?", enterLabel: "Go !", deco: "☾" },
  dso: { searchPlaceholder: "Quelle âme erre dans le brouillard ?", enterLabel: "Entrée", deco: "✠" },
  dks: { searchPlaceholder: "Quelle âme croises-tu à Lordran ?", enterLabel: "Embraser", deco: "🔥" },
  sk: { searchPlaceholder: "Qui croises-tu à Ashina ?", enterLabel: "Trancher", deco: "隻狼" },
  d2: { searchPlaceholder: "Qui croises-tu en Drangleic ?", enterLabel: "Entrée", deco: "❖" },
  d3: { searchPlaceholder: "Quelle âme croises-tu à Lothric ?", enterLabel: "Entrée", deco: "✧" },
  bb: { searchPlaceholder: "Qui hante Yharnam cette nuit ?", enterLabel: "Chasser", deco: "☽" },
  fs: { searchPlaceholder: "Quelle âme se cache derrière la brume ?", enterLabel: "Traverser", deco: "◈" },
  dgb: { searchPlaceholder: "Quel guerrier cherches-tu ?", enterLabel: "Kaméhaméha !", deco: "★" },
  frn: { searchPlaceholder: "Qui croises-tu sur la route du Nord ?", enterLabel: "Zoltraak", deco: "✿" }, hq: { searchPlaceholder: "Quel joueur entre sur le terrain ?", enterLabel: "Smash !", deco: "🏐" }, sl: { searchPlaceholder: "Chasseur, monstre ou ombre ?", enterLabel: "Arise !", deco: "!" }, gi: { searchPlaceholder: "Qui croises-tu en Teyvat ?", enterLabel: "Confirmer", deco: "✦" }, dn: { searchPlaceholder: "Quel nom vas-tu écrire ?", enterLabel: "Écrire", deco: "🍎" }, sxf: { searchPlaceholder: "Qui se cache derrière cette couverture ?", enterLabel: "Waku waku !", deco: "🥜" }, hd: { searchPlaceholder: "Quelle âme croises-tu aux Enfers ?", enterLabel: "S'évader", deco: "☠" }, twd: { searchPlaceholder: "Survivant ou rôdeur ?", enterLabel: "Entrée", deco: "✕" },
  pk: { searchPlaceholder: "Quel est ce Pokémon ?", enterLabel: "Go !", deco: " " },
  pkd: { searchPlaceholder: "Quel dresseur te défie ?", enterLabel: "Combattre !", deco: "★" },
  tpn: { searchPlaceholder: "Orphelin, Maman ou démon ?", enterLabel: "Je promets", deco: "63194" },
  sw: { searchPlaceholder: "Jedi, Sith ou contrebandier ?", enterLabel: "Que la Force…", deco: "✦" },
  sy: { searchPlaceholder: "Qui se cache sous le symbiote ?", enterLabel: "Entrée" },
  xf: { searchPlaceholder: "Quel mutant cherches-tu ?", enterLabel: "Entrée" },
  ff: { searchPlaceholder: "Quel personnage des 4 Fantastiques ?", enterLabel: "Entrée" },
  rs: { searchPlaceholder: "Qui croise la route de Spider-Man ?", enterLabel: "Entrée" },
  as: { searchPlaceholder: "Qui croise la route de Spider-Man ?", enterLabel: "Entrée" },
  sv: { searchPlaceholder: "Qui vient de quelle Terre ?", enterLabel: "Go !" },
  mi: { searchPlaceholder: "Quel personnage cherches-tu ?", enterLabel: "Entrée" },
  trv: { searchPlaceholder: "Quel voyou de Shibuya cherches-tu ?", enterLabel: "Bagarre !", deco: "🏍" },
  drs: { searchPlaceholder: "Qui vas-tu dépétrifier ?", enterLabel: "Dépétrifier", deco: "⚗" },
  onk: { searchPlaceholder: "Qui est ton oshi ?", enterLabel: "Mon oshi !", deco: "★" },
  bex: { searchPlaceholder: "Exorciste ou démon ?", enterLabel: "Exorciser", deco: "✝" },
  rz: { searchPlaceholder: "Qui croises-tu avant ton prochain retour ?", enterLabel: "Recommencer de zéro", deco: "↺" },
  vs: { searchPlaceholder: "Qui croises-tu sur la route du Vinland ?", enterLabel: "Skål !", deco: "ᚠ" },
};

export function getSkinCopy(skin: UniverseSkin): SkinCopy {
  return COPY[skin];
}
