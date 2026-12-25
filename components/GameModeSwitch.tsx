"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FaAppleAlt, FaBalanceScale, FaScroll, FaStopwatch, FaArrowRight, FaBookDead, FaBookOpen, FaCalendarDay, FaCheck, FaCompactDisc, FaDna, FaEye, FaFilm, FaFire, FaGem, FaHeadset, FaHistory, FaImage, FaInfinity, FaLaughSquint, FaLightbulb, FaMagic, FaMapMarkedAlt, FaMicrochip, FaMusic, FaPauseCircle, FaPuzzlePiece, FaQuestion, FaQuoteLeft, FaRedo, FaRoute, FaSignal, FaShieldAlt, FaSmile, FaTh, FaTheaterMasks, FaTshirt, FaUserAlt, FaUsers, FaUserSecret, FaVolumeUp, FaVoteYea, FaYoutube } from "react-icons/fa";
import { GiAura, GiCrossedSwords, GiGiant, GiLaurelCrown, GiMonsterGrasp, GiPistolGun, GiPunchBlast, GiRuneStone, GiStoneTower } from "react-icons/gi";
import { MdCatchingPokemon } from "react-icons/md";
import type { IconType } from "react-icons";
import type { GameModeKind, GameModeLink, GameModes } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";
import { getParisDateKey } from "@/lib/daily";
import { isDailyDoneToday } from "@/lib/daily-progress";
import type { DailyInfo } from "@/hooks/useDailyGame";
import { useCountdown } from "@/components/DailyModeBar";
import { Button } from "@/components/ui/Button";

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
  quiestce: { label: "Qui est-ce ?", icon: FaUsers, suggestion: (n) => `Qui est-ce ? ${n}`, daily: true },
  fusion: { label: "Fusion", icon: FaDna, suggestion: (n) => `Fusion ${n}`, daily: true },
  arene: { label: "Arène", icon: GiStoneTower, suggestion: (n) => `Arène des boss ${n}`, daily: true },
  competence: { label: "Compétence", icon: FaMagic, suggestion: (n) => `Compétence ${n}`, daily: true },
  son: { label: "Son de compétence", icon: FaVolumeUp, suggestion: (n) => `Son de compétence ${n}`, daily: true },
  technique: { label: "Technique", icon: FaFire, suggestion: (n) => `Technique ${n}`, daily: true },
  splash: { label: "Splash art", icon: FaImage, suggestion: (n) => `Splash art ${n}`, daily: true },
  puzzle: { label: "Puzzle", icon: FaPuzzlePiece, suggestion: (n) => `Puzzle splash art ${n}` },
  lignee: { label: "Lignée de skin", icon: FaTshirt, suggestion: (n) => `Lignée de skin ${n}`, daily: true },
  citation: { label: "Citation", icon: FaQuoteLeft, suggestion: (n) => `Citation ${n}`, daily: true },
  emoji: { label: "Emoji", icon: FaSmile, suggestion: (n) => `Emoji ${n}`, daily: true },
  fruit: { label: "Fruit du démon", icon: FaAppleAlt, suggestion: (n) => `Fruit du démon ${n}`, daily: true },
  nen: { label: "Type de Nen", icon: GiAura, suggestion: (n) => `Type de Nen ${n}`, daily: true },
  frise: { label: "Frise", icon: FaHistory, suggestion: (n) => `Frise chronologique ${n}`, daily: true },
  carte: { label: "Sur la carte", icon: FaMapMarkedAlt, suggestion: (n) => `Sur la carte ${n}`, daily: true },
  rire: { label: "Rire", icon: FaLaughSquint, suggestion: (n) => `Rire ${n}`, daily: true },
  musique: { label: "Musique", icon: FaMusic, suggestion: (n) => `Musique ${n}`, daily: true },
  perk: { label: "Perk", icon: GiRuneStone, suggestion: (n) => `Perk ${n}`, daily: true },
  faveur: { label: "Faveur", icon: GiLaurelCrown, suggestion: (n) => `Faveur des dieux ${n}`, daily: true },
  opening: { label: "Opening", icon: FaCompactDisc, suggestion: (n) => `Opening ${n}`, daily: true },
  titan: { label: "Titan", icon: GiGiant, suggestion: (n) => `Titan ${n}`, daily: true },
  nevron: { label: "Nevrons", icon: GiMonsterGrasp, suggestion: (n) => `Nevrons ${n}`, daily: true },
  inspiration: { label: "Inspiration", icon: FaLightbulb, suggestion: (n) => `Inspiration ${n}`, daily: true },
  lore: { label: "Lore", icon: FaBookOpen, suggestion: (n) => `Lore et relations ${n}`, daily: true },
  crescendo: { label: "Crescendo", icon: FaSignal, suggestion: (n) => `Crescendo ${n}`, daily: true },
  equipe: { label: "Équipe", icon: MdCatchingPokemon, suggestion: (n) => `Équipe ${n}`, daily: true },
  journal: { label: "Journal du boss", icon: FaBookDead, suggestion: (n) => `Journal du boss ${n}`, daily: true },
  parcours: { label: "Parcours", icon: FaRoute, suggestion: (n) => `Parcours ${n}`, daily: true },
  kit: { label: "Kit caviardé", icon: FaScroll, suggestion: (n) => `Kit caviardé ${n}`, daily: true },
  affiche: { label: "Affiche", icon: FaFilm, suggestion: (n) => `Affiche ${n}`, daily: true },
  arret: { label: "Arrêt sur image", icon: FaPauseCircle, suggestion: (n) => `Arrêt sur image ${n}`, daily: true },
  miniature: { label: "Miniature", icon: FaYoutube, suggestion: (n) => `Miniature ${n}`, daily: true },
  casting: { label: "Casting", icon: FaTheaterMasks, suggestion: (n) => `Casting ${n}`, daily: true },
  objet: { label: "Objets", icon: FaGem, suggestion: (n) => `Objets ${n}`, daily: true },
  implant: { label: "Implant", icon: FaMicrochip, suggestion: (n) => `Implant ${n}`, daily: true },
  iconique: { label: "Arme iconique", icon: GiPistolGun, suggestion: (n) => `Arme iconique ${n}`, daily: true },
  election: { label: "Soirée électorale", icon: FaVoteYea, suggestion: (n) => `Soirée électorale ${n}`, daily: true },
  arme: { label: "Armes", icon: GiCrossedSwords, suggestion: (n) => `Armes ${n}` },
  // Toujours libre (Vanix : pas de défi du jour pour les joueurs pros).
  pro: { label: "Joueurs pros", icon: FaHeadset, suggestion: (n) => `Joueurs pros ${n}` },
  // Toujours libres : séries et record personnels, pas de défi du jour.
  plusmoins: { label: "Plus ou moins", icon: FaBalanceScale, suggestion: (n) => `Plus ou moins ${n}` },
  contretype: { label: "Contre-type", icon: GiPunchBlast, suggestion: (n) => `Contre-type ${n}` },
  chrono: { label: "Contre-la-montre", icon: FaStopwatch, suggestion: (n) => `Contre-la-montre ${n}` },
  // Toujours libre : les mêmes questions à chaque partie, donc pas de défi du jour.
  quiz: { label: "Quiz", icon: FaQuestion, suggestion: (n) => `Quiz ${n}` },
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
    "flex h-10 w-10 items-center justify-center rounded-full border transition sm:h-11 sm:w-11 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-950";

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
      {/* Mobile : les groupes restent sur une seule ligne (défilement de côté s'il y a trop de modes). */}
      <div className="max-w-full max-sm:overflow-x-auto max-sm:[scrollbar-width:none]">
      <div className="mx-auto flex w-max max-w-none flex-nowrap items-stretch justify-center gap-x-2 gap-y-3 sm:w-auto sm:max-w-full sm:flex-wrap sm:gap-x-4">
        {groups.map((group, i) => {
          const GroupIcon = group.icon;
          return (
            <div key={group.id} className="flex items-stretch gap-x-2 sm:gap-x-4">
              {i > 0 ? <span className="hidden w-px self-stretch bg-white/20 sm:block" aria-hidden /> : null}
              <div
                role="group"
                aria-label={stripAccents(group.title)}
                className={`flex flex-col items-center gap-1.5 ${
                  showGroupTitles ? "rounded-2xl border border-white/10 bg-gray-950/40 px-1.5 pb-1.5 pt-1 backdrop-blur-sm sm:px-2.5 sm:pb-2.5 sm:pt-1.5" : ""
                }`}
              >
                {showGroupTitles ? (
                  <span className="inline-flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-[0.12em] text-gray-400">
                    <GroupIcon className="h-3 w-3" aria-hidden />
                    {stripAccents(group.title)}
                  </span>
                ) : null}
                <ul className="flex max-w-full flex-nowrap justify-center gap-1.5 sm:flex-wrap sm:gap-2.5">
                  {group.links.map(renderButton)}
                </ul>
              </div>
            </div>
          );
        })}
      </div>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.08em] text-gray-300" aria-hidden>
        {currentLabel}
      </p>
    </nav>
  );
}

