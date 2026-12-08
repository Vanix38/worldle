"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFlag, FaRedo } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { splashImageSrc, type SplashData } from "@/types/splashes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

/**
 * Zoom sur le splash art selon le nombre de mauvaises réponses (5 = on voit 1/5 de la largeur
 * et de la hauteur) ; au-delà de la liste, splash art entier.
 */
export const ZOOM_STEPS = [5, 4.3, 3.7, 3.2, 2.8, 2.4, 2.1, 1.8, 1.5, 1.25];

const STORAGE_KEY = "worlddle-splash";

interface SplashGameState {
  targetId: string;
  /** Numéro de l'apparence (skin) à deviner en bonus. */
  skinNum: number;
  /** Point zoomé, en fraction de la largeur / hauteur (reste fixe pendant le dézoom). */
  focusX: number;
  focusY: number;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
  /** Manche bonus après la victoire : apparence proposée (une seule tentative). */
  bonusGuess?: number;
}

function loadState(universeId: string): SplashGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, SplashGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(universeId: string, state: SplashGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, SplashGameState>;
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
const between = (min: number, max: number) => min + Math.random() * (max - min);

interface SplashGuessBoardProps {
  universeId: string;
  splashes: SplashData["characters"];
  modes?: GameModes | null;
}

export function SplashGuessBoard({ universeId, splashes, modes }: SplashGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  const [state, setState] = useState<SplashGameState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (splashes[c.id]?.length ?? 0) > 0),
    [playableCharacters, splashes]
  );

  const newGame = useCallback(
    (previousId?: string) => {
      if (candidates.length === 0) return;
      const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== previousId) : candidates;
      const target = pick(pool);
      const next: SplashGameState = {
        targetId: target.id,
        skinNum: pick(splashes[target.id]).num,
        // Plutôt vers le centre et le haut, là où sont en général les champions.
        focusX: between(0.25, 0.75),
        focusY: between(0.2, 0.65),
        guessIds: [],
        won: false,
        gaveUp: false,
      };
      setState(next);
      setVictoryDismissed(false);
      saveState(universeId, next);
    },
    [candidates, splashes, universeId]
  );

  useEffect(() => {
    if (!hydrated || state) return;
    const saved = loadState(universeId);
    if (
      saved &&
      candidates.some((c) => c.id === saved.targetId) &&
      splashes[saved.targetId]?.some((s) => s.num === saved.skinNum)
    )
      setState(saved);
    else newGame();
  }, [hydrated, state, universeId, candidates, splashes, newGame]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const skins = state ? splashes[state.targetId] ?? [] : [];
  const skin = state ? skins.find((s) => s.num === state.skinNum) : undefined;

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  /** Champion trouvé, apparence pas encore proposée. */
  const bonusPending = Boolean(state?.won && state.bonusGuess === undefined);
  const bonusOk = state?.bonusGuess !== undefined && state.bonusGuess === state.skinNum;
  const bonusGuessName = skins.find((s) => s.num === state?.bonusGuess)?.name ?? "";
  const zoom = finished ? 1 : ZOOM_STEPS[wrongCount] ?? 1;
  const fullAfter = Math.max(0, ZOOM_STEPS.length - wrongCount);

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: SplashGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    setState(next);
    saveState(universeId, next);
  };

  const handleBonus = (num: number) => {
    if (!state || !bonusPending) return;
    const next = { ...state, bonusGuess: num };
    setState(next);
    saveState(universeId, next);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    setState(next);
    saveState(universeId, next);
  };

  if (!state || !target || !skin) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun splash art disponible." : "Chargement…")}
      </p>
    );
  }

  const bonusMissText = `Bonus raté : tu as dit ${bonusGuessName}`;

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("À quel champion appartient ce splash art ? Chaque erreur dézoome l'image.")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : fullAfter > 0
              ? stripAccents(`Image entière dans ${fullAfter} essai${fullAfter > 1 ? "s" : ""}`)
              : stripAccents("Image entière")}
        </span>
      </div>

      <div
        className="relative aspect-[1215/717] w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50"
        role="img"
        aria-label={stripAccents(
          finished
            ? bonusPending
              ? target.name
              : `${skin.name}, ${target.name}`
            : "Morceau du splash art à deviner"
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={splashImageSrc(universeId, target.id, skin.num)}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover transition-transform duration-700 ease-out"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: `${state.focusX * 100}% ${state.focusY * 100}%`,
          }}
        />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / ZOOM_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {finished ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {bonusPending ? (
            <div className="flex w-full flex-col items-center gap-2 rounded-2xl border border-white/10 bg-gray-950/70 px-4 py-3">
              <p className="text-center text-sm font-semibold text-gray-100">
                {stripAccents("Bonus : quelle est cette apparence ?")}
              </p>
              <div
                className="grid w-full grid-cols-2 gap-1.5 sm:grid-cols-3"
                role="group"
                aria-label={stripAccents("Apparence")}
              >
                {skins.map((s) => (
                  <button
                    key={s.num}
                    type="button"
                    onClick={() => handleBonus(s.num)}
                    className="rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-xs leading-tight text-gray-100 transition hover:border-[var(--acc-link,#a99bff)] hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--acc-link,#a99bff)]"
                  >
                    {stripAccents(s.name)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              {state.won ? (
                <p className={`text-center text-sm font-semibold ${bonusOk ? "text-emerald-300" : "text-red-300"}`}>
                  {stripAccents(bonusOk ? "Bonus réussi !" : bonusMissText)}
                </p>
              ) : null}
              <p className="text-center text-sm text-gray-300">{stripAccents(skin.name)}</p>
            </>
          )}
          <Button type="button" variant="primary" onClick={() => newGame(target.id)}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Nouvelle partie")}
            </span>
          </Button>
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
        isOpen={Boolean(state.won && state.bonusGuess !== undefined && !victoryDismissed)}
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
            {stripAccents(bonusOk ? "Bonus réussi : bonne apparence !" : bonusMissText)}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(skin.name)}</p>
          <Button type="button" variant="primary" className="w-full" onClick={() => newGame(target.id)}>
            {stripAccents("Nouvelle partie")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
