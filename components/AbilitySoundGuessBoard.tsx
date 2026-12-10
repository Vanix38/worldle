"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { AbilitySound } from "@/types/ability-sounds";
import { LOL_ABILITY_KEYS, abilitySlotLabel } from "@/types/abilities";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { AudioClipPlayer } from "@/components/MusicGuessBoard";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-son";

/** Indices débloqués après N mauvaises réponses. */
const CLUES: { after: number; label: string; value: (c: Character, sound: AbilitySound) => string }[] = [
  { after: 3, label: "Classe", value: (c) => formatValue(c.class) },
  { after: 6, label: "Poste", value: (c) => formatValue(c.position) },
  { after: 9, label: "Compétence", value: (_c, s) => s.name ?? "?" },
];

function formatValue(v: unknown): string {
  if (Array.isArray(v)) return v.join(", ");
  return v === undefined || v === null || v === "" ? "?" : String(v);
}

interface SoundGameState {
  targetId: string;
  /** Touche du son à deviner (P, Q, W, E, R). */
  abilityKey: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
  /** Manche bonus après la victoire : touche proposée (une seule tentative). */
  bonusGuess?: string;
}

interface AbilitySoundGuessBoardProps {
  universeId: string;
  sounds: Record<string, AbilitySound[]>;
  modes?: GameModes | null;
}

export function AbilitySoundGuessBoard({ universeId, sounds, modes }: AbilitySoundGuessBoardProps) {
  const keys = LOL_ABILITY_KEYS;
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (sounds[c.id]?.length ?? 0) > 0),
    [playableCharacters, sounds]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => (sounds[c.id]?.length ?? 0) > 0).map((c) => c.id),
    [dailyPoolCharacters, sounds]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<SoundGameState>({
    kind: "son",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => {
      const list = sounds[targetId];
      return {
        targetId,
        abilityKey: list[Math.floor(rand() * list.length)].key,
        guessIds: [],
        won: false,
        gaveUp: false,
      };
    },
    isValid: (s) => Boolean(sounds[s.targetId]?.some((a) => a.key === s.abilityKey)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const sound = state ? sounds[state.targetId]?.find((a) => a.key === state.abilityKey) : undefined;
  const imageSrc = useCharacterImage(universeId, target?.id);

  const finished = Boolean(state?.won || state?.gaveUp);
  const bonusPending = Boolean(state?.won && !state.bonusGuess);
  const bonusOk = Boolean(state?.bonusGuess && state.bonusGuess === sound?.key);
  const wrong = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: SoundGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
  };

  const handleBonus = (key: string) => {
    if (!state || !bonusPending) return;
    update({ ...state, bonusGuess: key });
    setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target || !sound) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun son disponible." : "Chargement…")}
      </p>
    );
  }

  const abilityLabel = `${sound.name ?? "Compétence"} (${abilitySlotLabel(sound.key, keys)})`;
  const bonusText = bonusOk ? "Bonus réussi : bonne touche !" : `Bonus raté : tu as dit ${abilitySlotLabel(state.bonusGuess ?? "", keys)}`;

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : stripAccents("À quel champion appartient ce son de compétence ?")}
        </span>
      </div>

      <div className="w-full max-w-xl">
        <AudioClipPlayer src={sound.src} limit={null} barSeconds={4} steps={[]} />
      </div>

      {!finished ? (
        <ul className="flex w-full max-w-xl flex-wrap justify-center gap-2" aria-label={stripAccents("Indices")}>
          {CLUES.map((clue) => {
            const open = wrong >= clue.after;
            return (
              <li
                key={clue.label}
                className={`rounded-xl border px-3 py-1.5 text-sm ${
                  open ? "border-white/25 bg-gray-900/90 text-gray-100" : "border-white/10 bg-gray-950/60 text-gray-500"
                }`}
              >
                <span className="font-semibold">{stripAccents(clue.label)}</span>
                {" : "}
                {open
                  ? stripAccents(clue.value(target, sound))
                  : stripAccents(`dans ${clue.after - wrong} essai${clue.after - wrong > 1 ? "s" : ""}`)}
              </li>
            );
          })}
        </ul>
      ) : null}

      {finished ? (
        <div
          className="relative aspect-square w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-48"
          role="img"
          aria-label={stripAccents(target.name)}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageSrc} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-cover object-top" />
          ) : null}
        </div>
      ) : null}

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {bonusPending ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl border border-white/10 bg-gray-950/70 px-4 py-3">
              <p className="text-center text-sm font-semibold text-gray-100">
                {stripAccents("Bonus : à quelle touche correspond ce son ?")}
              </p>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label={stripAccents("Touche du sort")}>
                {keys.map(({ key, label }) => (
                  <Button key={key} type="button" variant="secondary" size="sm" onClick={() => handleBonus(key)}>
                    <span className="min-w-[1.5rem]">{stripAccents(label)}</span>
                  </Button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {state.won ? (
                <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
                  {stripAccents(bonusText)}
                </p>
              ) : null}
              <p className="text-center text-sm text-gray-300">{stripAccents(abilityLabel)}</p>
            </>
          )}
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch universeId={universeId} onSubmit={handleGuess} guessedIds={state.guessIds} size="lg" className="w-full" />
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
            {stripAccents(`Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`)}
          </p>
          <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>{stripAccents(bonusText)}</p>
          <p className="text-center text-sm text-gray-300">{stripAccents(abilityLabel)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
    </DailyPoolScope>
  );
}
