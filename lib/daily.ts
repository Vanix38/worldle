/**
 * Défi du jour : le même pour tout le monde, sans serveur.
 *
 * Le jour est celui de Paris (changement à minuit, heure de Paris). Chaque jour, les ids
 * d'un thème (univers) sont classés par un hash (date + thème + id). Chaque mode a un
 * « créneau » fixe et ne regarde que les positions de ce classement qui lui reviennent
 * (créneau, créneau + DAILY_SLOT_COUNT, ...) : deux modes d'un même univers n'ont donc jamais
 * le même personnage le même jour. Le mode prend la première position jouable chez le joueur
 * (images, progression anti-spoiler, difficulté) : les joueurs qui ont les mêmes réglages
 * ont le même défi, et ceux qui ont d'autres réglages l'ont le plus souvent aussi.
 * Client-safe.
 */

/**
 * Créneau fixe de chaque mode. Ne jamais changer un créneau existant (ça changerait le défi
 * du jour en cours) : un nouveau mode prend le prochain numéro libre (< DAILY_SLOT_COUNT).
 */
export const DAILY_SLOTS: Record<string, number> = {
  dle: 0,
  flou: 1,
  competence: 2,
  splash: 3,
  citation: 4,
  emoji: 5,
  objet: 6,
  fruit: 7,
  musique: 8,
  implant: 9,
  titan: 10,
  arene: 11,
  // Partage le créneau de « fruit » : aucun univers n'a les deux modes (fruit = One Piece ; technique = animes : Naruto, Demon Slayer, MHA, Black Clover, JJK, Bleach, Dragon Ball, Solo Leveling, Chainsaw Man, Slime).
  technique: 7,
  // Partage le créneau de « titan » : aucun univers n'a les deux modes (titan = L'Attaque des Titans ; nevron = Clair Obscur).
  nevron: 10,
  // Partage le créneau de « fruit » : Hunter × Hunter n'a ni fruit, ni technique, ni musique, ni implant.
  nen: 7,
  // Partage le créneau d'« implant » : aucun univers n'a les deux modes (implant = Cyberpunk ; rire = One Piece).
  rire: 9,
  // Partage le créneau d'« implant » : aucun univers n'a les deux modes (implant = Cyberpunk ; inspiration = Invincible, Bungo Stray Dogs).
  inspiration: 9,
  // Partage le créneau d'« implant » : League of Legends n'a ni implant, ni rire, ni inspiration (LoL utilise 0 à 6).
  lore: 9,
  // Partage le créneau d'« implant » : les univers Personnalités n'ont ni implant, ni rire, ni inspiration, ni lore.
  crescendo: 9,
  // Partage le créneau d'« implant » : Dresseurs Pokémon n'a aucun des autres modes de ce créneau.
  equipe: 9,
  // Partage le créneau d'« implant » : Footballeurs et Joueurs NBA n'ont ni implant, ni rire, ni inspiration, ni lore, ni crescendo.
  parcours: 9,
  // Partage le créneau de « compétence » : aucun univers n'a les deux modes (compétence = jeux vidéo ; affiche = films & séries).
  affiche: 2,
  // Partage le créneau de « competence » : aucun univers n'a les deux modes (competence = League of Legends ; perk = Dead by Daylight).
  perk: 2,
  // Partage le créneau de « competence » : Hades n'a ni compétence, ni affiche, ni perk.
  faveur: 2,
  // Partage le créneau de « musique » : aucun univers n'a les deux modes (musique = Dead by Daylight ; opening = animes).
  opening: 8,
  // Partage le créneau de « fruit » : League of Legends n'a ni fruit, ni technique, ni nen (One Piece, animes, Hunter × Hunter).
  lignee: 7,
  // Partage le créneau de « musique » / « opening » : League of Legends n'a ni l'un ni l'autre.
  son: 8,
  // Créneau 10 (titan / nevron) : League of Legends n'a ni l'un ni l'autre et utilise déjà 0 à 9.
  kit: 10,
  // Partage le créneau d'« arène » : aucun univers n'a les deux modes (arène = Elden Ring, Clair Obscur ; iconique = Cyberpunk).
  iconique: 11,
  // Partage le créneau d'« implant » : World of Warcraft n'a ni implant, ni rire, ni inspiration, ni lore.
  journal: 9,
  // Partage le créneau de « splash » : aucun univers n'a les deux modes (splash = League of Legends ; election = Politiques français).
  election: 3,
  // Partage le créneau de « splash » : aucun univers n'a les deux modes (splash = League of Legends ; election = Politiques français ; miniature = YouTubeurs français, Créateurs de contenu).
  miniature: 3,
  // Partage le créneau d'« arène » : aucun univers n'a les deux modes (arène = jeux ; iconique = Cyberpunk ; frise = Personnalités).
  frise: 11,
  // Partage le créneau de « splash » : Dirigeants du monde n'a ni splash (League of Legends), ni election (Politiques français).
  carte: 3,
  // Partage le créneau d'« implant » : Pokémon n'a ni implant, ni rire, ni inspiration, ni lore.
  fusion: 9,
  // Partage le créneau de « titan » : aucun univers n'a les deux modes (titan = L'Attaque des Titans ; nevron = Clair Obscur ; kit = League of Legends ; arret = films, séries et animes).
  arret: 10,
  // Partage le créneau de « fruit » : aucun univers n'a les deux modes (fruit, technique, nen, lignee = animes et jeux ; casting = films & séries).
  casting: 7,
  // Présent sur tous les univers : aucun créneau n'est libre partout. Un créneau négatif prend le
  // dernier perso jouable du classement du jour (les autres modes partent du début).
  quiestce: -1,
};

