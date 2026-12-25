import type { GameModeKind, GameModeLink, GameModes } from "@/types/game-modes";
import { getUniverseEntryHref, getUniverses } from "@/lib/universes-data";
import { getLogoQuizPack, getLogoQuizPacks } from "@/lib/logo-quiz-data";
import { getAbilityUniverseIds } from "@/lib/abilities-data";
import { getAbilitySoundUniverseIds } from "@/lib/ability-sounds-data";
import { getSplashUniverseIds } from "@/lib/splashes-data";
import { getItemUniverseIds } from "@/lib/items-data";
import { getSkinLineUniverseIds } from "@/lib/skinlines-data";
import { getImplantUniverseIds } from "@/lib/implants-data";
import { getIconicWeaponUniverseIds } from "@/lib/iconic-weapons-data";
import { getFusionUniverseIds } from "@/lib/fusions-data";
import { getTitanUniverseIds } from "@/lib/titans-data";
import { getArenaUniverseIds } from "@/lib/arenas-data";
import { getTechniqueUniverseIds } from "@/lib/techniques-data";
import { getNevronUniverseIds } from "@/lib/nevrons-data";
import { getNenUniverseIds } from "@/lib/nen-data";
import { getFriseUniverseIds } from "@/lib/frise-data";
import { getCarteUniverseIds } from "@/lib/carte-data";
import { getIntrusUniverseIds } from "@/lib/intrus-data";
import { getQuiEstCeUniverseIds } from "@/lib/quiestce-data";
import { getLaughUniverseIds } from "@/lib/laughs-data";
import { getInspirationUniverseIds } from "@/lib/inspirations-data";
import { getLoreUniverseIds } from "@/lib/lore-data";
import { getRevealUniverseIds } from "@/lib/reveal-data";
import { getKitUniverseIds } from "@/lib/kits-data";
import { getStatsUniverseIds } from "@/lib/stats-data";
import { getContreTypeUniverseIds } from "@/lib/contretype-data";
import { getChronoUniverseIds } from "@/lib/chrono-data";
import { getPosterUniverseIds } from "@/lib/posters-data";
import { getStillsUniverseIds } from "@/lib/stills-data";
import { getThumbnailUniverseIds } from "@/lib/thumbnails-data";
import { getCastingUniverseIds } from "@/lib/casting-data";
import { getPerkUniverseIds } from "@/lib/perks-data";
import { getBoonUniverseIds } from "@/lib/faveurs-data";
import { getElectionUniverseIds } from "@/lib/elections-data";
import { getProUniverseIds } from "@/lib/pros-data";
import { getQuizUniverseIds } from "@/lib/quizzes-data";

/**
 * Links between game modes of the same theme ("rebond" dle <-> Logo Quiz <-> futurs modes).
 *
 * Each mode has a provider that lists its entries and the theme(s) of each entry.
 * A theme is a dle universe id: a universe is its own theme, a logo pack declares
 * its universe(s) with `relatedUniverseId` (string or string[]) in its JSON.
 * Two entries are linked when they share a theme, so a link only exists when both
 * modes exist, in both directions. Server-only.
 */

interface GameModeEntry extends GameModeLink {
  themes: string[];
}

type GameModeProvider = () => GameModeEntry[];

