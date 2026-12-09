/**
 * Mode « Grille » : grille 3×3, un critère par ligne et un par colonne, tirés des
 * colonnes du jeu (JSON `"gridFields": [...]` de l'univers). Chaque case se remplit
 * avec un personnage qui coche les deux critères ; un personnage ne sert qu'une fois.
 *
 * Le générateur garantit que chaque case a au moins une réponse (deux dès que possible) et
 * que la grille entière est résoluble avec 9 personnages différents (couplage).
 * Client-safe (logique pure).
 */
import type { Character, FieldMapping } from "@/types/game";

export interface GridCriterion {
  /** `<champ>=<valeur>` ou `<champ>#<min>-<max>` pour une tranche de nombres. */
  id: string;
  field: string;
  /** Petit titre (en-tête de la colonne du jeu, ex. « Faction »). */
  header: string;
  /** Valeur affichée (ex. « Noxus », « 2009–2010 »). */
  label: string;
  /** Ids des personnages qui cochent le critère. */
  matches: Set<string>;
}

export interface GridPuzzle {
  rows: GridCriterion[];
  cols: GridCriterion[];
  /** Réponses possibles par case (index = ligne * 3 + colonne), triées par nom. */
  answers: string[][];
}

/** Un critère doit concerner au moins ce nombre de personnages (niveau le plus souple). */
const MIN_VALUE_COUNT = 3;
/** …et pas plus de cette part des personnages (niveau le plus souple). */
const MAX_VALUE_SHARE = 0.85;
/** Critère « précis » (faction, espèce…) : au plus cette part des personnages. */
const NARROW_SHARE = 0.15;
/**
 * Exigences de la grille, de la plus stricte à la plus souple. Le générateur essaie
 * chaque niveau dans l'ordre : les grands univers (LoL, One Piece…) restent au premier,
 * les petits ou ceux avec peu de colonnes (Marvel Rivals, Clair Obscur…) descendent.
 * - minCount / maxShare : taille d'un critère (sinon trop rare / trop facile, ex. Mana) ;
 * - minNarrow : critères précis minimum (dont au moins un en ligne et un en colonne) ;
 * - minCell / maxCell : réponses minimum / maximum par case.
 */
const LEVELS = [
  { minCount: 5, maxShare: 0.6, minNarrow: 3, minCell: 2, maxCell: 30 },
  { minCount: 3, maxShare: 0.75, minNarrow: 2, minCell: 2, maxCell: 30 },
  { minCount: 3, maxShare: MAX_VALUE_SHARE, minNarrow: 1, minCell: 1, maxCell: 60 },
];
/** Réponses minimum par case au niveau le plus strict. */
export const MIN_CELL_ANSWERS = LEVELS[0].minCell;
/** Réponses maximum par case au niveau le plus strict (au-delà, la case est trop facile). */
export const MAX_CELL_ANSWERS = LEVELS[0].maxCell;
/** Valeurs jamais utilisées comme critère. */
const IGNORED_VALUES = new Set([
  "inconnu",
  "inconnue",
  "?",
  "",
  "aucun",
  "aucune",
  "aucun(e)",
  "non précisé",
  "non défini",
  "non applicable",
  "indéterminé",
]);
/** Tranches pour les colonnes chiffrées (ex. année de sortie). */
const NUMBER_BUCKETS = 3;

function valuesOf(c: Character, field: string, multivalue = false): unknown[] {
  const v = (c as unknown as Record<string, unknown>)[field];
  if (v === undefined || v === null) return [];
  const list = Array.isArray(v) ? v : [v];
  // Colonnes multi-valeurs écrites en texte (« Homme, Femme ») : une valeur par élément.
  if (!multivalue) return list;
  return list.flatMap((x) => (typeof x === "string" ? x.split(",").map((s) => s.trim()) : [x]));
}

function numberOf(c: Character, field: string): number {
  const v = valuesOf(c, field)[0];
  if (typeof v === "string" && v.trim() === "") return NaN;
  return typeof v === "number" || typeof v === "string" ? Number(v) : NaN;
}

/** Colonnes jamais prises par défaut : méta (difficulté), spoiler (statut) ou trop fines (épisode). */
const DEFAULT_EXCLUDED_FIELDS = new Set(["difficulty", "status", "firstAppearance"]);
/** Types de colonnes prises par défaut (pas les chiffres : tranches « 27–42 » peu parlantes). */
const GRID_FONCTIONS = new Set(["Classique", "Multivalue", "Comparaison"]);

