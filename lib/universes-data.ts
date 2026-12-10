import { resolveUniverseCategory, type UniverseCategory } from "@/lib/universe-categories";
import type { Character, FieldMapping, SpecificSymbolEntry, UniverseData } from "@/types/game";
import { stripAccents } from "@/lib/utils";
import {
  CHARACTER_IMAGE_EXTENSIONS,
  COMPOSITE_CHARACTER_IMAGES,
  COMPOSITE_ID_SEPARATOR,
  characterImageUniverse,
} from "@/lib/character-image";
import fs from "fs";
import path from "path";
import { universeNeedsSetup } from "@/lib/spoiler-progress";
import { defaultGridFields } from "@/lib/grid";

const DATA_DIR = path.join(process.cwd(), "data");
const PUBLIC_UNIVERSES_DIR = path.join(process.cwd(), "public", "universes");

const IMAGE_EXTENSIONS = ["webp", "png", "jpg", "svg"] as const;

const SPECIFIC_SYMBOL_EXTENSIONS = [".svg", ".webp", ".png", ".gif", ".jpg", ".jpeg"] as const;

function extPriority(ext: string): number {
  const i = SPECIFIC_SYMBOL_EXTENSIONS.indexOf(ext.toLowerCase() as (typeof SPECIFIC_SYMBOL_EXTENSIONS)[number]);
  return i === -1 ? 99 : i;
}

/**
 * Univers qui affichent les symboles d'un autre univers (même dossier d'images).
 * Les symboles propres à l'univers (s'il en a) passent avant ceux de la source.
 */
const SPECIFIC_SYMBOLS_SHARED_FROM: Record<string, string> = {
  "one-piece-manga": "one-piece-anime",
  "cyberpunk-2077": "cyberpunk",
  "cyberpunk-edgerunners": "cyberpunk",
  "mcu": "marvel-cineverse",
  "ssu": "marvel-cineverse",
  "x-men-fox": "marvel-cineverse",
  "quatre-fantastiques-fox": "marvel-cineverse",
  "spider-man-raimi": "marvel-cineverse",
  "amazing-spider-man": "marvel-cineverse",
  "spider-verse": "marvel-cineverse",
  "marvel-independants": "marvel-cineverse",
};

/** Aligné sur `normalizeComparable` dans specific-symbols-display (accents retirés, espaces → tirets). */
function symbolStem(filename: string): string {
  const ext = path.extname(filename);
  return stripAccents(path.basename(filename, ext))
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-");
}

/**
 * Liste les images de public/universes/{id}/specific-symbols/ :
 * - à la racine : nom du fichier sans extension = mot remplacé dans toutes les colonnes ;
 * - dans un sous-dossier `{clé du champ}/` (ex. `haki/`, `affiliation/`) : seulement dans cette colonne.
 * Insensible aux accents et aux majuscules, espaces → tirets.
 */
export function readSpecificSymbols(universeId: string): SpecificSymbolEntry[] {
  const out: SpecificSymbolEntry[] = [];
  const seen = new Set<string>();
  const sources = [universeId];
  const shared = SPECIFIC_SYMBOLS_SHARED_FROM[universeId];
  if (shared) sources.push(shared);
  for (const sourceId of sources) {
    try {
      const dir = path.join(PUBLIC_UNIVERSES_DIR, sourceId, "specific-symbols");
      if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) continue;
      const allowedExt = new Set<string>(SPECIFIC_SYMBOL_EXTENSIONS);
      const files: { filename: string; field?: string }[] = [];
      for (const f of fs.readdirSync(dir)) {
        if (f.startsWith(".")) continue;
        const full = path.join(dir, f);
        if (fs.statSync(full).isDirectory()) {
          for (const g of fs.readdirSync(full)) {
            if (!g.startsWith(".") && allowedExt.has(path.extname(g).toLowerCase())) {
              files.push({ filename: g, field: f });
            }
          }
        } else if (allowedExt.has(path.extname(f).toLowerCase())) {
          files.push({ filename: f });
        }
      }
      const mapped = files.map((x) => ({
        ...x,
        stem: symbolStem(x.filename),
        ext: path.extname(x.filename).toLowerCase(),
      }));
      mapped.sort((a, b) => {
        const fa = a.field ?? "";
        const fb = b.field ?? "";
        if (fa !== fb) return fa.localeCompare(fb, "fr");
        if (a.stem !== b.stem) return a.stem.localeCompare(b.stem, "fr");
        return extPriority(a.ext) - extPriority(b.ext);
      });
      for (const m of mapped) {
        const key = `${m.field ?? ""}/${m.stem}`;
        if (!m.stem || seen.has(key)) continue;
        seen.add(key);
        const rel = m.field ? `${m.field}/${m.filename}` : m.filename;
        out.push({
          stem: m.stem,
          filename: m.filename,
          url: assetPath(`/universes/${sourceId}/specific-symbols/${rel}`),
          ...(m.field && { field: m.field }),
        });
      }
    } catch {
      /* dossier illisible : on ignore */
    }
  }
  return out;
}