const PROVIDERS: Record<GameModeKind, GameModeProvider> = {
  dle: () =>
    getUniverses().map((u) => ({
      kind: "dle",
      id: u.id,
      name: u.name,
      href: getUniverseEntryHref(u),
      themes: [u.id],
    })),
  flou: () =>
    getUniverses()
      .filter((u) => u.blurMode)
      .map((u) => ({
        kind: "flou",
        id: u.id,
        name: u.name,
        href: `/flou/${u.id}`,
        themes: [u.id],
      })),
  fusion: () => {
    const ids = new Set(getFusionUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "fusion", id: u.id, name: u.name, href: `/fusion/${u.id}`, themes: [u.id] }));
  },
  arene: () => {
    const ids = new Set(getArenaUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "arene",
        id: u.id,
        name: u.name,
        href: `/arene/${u.id}`,
        themes: [u.id],
      }));
  },
  competence: () => {
    const ids = new Set(getAbilityUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "competence",
        id: u.id,
        name: u.name,
        href: `/competence/${u.id}`,
        themes: [u.id],
      }));
  },
  son: () => {
    const ids = new Set(getAbilitySoundUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "son",
        id: u.id,
        name: u.name,
        href: `/son/${u.id}`,
        themes: [u.id],
      }));
  },
  technique: () => {
    const ids = new Set(getTechniqueUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "technique",
        id: u.id,
        name: u.name,
        href: `/technique/${u.id}`,
        themes: [u.id],
      }));
  },
  splash: () => {
    const ids = new Set(getSplashUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "splash",
        id: u.id,
        name: u.name,
        href: `/splash/${u.id}`,
        themes: [u.id],
      }));
  },
  puzzle: () => {
    // Même données que le mode « Splash art » : un univers qui a des splash arts a aussi le puzzle.
    const ids = new Set(getSplashUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "puzzle",
        id: u.id,
        name: u.name,
        href: `/puzzle/${u.id}`,
        themes: [u.id],
      }));
  },
  lignee: () => {
    const ids = new Set(getSkinLineUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "lignee",
        id: u.id,
        name: u.name,
        href: `/lignee/${u.id}`,
        themes: [u.id],
      }));
  },
  citation: () =>
    getUniverses()
      .filter((u) => u.quoteMode)
      .map((u) => ({
        kind: "citation",
        id: u.id,
        name: u.name,
        href: `/citation/${u.id}`,
        themes: [u.id],
      })),
  emoji: () =>
    getUniverses()
      .filter((u) => u.emojiMode)
      .map((u) => ({
        kind: "emoji",
        id: u.id,
        name: u.name,
        href: `/emoji/${u.id}`,
        themes: [u.id],
      })),
  fruit: () =>
    getUniverses()
      .filter((u) => u.fruitMode)
      .map((u) => ({
        kind: "fruit",
        id: u.id,
        name: u.name,
        href: `/fruit/${u.id}`,
        themes: [u.id],
      })),
  nen: () => {
    const ids = new Set(getNenUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "nen",
        id: u.id,
        name: u.name,
        href: `/nen/${u.id}`,
        themes: [u.id],
      }));
  },
  frise: () => {
    const ids = new Set(getFriseUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "frise", id: u.id, name: u.name, href: `/frise/${u.id}`, themes: [u.id] }));
  },
  carte: () => {
    const ids = new Set(getCarteUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "carte", id: u.id, name: u.name, href: `/carte/${u.id}`, themes: [u.id] }));
  },
  musique: () =>
    getUniverses()
      .filter((u) => u.musicMode)
      .map((u) => ({
        kind: "musique",
        id: u.id,
        name: u.name,
        href: `/musique/${u.id}`,
        themes: [u.id],
      })),
  perk: () => {
    const ids = new Set(getPerkUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "perk",
        id: u.id,
        name: u.name,
        href: `/perk/${u.id}`,
        themes: [u.id],
      }));
  },
  faveur: () => {
    const ids = new Set(getBoonUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "faveur", id: u.id, name: u.name, href: `/faveur/${u.id}`, themes: [u.id] }));
  },
  opening: () =>
    getUniverses()
      .filter((u) => u.openingMode)
      .map((u) => ({
        kind: "opening",
        id: u.id,
        name: u.name,
        href: `/opening/${u.id}`,
        themes: [u.id],
      })),
  objet: () => {
    const ids = new Set(getItemUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "objet",
        id: u.id,
        name: u.name,
        href: `/objet/${u.id}`,
        themes: [u.id],
      }));
  },
  implant: () => {
    const ids = new Set(getImplantUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "implant",
        id: u.id,
        name: u.name,
        href: `/implant/${u.id}`,
        themes: [u.id],
      }));
  },
  iconique: () => {
    const ids = new Set(getIconicWeaponUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "iconique",
        id: u.id,
        name: u.name,
        href: `/iconique/${u.id}`,
        themes: [u.id],
      }));
  },
  titan: () => {
    const ids = new Set(getTitanUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "titan",
        id: u.id,
        name: u.name,
        href: `/titan/${u.id}`,
        themes: [u.id],
      }));
  },
  rire: () => {
    const ids = new Set(getLaughUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "rire",
        id: u.id,
        name: u.name,
        href: `/rire/${u.id}`,
        themes: [u.id],
      }));
  },
  nevron: () => {
    const ids = new Set(getNevronUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "nevron",
        id: u.id,
        name: u.name,
        href: `/nevron/${u.id}`,
        themes: [u.id],
      }));
  },
  inspiration: () => {
    const ids = new Set(getInspirationUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "inspiration",
        id: u.id,
        name: u.name,
        href: `/inspiration/${u.id}`,
        themes: [u.id],
      }));
  },
  journal: () => {
    const ids = new Set(getRevealUniverseIds("journal"));
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "journal", id: u.id, name: u.name, href: `/journal/${u.id}`, themes: [u.id] }));
  },
  kit: () => {
    const ids = new Set(getKitUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "kit", id: u.id, name: u.name, href: `/kit/${u.id}`, themes: [u.id] }));
  },
  plusmoins: () => {
    const ids = new Set(getStatsUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "plusmoins", id: u.id, name: u.name, href: `/plusmoins/${u.id}`, themes: [u.id] }));
  },
  contretype: () => {
    const ids = new Set(getContreTypeUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "contretype", id: u.id, name: u.name, href: `/contretype/${u.id}`, themes: [u.id] }));
  },
  chrono: () => {
    const ids = new Set(getChronoUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "chrono", id: u.id, name: u.name, href: `/chrono/${u.id}`, themes: [u.id] }));
  },
  lore: () => {
    const ids = new Set(getLoreUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "lore",
        id: u.id,
        name: u.name,
        href: `/lore/${u.id}`,
        themes: [u.id],
      }));
  },
  crescendo: () => {
    const ids = new Set(getRevealUniverseIds("crescendo"));
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "crescendo", id: u.id, name: u.name, href: `/crescendo/${u.id}`, themes: [u.id] }));
  },
  equipe: () => {
    const ids = new Set(getRevealUniverseIds("equipe"));
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "equipe", id: u.id, name: u.name, href: `/equipe/${u.id}`, themes: [u.id] }));
  },
  parcours: () => {
    const ids = new Set(getRevealUniverseIds("parcours"));
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "parcours", id: u.id, name: u.name, href: `/parcours/${u.id}`, themes: [u.id] }));
  },
  affiche: () => {
    const ids = new Set(getPosterUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "affiche",
        id: u.id,
        name: u.name,
        href: `/affiche/${u.id}`,
        themes: [u.id],
      }));
  },
  miniature: () => {
    const ids = new Set(getThumbnailUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "miniature", id: u.id, name: u.name, href: `/miniature/${u.id}`, themes: [u.id] }));
  },
  casting: () => {
    const ids = new Set(getCastingUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "casting", id: u.id, name: u.name, href: `/casting/${u.id}`, themes: [u.id] }));
  },
  arme: () => {
    const ids = new Set(getItemUniverseIds("arme"));
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "arme",
        id: u.id,
        name: u.name,
        href: `/arme/${u.id}`,
        themes: [u.id],
      }));
  },
  pro: () => {
    const ids = new Set(getProUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "pro",
        id: u.id,
        name: u.name,
        href: `/pro/${u.id}`,
        themes: [u.id],
      }));
  },
  arret: () => {
    const ids = new Set(getStillsUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "arret", id: u.id, name: u.name, href: `/arret/${u.id}`, themes: [u.id] }));
  },
  election: () => {
    const ids = new Set(getElectionUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "election", id: u.id, name: u.name, href: `/election/${u.id}`, themes: [u.id] }));
  },
  quiz: () => {
    const ids = new Set(getQuizUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "quiz", id: u.id, name: u.name, href: `/quiz/${u.id}`, themes: [u.id] }));
  },
  grille: () =>
    getUniverses()
      .filter((u) => u.gridFields)
      .map((u) => ({
        kind: "grille",
        id: u.id,
        name: u.name,
        href: `/grille/${u.id}`,
        themes: [u.id],
      })),
  quiestce: () => {
    const ids = new Set(getQuiEstCeUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({ kind: "quiestce", id: u.id, name: u.name, href: `/quiestce/${u.id}`, themes: [u.id] }));
  },
  intrus: () => {
    const ids = new Set(getIntrusUniverseIds());
    return getUniverses()
      .filter((u) => ids.has(u.id))
      .map((u) => ({
        kind: "intrus",
        id: u.id,
        name: u.name,
        href: `/intrus/${u.id}`,
        themes: [u.id],
      }));
  },
  logo: () =>
    getLogoQuizPacks().flatMap((item) => {
      const pack = getLogoQuizPack(item.id);
      if (!pack) return [];
      return [
        {
          kind: "logo" as const,
          id: pack.id,
          name: pack.name,
          href: `/logo/${pack.id}`,
          themes: pack.relatedUniverseIds ?? [],
        },
      ];
    }),
};