/** Défis du jour terminés aujourd'hui dans ce thème (relu quand on revient sur l'onglet). */
function useDailyDoneKinds(links: GameModeLink[]): Set<string> {
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const signature = links.map((l) => `${l.kind}:${l.id}`).join("|");
  useEffect(() => {
    const read = () => {
      const dateKey = getParisDateKey();
      setDone(new Set(links.filter((l) => isDailyDoneToday(l.kind, l.id, dateKey)).map((l) => `${l.kind}:${l.id}`)));
    };
    read();
    const onVisible = () => {
      if (document.visibilityState === "visible") read();
    };
    window.addEventListener("storage", read);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("storage", read);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return done;
}

const SECTION_TITLE = "flex items-center justify-center gap-1.5 text-xs font-bold uppercase tracking-[0.1em]";
const FREE_LINK =
  "flex min-h-[2.5rem] w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-gray-900/70 px-3 py-1.5 text-sm font-medium text-gray-200 transition hover:border-white/30 hover:bg-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500";

/**
 * Fin de partie (fenêtres de victoire) : d'abord les défis du jour du thème, avec leur progression
 * (« 3/6 ») et un gros bouton vers le prochain défi pas encore fait (le but : les enchaîner un par
 * un), puis, à part, les modes libres (mode infini du mode actuel, Puzzle, Grille, Icônes...).
 * `onNewGame` (+ `daily`) : le bouton « Jouer en mode infini » / « Nouvelle partie » du mode actuel
 * est rangé dans « Libre » (ou reste en tête quand il n'y a plus de défi à faire).
 */
export function GameModeSuggestions({
  modes,
  daily,
  onNewGame,
  onDismiss,
}: {
  modes?: GameModes | null;
  daily?: DailyInfo | null;
  onNewGame?: () => void;
  /** Ferme la fenêtre avant de lancer la partie suivante (si le plateau ne le fait pas tout seul). */
  onDismiss?: () => void;
}) {
  const all = useMemo(
    () =>
      modes
        ? [modes.current, ...modes.others].sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
        : [],
    [modes]
  );
  const dailyLinks = useMemo(() => all.filter((l) => GAME_MODE_KINDS[l.kind].daily), [all]);
  const storedDone = useDailyDoneKinds(dailyLinks);
  const countdown = useCountdown();

  const current = modes?.current;
  const isCurrent = (l: GameModeLink) => Boolean(current && l.kind === current.kind && l.id === current.id);
  const isDone = (l: GameModeLink) =>
    isCurrent(l) && daily ? daily.dailyDone : storedDone.has(`${l.kind}:${l.id}`);

  const doneCount = dailyLinks.filter(isDone).length;
  // Prochain défi : le premier pas fait après le mode actuel (dans l'ordre des modes), en bouclant.
  const currentIndex = current ? dailyLinks.findIndex(isCurrent) : -1;
  const rotated =
    currentIndex >= 0 ? [...dailyLinks.slice(currentIndex + 1), ...dailyLinks.slice(0, currentIndex)] : dailyLinks;
  const nextDaily = rotated.find((l) => !isDone(l) && !isCurrent(l));
  const freeLinks = all.filter((l) => !GAME_MODE_KINDS[l.kind].daily && !isCurrent(l));

  const showNewGame = Boolean(onNewGame);
  const fromDaily = daily?.mode === "daily";
  const newGameLabel = fromDaily ? "Jouer en mode infini" : "Nouvelle partie";
  const NewGameIcon = fromDaily ? FaInfinity : FaRedo;
  const runNewGame = () => {
    onDismiss?.();
    if (fromDaily) daily!.setMode("infinite");
    else onNewGame?.();
  };

  const hasDailySection = dailyLinks.length > 0 && (nextDaily || (current && GAME_MODE_KINDS[current.kind].daily));
  if (!hasDailySection && freeLinks.length === 0 && !showNewGame) return null;

  // Plus aucun défi à faire : le bouton du mode infini reprend la place principale.
  const newGameIsMain = showNewGame && !nextDaily;

  return (
    <div className="space-y-4 border-t border-white/10 pt-4">
      {hasDailySection ? (
        <section aria-label={stripAccents("Défis du jour")} className="space-y-3 rounded-2xl border border-white/15 bg-white/[0.04] p-3">
          <div className="flex items-center justify-between gap-3">
            <p className={`${SECTION_TITLE} text-gray-100`}>
              <FaCalendarDay className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Défis du jour")}
            </p>
            <p className="text-sm font-bold tabular-nums text-gray-100">
              {doneCount}/{dailyLinks.length}
            </p>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div
              className="wd-btn-primary h-full rounded-full transition-[width] duration-500"
              style={{ width: `${(doneCount / dailyLinks.length) * 100}%` }}
            />
          </div>
          <ul className="flex flex-wrap justify-center gap-1.5 sm:gap-2" aria-label={stripAccents(`${doneCount} défis du jour terminés sur ${dailyLinks.length}`)}>
            {dailyLinks.map((l) => {
              const Icon = GAME_MODE_KINDS[l.kind].icon;
              const done = isDone(l);
              const here = isCurrent(l);
              const label = stripAccents(`${modeLabel(l, modes!)} : ${done ? "fait" : "à faire"}`);
              const cls = `relative flex h-9 w-9 items-center sm:h-10 sm:w-10 justify-center rounded-full border transition ${
                done
                  ? "border-emerald-400/70 bg-emerald-900/50 text-emerald-200"
                  : "border-white/20 bg-gray-950/70 text-gray-300 hover:border-white/50 hover:text-white"
              } ${here ? "ring-2 ring-white/70 ring-offset-2 ring-offset-gray-900" : ""}`;
              const content = (
                <>
                  <Icon className="h-4 w-4" aria-hidden />
                  {done ? (
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-gray-950">
                      <FaCheck className="h-2.5 w-2.5" aria-hidden />
                    </span>
                  ) : null}
                </>
              );
              return (
                <li key={`${l.kind}:${l.id}`} title={label}>
                  {here ? (
                    <span aria-label={label} aria-current="page" className={cls}>
                      {content}
                    </span>
                  ) : (
                    <Link href={l.href} aria-label={label} className={cls}>
                      {content}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
          {nextDaily ? (
            <Link
              href={nextDaily.href}
              className="wd-btn-primary flex min-h-[3.25rem] w-full items-center justify-center gap-2.5 rounded-xl px-4 py-2 text-base font-bold shadow-lg shadow-black/40 transition-transform hover:scale-[1.02] active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-900"
            >
              <ModeIcon kind={nextDaily.kind} />
              <span>
                {stripAccents("Défi suivant : ")}
                {stripAccents(modeLabel(nextDaily, modes!))}
              </span>
              <FaArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden />
            </Link>
          ) : (
            <p className="text-center text-sm font-semibold text-emerald-300">
              {stripAccents(
                `Tous les défis du jour sont faits !${countdown ? ` Nouveaux défis dans ${countdown}.` : ""}`
              )}
            </p>
          )}
        </section>
      ) : null}

      {newGameIsMain ? (
        <Button type="button" variant="primary" className="w-full" onClick={runNewGame}>
          <span className="inline-flex items-center gap-2">
            <NewGameIcon className="h-3.5 w-3.5" aria-hidden />
            {stripAccents(newGameLabel)}
          </span>
        </Button>
      ) : null}

      {(showNewGame && !newGameIsMain) || freeLinks.length > 0 ? (
        <section aria-label={stripAccents("Modes libres")} className="space-y-2">
          <p className={`${SECTION_TITLE} text-gray-400`}>
            <FaInfinity className="h-3 w-3" aria-hidden />
            {stripAccents("Libre, à volonté")}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {showNewGame && !newGameIsMain ? (
              <button type="button" onClick={runNewGame} className={`${FREE_LINK} col-span-2`}>
                <NewGameIcon className="h-3.5 w-3.5 shrink-0 opacity-90" aria-hidden />
                {stripAccents(fromDaily && current ? `${GAME_MODE_KINDS[current.kind].label} en mode infini` : newGameLabel)}
              </button>
            ) : null}
            {freeLinks.map((link) => (
              <Link key={`${link.kind}:${link.id}`} href={link.href} className={FREE_LINK}>
                <ModeIcon kind={link.kind} />
                {stripAccents(modeLabel(link, modes!))}
              </Link>
            ))}
          </div>
        </section>
      ) : null}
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