function getBasePath(): string {
  return (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_BASE_PATH) || "";
}

function assetPath(relative: string): string {
  const base = getBasePath();
  return base ? `${base}${relative.startsWith("/") ? relative : `/${relative}`}` : relative;
}

function detectImageInDir(dir: string, baseName: string, universeId: string): string | undefined {
  const extensions = ["webp", "png", "jpg", "svg", "ico"] as const;
  for (const ext of extensions) {
    const filePath = path.join(dir, `${baseName}.${ext}`);
    if (fs.existsSync(filePath)) return assetPath(`/universes/${universeId}/${baseName}.${ext}`);
  }
  return undefined;
}

/** Ids of characters that have an image in public/universes/<id>/characters/. Server-only. */
export function getCharacterImageIds(universeId: string): string[] {
  const composite = COMPOSITE_CHARACTER_IMAGES[universeId];
  if (composite) {
    return composite.flatMap((source) =>
      getCharacterImageIds(source).map((id) => `${source}${COMPOSITE_ID_SEPARATOR}${id}`),
    );
  }
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, characterImageUniverse(universeId), "characters");
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return [];
    const exts = new Set<string>(CHARACTER_IMAGE_EXTENSIONS.map((e) => `.${e}`));
    return Array.from(
      new Set(
        fs
          .readdirSync(dir)
          .filter((f) => exts.has(path.extname(f).toLowerCase()))
          .map((f) => path.basename(f, path.extname(f)))
      )
    );
  } catch {
    return [];
  }
}

/**
 * Vrai si public/universes/<id>/characters/ contient au moins une image : la silhouette
 * floutée est alors le dernier indice et le mode « Photo pixelisée » est activé.
 */
function hasCharacterImages(universeId: string): boolean {
  const composite = COMPOSITE_CHARACTER_IMAGES[universeId];
  if (composite) return composite.some(hasCharacterImages);
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, characterImageUniverse(universeId), "characters");
    if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return false;
    const exts = new Set<string>(CHARACTER_IMAGE_EXTENSIONS.map((e) => `.${e}`));
    return fs.readdirSync(dir).some((f) => exts.has(path.extname(f).toLowerCase()));
  } catch {
    return false;
  }
}

function detectBackgroundImage(universeId: string): string | undefined {
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, universeId);
    if (!fs.existsSync(dir)) return undefined;
    return detectImageInDir(dir, "background", universeId);
  } catch {
    // ignore
  }
  return undefined;
}

function detectIcon(universeId: string): string | undefined {
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, universeId);
    if (!fs.existsSync(dir)) return undefined;
    return detectImageInDir(dir, "icon", universeId);
  } catch {
    // ignore
  }
  return undefined;
}

function detectBanner(universeId: string): string | undefined {
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, universeId);
    if (!fs.existsSync(dir)) return undefined;
    return detectImageInDir(dir, "banner", universeId);
  } catch {
    // ignore
  }
  return undefined;
}

function detectLogo(universeId: string): string | undefined {
  try {
    const dir = path.join(PUBLIC_UNIVERSES_DIR, universeId);
    if (!fs.existsSync(dir)) return undefined;
    return detectImageInDir(dir, "logo", universeId);
  } catch {
    // ignore
  }
  return undefined;
}

function isValidUniverseJson(obj: unknown): obj is { id: string; name: string; characters: unknown[] } {
  if (!obj || typeof obj !== "object") return false;
  const o = obj as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.name === "string" &&
    Array.isArray(o.characters)
  );
}

