/**
 * Mode « Grille » : grille 3×3, un critère par ligne et un par colonne, tirés des
 * colonnes du jeu (JSON `"gridFields": [...]` de l'univers). Chaque case se remplit
 * avec un personnage qui coche les deux critères ; un personnage ne sert qu'une fois.
 *
 * Le générateur garantit que chaque case a au moins MIN_CELL_ANSWERS réponses et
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

/** Un critère doit concerner au moins ce nombre de personnages. */
const MIN_VALUE_COUNT = 5;
/** …et pas plus de cette part des personnages (sinon trop facile, ex. Mana). */
const MAX_VALUE_SHARE = 0.6;
/** Critère « précis » (faction, espèce…) : au plus cette part des personnages. */
const NARROW_SHARE = 0.15;
/** Critères précis minimum dans une grille (dont au moins un en ligne et un en colonne). */
const MIN_NARROW = 3;
/** Réponses minimum par case. */
export const MIN_CELL_ANSWERS = 2;
/** Réponses maximum par case (au-delà, la case est trop facile). */
export const MAX_CELL_ANSWERS = 30;
/** Valeurs jamais utilisées comme critère. */
const IGNORED_VALUES = new Set(["inconnu", "inconnue", "?", ""]);
/** Tranches pour les colonnes chiffrées (ex. année de sortie). */
const NUMBER_BUCKETS = 3;

function valuesOf(c: Character, field: string): unknown[] {
  const v = (c as unknown as Record<string, unknown>)[field];
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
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
        .map((c) => ({ id: c.id, n: Number(valuesOf(c, field)[0]) }))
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
    const byValue = new Map<string, Set<string>>();
    for (const c of characters) {
      for (const raw of valuesOf(c, field)) {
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
 * au plus 2 critères par colonne du jeu, au moins MIN_NARROW critères précis, chaque case avec MIN_CELL_ANSWERS à MAX_CELL_ANSWERS
 * réponses, et 9 personnages différents possibles pour toute la grille.
 */
export function generateGridPuzzle(
  criteria: GridCriterion[],
  characters: Character[],
  random: () => number = Math.random,
  avoid?: { rows: string[]; cols: string[] }
): GridPuzzle | null {
  const avoidKey = avoid ? [...avoid.rows, ...avoid.cols].sort().join("|") : "";
  for (let attempt = 0; attempt < 4000; attempt++) {
    const pool = shuffle(criteria, random);
    const rows: GridCriterion[] = [];
    const cols: GridCriterion[] = [];
    const perField = new Map<string, number>();
    const rowFields = new Set<string>();
    const colFields = new Set<string>();
    for (const c of pool) {
      if ((perField.get(c.field) ?? 0) >= 2) continue;
      const canRow = rows.length < 3 && !colFields.has(c.field);
      const canCol = cols.length < 3 && !rowFields.has(c.field);
      const fits = (other: GridCriterion[]) =>
        other.every((o) => {
          const n = [...c.matches].filter((id) => o.matches.has(id)).length;
          // même valeur dans deux colonnes (ex. Faction Darkin × Espèce Darkin) : trop évident
          return n >= MIN_CELL_ANSWERS && o.label !== c.label;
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
    if (narrowRows + narrowCols < MIN_NARROW || narrowRows === 0 || narrowCols === 0) continue;
    const key = [...rows, ...cols].map((c) => c.id).sort().join("|");
    if (key === avoidKey) continue;
    const puzzle = buildGridPuzzle(
      criteria,
      rows.map((r) => r.id),
      cols.map((c) => c.id),
      characters
    );
    if (!puzzle) continue;
    if (puzzle.answers.some((a) => a.length < MIN_CELL_ANSWERS || a.length > MAX_CELL_ANSWERS)) continue;
    if (!hasDistinctSolution(puzzle.answers)) continue;
    return puzzle;
  }
  return null;
}
