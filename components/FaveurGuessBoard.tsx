"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { boonImageSrc, type Boon } from "@/types/faveurs";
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
import { ProgressSettingsLink } from "@/components/ProgressSettingsLink";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-faveur";

/** Erreurs avant chaque indice. Chaque dieu a sa couleur : elle n'arrive qu'en deuxième. */
const GAME_HINT_AFTER = 2;
const COLOR_HINT_AFTER = 4;
const NAME_HINT_AFTER = 6;

interface FaveurGameState {
  /** Id du bienfait (et non d'un dieu). */
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface FaveurGuessBoardProps {
  universeId: string;
  boons: Boon[];
  modes?: GameModes | null;
}

const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? "s" : ""}`;

/**
 * Mode « Faveur » : l'icône d'un bienfait est montrée en noir et blanc, il faut trouver le dieu qui
 * l'offre. Un bienfait Duo vient de deux dieux : l'un ou l'autre est accepté.
 */
export function FaveurGuessBoard({ universeId, boons, modes }: FaveurGuessBoardProps) {
  const { characters } = useUniverseData();
  const { progressField, selection, difficultyConfig, maxDifficulty, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const boonById = useMemo(() => new Map(boons.map((b) => [b.id, b])), [boons]);
  // Défi du jour : tous les bienfaits des deux jeux (une icône ne révèle rien de l'histoire).
  const rankingIds = useMemo(() => boons.map((b) => b.id), [boons]);
  /** Mode infini : mêmes réglages que le jeu de base (zones vues, difficulté max). */
  const candidateIds = useMemo(() => {
    if (!hydrated || (progressField && selection === null)) return rankingIds;
    return filterPlayableCharacters(
      boons as unknown as Character[],
      progressField,
      selection ?? { mode: "all" },
      difficultyConfig,
      maxDifficulty
    ).map((b) => b.id);
  }, [boons, rankingIds, hydrated, progressField, selection, difficultyConfig, maxDifficulty]);

  const { state, update, newGame, daily } = useDailyGame<FaveurGameState>({
    kind: "faveur",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds: rankingIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => boonById.has(s.targetId),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const boon = state ? boonById.get(state.targetId) : undefined;

  if (!state || !boon) {
    const empty = hydrated && daily?.mode === "infinite" && candidateIds.length === 0;
    return (
      <div className="flex flex-col items-center gap-5">
        {empty ? <DailyModeBar daily={daily} /> : null}
        <p className="py-16 text-center text-gray-400">
          {stripAccents(empty ? "Aucun bienfait avec tes réglages." : "Chargement…")}
        </p>
        {empty ? <ProgressSettingsLink universeId={universeId} /> : null}
      </div>
    );
  }

  const gods = boon.gods.flatMap((id) => byId.get(id) ?? []);
  const isDuo = gods.length > 1;
  const godNames = gods.map((g) => g.name).join(" et ");
  const finished = state.won || state.gaveUp;
  const errors = state.guessIds.filter((id) => !boon.gods.includes(id)).length;
  const colorShown = finished || errors >= COLOR_HINT_AFTER;

  const hints = [
    { label: "Jeu", after: GAME_HINT_AFTER, value: [boon.game, isDuo ? null : boon.type].filter(Boolean).join(" · ") },
    { label: "Couleur", after: COLOR_HINT_AFTER, value: "Révélée" },
    { label: "Nom", after: NAME_HINT_AFTER, value: boon.name },
  ];

  const handleGuess = (character: Character) => {
    if (finished) return;
    const won = boon.gods.includes(character.id);
    update({ ...state, guessIds: [character.id, ...state.guessIds], won });
    if (won) setVictoryDismissed(false);
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents(
            isDuo
              ? "Bienfait Duo : trouve l'un des deux dieux qui l'offrent ensemble."
              : "Quel dieu offre ce bienfait ?"
          )}
        </p>

        <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">
            {finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}
          </span>
        </div>

        <div className="flex h-52 w-52 items-center justify-center rounded-2xl border-2 border-white/15 bg-gray-950/80 shadow-2xl shadow-black/60 sm:h-60 sm:w-60">
          {/* Gris éclairci : avec `grayscale`, les icônes rouges (Arès) seraient presque noires. */}
          <svg width="0" height="0" className="absolute" aria-hidden>
            <filter id="faveur-gris" colorInterpolationFilters="sRGB">
              <feColorMatrix values="0.6 0.45 0.3 0 0  0.6 0.45 0.3 0 0  0.6 0.45 0.3 0 0  0 0 0 1 0" />
            </filter>
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={boon.id}
            src={boonImageSrc(universeId, boon.id)}
            alt={stripAccents(finished ? `${boon.name}, ${godNames}` : "Icône du bienfait à deviner")}
            draggable={false}
            style={colorShown ? undefined : { filter: "url(#faveur-gris)" }}
            className="h-40 w-40 select-none object-contain sm:h-48 sm:w-48"
          />
        </div>

        <div className="grid w-full max-w-md grid-cols-3 gap-2 text-center text-sm">
          {hints.map(({ label, after, value }) => {
            const shown = finished || errors >= after;
            return (
              <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-gray-950/70 px-2 py-2">
                <div className="text-xs uppercase tracking-wide text-gray-400">{stripAccents(label)}</div>
                <div className={`break-words ${shown ? "font-semibold text-white" : "text-gray-400"}`}>
                  {stripAccents(shown ? value : `Dans ${plural(after - errors, "erreur")}`)}
                </div>
              </div>
            );
          })}
        </div>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center justify-center gap-3">
              {gods.map((g) => (
                <CharacterAvatar key={g.id} character={g} size="md" />
              ))}
              <p className="text-lg text-gray-200">
                {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
                <strong className="text-white">{stripAccents(godNames)}</strong>
              </p>
            </div>
            <p className="text-center text-sm text-gray-300">
              {stripAccents(boon.name)}
              {boon.en ? ` (${boon.en})` : null}
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <CharacterSearch
              universeId={universeId}
              onSubmit={handleGuess}
              guessedIds={state.guessIds}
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
                    boon.gods.includes(id)
                      ? "border-emerald-400 bg-emerald-900/50"
                      : "border-red-400/60 bg-red-950/50"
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
              {stripAccents(`${boon.name} : ${godNames}, en ${plural(state.guessIds.length, "essai")} !`)}
            </p>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
