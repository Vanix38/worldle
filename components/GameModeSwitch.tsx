"use client";

import Link from "next/link";
import { FaAppleAlt, FaCalendarDay, FaCompactDisc, FaEye, FaFilm, FaFire, FaGem, FaHeadset, FaImage, FaInfinity, FaLaughSquint, FaLightbulb, FaMagic, FaMicrochip, FaMusic, FaPuzzlePiece, FaQuoteLeft, FaShieldAlt, FaSmile, FaTh, FaUserAlt, FaUserSecret } from "react-icons/fa";
import { GiAura, GiCrossedSwords, GiGiant, GiMonsterGrasp, GiRuneStone, GiStoneTower } from "react-icons/gi";
import type { IconType } from "react-icons";
import type { GameModeKind, GameModeLink, GameModes } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";

/** Display of each mode kind. Add an entry here when a new mode is created. */
export const GAME_MODE_KINDS: Record<
  GameModeKind,
  {
    label: string;
    icon: IconType;
    suggestion: (name: string) => string;
    /** Mode avec un défi du jour (sinon toujours libre). */
    daily?: boolean;
  }
> = {
  dle: { label: "Personnages", icon: FaUserAlt, suggestion: (n) => `Deviner les personnages de ${n}`, daily: true },
  flou: { label: "Photo pixelisée", icon: FaEye, suggestion: (n) => `Photo pixelisée ${n}`, daily: true },
  arene: { label: "Arène", icon: GiStoneTower, suggestion: (n) => `Arène des boss ${n}`, daily: true },
  competence: { label: "Compétence", icon: FaMagic, suggestion: (n) => `Compétence ${n}`, daily: true },
  technique: { label: "Technique", icon: FaFire, suggestion: (n) => `Technique ${n}`, daily: true },
  splash: { label: "Splash art", icon: FaImage, suggestion: (n) => `Splash art ${n}`, daily: true },
  puzzle: { label: "Puzzle", icon: FaPuzzlePiece, suggestion: (n) => `Puzzle splash art ${n}` },
  citation: { label: "Citation", icon: FaQuoteLeft, suggestion: (n) => `Citation ${n}`, daily: true },
  emoji: { label: "Emoji", icon: FaSmile, suggestion: (n) => `Emoji ${n}`, daily: true },
  fruit: { label: "Fruit du démon", icon: FaAppleAlt, suggestion: (n) => `Fruit du démon ${n}`, daily: true },
  nen: { label: "Type de Nen", icon: GiAura, suggestion: (n) => `Type de Nen ${n}`, daily: true },
  rire: { label: "Rire", icon: FaLaughSquint, suggestion: (n) => `Rire ${n}`, daily: true },
  musique: { label: "Musique", icon: FaMusic, suggestion: (n) => `Musique ${n}`, daily: true },
  perk: { label: "Perk", icon: GiRuneStone, suggestion: (n) => `Perk ${n}`, daily: true },
  opening: { label: "Opening", icon: FaCompactDisc, suggestion: (n) => `Opening ${n}`, daily: true },
  titan: { label: "Titan", icon: GiGiant, suggestion: (n) => `Titan ${n}`, daily: true },
  nevron: { label: "Nevrons", icon: GiMonsterGrasp, suggestion: (n) => `Nevrons ${n}`, daily: true },
  inspiration: { label: "Inspiration", icon: FaLightbulb, suggestion: (n) => `Inspiration ${n}`, daily: true },
  affiche: { label: "Affiche", icon: FaFilm, suggestion: (n) => `Affiche ${n}`, daily: true },
  objet: { label: "Objets", icon: FaGem, suggestion: (n) => `Objets ${n}`, daily: true },
  implant: { label: "Implant", icon: FaMicrochip, suggestion: (n) => `Implant ${n}`, daily: true },
  arme: { label: "Armes", icon: GiCrossedSwords, suggestion: (n) => `Armes ${n}` },
  // Toujours libre (Vanix : pas de défi du jour pour les joueurs pros).
  pro: { label: "Joueurs pros", icon: FaHeadset, suggestion: (n) => `Joueurs pros ${n}` },
  grille: { label: "Grille", icon: FaTh, suggestion: (n) => `Grille ${n}` },
  intrus: { label: "Qui est l'intrus ?", icon: FaUserSecret, suggestion: (n) => `Qui est l'intrus ? ${n}` },
  logo: { label: "Icônes", icon: FaShieldAlt, suggestion: (n) => `Icônes ${n}` },
};
const KIND_ORDER = Object.keys(GAME_MODE_KINDS) as GameModeKind[];

function modeLabel(link: GameModeLink, modes: GameModes): string {
  const all = [modes.current, ...modes.others];
  const sameKind = all.filter((l) => l.kind === link.kind).length;
  const base = GAME_MODE_KINDS[link.kind].label;
  // Several modes of the same kind (ex. pack Marvel -> X-Men, Cinéverse, Rivals): name them.
  return sameKind > 1 ? link.name : base;
}

function ModeIcon({ kind }: { kind: GameModeLink["kind"] }) {
  const Icon = GAME_MODE_KINDS[kind].icon;
  return <Icon className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden />;
}

