"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFilm, FaFlag, FaFont, FaIdBadge } from "react-icons/fa";
import type { IconType } from "react-icons";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { castingImageSrc, type CastingEntry } from "@/types/casting";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { filterPlayableCharacters } from "@/lib/spoiler-progress";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-casting";

/** Indices débloqués après N mauvaises réponses (icône grisée tant qu'il est verrouillé, pas de cadenas). */
const CLUES: { after: number; label: string; icon: IconType; value: (e: CastingEntry, c: Character) => string }[] = [
  { after: 3, label: "Où le voir", icon: FaFilm, value: (e) => e.work },
  { after: 6, label: "Son vrai nom", icon: FaIdBadge, value: (e) => e.actor },
  { after: 9, label: "Initiale du rôle", icon: FaFont, value: (_e, c) => c.name.charAt(0) },
];

interface CastingGameState {
  /** Id d'une entrée : celui du personnage pour son interprète principal. */
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface CastingGuessBoardProps {
  universeId: string;
  entries: CastingEntry[];
  modes?: GameModes | null;
}

/** Mode « Casting » : la photo de l'acteur dans la vraie vie, il faut trouver le rôle qu'il joue. */
export function CastingGuessBoard({ universeId, entries, modes }: CastingGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, progressField, selection, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const entryById = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);

  // Défi du jour : un personnage (comme les autres modes), avec son interprète principal.
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => entryById.has(c.id)).map((c) => c.id),
    [dailyPoolCharacters, entryById]
  );
  // Mode infini : tous les interprètes, les autres seulement une fois leur film coché dans « Qu'as-tu déjà vu ? ».
  const candidateIds = useMemo(() => {
    const playable = new Map(playableCharacters.map((c) => [c.id, c]));
    return entries
      .filter((e) => {
        const c = playable.get(e.character);
        if (!c) return false;
        if (!e.firstAppearance) return true;
        return filterPlayableCharacters([{ ...c, firstAppearance: e.firstAppearance }], progressField, selection).length > 0;
      })
      .map((e) => e.id);
  }, [entries, playableCharacters, progressField, selection]);

  const { state, update, newGame, daily } = useDailyGame<CastingGameState>({
    kind: "casting",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => entryById.has(s.targetId),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const entry = state ? entryById.get(state.targetId) : undefined;
  const target = entry ? byId.get(entry.character) : undefined;

  if (!state || !entry || !target) {
    const empty = hydrated && daily?.mode === "infinite" && candidateIds.length === 0;
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(empty ? "Aucun acteur jouable avec ces réglages." : "Chargement…")}
      </p>
    );
  }

  /** Bonne réponse : le rôle, ou un autre rôle du même acteur dans l'univers. */
  const isRight = (id: string) => id === entry.character || Boolean(entry.accept?.includes(id));
  const wrongCount = state.guessIds.filter((id) => !isRight(id)).length;
  const finished = state.won || state.gaveUp;
  // Tous les rôles de l'acteur ; celui que le joueur a trouvé d'abord
  const foundId = state.guessIds.find(isRight);
  // (sans dévoiler un personnage que le joueur n'a pas encore vu).
  const pool = daily?.mode === "daily" ? dailyPoolCharacters : playableCharacters;
  const shown = (entry.accept ?? []).filter((id) => id === foundId || pool.some((c) => c.id === id));
  const roles = [entry.character, ...shown]
    .sort((a, b) => Number(b === foundId) - Number(a === foundId))
    .flatMap((id) => byId.get(id) ?? []);
  const roleNames = roles.map((c) => c.name).join(" / ");
  const photo = castingImageSrc(universeId, entry.photo);

  const handleGuess = (guess: Character) => {
    if (finished) return;
    const won = isRight(guess.id);
    update({ ...state, guessIds: [guess.id, ...state.guessIds], won });
    if (won) setVictoryDismissed(false);
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("Voici l'acteur ou l'actrice dans la vraie vie. Quel est son rôle ?")}
        </p>

        <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">{finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}</span>
        </div>

        <figure className="flex flex-col items-center gap-2">
          <div className="wd-panel aspect-[2/3] w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40 sm:w-52">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={photo}
              src={photo}
              alt={stripAccents(finished ? entry.actor : "Acteur à reconnaître")}
              width={360}
              height={540}
              draggable={false}
              className="h-full w-full select-none object-cover"
            />
          </div>
          <figcaption className="text-xs text-gray-400">{stripAccents("Photo : TMDB")}</figcaption>
        </figure>

        <ul className="grid w-full max-w-md grid-cols-3 gap-2" aria-label={stripAccents("Indices")}>
          {CLUES.map((clue) => {
            const open = finished || wrongCount >= clue.after;
            const left = clue.after - wrongCount;
            const Icon = clue.icon;
            return (
              <li
                key={clue.label}
                className={`flex min-h-[5.5rem] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-xs ${
                  open ? "border-white/25 bg-white/10 text-gray-100" : "border-white/10 bg-black/25 text-gray-500"
                }`}
              >
                <Icon className={`h-4 w-4 ${open ? "text-[var(--acc-link)]" : "opacity-40"}`} aria-hidden />
                <span className="font-semibold">{stripAccents(clue.label)}</span>
                {open ? (
                  <span className="max-w-full break-words text-sm leading-tight text-white">
                    {stripAccents(clue.value(entry, target))}
                  </span>
                ) : (
                  <span>{stripAccents(`${left} essai${left > 1 ? "s" : ""}`)}</span>
                )}
              </li>
            );
          })}
        </ul>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-wrap justify-center gap-2">
              {roles.map((c) => (
                <CharacterAvatar key={c.id} character={c} size="md" />
              ))}
            </div>
            <p className="text-center text-lg text-gray-200">
              <strong className="text-white">{stripAccents(entry.actor)}</strong> {stripAccents("joue")}{" "}
              <strong className="text-white">{stripAccents(roleNames)}</strong>
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            {/* Sans vignettes : il suffirait sinon de comparer les visages. */}
            <CharacterSearch
              universeId={universeId}
              onSubmit={handleGuess}
              guessedIds={state.guessIds}
              hideSuggestionAvatars
              size="lg"
              className="w-full"
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => update({ ...state, gaveUp: true })}>
              <span className="inline-flex items-center gap-2">
                <FaFlag className="h-3.5 w-3.5" aria-hidden />
                {stripAccents("Abandonner")}
              </span>
            </Button>
          </div>
        )}

        {state.guessIds.length > 0 ? (
          <ul className="flex w-full max-w-md flex-col gap-2" aria-label={stripAccents("Propositions")}>
            {state.guessIds.map((id) => {
              const c = byId.get(id);
              if (!c) return null;
              return (
                <li
                  key={id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    isRight(id) ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                  }`}
                >
                  <CharacterAvatar character={c} size="sm" />
                  <span className="font-medium text-white">{stripAccents(c.name)}</span>
                </li>
              );
            })}
          </ul>
        ) : null}

        <Modal
          isOpen={state.won && !victoryDismissed}
          onClose={() => setVictoryDismissed(true)}
          title={stripAccents("Bravo !")}
          closeLabel={stripAccents("Fermer la boîte de dialogue")}
          contentClassName="text-gray-100"
        >
          <div className="space-y-4">
            <p className="text-center">
              {stripAccents(
                `${entry.actor} joue ${roleNames} : trouvé en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
              )}
            </p>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