/**
 * Colonnes de la grille quand l'univers n'a pas de `"gridFields"` : toutes les colonnes
 * du jeu (texte, multi-valeurs, ordonnées), sauf difficulté,
 * statut et 1ʳᵉ apparition.
 */
export function defaultGridFields(fieldMapping: FieldMapping | undefined): string[] {
  if (!fieldMapping) return [];
  const out: string[] = [];
  for (const [field, meta] of Object.entries(fieldMapping)) {
    if (DEFAULT_EXCLUDED_FIELDS.has(field) || !GRID_FONCTIONS.has(meta.fonction)) continue;
    out.push(field);
  }
  return out;
}

/** Tous les critères possibles d'un univers. */
export function buildGridCriteria(
  characters: Character[],
  fields: string[],
  fieldMapping: FieldMapping | undefined
): GridCriterion[] {
  const out: GridCriterion[] = [];
  const maxCount = Math.floor(characters.length * MAX_VALUE_SHARE);
  for (const field of fields) {
    const header = fieldMapping?.[field]?.header ?? field;
    const isNumber = fieldMapping?.[field]?.fonction === "ComparaisonChiffre";
    if (isNumber) {
      const nums = characters
        .map((c) => ({ id: c.id, n: numberOf(c, field) }))
        .filter((x) => Number.isFinite(x.n))
        .sort((a, b) => a.n - b.n);
      if (nums.length === 0) continue;
      // Tranches de taille proche, sans couper une même valeur en deux.
      let start = 0;
      for (let b = 0; b < NUMBER_BUCKETS && start < nums.length; b++) {
        let end = b === NUMBER_BUCKETS - 1 ? nums.length : Math.round(((b + 1) * nums.length) / NUMBER_BUCKETS);
        while (end < nums.length && end > 0 && nums[end].n === nums[end - 1].n) end++;
        const slice = nums.slice(start, end);
        if (slice.length >= MIN_VALUE_COUNT) {
          const min = slice[0].n;
          const max = slice[slice.length - 1].n;
          out.push({
            id: `${field}#${min}-${max}`,
            field,
            header,
            label: min === max ? String(min) : `${min}–${max}`,
            matches: new Set(slice.map((x) => x.id)),
          });
        }
        start = end;
      }
      continue;
    }
    const multivalue = fieldMapping?.[field]?.fonction === "Multivalue";
    const byValue = new Map<string, Set<string>>();
    for (const c of characters) {
      for (const raw of valuesOf(c, field, multivalue)) {
        const value = String(raw).trim();
        if (IGNORED_VALUES.has(value.toLowerCase())) continue;
        if (!byValue.has(value)) byValue.set(value, new Set());
        byValue.get(value)!.add(c.id);
      }
    }
    for (const [value, ids] of byValue) {
      if (ids.size < MIN_VALUE_COUNT || ids.size > maxCount) continue;
      out.push({ id: `${field}=${value}`, field, header, label: value, matches: ids });
    }
  }
  return out;
}

/** Vrai si les 9 cases peuvent recevoir 9 personnages différents (couplage biparti). */
export function hasDistinctSolution(answers: string[][]): boolean {
  const owner = new Map<string, number>();
  const tryCell = (cell: number, seen: Set<string>): boolean => {
    for (const id of answers[cell]) {
      if (seen.has(id)) continue;
      seen.add(id);
      const other = owner.get(id);
      if (other === undefined || tryCell(other, seen)) {
        owner.set(id, cell);
        return true;
      }
    }
    return false;
  };
  return answers.every((_, cell) => tryCell(cell, new Set()));
}

