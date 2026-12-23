/**
 * Mode « Qui est-ce ? » : une grille de portraits, le site en choisit un en secret, et le joueur
 * pose des questions oui/non tirées des colonnes de l'univers. Les portraits qui ne collent pas
 * à la réponse se retournent.
 *
 * Disponible sur tous les univers : colonnes choisies automatiquement dans le fieldMapping.
 * - Classique / Multivalue : « Affiliation : Zaun ? » (la valeur est dans la case du perso) ;
 * - chiffres et dates : « Taille : 165 ou plus ? » (seuils pris parmi les portraits encore debout) ;
 * - listes ordonnées : par grand groupe (saison, saga…) ou « à partir de … ».
 * Valeur inconnue : la réponse est « Inconnu », et seuls les portraits inconnus sur cette colonne
 * restent. Une colonne trop peu renseignée dans la grille n'est pas proposée.
 * Client-safe (logique pure).
 */
import type { Character, FieldMapping, FieldMappingEntry } from "@/types/game";
import { classifyGenderValue } from "@/lib/gender-display";
import { rankInOrderedList } from "@/lib/orderLabelEquivalence";
import { flattenFieldOrder, getOrderGroups, type OrderGroup } from "@/lib/progress-order";
import { stripAccents } from "@/lib/utils";

/** Nombre de portraits de la grille (moins si l'univers ou les réglages du joueur n'en ont pas assez). */
export const QUIESTCE_GRID_SIZE = 24;
/** En dessous, pas de partie. */
export const QUIESTCE_MIN_GRID = 6;

/** Colonnes jamais proposées (haki : listes souvent incomplètes). */
const EXCLUDED_FIELDS = new Set(["difficulty", "aliases", "haki"]);
/** Colonnes où une case vide veut dire « Aucun » (et non « inconnu »). */
const EMPTY_MEANS_NONE = new Set(["devilFruit", "devilFruitType"]);
const UNKNOWN_VALUES = new Set(["inconnu", "inconnue", "inconnu(e)", "?", "", "n/a", "-", "—"]);
/** Part maximale de valeurs inconnues dans la grille pour proposer une colonne. */
const MAX_UNKNOWN_SHARE = 0.25;
/** Valeurs proposées au plus par colonne (les plus partagées d'abord). */
const MAX_OPTIONS = 10;
/** Tant qu'il reste plus de portraits que ça, une valeur portée par un seul n'est pas proposée. */
const SINGLE_VALUE_FROM = 8;
/** Liste ordonnée sans groupes : au-delà de ce nombre de valeurs, questions « à partir de … ». */
const MAX_ORDERED_VALUES = 6;

export interface QuiEstCeQuestion {
  field: string;
  /** `is` : a cette valeur ; `min` : cette valeur ou plus (rang ou nombre). */
  op: "is" | "min";
  /** Valeur normalisée (`is`), nombre ou rang (`min`). */
  value: string | number;
}

export type QuiEstCeAnswer = "yes" | "no" | "unknown";

export interface QuiEstCeOption {
  question: QuiEstCeQuestion;
  /** Texte court du bouton (« Femme », « 165 ou plus »). */
  label: string;
}

export interface QuiEstCeFieldOptions {
  field: string;
  header: string;
  options: QuiEstCeOption[];
}

type Cell = { values: Set<string>; num: number | null } | null;

interface IndexedField {
  field: string;
  header: string;
  kind: "values" | "scale";
  /** Valeur de chaque perso ; null = inconnue. */
  cells: Map<string, Cell>;
  /** Valeur normalisée → texte affiché. */
  labels: Map<string, string>;
  /** Texte d'un seuil. */
  scaleLabel: (n: number) => string;
}

export type QuiEstCeIndex = Map<string, IndexedField>;

const norm = (v: string) => stripAccents(v).toLowerCase().trim();

/** Colonnes de l'univers utilisables comme questions. */
export function quiEstCeFields(fieldMapping: FieldMapping | undefined): string[] {
  return Object.entries(fieldMapping ?? {})
    .filter(([key, m]) => m.fonction !== "Recherche" && m.fonction !== "Indice" && !EXCLUDED_FIELDS.has(key))
    .map(([key]) => key);
}

function rawList(character: Character, field: string, multi: boolean): string[] {
  const raw = character[field];
  const list = (Array.isArray(raw) ? raw : [raw]).filter((v) => v !== undefined && v !== null).map((v) => String(v));
  const values = (multi ? list.flatMap((v) => v.split(",")) : list)
    .map((v) => v.trim())
    .filter((v) => !UNKNOWN_VALUES.has(norm(v)));
  if (values.length === 0 && EMPTY_MEANS_NONE.has(field)) return ["Aucun"];
  return values;
}