/**
 * Boutons ronds (icône seule) entre les modes de jeu d'un même thème.
 * Le nom du mode s'affiche en bulle au survol / focus clavier ; le nom du mode
 * actif est écrit sous la rangée (utile sur mobile, sans survol).
 * N'affiche rien quand aucun autre mode n'existe.
 */
export function GameModeSwitch({ modes, className }: { modes?: GameModes | null; className?: string }) {
  if (!modes || modes.others.length === 0) return null;
  const ordered = [modes.current, ...modes.others].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
  );
  const currentLabel = stripAccents(modeLabel(modes.current, modes));
  const circle =
    "flex h-11 w-11 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950";

  const renderButton = (link: GameModeLink) => {
    const isCurrent = link.kind === modes.current.kind && link.id === modes.current.id;
    const label = stripAccents(modeLabel(link, modes));
    const Icon = GAME_MODE_KINDS[link.kind].icon;
    return (
      <li key={`${link.kind}:${link.id}`} className="group relative">
        {isCurrent ? (
          <span
            aria-current="page"
            aria-label={label}
            className={`wd-btn-primary ${circle} border-transparent shadow-lg shadow-black/40`}
          >
            <Icon className="h-[1.1rem] w-[1.1rem]" aria-hidden />
          </span>
        ) : (
          <Link
            href={link.href}
            aria-label={label}
            className={`${circle} border-white/15 bg-gray-950/75 text-gray-300 shadow-md shadow-black/30 backdrop-blur hover:-translate-y-0.5 hover:border-white/40 hover:bg-gray-800/90 hover:text-white`}
          >
            <Icon className="h-[1.1rem] w-[1.1rem]" aria-hidden />
          </Link>
        )}
        <span
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md border border-white/10 bg-gray-950/95 px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-lg shadow-black/50 transition duration-150 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100"
        >
          {label}
        </span>
      </li>
    );
  };

  // Deux groupes : modes avec défi du jour, puis modes toujours libres.
  const groups = [
    { id: "daily", title: "Défi du jour", icon: FaCalendarDay, links: ordered.filter((l) => GAME_MODE_KINDS[l.kind].daily) },
    { id: "free", title: "Libre", icon: FaInfinity, links: ordered.filter((l) => !GAME_MODE_KINDS[l.kind].daily) },
  ].filter((g) => g.links.length > 0);
  const showGroupTitles = groups.length > 1;

  return (
    <nav
      aria-label={stripAccents("Modes de jeu")}
      className={`flex flex-col items-center gap-1.5 ${className ?? ""}`}
    >
      <div className="flex max-w-full flex-wrap items-stretch justify-center gap-x-3 gap-y-3 sm:gap-x-4">
        {groups.map((group, i) => {
          const GroupIcon = group.icon;
          return (
            <div key={group.id} className="flex items-stretch gap-x-3 sm:gap-x-4">
              {i > 0 ? <span className="hidden w-px self-stretch bg-white/20 sm:block" aria-hidden /> : null}
              <div
                role="group"
                aria-label={stripAccents(group.title)}
                className={`flex flex-col items-center gap-1.5 ${
                  showGroupTitles ? "rounded-2xl border border-white/10 bg-gray-950/40 px-2.5 pb-2.5 pt-1.5 backdrop-blur-sm" : ""
                }`}
              >
                {showGroupTitles ? (
                  <span className="inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-gray-400">
                    <GroupIcon className="h-3 w-3" aria-hidden />
                    {stripAccents(group.title)}
                  </span>
                ) : null}
                <ul className="flex max-w-full flex-wrap justify-center gap-2 sm:gap-2.5">
                  {group.links.map(renderButton)}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-gray-300" aria-hidden>
        {currentLabel}
      </p>
    </nav>
  );
}

/** Boutons « Essaie aussi » pour les fenêtres de victoire. */
export function GameModeSuggestions({ modes }: { modes?: GameModes | null }) {
  if (!modes || modes.others.length === 0) return null;
  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <p className="text-center text-xs font-semibold uppercase tracking-[0.08em] text-gray-400">
        {stripAccents("Essaie aussi")}
      </p>
      {modes.others.map((link) => (
        <Link
          key={`${link.kind}:${link.id}`}
          href={link.href}
          className="flex min-h-[2.75rem] w-full items-center justify-center gap-2 rounded-xl border-[1.5px] border-gray-600 bg-gray-800/90 px-4 py-2 text-sm font-semibold text-gray-100 transition hover:border-ocean-500 hover:bg-gray-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
        >
          <ModeIcon kind={link.kind} />
          {stripAccents(GAME_MODE_KINDS[link.kind].suggestion(link.name))}
        </Link>
      ))}
    </div>
  );
}

/** Libellé d'un type de mode (« Photo pixelisée »...). */
export function gameModeLabel(kind: GameModeKind): string {
  return GAME_MODE_KINDS[kind]?.label ?? kind;
}

/** Icône d'un type de mode. */
export function GameModeIcon({ kind }: { kind: GameModeKind }) {
  return <ModeIcon kind={kind} />;
}
