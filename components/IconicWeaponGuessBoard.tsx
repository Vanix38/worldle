"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { iconicWeaponImageSrc, type IconicWeapon, type IconicWeaponData } from "@/types/iconic-weapons";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { getParisDateKey } from "@/lib/daily";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-iconique";

/** Indices révélés après ce nombre d'erreurs : mission où V l'obtient, puis nom de l'arme. */
const MISSION_AFTER = 3;
const NAME_AFTER = 6;

interface IconicGameState {
  targetId: string;
  weaponId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface IconicWeaponGuessBoardProps {
  universeId: string;
  weapons: IconicWeaponData;
  modes?: GameModes | null;
}

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Mode « Arme iconique » : on voit une arme iconique, il faut trouver le perso à qui elle
 * appartient (ou qui la lâche / la donne). La recherche propose tous les persos de l'univers ;
 * une mauvaise réponse s'affiche en rouge. Indices : mission après 3 erreurs, nom après 6.
 */
export function IconicWeaponGuessBoard({ universeId, weapons: data, modes }: IconicWeaponGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const imageUniverse = data.imageUniverse ?? universeId;

  const weaponsByChar = useMemo(() => {
    const m = new Map<string, IconicWeapon[]>();
    for (const w of data.weapons) m.set(w.characterId, [...(m.get(w.characterId) ?? []), w]);
    return m;
  }, [data.weapons]);
  const weaponById = useMemo(() => new Map(data.weapons.map((w) => [w.id, w])), [data.weapons]);

  const candidateIds = useMemo(
    () => playableCharacters.filter((c) => weaponsByChar.has(c.id)).map((c) => c.id),
    [playableCharacters, weaponsByChar]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => weaponsByChar.has(c.id)).map((c) => c.id),
    [dailyPoolCharacters, weaponsByChar]
  );
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);

  // Perso à plusieurs armes (Saburo, Hansen) : l'arme montrée dépend du jour, la même pour tout le monde.
  const pickWeapon = (targetId: string): string => {
    const list = weaponsByChar.get(targetId) ?? [];
    if (list.length === 0) return "";
    return list[hashString(`${getParisDateKey()}|${targetId}`) % list.length].id;
  };

  const { state, update, newGame, daily } = useDailyGame<IconicGameState>({
    kind: "iconique",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, weaponId: pickWeapon(targetId), guessIds: [], won: false, gaveUp: false }),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const weapon = state ? weaponById.get(state.weaponId) ?? weaponsByChar.get(state.targetId)?.[0] : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const showMission = finished || wrongCount >= MISSION_AFTER;
  const showName = finished || wrongCount >= NAME_AFTER;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: IconicGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target || !weapon) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucun personnage jouable avec ces réglages." : "Chargement…")}
      </p>
    );
  }

  const nextHint = !showMission
    ? `Mission dans ${MISSION_AFTER - wrongCount} essai${MISSION_AFTER - wrongCount > 1 ? "s" : ""}`
    : !showName
      ? `Nom de l'arme dans ${NAME_AFTER - wrongCount} essai${NAME_AFTER - wrongCount > 1 ? "s" : ""}`
      : "Tous les indices sont révélés";

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("À qui appartient cette arme iconique ? Chaque erreur rapproche d'un indice.")}
        </p>
        <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">{stripAccents(finished ? (state.won ? "Trouvé !" : "Réponse révélée") : nextHint)}</span>
        </div>

        <div className="w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gradient-to-b from-gray-200 to-gray-400 shadow-2xl shadow-black/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={iconicWeaponImageSrc(imageUniverse, weapon.id)}
            alt={stripAccents(showName ? weapon.name : "Arme iconique à deviner")}
            className="mx-auto aspect-[2/1] w-full select-none object-contain p-2"
            draggable={false}
          />
        </div>

        <ul className="flex w-full max-w-md flex-col gap-2 text-sm" aria-label={stripAccents("Indices")}>
          <li className="flex justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
            <span className="text-gray-400">{stripAccents("Type")}</span>
            <strong className="text-right text-gray-100">{stripAccents(weapon.type)}</strong>
          </li>
          <li className="flex justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
            <span className="text-gray-400">{stripAccents("Mission")}</span>
            <strong className="text-right text-gray-100">{showMission ? stripAccents(weapon.mission) : "?"}</strong>
          </li>
          <li className="flex justify-between gap-3 rounded-xl border border-white/10 bg-black/40 px-3 py-2">
            <span className="text-gray-400">{stripAccents("Nom de l'arme")}</span>
            <strong className="text-right text-gray-100">{showName ? stripAccents(weapon.name) : "?"}</strong>
          </li>
        </ul>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <CharacterAvatar character={target} size="md" />
              <p className="text-lg text-gray-200">
                {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
                <strong className="text-white">{stripAccents(target.name)}</strong>
              </p>
            </div>
            <p className="max-w-md text-center text-sm text-gray-400">
              {stripAccents(
                weapon.link === "proprietaire"
                  ? `${weapon.name} est l'arme de ${target.name}.`
                  : `${weapon.name} est lâchée ou donnée par ${target.name}.`
              )}
            </p>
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
          isOpen={Boolean(state.won && !victoryDismissed)}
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
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(target.id)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