export interface UniverseListItem {
  id: string;
  name: string;
  icon?: string;
  banner?: string;
  logo?: string;
  /**
   * Mode « Photo pixelisée » activé : automatique dès que l'univers a des images de persos
   * (désactivable avec `"blurMode": false` dans le JSON). Les persos sans image sont exclus du tirage.
   */
  blurMode?: boolean;
  /** Mode « Citation » activé (fichier data/quotes/<id>.json avec au moins une citation). */
  quoteMode?: boolean;
  /** Mode « Emoji » activé (fichier data/emojis/<id>.json avec au moins un personnage). */
  emojiMode?: boolean;
  /** Mode « Fruit du démon » activé (colonne `devilFruit` avec au moins un fruit nommé). */
  fruitMode?: boolean;
  /** Mode « Musique » activé (fichier data/music/<id>.json avec au moins une musique). */
  musicMode?: boolean;
  /** Mode « Grille » : colonnes utilisées comme critères (JSON `"gridFields"`, sinon colonnes par défaut). */
  /** Mode « Opening » activé (fichier data/openings/<id>.json avec au moins un extrait). */
  openingMode?: boolean;
  /** Mode « Grille » : colonnes du jeu utilisées comme critères (JSON `"gridFields": [...]`). */
  gridFields?: string[];
  /** Écran de setup (progression et/ou difficulté) avant de jouer. */
  needsSetup?: boolean;
  /** Type d'univers (section de l'accueil), voir lib/universe-categories.ts. */
  category: UniverseCategory;
}

/** Lien d'entrée du mode dle : le setup seulement si l'univers en a un, sinon le jeu directement. */
export function getUniverseEntryHref(u: Pick<UniverseListItem, "id" | "needsSetup">): string {
  return u.needsSetup ? `/game/${u.id}/setup` : `/game/${u.id}`;
}

/**
 * Returns list of universes from JSON files in data/ that have id, name, and characters.
 * Includes icon and banner when present in public/universes/{id}/.
 * Only call from server (Node) / generateStaticParams / Server Components.
 */
export function getUniverses(): UniverseListItem[] {
  if (typeof window !== "undefined") return [];
  const result: UniverseListItem[] = [];
  try {
    const files = fs.readdirSync(DATA_DIR);
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const filePath = path.join(DATA_DIR, file);
      const stat = fs.statSync(filePath);
      if (!stat.isFile()) continue;
      try {
        const raw = fs.readFileSync(filePath, "utf-8");
        const data = JSON.parse(raw) as unknown;
        if (isValidUniverseJson(data)) {
          const item: UniverseListItem = {
            id: data.id,
            name: data.name,
            category: resolveUniverseCategory(data.id, (data as Record<string, unknown>).category),
          };
          const icon = detectIcon(data.id);
          if (icon) item.icon = icon;
          const banner = detectBanner(data.id);
          if (banner) item.banner = banner;
          const logo = detectLogo(data.id);
          if (logo) item.logo = logo;
          if ((data as Record<string, unknown>).blurMode !== false && hasCharacterImages(data.id)) {
            item.blurMode = true;
          }
          if (Object.keys(getUniverseQuotes(data.id)).length > 0) item.quoteMode = true;
          if (Object.keys(getUniverseEmojis(data.id)).length > 0) item.emojiMode = true;
          if (Object.keys(buildFruitClues(data as unknown as UniverseData)).length > 0) item.fruitMode = true;
          if (Object.keys(getUniverseMusic(data.id)).length > 0) item.musicMode = true;
          // Mode « Grille » : présent partout ; `"gridFields": [...]` choisit les colonnes,
          // `"gridFields": false` le désactive, sinon colonnes du jeu par défaut.
          const rawGridFields = (data as Record<string, unknown>).gridFields;
          const gridFields =
            Array.isArray(rawGridFields) && rawGridFields.every((f) => typeof f === "string")
              ? (rawGridFields as string[])
              : rawGridFields === false
                ? []
                : defaultGridFields((data as unknown as UniverseData).fieldMapping);
          if (gridFields.length >= 2) item.gridFields = gridFields;
          if ((getUniverseOpenings(data.id)?.tracks.length ?? 0) > 0) item.openingMode = true;
          if (universeNeedsSetup(data as unknown as UniverseData)) item.needsSetup = true;
          result.push(item);
        }
      } catch {
        // skip invalid or non-universe JSON
      }
    }
  } catch {
    // no data dir or read error
  }
  return result;
}

