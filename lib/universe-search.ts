import { stripAccents } from "@/lib/utils";

/**
 * Recherche d'univers sur l'accueil : par nom, id, sigle automatique (« League of Legends » → « lol »)
 * et quelques surnoms courants ci-dessous (titres japonais, abréviations de fans).
 */
const UNIVERSE_SEARCH_ALIASES: Record<string, string[]> = {
  "one-piece-manga": ["op"],
  "one-piece-anime": ["op"],
  "attack-on-titan": ["snk", "aot", "shingeki no kyojin", "attack on titan"],
  "demon-slayer": ["kimetsu no yaiba", "kny"],
  "my-hero-academia": ["boku no hero academia", "bnha"],
  "jujutsu-kaisen": ["jjk"],
  hunterxhunter: ["hxh"],
  "chainsaw-man": ["csm"],
  "hells-paradise": ["jigokuraku"],
  "spy-family": ["spy x family"],
  "the-promised-neverland": ["yakusoku no neverland", "tpn"],
  "bungo-stray-dogs": ["bsd"],
  "assassination-classroom": ["ansatsu kyoshitsu"],
  "blue-exorcist": ["ao no exorcist"],
  tensura: ["tensei shitara slime datta ken", "slime"],
  "re-zero": ["rezero"],
  frieren: ["sousou no frieren"],
  "solo-leveling": ["ore dake level up na ken"],
  "dragon-ball": ["dbz", "dragon ball z", "dbs"],
  "cyberpunk-2077": ["cp2077"],
  "genshin-impact": ["genshin"],
  "elden-ring": ["fromsoft"],
  "from-software": ["fromsoft", "soulslike"],
  "createurs-de-contenu": ["createur de contenu", "influenceurs", "youtubeurs", "streamers", "tiktokeurs"],
  "dark-souls": ["ds1"],
  "dark-souls-2": ["ds2"],
  "dark-souls-3": ["ds3"],
  "clair-obscur": ["expedition 33", "e33"],
  "marvel-rivals": ["rivals"],
  overwatch: ["ow"],
  mcu: ["marvel"],
  xmen: ["x-men", "x men"],
};

/** Minuscules, sans accents ni ponctuation, espaces simples. */
export function normalizeSearch(str: string): string {
  return stripAccents(str)
    .toLowerCase()
    .replace(/[×]/g, " x ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Sigle d'un nom : initiales des mots (« Dead by Daylight » → « dbd »). */
function acronym(name: string): string {
  const words = normalizeSearch(name).split(" ").filter(Boolean);
  return words.length > 1 ? words.map((w) => w[0]).join("") : "";
}

/** Textes (déjà normalisés) sur lesquels un univers peut être trouvé. */
export function getUniverseSearchTerms(id: string, name: string): string[] {
  const terms = [name, id.replace(/-/g, " "), ...(UNIVERSE_SEARCH_ALIASES[id] ?? [])].map(normalizeSearch);
  const acr = acronym(name);
  if (acr) terms.push(acr);
  return [...new Set(terms.filter(Boolean))];
}

/**
 * Vrai si la requête correspond à un des termes : chaque mot de la requête doit être le début d'un mot
 * du terme (« dark sou » → Dark Souls). Sans les espaces, une requête de 4 lettres ou plus peut aussi
 * être n'importe où (« spiderman » → The Amazing Spider-Man), mais pas un sigle court (« lol » ≠ Solo Leveling).
 */
export function matchesUniverseSearch(terms: string[], query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const qWords = q.split(" ");
  const compactQ = q.replace(/ /g, "");
  return terms.some((t) => {
    const words = t.split(" ");
    if (qWords.every((qw) => words.some((w) => w.startsWith(qw)))) return true;
    const compactT = t.replace(/ /g, "");
    return compactT.startsWith(compactQ) || (compactQ.length >= 4 && compactT.includes(compactQ));
  });
}
