/**
 * Mode « Qui est l'intrus ? » : 4 personnages, 3 partagent un point commun (même valeur
 * dans une colonne du jeu : affiliation, espèce, région…) et le 4ᵉ ne l'a pas.
 *
 * Disponible sur tous les univers : les colonnes utilisées sont choisies automatiquement
 * dans le fieldMapping (Classique / Multivalue, sauf Genre et Statut), ou forcées avec
 * `"intrusFields": [...]` dans le JSON de l'univers.
 *
 * Une manche n'est gardée que si elle n'a qu'une seule bonne réponse : aucun autre trio
 * des 4 personnages ne partage une valeur (dans n'importe quelle colonne, Genre compris)
 * que le 4ᵉ n'a pas. Les valeurs qui changent au fil de l'histoire (`<champ>Timeline`)
 * comptent avec toutes leurs étapes, et un perso qui en a une n'est jamais utilisé pour
 * le point commun de ce champ (pas de spoiler, pas de réponse discutable).
 * Client-safe (logique pure).
 */
import type { Character, FieldMapping } from "@/types/game";
import { stripAccents } from "@/lib/utils";

export const INTRUS_ROUNDS = 5;

/** Colonnes jamais utilisées comme point commun. */
// haki (One Piece) : liste souvent incomplète, « l'intrus n'a pas l'Armement » serait discutable.
const EXCLUDED_TRAIT_FIELDS = new Set(["gender", "status", "aliases", "difficulty", "haki"]);
/** Colonnes regardées en plus pour repérer une 2ᵉ réponse possible. */
const EXTRA_CHECK_FIELDS = ["gender"];
/** Valeurs inconnues : ni point commun, ni preuve que l'intrus ne l'a pas. */
const UNKNOWN_VALUES = new Set(["inconnu", "inconnue", "?", "", "n/a"]);
/** Valeurs « vides » : jamais un point commun, mais comptent pour l'ambiguïté. */
const EMPTY_VALUES = new Set(["aucun", "aucune", "aucun(e)", "aucun·e", "none", "-", "sans"]);
/** Un point commun doit concerner au moins ce nombre de personnages… */
const MIN_VALUE_COUNT = 4;
/** …et pas plus de cette part du roster (sinon trop vague, ex. Humain). */
const MAX_VALUE_SHARE = 0.45;
/** Difficultés gardées pour le tirage (persos reconnaissables), si assez de persos. */
const EASY_DIFFICULTIES = ["tres facile", "facile", "moyen"];
const MEDIUM_DIFFICULTIES = [...EASY_DIFFICULTIES, "difficile"];
const MIN_POOL = 30;

export interface IntrusField {
  field: string;
  header: string;
}

export interface IntrusIndex {
  /** Colonnes possibles pour le point commun. */
  traitFields: IntrusField[];
  /** Toutes les colonnes regardées pour l'ambiguïté. */
  checkFields: string[];
  /** Valeurs connues (normalisées → affichées) par perso et par colonne, étapes de chronologie comprises. */
  values: Map<string, Map<string, Map<string, string>>>;
  /** Persos dont la colonne change au fil de l'histoire. */
  unstable: Map<string, Set<string>>;
  /** Persos dont la valeur de la colonne est connue (sinon on ne peut pas dire qu'ils ne l'ont pas). */
  known: Map<string, Set<string>>;
  /** Persos tirables (avec image, reconnaissables). */
  pool: string[];
  /** Points communs possibles : `<champ>=<valeur normalisée>` → persos qui l'ont (valeur stable). */
  traits: { field: string; key: string; label: string; holders: string[] }[];
}

export interface IntrusRound {
  /** Les 4 persos, dans l'ordre d'affichage. */
  ids: string[];
  intruderId: string;
  field: string;
  /** Valeur du point commun (affichée). */
  value: string;
}

const norm = (v: string) => stripAccents(v).toLowerCase().trim();

/** Les colonnes à plusieurs valeurs peuvent être une liste ou un texte « a, b » (comme la grille du jeu). */
function splitValues(v: unknown, multi: boolean): string[] {
  const list = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null).map((x) => String(x));
  return (multi ? list.flatMap((x) => x.split(",")) : list).map((x) => x.trim()).filter(Boolean);
}

function rawValues(c: Character, field: string, multi: boolean): string[] {
  return splitValues((c as unknown as Record<string, unknown>)[field], multi);
}

function timelineValues(c: Character, field: string, multi: boolean): string[] | null {
  const steps = (c as unknown as Record<string, unknown>)[`${field}Timeline`];
  if (!Array.isArray(steps)) return null;
  return steps.flatMap((s) => splitValues((s as { value?: unknown })?.value, multi));
}

/** Colonnes candidates pour le point commun. */
export function defaultIntrusFields(fieldMapping: FieldMapping | undefined): string[] {
  if (!fieldMapping) return [];
  return Object.entries(fieldMapping)
    .filter(([key, m]) => (m.fonction === "Classique" || m.fonction === "Multivalue") && !EXCLUDED_TRAIT_FIELDS.has(key))
    .map(([key]) => key);
}

