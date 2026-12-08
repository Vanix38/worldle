"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag, FaMicrochip } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { implantImageSrc, type ImplantData } from "@/types/implants";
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

/** Nombre de mauvaises réponses avant de voir l'image entière (dézoom progressif). */
export const IMPLANT_STEPS = 8;
/** Le nom de l'implant est donné en indice après ce nombre de mauvaises réponses. */
export const IMPLANT_NAME_AFTER = 3;

const STORAGE_KEY = "worlddle-implant";

interface ImplantGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

/** Zoom après `wrong` erreurs : du zoom de départ vers 1 (image entière), en progression géométrique. */
export function implantZoom(startZoom: number, wrong: number): number {
  if (wrong >= IMPLANT_STEPS) return 1;
  return Math.pow(Math.max(1, startZoom), 1 - wrong / IMPLANT_STEPS);
}

/**
 * Origine du zoom pour que le point (x, y) soit au centre de la vue, sans sortir de l'image :
 * avec scale(z) autour de O, la vue montre [O - O/z, O + (1 - O)/z].
 */
function zoomOrigin(center: number, zoom: number): number {
  if (zoom <= 1.001) return 0.5;
  return Math.min(1, Math.max(0, (center * zoom - 0.5) / (zoom - 1)));
}

interface ImplantGuessBoardProps {
  universeId: string;
  implants: ImplantData["characters"];
  modes?: GameModes | null;
}

export function ImplantGuessBoard({ universeId, implants, modes }: ImplantGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  /** Proportions de l'image (largeur / hauteur), lues au chargement. */
  const [ratio, setRatio] = useState<number | null>(null);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => Boolean(implants[c.id])),
    [playableCharacters, implants]
  );

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);
  const { state, update, newGame, daily } = useDailyGame<ImplantGameState>({
    kind: "implant",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => Boolean(implants[s.targetId]),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const entry = state ? implants[state.targetId] : undefined;
  const src = entry ? implantImageSrc(universeId, entry.image) : "";
  useEffect(() => setRatio(null), [src]);

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const zoom = finished || !entry ? 1 : implantZoom(entry.zoom, wrongCount);
  const fullAfter = Math.max(0, IMPLANT_STEPS - wrongCount);
  const showName = finished || wrongCount >= IMPLANT_NAME_AFTER;
  const nameAfter = IMPLANT_NAME_AFTER - wrongCount;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: ImplantGameState = {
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

  if (!state || !target || !entry) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun implant disponible." : "Chargement…")}
      </p>
    );
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("À qui appartient cet implant ? Chaque erreur dézoome la photo.")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : fullAfter > 0
              ? stripAccents(`Photo entière dans ${fullAfter} essai${fullAfter > 1 ? "s" : ""}`)
              : stripAccents("Photo entière")}
        </span>
      </div>

      <div
        className="relative max-w-sm overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50"
        // Hauteur limitée à 60 % de l'écran (mobile) : la largeur suit les proportions de l'image.
        style={{ aspectRatio: String(ratio ?? 3 / 4), width: `min(100%, calc(60vh * ${ratio ?? 3 / 4}))` }}
        role="img"
        aria-label={stripAccents(finished ? `${entry.implant}, ${target.name}` : "Implant à deviner")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={src}
          src={src}
          alt=""
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight);
          }}
          className="absolute inset-0 h-full w-full select-none object-cover transition-[transform,transform-origin] duration-700 ease-out"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: `${zoomOrigin(entry.x, zoom) * 100}% ${zoomOrigin(entry.y, zoom) * 100}%`,
          }}
        />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / IMPLANT_STEPS) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      <p className="flex items-center gap-2 text-center text-sm text-gray-300">
        <FaMicrochip className="h-3.5 w-3.5 shrink-0 text-[var(--acc-link,#a99bff)]" aria-hidden />
        {showName ? (
          <span>
            {stripAccents("Implant :")} <strong className="text-white">{stripAccents(entry.implant)}</strong>
          </span>
        ) : (
          <span>
            {stripAccents(`Nom de l'implant dans ${nameAfter} essai${nameAfter > 1 ? "s" : ""}`)}
          </span>
        )}
      </p>

      {finished ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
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
              `Tu as reconnu ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(entry.implant)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
