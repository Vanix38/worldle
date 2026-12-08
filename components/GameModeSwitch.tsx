"use client";

import Link from "next/link";
import { FaEye, FaGem, FaImage, FaMagic, FaPuzzlePiece, FaQuoteLeft, FaShieldAlt, FaSmile, FaUserAlt } from "react-icons/fa";
import type { IconType } from "react-icons";
import type { GameModeKind, GameModeLink, GameModes } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";

/** Display of each mode kind. Add an entry here when a new mode is created. */
export const GAME_MODE_KINDS: Record<
  GameModeKind,
  { label: string; icon: IconType; suggestion: (name: string) => string }
> = {
  dle: { label: "Personnages", icon: FaUserAlt, suggestion: (n) => `Deviner les personnages de ${n}` },
  flou: { label: "Photo pixelisée", icon: FaEye, suggestion: (n) => `Photo pixelisée ${n}` },
  competence: { label: "Compétence", icon: FaMagic, suggestion: (n) => `Compétence ${n}` },
  splash: { label: "Splash art", icon: FaImage, suggestion: (n) => `Splash art ${n}` },
  puzzle: { label: "Puzzle", icon: FaPuzzlePiece, suggestion: (n) => `Puzzle splash art ${n}` },
  citation: { label: "Citation", icon: FaQuoteLeft, suggestion: (n) => `Citation ${n}` },
  emoji: { label: "Emoji", icon: FaSmile, suggestion: (n) => `Emoji ${n}` },
  objet: { label: "Objets", icon: FaGem, suggestion: (n) => `Objets ${n}` },
  logo: { label: "Logos", icon: FaShieldAlt, suggestion: (n) => `Logo Quiz ${n}` },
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
 * Onglets entre les modes de jeu d'un même thème (dle personnages <-> Logo Quiz).
 * N'affiche rien quand aucun autre mode n'existe.
 */
export function GameModeSwitch({ modes, className }: { modes?: GameModes | null; className?: string }) {
  if (!modes || modes.others.length === 0) return null;
  const ordered = [modes.current, ...modes.others].sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
  );
  return (
    <nav aria-label={stripAccents("Modes de jeu")} className={`flex justify-center ${className ?? ""}`}>
      <ul className="inline-flex max-w-full flex-wrap justify-center gap-1 rounded-full border border-white/10 bg-gray-950/70 p-1 shadow-lg shadow-black/30 backdrop-blur">
        {ordered.map((link) => {
          const isCurrent = link.kind === modes.current.kind && link.id === modes.current.id;
          const label = stripAccents(modeLabel(link, modes));
          return (
            <li key={`${link.kind}:${link.id}`}>
              {isCurrent ? (
                <span
                  aria-current="page"
                  className="wd-btn-primary inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-4 text-sm font-semibold"
                >
                  <ModeIcon kind={link.kind} />
                  {label}
                </span>
              ) : (
                <Link
                  href={link.href}
                  title={stripAccents(GAME_MODE_KINDS[link.kind].suggestion(link.name))}
                  className="inline-flex min-h-[2.25rem] items-center gap-1.5 rounded-full px-4 text-sm font-medium text-gray-300 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
                >
                  <ModeIcon kind={link.kind} />
                  {label}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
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
