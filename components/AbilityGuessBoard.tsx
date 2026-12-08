"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { ABILITY_KEYS, abilityImageSrc, abilitySlotLabel, type AbilityData } from "@/types/abilities";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

/**
 * Flou (px, sur l'icône affichée) selon le nombre de mauvaises réponses ;
 * au-delà de la liste, icône nette (toujours en noir et blanc et tournée).
 */
export const BLUR_STEPS = [28, 23, 19, 16, 13, 10, 8, 6, 4.5, 3, 2, 1];

/** Rotations possibles (jamais à l'endroit pendant la partie). */
const ROTATIONS = [90, 180, 270];

const STORAGE_KEY = "worlddle-competence";

interface AbilityGameState {
  targetId: string;
  /** Touche de la compétence à deviner (P, Q, W, E, R). */
  abilityKey: string;
  rotation: number;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
  /** Manche bonus après la victoire : touche proposée (une seule tentative). */
  bonusGuess?: string;
}

const pick = <T,>(list: T[], rand: () => number = Math.random): T => list[Math.floor(rand() * list.length)];

interface AbilityGuessBoardProps {
  universeId: string;
  abilities: AbilityData["characters"];
  modes?: GameModes | null;
}

export function AbilityGuessBoard({ universeId, abilities, modes }: AbilityGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (abilities[c.id]?.length ?? 0) > 0),
    [playableCharacters, abilities]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<AbilityGameState>({
    kind: "competence",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    create: (targetId, rand) => ({
      targetId,
      abilityKey: pick(abilities[targetId], rand).key,
      rotation: pick(ROTATIONS, rand),
      guessIds: [],
      won: false,
      gaveUp: false,
    }),
    isValid: (s) => Boolean(abilities[s.targetId]?.some((a) => a.key === s.abilityKey)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const ability = state ? abilities[state.targetId]?.find((a) => a.key === state.abilityKey) : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  /** Champion trouvé, touche du sort pas encore proposée. */
  const bonusPending = Boolean(state?.won && !state.bonusGuess);
  const bonusOk = Boolean(state?.bonusGuess && state.bonusGuess === state.abilityKey);
  const blur = finished ? 0 : BLUR_STEPS[wrongCount] ?? 0;
  const clearAfter = Math.max(0, BLUR_STEPS.length - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: AbilityGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleBonus = (key: string) => {
    if (!state || !bonusPending) return;
    const next = { ...state, bonusGuess: key };
    update(next);
    setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    update(next);
  };

  if (!state || !target || !ability) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucune compétence disponible." : "Chargement…")}
      </p>
    );
  }

  const abilityLabel = `${ability.name} (${abilitySlotLabel(ability.key)})`;

  return (
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("À quel champion appartient cette compétence ? Chaque erreur rend l'icône plus nette.")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : clearAfter > 0
              ? stripAccents(`Icône nette dans ${clearAfter} essai${clearAfter > 1 ? "s" : ""}`)
              : stripAccents("Icône nette")}
        </span>
      </div>

      <div
        className="relative aspect-square w-full max-w-[16rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50 sm:max-w-[20rem]"
        role="img"
        aria-label={stripAccents(
          finished ? (bonusPending ? target.name : `${abilityLabel}, ${target.name}`) : "Icône floutée de la compétence à deviner"
        )}
      >
        <div
          className="h-full w-full transition-[transform,filter] duration-700 ease-out"
          style={{
            transform: `rotate(${finished ? 0 : state.rotation}deg)`,
            filter: finished ? "none" : "grayscale(1)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={abilityImageSrc(universeId, target.id, ability.key)}
            alt=""
            draggable={false}
            className="pointer-events-none h-full w-full select-none object-cover transition-[filter] duration-700 ease-out"
            style={{ filter: `blur(${blur}px)`, transform: blur > 0 ? "scale(1.15)" : undefined }}
          />
        </div>
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / BLUR_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {bonusPending ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-gray-950/70 px-4 py-3">
              <p className="text-center text-sm font-semibold text-gray-100">
                {stripAccents("Bonus : à quelle touche correspond ce sort ?")}
              </p>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={stripAccents("Touche du sort")}>
                {ABILITY_KEYS.map((key) => (
                  <Button key={key} type="button" variant="secondary" size="sm" onClick={() => handleBonus(key)}>
                    <span className="min-w-[1.5rem]">{stripAccents(abilitySlotLabel(key))}</span>
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {state.won ? (
                <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
                  {stripAccents(
                    bonusOk
                      ? "Bonus réussi !"
                      : `Bonus raté : tu as dit ${abilitySlotLabel(state.bonusGuess ?? "")}`
                  )}
                </p>
              ) : null}
              <p className="text-center text-sm text-gray-300">{stripAccents(abilityLabel)}</p>
            </>
          )}
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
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
          <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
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
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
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
        isOpen={Boolean(state.won && state.bonusGuess && !victoryDismissed)}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
          </p>
          <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
            {stripAccents(
              bonusOk
                ? "Bonus réussi : bonne touche !"
                : `Bonus raté : tu as dit ${abilitySlotLabel(state.bonusGuess ?? "")}`
            )}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(abilityLabel)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