export function buildIntrusIndex(
  characters: Character[],
  fieldMapping: FieldMapping | undefined,
  options: { fields?: string[]; imageIds?: string[] } = {}
): IntrusIndex {
  const fieldIds = options.fields && options.fields.length > 0 ? options.fields : defaultIntrusFields(fieldMapping);
  const traitFields = fieldIds.map((field) => ({ field, header: fieldMapping?.[field]?.header ?? field }));
  const checkFields = [...new Set([...fieldIds, ...EXTRA_CHECK_FIELDS.filter((f) => fieldMapping?.[f])])];

  const values: IntrusIndex["values"] = new Map();
  const unstable: IntrusIndex["unstable"] = new Map();
  const known: IntrusIndex["known"] = new Map();
  for (const c of characters) {
    const perField = new Map<string, Map<string, string>>();
    const unstableFields = new Set<string>();
    const knownFields = new Set<string>();
    for (const field of checkFields) {
      const multi = fieldMapping?.[field]?.fonction === "Multivalue";
      const timeline = timelineValues(c, field, multi);
      if (timeline) unstableFields.add(field);
      const map = new Map<string, string>();
      for (const v of [...rawValues(c, field, multi), ...(timeline ?? [])]) {
        const n = norm(v);
        if (UNKNOWN_VALUES.has(n)) continue;
        if (!map.has(n)) map.set(n, v);
      }
      if (map.size > 0) knownFields.add(field);
      perField.set(field, map);
    }
    values.set(c.id, perField);
    unstable.set(c.id, unstableFields);
    known.set(c.id, knownFields);
  }

  // Tirage : persos avec image, et les plus connus si le roster en a assez.
  const withImage = options.imageIds ? new Set(options.imageIds) : null;
  const all = characters.filter((c) => !withImage || withImage.has(c.id));
  const byDifficulty = (allowed: string[]) =>
    all.filter((c) => typeof c.difficulty === "string" && allowed.includes(norm(c.difficulty)));
  let poolChars = byDifficulty(EASY_DIFFICULTIES);
  if (poolChars.length < MIN_POOL) poolChars = byDifficulty(MEDIUM_DIFFICULTIES);
  if (poolChars.length < MIN_POOL) poolChars = all;
  const pool = poolChars.map((c) => c.id);
  const poolSet = new Set(pool);

  const traits: IntrusIndex["traits"] = [];
  const maxCount = Math.max(MIN_VALUE_COUNT, Math.floor(characters.length * MAX_VALUE_SHARE));
  for (const { field } of traitFields) {
    const holders = new Map<string, { label: string; all: number; ids: string[] }>();
    for (const c of characters) {
      for (const [n, label] of values.get(c.id)?.get(field) ?? []) {
        if (EMPTY_VALUES.has(n)) continue;
        if (!holders.has(n)) holders.set(n, { label, all: 0, ids: [] });
        const h = holders.get(n)!;
        h.all++;
        if (poolSet.has(c.id) && !unstable.get(c.id)?.has(field)) h.ids.push(c.id);
      }
    }
    for (const [n, h] of holders) {
      if (h.ids.length < 3 || h.all < MIN_VALUE_COUNT || h.all > maxCount) continue;
      traits.push({ field, key: `${field}=${n}`, label: h.label, holders: h.ids });
    }
  }
  return { traitFields, checkFields, values, unstable, known, pool, traits };
}