/** Groupes utiles d'une liste ordonnée (descend tant qu'il n'y en a qu'un). */
function orderGroups(entry: FieldMappingEntry): OrderGroup[] | null {
  let groups = getOrderGroups(entry.order);
  while (groups?.length === 1) groups = groups[0].children ?? null;
  return groups && groups.length > 1 ? groups : null;
}

function parseNumber(value: string): number | null {
  const text = value.replace(/^~\s*/, "").replace(/\s/g, "").replace(",", ".");
  const n = Number(text);
  return text !== "" && Number.isFinite(n) ? n : null;
}

function parseYear(value: string): number | null {
  const m = value.match(/(\d{4})\s*$/);
  return m ? Number(m[1]) : null;
}

function indexField(field: string, entry: FieldMappingEntry, characters: Character[]): IndexedField {
  const cells = new Map<string, Cell>();
  const labels = new Map<string, string>();
  const base = { field, header: entry.header, cells, labels };
  const add = (id: string, values: string[]) => {
    for (const v of values) if (!labels.has(norm(v))) labels.set(norm(v), v);
    cells.set(id, values.length > 0 ? { values: new Set(values.map(norm)), num: null } : null);
  };

  if (entry.fonction === "ComparaisonChiffre" || entry.fonction === "ComparaisonDate") {
    const parse = entry.fonction === "ComparaisonDate" ? parseYear : parseNumber;
    for (const c of characters) {
      const [value] = rawList(c, field, false);
      // Texte dans une colonne de chiffres (ex. « Aucun ») : connu, mais sous tous les seuils.
      cells.set(c.id, value === undefined ? null : { values: new Set(), num: parse(value) });
    }
    const nums = [...cells.values()].flatMap((c) => (c && c.num !== null ? [c.num] : []));
    const years = nums.length > 0 && nums.every((n) => Number.isInteger(n) && n >= 1500 && n <= 2100);
    return {
      ...base,
      kind: "scale",
      scaleLabel: (n) => (years ? `${n} ou après` : `${n.toLocaleString("fr-FR")} ou plus`),
    };
  }

  if (entry.fonction === "Comparaison") {
    const groups = orderGroups(entry);
    if (groups) {
      for (const c of characters) {
        const values = rawList(c, field, false);
        const group = groups.find((g) => values.some((v) => rankInOrderedList(v, g.leaves, entry.orderLabelEquivalence) !== -1));
        add(c.id, group ? [group.label] : []);
      }
      return { ...base, kind: "values", scaleLabel: String };
    }
    const order = flattenFieldOrder(entry.order);
    const ranks = new Map(
      characters.map((c) => [c.id, rankInOrderedList(rawList(c, field, false)[0], order, entry.orderLabelEquivalence)])
    );
    if (new Set([...ranks.values()].filter((r) => r !== -1)).size > MAX_ORDERED_VALUES) {
      for (const [id, rank] of ranks) cells.set(id, rank === -1 ? null : { values: new Set(), num: rank });
      return { ...base, kind: "scale", scaleLabel: (n) => `à partir de ${order[n] ?? "?"}` };
    }
  }

  const multi = entry.fonction === "Multivalue";
  for (const c of characters) add(c.id, rawList(c, field, multi));
  // Accord en genre (« Décédé » / « Décédée ») : une seule valeur, au masculin.
  for (const feminine of [...labels.keys()]) {
    const masculine = feminine.slice(0, -1);
    if (!feminine.endsWith("e") || !labels.has(masculine)) continue;
    labels.delete(feminine);
    for (const cell of cells.values()) if (cell?.values.delete(feminine)) cell.values.add(masculine);
  }
  return { ...base, kind: "values", scaleLabel: String };
}

/** Prépare les réponses pour les persos de la grille. */
export function buildQuiEstCeIndex(characters: Character[], fieldMapping: FieldMapping | undefined): QuiEstCeIndex {
  const index: QuiEstCeIndex = new Map();
  for (const field of quiEstCeFields(fieldMapping)) {
    const indexed = indexField(field, fieldMapping![field], characters);
    const unknown = [...indexed.cells.values()].filter((c) => c === null).length;
    if (unknown <= characters.length * MAX_UNKNOWN_SHARE) index.set(field, indexed);
  }
  return index;
}

export function answerFor(index: QuiEstCeIndex, id: string, q: QuiEstCeQuestion): QuiEstCeAnswer {
  const cell = index.get(q.field)?.cells.get(id);
  if (!cell) return "unknown";
  if (q.op === "is") return cell.values.has(String(q.value)) ? "yes" : "no";
  return cell.num !== null && cell.num >= Number(q.value) ? "yes" : "no";
}