/** Indices du mode « Fruit du démon » pour un personnage. */
export interface FruitClue {
  /** Nom(s) japonais du ou des fruits (ex. « Gomu Gomu no Mi », « Ryu Ryu no Mi modèle Ptéranodon »). */
  fruits: string[];
  /** Type de fruit (Paramecia, Logia...). */
  type?: string;
  /** Pouvoir du fruit, en français (indice 2 des données One Piece). */
  power?: string;
  affiliation?: string;
}

/** Fruits sans vrai nom : « ? » (pas encore révélé) et les SMILE (tous le même nom). */
function isNamedFruit(name: string): boolean {
  const n = name.trim();
  return n !== "" && n !== "?" && !/^smile\b/i.test(n);
}

function buildFruitClues(data: UniverseData): Record<string, FruitClue> {
  if (!data.fieldMapping?.devilFruit) return {};
  const result: Record<string, FruitClue> = {};
  for (const c of data.characters ?? []) {
    const raw = c.devilFruit;
    const list = (Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : []).filter(
      (f): f is string => typeof f === "string" && isNamedFruit(f)
    );
    if (list.length === 0) continue;
    const clue: FruitClue = { fruits: list };
    if (typeof c.devilFruitType === "string" && c.devilFruitType.trim()) clue.type = c.devilFruitType.trim();
    if (typeof c.hint2 === "string" && c.hint2.trim()) clue.power = c.hint2.trim();
    if (typeof c.affiliation === "string" && c.affiliation.trim()) clue.affiliation = c.affiliation.trim();
    result[c.id] = clue;
  }
  return result;
}

/**
 * Indices du mode « Fruit du démon », par id de personnage : seulement les persos qui ont un fruit
 * nommé (ni « ? » ni SMILE). Server-only.
 */
export function getUniverseFruits(universeId: string): Record<string, FruitClue> {
  const data = getUniverseData(universeId);
  return data ? buildFruitClues(data) : {};
}

/**
 * Emojis du mode « Emoji » : data/emojis/<universeId>.json
 * (`{ "emojis": { "<characterId>": ["😀", "…"] } }`, du plus vague au plus précis). Server-only.
 */