function shuffle<T>(arr: T[], random: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function has(index: IntrusIndex, id: string, field: string, n: string): boolean {
  return index.values.get(id)?.get(field)?.has(n) ?? false;
}

/**
 * Vrai si un autre trio que celui prévu partage une valeur que le 4ᵉ n'a pas
 * (= une 2ᵉ réponse défendable), dans n'importe quelle colonne regardée.
 */
export function hasOtherAnswer(index: IntrusIndex, ids: string[], intruderId: string): boolean {
  for (const odd of ids) {
    if (odd === intruderId) continue;
    const trio = ids.filter((id) => id !== odd);
    for (const field of index.checkFields) {
      // Valeur du 4ᵉ inconnue : impossible de dire qu'il ne l'a pas, pas de 2ᵉ réponse.
      if (!index.known.get(odd)?.has(field)) continue;
      const first = index.values.get(trio[0])?.get(field);
      if (!first) continue;
      for (const n of first.keys()) {
        if (trio.every((id) => has(index, id, field, n)) && !has(index, odd, field, n)) return true;
      }
    }
  }
  return false;
}

/** Points communs des 3 autres que l'intrus n'a pas (pour l'affichage de la réponse). */
export function sharedTraits(
  index: IntrusIndex,
  round: IntrusRound
): { header: string; value: string; intruderValue: string }[] {
  const trio = round.ids.filter((id) => id !== round.intruderId);
  const out: { header: string; value: string; intruderValue: string }[] = [];
  for (const { field, header } of index.traitFields) {
    const first = index.values.get(trio[0])?.get(field);
    if (!first) continue;
    for (const [n, label] of first) {
      if (EMPTY_VALUES.has(n)) continue;
      if (!trio.every((id) => has(index, id, field, n)) || has(index, round.intruderId, field, n)) continue;
      const intruderValues = [...(index.values.get(round.intruderId)?.get(field)?.values() ?? [])];
      const entry = { header, value: label, intruderValue: intruderValues.join(", ") || "?" };
      // le point commun tiré d'abord
      if (field === round.field && n === norm(round.value)) out.unshift(entry);
      else out.push(entry);
    }
  }
  return out;
}

/** Le nom des 3 persos contient la valeur (ex. clan Uchiwa) : trop facile. */
function namesGiveItAway(n: string, trio: Character[]): boolean {
  return n.length >= 3 && trio.every((c) => norm(c.name).includes(n));
}

/**
 * Tire une manche : un point commun, 3 persos qui l'ont, un intrus qui ne l'a (sûrement) pas,
 * et une seule bonne réponse. `avoid` = persos déjà vus dans la partie.
 */
export function generateIntrusRound(
  index: IntrusIndex,
  characters: Character[],
  random: () => number = Math.random,
  avoid: Set<string> = new Set(),
  avoidTraits: Set<string> = new Set()
): IntrusRound | null {
  if (index.traits.length === 0) return null;
  const byId = new Map(characters.map((c) => [c.id, c]));
  for (let attempt = 0; attempt < 3000; attempt++) {
    // champ d'abord (pour varier : pas toujours l'affiliation), puis valeur
    const fields = [...new Set(index.traits.map((t) => t.field))];
    const field = fields[Math.floor(random() * fields.length)];
    const candidates = index.traits.filter((t) => t.field === field);
    const trait = candidates[Math.floor(random() * candidates.length)];
    if (avoidTraits.has(trait.key) && attempt < 2000) continue;
    const n = trait.key.slice(field.length + 1);
    const fresh = trait.holders.filter((id) => !avoid.has(id));
    const source = fresh.length >= 3 && attempt < 2500 ? fresh : trait.holders;
    const trio = shuffle(source, random).slice(0, 3);
    if (trio.length < 3) continue;
    const trioChars = trio.map((id) => byId.get(id)!).filter(Boolean);
    if (namesGiveItAway(n, trioChars)) continue;
    // Intrus : valeur connue, stable, différente.
    const intruders = index.pool.filter(
      (id) =>
        !trio.includes(id) &&
        index.known.get(id)?.has(field) &&
        !index.unstable.get(id)?.has(field) &&
        !has(index, id, field, n) &&
        (attempt >= 2500 || !avoid.has(id))
    );
    if (intruders.length === 0) continue;
    // Intrus piège de préférence : il partage une autre valeur avec au moins 2 des 3.
    const tricky = intruders.filter((id) =>
      index.traitFields.some(({ field: f }) => {
        if (f === field) return false;
        const mine = index.values.get(id)?.get(f);
        if (!mine) return false;
        return [...mine.keys()].some((v) => !EMPTY_VALUES.has(v) && trio.filter((t) => has(index, t, f, v)).length >= 2);
      })
    );
    const list = tricky.length > 0 && attempt < 1500 ? tricky : intruders;
    const intruderId = list[Math.floor(random() * list.length)];
    const ids = shuffle([...trio, intruderId], random);
    if (hasOtherAnswer(index, ids, intruderId)) continue;
    return { ids, intruderId, field, value: trait.label };
  }
  return null;
}

/** Tire une partie entière (INTRUS_ROUNDS manches, persos et points communs variés). */
export function generateIntrusGame(
  index: IntrusIndex,
  characters: Character[],
  random: () => number = Math.random
): IntrusRound[] | null {
  const rounds: IntrusRound[] = [];
  const seen = new Set<string>();
  const seenTraits = new Set<string>();
  for (let i = 0; i < INTRUS_ROUNDS; i++) {
    const round = generateIntrusRound(index, characters, random, seen, seenTraits);
    if (!round) return rounds.length > 0 ? rounds : null;
    rounds.push(round);
    round.ids.forEach((id) => seen.add(id));
    seenTraits.add(`${round.field}=${norm(round.value)}`);
  }
  return rounds;
}

/** Vrai si une manche sauvegardée est toujours valable avec les données actuelles. */
export function isValidIntrusRound(index: IntrusIndex, round: IntrusRound): boolean {
  if (!Array.isArray(round.ids) || round.ids.length !== 4 || !round.ids.includes(round.intruderId)) return false;
  if (round.ids.some((id) => !index.values.has(id))) return false;
  const n = norm(round.value);
  const trio = round.ids.filter((id) => id !== round.intruderId);
  if (!trio.every((id) => has(index, id, round.field, n)) || has(index, round.intruderId, round.field, n)) return false;
  return !hasOtherAnswer(index, round.ids, round.intruderId);
}