/** Mode order in the switch (also the order of the kinds). */
export const GAME_MODE_ORDER: GameModeKind[] = ["dle", "flou", "quiestce", "fusion", "arene", "competence", "son", "technique", "splash", "puzzle", "lignee", "citation", "emoji", "titan", "nevron", "affiche", "casting", "miniature", "arret", "inspiration", "lore", "parcours", "journal", "equipe", "crescendo", "kit", "musique", "opening", "perk", "faveur", "fruit", "rire", "nen", "frise", "carte", "objet", "arme", "pro", "plusmoins", "contretype", "chrono", "implant", "iconique", "election", "quiz", "grille", "intrus", "logo"];

let cache: GameModeEntry[] | null = null;
function allEntries(): GameModeEntry[] {
  if (!cache) cache = GAME_MODE_ORDER.flatMap((kind) => PROVIDERS[kind]());
  return cache;
}

const strip = ({ themes: _themes, ...link }: GameModeEntry): GameModeLink => link;

/** Current mode + the other modes sharing a theme with it, or null if there are none. */
export function getGameModes(kind: GameModeKind, id: string): GameModes | null {
  const entries = allEntries();
  const current = entries.find((e) => e.kind === kind && e.id === id);
  if (!current) return null;
  const others = entries.filter(
    (e) => e !== current && e.themes.some((t) => current.themes.includes(t))
  );
  if (others.length === 0) return null;
  return { current: strip(current), others: others.map(strip) };
}