export function getUniverseEmojis(universeId: string): Record<string, string[]> {
  if (typeof window !== "undefined") return {};
  try {
    const filePath = path.join(DATA_DIR, "emojis", `${universeId}.json`);
    if (!fs.existsSync(filePath)) return {};
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8")) as { emojis?: unknown };
    if (!data.emojis || typeof data.emojis !== "object") return {};
    const result: Record<string, string[]> = {};
    for (const [id, list] of Object.entries(data.emojis as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const emojis = list.filter((e): e is string => typeof e === "string" && e.trim() !== "");
      if (emojis.length > 0) result[id] = emojis;
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Musiques du mode « Musique » : data/music/<universeId>.json
 * (`{ "tracks": { "<characterId>": "<fichier>" } }`, fichiers dans public/universes/<id>/music/).
 * Renvoie l'URL publique de l'extrait par id de personnage. Server-only.
 */
export interface OpeningAnswer {
  label: string;
  /** Saga / saison, pour grouper les boutons. */
  group?: string;
}

export interface OpeningTrack {
  id: string;
  /** « Opening 3 », « Shippuden Opening 5 », « Ending 2 »… */
  label: string;
  title: string;
  /** Réponses acceptées (arcs ou saisons couverts par le générique). */
  accepted: string[];
  src: string;
}

export interface UniverseOpenings {
  /** « arc » ou « saison ». */
  answerLabel: string;
  note?: string;
  answers: OpeningAnswer[];
  tracks: OpeningTrack[];
}

/** Mode « Opening » : data/openings/<id>.json (scripts/openings/build-openings.mjs). */
export function getUniverseOpenings(universeId: string): UniverseOpenings | null {
  if (typeof window !== "undefined") return null;
  try {
    const filePath = path.join(DATA_DIR, "openings", `${universeId}.json`);
    if (!fs.existsSync(filePath)) return null;
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8")) as {
      answerLabel?: string;
      note?: string;
      answers?: OpeningAnswer[];
      tracks?: { id: string; label: string; title: string; accepted: string[]; file: string }[];
    };
    const tracks: OpeningTrack[] = [];
    for (const t of data.tracks ?? []) {
      if (!t.file || !fs.existsSync(path.join(PUBLIC_UNIVERSES_DIR, universeId, "openings", t.file))) continue;
      tracks.push({
        id: t.id,
        label: t.label,
        title: t.title,
        accepted: t.accepted,
        src: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/universes/${universeId}/openings/${t.file}`,
      });
    }
    return {
      answerLabel: data.answerLabel ?? "arc",
      ...(data.note ? { note: data.note } : {}),
      answers: data.answers ?? [],
      tracks,
    };
  } catch {
    return null;
  }
}

export function getUniverseMusic(universeId: string): Record<string, string> {
  if (typeof window !== "undefined") return {};
  try {
    const filePath = path.join(DATA_DIR, "music", `${universeId}.json`);
    if (!fs.existsSync(filePath)) return {};
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8")) as { tracks?: unknown };
    if (!data.tracks || typeof data.tracks !== "object") return {};
    const result: Record<string, string> = {};
    for (const [id, file] of Object.entries(data.tracks as Record<string, unknown>)) {
      if (typeof file !== "string" || file.trim() === "") continue;
      if (!fs.existsSync(path.join(PUBLIC_UNIVERSES_DIR, universeId, "music", file))) continue;
      result[id] = `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/universes/${universeId}/music/${file}`;
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Citations du mode « Citation » : data/quotes/<universeId>.json
 * (`{ "quotes": { "<characterId>": ["…", "…"] } }`). Server-only.
 */
export function getUniverseQuotes(universeId: string): Record<string, string[]> {
  if (typeof window !== "undefined") return {};
  try {
    const filePath = path.join(DATA_DIR, "quotes", `${universeId}.json`);
    if (!fs.existsSync(filePath)) return {};
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8")) as { quotes?: unknown };
    if (!data.quotes || typeof data.quotes !== "object") return {};
    const result: Record<string, string[]> = {};
    for (const [id, list] of Object.entries(data.quotes as Record<string, unknown>)) {
      if (!Array.isArray(list)) continue;
      const quotes = list.filter((q): q is string => typeof q === "string" && q.trim() !== "");
      if (quotes.length > 0) result[id] = quotes;
    }
    return result;
  } catch {
    return {};
  }
}

/**
 * Loads full universe data by id. Expects file data/{universeId}.json.
 * Only call from server.
 */
export function getUniverseData(universeId: string): UniverseData | null {
  if (typeof window !== "undefined") return null;
  try {
    const filePath = path.join(DATA_DIR, `${universeId}.json`);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf-8");
    const data = JSON.parse(raw) as unknown;
    if (!isValidUniverseJson(data)) return null;
    const characters = data.characters as Character[];
    const o = data as Record<string, unknown>;
    const backgroundImage = detectBackgroundImage(data.id);
    const specificSymbols = readSpecificSymbols(data.id);
    const fieldMapping =
      o.fieldMapping && typeof o.fieldMapping === "object" && !Array.isArray(o.fieldMapping)
        ? (o.fieldMapping as FieldMapping)
        : undefined;
    const hintInterval =
      typeof o.hintInterval === "number" && Number.isFinite(o.hintInterval) && o.hintInterval > 0
        ? Math.floor(o.hintInterval)
        : undefined;
    return {
      id: data.id,
      name: data.name,
      characters,
      ...(fieldMapping && Object.keys(fieldMapping).length > 0 && { fieldMapping }),
      ...(hintInterval !== undefined && { hintInterval }),
      // Silhouette floutée = toujours le dernier indice, pour tout univers qui a des images
      // de persos (désactivable avec "silhouetteHint": false dans le JSON).
      ...(o.silhouetteHint !== false && hasCharacterImages(data.id) && { silhouetteHint: true }),
      ...(backgroundImage && { backgroundImage }),
      schema: Array.isArray(o.schema) ? (o.schema as UniverseData["schema"]) : undefined,
      ...(specificSymbols.length > 0 && { specificSymbols }),
    };
  } catch {
    return null;
  }
}