/** Texte court de la valeur demandée. */
export function questionValueLabel(index: QuiEstCeIndex, q: QuiEstCeQuestion): string {
  const field = index.get(q.field);
  if (!field) return String(q.value);
  return q.op === "min" ? field.scaleLabel(Number(q.value)) : (field.labels.get(String(q.value)) ?? String(q.value));
}

/** Question complète : « C'est une femme ? », « Affiliation : Zaun ? ». */
export function questionText(index: QuiEstCeIndex, q: QuiEstCeQuestion): string {
  const value = questionValueLabel(index, q);
  if (q.field === "gender") {
    const gender = classifyGenderValue(value);
    if (gender) return gender === "male" ? "C'est un homme ?" : "C'est une femme ?";
  }
  return `${index.get(q.field)?.header ?? q.field} : ${value} ?`;
}

/** Portraits encore debout : même réponse que le perso secret à chaque question, et pas déjà proposés. */
export function standingIds(
  index: QuiEstCeIndex,
  ids: string[],
  targetId: string,
  asked: QuiEstCeQuestion[],
  wrong: string[]
): string[] {
  return ids.filter(
    (id) => !wrong.includes(id) && asked.every((q) => answerFor(index, id, q) === answerFor(index, targetId, q))
  );
}

/** Seuils (au plus 3) qui coupent les portraits debout en parts à peu près égales. */
function thresholds(numbers: number[]): number[] {
  const sorted = [...numbers].sort((a, b) => a - b);
  const cuts = [...new Set(sorted)].slice(1);
  if (cuts.length <= 3) return cuts;
  const picked = [0.25, 0.5, 0.75].map((share) => {
    const at = sorted[Math.floor(sorted.length * share)];
    return at === sorted[0] ? cuts[0] : at;
  });
  return [...new Set(picked)];
}

/** Questions utiles, par colonne : seulement celles qui peuvent retourner au moins un portrait. */
export function availableQuestions(index: QuiEstCeIndex, standing: string[]): QuiEstCeFieldOptions[] {
  const out: QuiEstCeFieldOptions[] = [];
  for (const { field, header, kind, cells } of index.values()) {
    const known = standing.flatMap((id) => cells.get(id) ?? []);
    let questions: QuiEstCeQuestion[];
    if (kind === "scale") {
      const nums = known.flatMap((c) => (c.num !== null ? [c.num] : []));
      // Tous les chiffres sont égaux mais certains persos n'en ont pas : le plus petit sert de seuil.
      const cuts = nums.length < standing.length && nums.length > 0 ? [Math.min(...nums), ...thresholds(nums)] : thresholds(nums);
      questions = cuts.map((value) => ({ field, op: "min", value }));
    } else {
      const counts = new Map<string, number>();
      for (const c of known) for (const v of c.values) counts.set(v, (counts.get(v) ?? 0) + 1);
      // « Oui / Non » : une seule des deux questions suffit.
      if (counts.has("oui")) counts.delete("non");
      const min = standing.length > SINGLE_VALUE_FROM ? 2 : 1;
      const shared = [...counts].filter(([, n]) => n >= min && n < standing.length);
      questions = shared
        .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
        .slice(0, MAX_OPTIONS)
        .map(([value]) => ({ field, op: "is", value }));
    }
    const options = questions
      .filter((q) => new Set(standing.map((id) => answerFor(index, id, q))).size > 1)
      .map((question) => ({ question, label: questionValueLabel(index, question) }));
    if (kind === "values") options.sort((a, b) => a.label.localeCompare(b.label, "fr"));
    if (options.length > 0) out.push({ field, header, options });
  }
  return out;
}

function shuffle<T>(list: T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Compose la grille : le perso secret + des portraits tirés dans `pools` (par ordre de préférence).
 * Deux persos impossibles à distinguer avec les questions ne sont mis ensemble que s'il n'y a pas
 * assez d'autres portraits.
 */
export function buildQuiEstCeGrid(
  target: Character,
  pools: Character[][],
  fieldMapping: FieldMapping | undefined,
  random: () => number,
  size: number = QUIESTCE_GRID_SIZE
): string[] {
  const fields = quiEstCeFields(fieldMapping);
  const signature = (c: Character) =>
    fields.map((f) => rawList(c, f, fieldMapping?.[f]?.fonction === "Multivalue").map(norm).sort().join(",")).join("|");
  const taken = new Set([target.id]);
  const signatures = new Set([signature(target)]);
  const ids = [target.id];
  const twins: string[] = [];
  for (const pool of pools) {
    for (const c of shuffle(pool, random)) {
      if (ids.length >= size) break;
      if (taken.has(c.id)) continue;
      taken.add(c.id);
      const s = signature(c);
      if (signatures.has(s)) {
        twins.push(c.id);
        continue;
      }
      signatures.add(s);
      ids.push(c.id);
    }
  }
  return shuffle([...ids, ...twins.slice(0, size - ids.length)], random);
}