/** Nombre de créneaux réservés (laisse de la place pour de futurs modes sans tout décaler). */
export const DAILY_SLOT_COUNT = 12;

const PARIS_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const PARIS_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

/** Jour de Paris au format AAAA-MM-JJ. */
export function getParisDateKey(date: Date = new Date()): string {
  return PARIS_DATE.format(date);
}

/** Millisecondes avant le prochain minuit à Paris (à une heure près les jours de changement d'heure). */
export function msUntilParisMidnight(date: Date = new Date()): number {
  const parts = Object.fromEntries(PARIS_TIME.formatToParts(date).map((p) => [p.type, p.value]));
  const elapsed = (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return Math.max(0, 86_400_000 - elapsed - date.getMilliseconds());
}

/** « 8 décembre » pour l'affichage. */
export function formatDailyDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, d))
  );
}

/** Hash 32 bits (FNV-1a + mélange) d'une chaîne. */
export function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Générateur pseudo-aléatoire déterministe (mulberry32) : nombres dans [0, 1). */
export function seededRandom(seed: string): () => number {
  let a = hashString(seed);
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Classement du jour des ids d'un thème (le même pour tout le monde). */
export function dailyRanking(ids: string[], dateKey: string, themeId: string): string[] {
  const unique = Array.from(new Set(ids)).sort();
  const score = new Map(unique.map((id) => [id, hashString(`${dateKey}|${themeId}|${id}`)]));
  return unique.sort((a, b) => score.get(a)! - score.get(b)! || (a < b ? -1 : 1));
}

/**
 * Id à deviner aujourd'hui pour ce mode et ce thème.
 * @param rankingIds tous les ids du thème (indépendant des réglages du joueur)
 * @param isEligible ids jouables chez ce joueur dans ce mode
 */
export function pickDailyId(
  kind: string,
  themeId: string,
  dateKey: string,
  rankingIds: string[],
  isEligible: (id: string) => boolean
): string | undefined {
  const ranking = dailyRanking(rankingIds, dateKey, themeId);
  const slot = DAILY_SLOTS[kind] ?? hashString(kind) % DAILY_SLOT_COUNT;
  if (slot < 0) return ranking.reverse().find(isEligible);
  for (let i = slot; i < ranking.length; i += DAILY_SLOT_COUNT) {
    if (isEligible(ranking[i])) return ranking[i];
  }
  // Très petit univers ou réglages très restrictifs : n'importe quel id jouable.
  return ranking.find(isEligible);
}

/** Graine des tirages secondaires du défi (compétence, citation, zoom...). */
export function dailySeed(kind: string, themeId: string, dateKey: string): string {
  return `${dateKey}|${kind}|${themeId}|extra`;
}
