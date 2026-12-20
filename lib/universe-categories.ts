/**
 * Types d'univers affichés en sections sur la page d'accueil.
 * Pour classer un nouvel univers : l'ajouter dans UNIVERSE_CATEGORY_BY_ID,
 * ou mettre `"category": "anime" | "jeux-video" | "films-series" | "personnalites" | "melanges"` dans son JSON (prioritaire).
 * Les packs d'Icônes sans univers lié (ex. Voitures) sont affichés dans la section « Divers » de l'accueil.
 * Un univers non classé tombe dans « Autres ».
 */
export type UniverseCategory = "anime" | "jeux-video" | "films-series" | "personnalites" | "melanges" | "autres";

export const UNIVERSE_CATEGORIES: { id: UniverseCategory; label: string }[] = [
  { id: "anime", label: "Anime / Manga" },
  { id: "jeux-video", label: "Jeux vidéo" },
  { id: "films-series", label: "Films & séries" },
  { id: "personnalites", label: "Personnalités" },
  { id: "melanges", label: "Mélanges" },
  { id: "autres", label: "Autres" },
];

export const UNIVERSE_CATEGORY_BY_ID: Record<string, UniverseCategory> = {
  "one-piece-manga": "anime",
  "one-piece-anime": "anime",
  naruto: "anime",
  hunterxhunter: "anime",
  "demon-slayer": "anime",
  "my-hero-academia": "anime",
  "attack-on-titan": "anime",
  "black-clover": "anime",
  "chainsaw-man": "anime",
  "death-note": "anime",
  "tokyo-revengers": "anime",
  "dr-stone": "anime",
  "oshi-no-ko": "anime",
  "the-promised-neverland": "anime",
  "vinland-saga": "anime",
  "hells-paradise": "anime",
  "assassination-classroom": "anime",
  "bungo-stray-dogs": "anime",
  bleach: "anime",
  "dragon-ball": "anime",
  haikyu: "anime",
  "jujutsu-kaisen": "anime",
  frieren: "anime",
  "spy-family": "anime",
  "blue-exorcist": "anime",
  "re-zero": "anime",
  "sword-art-online": "anime",
  "solo-leveling": "anime",
  tensura: "anime",
  "cyberpunk-edgerunners": "anime",
  cyberpunk: "melanges",
  "cyberpunk-2077": "jeux-video",
  "league-of-legends": "jeux-video",
  "dead-by-daylight": "jeux-video",
  "elden-ring": "jeux-video",
  "from-software": "jeux-video",
  "demons-souls": "jeux-video",
  "dark-souls": "jeux-video",
  "dark-souls-2": "jeux-video",
  "dark-souls-3": "jeux-video",
  bloodborne: "jeux-video",
  "clair-obscur": "jeux-video",
  "marvel-rivals": "jeux-video",
  overwatch: "jeux-video",
  "apex-legends": "jeux-video",
  valorant: "jeux-video",
  sekiro: "jeux-video",
  "genshin-impact": "jeux-video",
  hades: "jeux-video",
  "world-of-warcraft": "jeux-video",
  pokemon: "jeux-video",
  "pokemon-dresseurs": "jeux-video",
  "marvel-cineverse": "melanges",
  "mcu": "films-series",
  "ssu": "films-series",
  "x-men-fox": "films-series",
  "quatre-fantastiques-fox": "films-series",
  "spider-man-raimi": "films-series",
  "amazing-spider-man": "films-series",
  "spider-verse": "films-series",
  "marvel-independants": "films-series",
  xmen: "films-series",
  invincible: "films-series",
  arcane: "films-series",
  "the-boys": "films-series",
  "stranger-things": "films-series",
  "harry-potter": "films-series",
  "hunger-games": "films-series",
  "the-walking-dead": "films-series",
  "star-wars": "films-series",
  "youtubeurs-francais": "personnalites",
};

export function isUniverseCategory(value: unknown): value is UniverseCategory {
  return typeof value === "string" && UNIVERSE_CATEGORIES.some((c) => c.id === value);
}

export function resolveUniverseCategory(id: string, jsonCategory?: unknown): UniverseCategory {
  if (isUniverseCategory(jsonCategory)) return jsonCategory;
  return UNIVERSE_CATEGORY_BY_ID[id] ?? "autres";
}