function shuffle<T>(arr: T[], random: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cellAnswers(row: GridCriterion, col: GridCriterion, byName: (a: string, b: string) => number): string[] {
  const out: string[] = [];
  for (const id of row.matches) if (col.matches.has(id)) out.push(id);
  return out.sort(byName);
}

/** Construit la grille à partir de 6 critères déjà choisis (ou null si l'un n'existe plus). */
export function buildGridPuzzle(
  criteria: GridCriterion[],
  rowIds: string[],
  colIds: string[],
  characters: Character[]
): GridPuzzle | null {
  const byId = new Map(criteria.map((c) => [c.id, c]));
  const rows = rowIds.map((id) => byId.get(id));
  const cols = colIds.map((id) => byId.get(id));
  if (rows.some((r) => !r) || cols.some((c) => !c) || rows.length !== 3 || cols.length !== 3) return null;
  const names = new Map(characters.map((c) => [c.id, c.name]));
  const byName = (a: string, b: string) => (names.get(a) ?? a).localeCompare(names.get(b) ?? b, "fr");
  const answers: string[][] = [];
  for (const r of rows as GridCriterion[]) for (const c of cols as GridCriterion[]) answers.push(cellAnswers(r, c, byName));
  return { rows: rows as GridCriterion[], cols: cols as GridCriterion[], answers };
}

/**
 * Tire une grille au hasard : lignes et colonnes sur des colonnes du jeu différentes,
 * au plus 2 critères par colonne du jeu, assez de critères précis, chaque case avec ni trop ni trop peu de
 * réponses, et 9 personnages différents possibles pour toute la grille.
 */
export function generateGridPuzzle(
  criteria: GridCriterion[],
  characters: Character[],
  random: () => number = Math.random,
  avoid?: { rows: string[]; cols: string[] }
): GridPuzzle | null {
  for (const level of LEVELS) {
    const maxCount = characters.length * level.maxShare;
    const usable = criteria.filter((c) => c.matches.size >= level.minCount && c.matches.size <= maxCount);
    const puzzle = generateAtLevel(usable, criteria, characters, random, avoid, level);
    if (puzzle) return puzzle;
  }
  return null;
}

function generateAtLevel(
  usable: GridCriterion[],
  criteria: GridCriterion[],
  characters: Character[],
  random: () => number,
  avoid: { rows: string[]; cols: string[] } | undefined,
  level: (typeof LEVELS)[number]
): GridPuzzle | null {
  const avoidKey = avoid ? [...avoid.rows, ...avoid.cols].sort().join("|") : "";
  // Colonne à 2 valeurs (Genre Homme/Femme, Portée…) : une seule fois par grille, sinon
  // la grille ne fait que trier « Homme » et « Femme ».
  const valuesPerField = new Map<string, number>();
  for (const c of usable) valuesPerField.set(c.field, (valuesPerField.get(c.field) ?? 0) + 1);
  const maxPerField = (field: string) => ((valuesPerField.get(field) ?? 0) <= 2 ? 1 : 2);
  for (let attempt = 0; attempt < 4000; attempt++) {
    const pool = shuffle(usable, random);
    const rows: GridCriterion[] = [];
    const cols: GridCriterion[] = [];
    const perField = new Map<string, number>();
    const rowFields = new Set<string>();
    const colFields = new Set<string>();
    for (const c of pool) {
      if ((perField.get(c.field) ?? 0) >= maxPerField(c.field)) continue;
      const canRow = rows.length < 3 && !colFields.has(c.field);
      const canCol = cols.length < 3 && !rowFields.has(c.field);
      const fits = (other: GridCriterion[]) =>
        other.every((o) => {
          const n = [...c.matches].filter((id) => o.matches.has(id)).length;
          // même valeur dans deux colonnes (ex. Faction Darkin × Espèce Darkin) : trop évident
          return n >= level.minCell && o.label !== c.label;
        });
      let put: "row" | "col" | null = null;
      const preferRow = random() < 0.5;
      if (preferRow ? canRow && fits(cols) : canCol && fits(rows)) put = preferRow ? "row" : "col";
      else if (preferRow ? canCol && fits(rows) : canRow && fits(cols)) put = preferRow ? "col" : "row";
      if (!put) continue;
      (put === "row" ? rows : cols).push(c);
      (put === "row" ? rowFields : colFields).add(c.field);
      perField.set(c.field, (perField.get(c.field) ?? 0) + 1);
      if (rows.length === 3 && cols.length === 3) break;
    }
    if (rows.length !== 3 || cols.length !== 3) continue;
    const narrowMax = characters.length * NARROW_SHARE;
    const isNarrow = (c: GridCriterion) => c.matches.size <= narrowMax;
    const narrowRows = rows.filter(isNarrow).length;
    const narrowCols = cols.filter(isNarrow).length;
    if (narrowRows + narrowCols < level.minNarrow || narrowRows === 0 || narrowCols === 0) continue;
    const key = [...rows, ...cols].map((c) => c.id).sort().join("|");
    if (key === avoidKey) continue;
    const puzzle = buildGridPuzzle(
      criteria,
      rows.map((r) => r.id),
      cols.map((c) => c.id),
      characters
    );
    if (!puzzle) continue;
    if (puzzle.answers.some((a) => a.length < level.minCell || a.length > level.maxCell)) continue;
    if (!hasDistinctSolution(puzzle.answers)) continue;
    return puzzle;
  }
  return null;
}
