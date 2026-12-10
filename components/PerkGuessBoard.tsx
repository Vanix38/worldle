"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { perkImageSrc, type PerkData } from "@/types/perks";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-perk";

/** Erreurs avant chaque indice : rôle (Tueur / Survivant), puis nom du talent. */
const ROLE_HINT_AFTER = 3;
const NAME_HINT_AFTER = 6;

interface PerkGameState {
  targetId: string;
  /** Talent à deviner (id = slug du nom EN). */
  perkId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
  /** Manche bonus après la victoire : nom du talent choisi parmi les 3 du perso (une seule tentative). */
  bonusGuess?: string;
}

const pick = <T,>(list: T[], rand: () => number = Math.random): T => list[Math.floor(rand() * list.length)];

/** Mélange stable (même ordre pour une même graine). */
function shuffled<T>(list: T[], seed: string): T[] {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) h = (Math.imul(h, 31) + seed.charCodeAt(i)) | 0;
  return [...list]
    .map((item, i) => ({ item, k: Math.imul(h ^ (i + 1), 2654435761) >>> 0 }))
    .sort((a, b) => a.k - b.k)
    .map((x) => x.item);
}

interface PerkGuessBoardProps {
  universeId: string;
  perks: PerkData["characters"];
  modes?: GameModes | null;
}

/** Mode « Perk » : deviner le perso (tueur ou survivant) d'après l'icône d'un de ses talents uniques. */
export function PerkGuessBoard({ universeId, perks, modes }: PerkGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const visiblePerks = (id: string) => (perks[id] ?? []).filter((p) => !p.hidden);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (perks[c.id] ?? []).some((p) => !p.hidden)),
    [playableCharacters, perks]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => (perks[c.id] ?? []).some((p) => !p.hidden)).map((c) => c.id),
    [dailyPoolCharacters, perks]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<PerkGameState>({
    kind: "perk",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => ({
      targetId,
      perkId: pick(visiblePerks(targetId), rand).id,
      guessIds: [],
      won: false,
      gaveUp: false,
    }),
    isValid: (s) => Boolean(perks[s.targetId]?.some((p) => p.id === s.perkId && !p.hidden)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const perk = state ? perks[state.targetId]?.find((p) => p.id === state.perkId) : undefined;

  const finished = Boolean(state?.won || state?.gaveUp);
  const errors = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const roleShown = finished || errors >= ROLE_HINT_AFTER;
  const nameShown = errors >= NAME_HINT_AFTER;
  /** Pas de bonus si le nom du talent a déjà été donné en indice. */
  const bonusPending = Boolean(state?.won && !state.bonusGuess && !nameShown);
  const bonusOk = Boolean(state?.bonusGuess && state.bonusGuess === state.perkId);
  const bonusChoices = useMemo(
    () => (state ? shuffled(perks[state.targetId] ?? [], `${state.targetId}|${state.perkId}`) : []),
    [state, perks]
  );

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: PerkGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleBonus = (perkId: string) => {
    if (!state || !bonusPending) return;
    update({ ...state, bonusGuess: perkId });
    setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target || !perk) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun talent disponible." : "Chargement…")}
      </p>
    );
  }

  const bonusChoiceName = (id?: string) => perks[state.targetId]?.find((p) => p.id === id)?.name ?? "";
  const hintsLeft = (after: number) => Math.max(0, after - errors);

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("À quel personnage appartient ce talent ?")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}
        </span>
      </div>

      {/* Talent façon jeu : losange violet, icône blanche par-dessus. */}
      <div
        className="relative aspect-square w-full max-w-[15rem] sm:max-w-[18rem]"
        role="img"
        aria-label={stripAccents(
          finished && !bonusPending ? `${perk.name}, ${target.name}` : "Icône du talent à deviner"
        )}
      >
        <div
          className="absolute inset-[15%] rotate-45 rounded-lg border-2 border-violet-300/50 bg-gradient-to-br from-violet-600 via-purple-800 to-indigo-950 shadow-2xl shadow-black/60"
          aria-hidden
        >
          <div className="absolute inset-[6%] rounded-md border border-white/15" />
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={perkImageSrc(universeId, perk.id)}
          alt=""
          draggable={false}
          className="pointer-events-none absolute inset-[13%] h-[74%] w-[74%] select-none object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]"
        />
      </div>

      {/* Indices */}
      <div className="grid w-full max-w-md grid-cols-2 gap-2 text-center text-sm">
        <div className="rounded-xl border border-white/10 bg-gray-950/70 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Rôle")}</div>
          <div className={roleShown ? "font-semibold text-white" : "text-gray-500"}>
            {roleShown
              ? stripAccents(String(target.role ?? ""))
              : stripAccents(`Dans ${hintsLeft(ROLE_HINT_AFTER)} essai${hintsLeft(ROLE_HINT_AFTER) > 1 ? "s" : ""}`)}
          </div>
        </div>
        <div className="rounded-xl border border-white/10 bg-gray-950/70 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Nom du talent")}</div>
          <div className={nameShown || (finished && !bonusPending) ? "font-semibold text-white" : "text-gray-500"}>
            {nameShown || (finished && !bonusPending)
              ? stripAccents(perk.name)
              : finished
                ? "?"
                : stripAccents(`Dans ${hintsLeft(NAME_HINT_AFTER)} essai${hintsLeft(NAME_HINT_AFTER) > 1 ? "s" : ""}`)}
          </div>
        </div>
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
                {stripAccents("Bonus : comment s'appelle ce talent ?")}
              </p>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={stripAccents("Nom du talent")}>
                {bonusChoices.map((p) => (
                  <Button key={p.id} type="button" variant="secondary" size="sm" onClick={() => handleBonus(p.id)}>
                    {stripAccents(p.name)}
                  </Button>
                ))}
              </div>
            </div>
          ) : state.won && state.bonusGuess ? (
            <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
              {stripAccents(bonusOk ? "Bonus réussi !" : `Bonus raté : tu as dit ${bonusChoiceName(state.bonusGuess)}`)}
            </p>
          ) : null}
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
                {!ok && c.role ? (
                  <span className="ml-auto text-xs text-gray-400">{stripAccents(String(c.role))}</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}

      <Modal
        isOpen={Boolean(state.won && !bonusPending && !victoryDismissed)}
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
          {state.bonusGuess ? (
            <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
              {stripAccents(
                bonusOk ? "Bonus réussi : bon talent !" : `Bonus raté : tu as dit ${bonusChoiceName(state.bonusGuess)}`
              )}
            </p>
          ) : null}
          <p className="text-center text-sm text-gray-300">{stripAccents(perk.name)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
