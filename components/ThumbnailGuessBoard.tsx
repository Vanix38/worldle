"use client";

import { useEffect, useMemo, useState } from "react";
import { FaCalendarAlt, FaEye, FaFlag, FaHeading, FaTags, FaYoutube } from "react-icons/fa";
import type { IconType } from "react-icons";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { thumbnailImageSrc, type ThumbnailData, type VideoThumbnail } from "@/types/thumbnails";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { PixelatedImage } from "@/components/PixelatedImage";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-miniature";

const THUMBNAIL_ASPECT = 16 / 9;

/**
 * Gros pixels sur la largeur de la miniature selon le nombre de mauvaises réponses
 * (au-delà : dernière étape, encore un peu pixelisée ; nette à la fin de la partie).
 */
const PIXEL_STEPS = [16, 20, 24, 29, 35, 42, 50, 60, 72, 90, 120];

/** Indices débloqués après N mauvaises réponses (icône grisée tant qu'il est verrouillé, pas de cadenas). */
const CLUES: { after: number; label: string; icon: IconType; value: (t: VideoThumbnail, c: Character) => string }[] = [
  { after: 3, label: "Vues", icon: FaEye, value: (t) => t.views },
  { after: 5, label: "Année", icon: FaCalendarAlt, value: (t) => String(t.year) },
  { after: 7, label: "Contenu", icon: FaTags, value: (_, c) => [c.content ?? "?"].flat().join(", ") },
  { after: 9, label: "Titre", icon: FaHeading, value: (t) => t.hint ?? t.title },
];

interface ThumbnailGameState {
  targetId: string;
  /** Miniature tirée parmi celles du créateur. */
  video: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface ThumbnailGuessBoardProps {
  universeId: string;
  data: ThumbnailData;
  modes?: GameModes | null;
}

/** Mode « Miniature » : la miniature d'une vidéo se dé-pixelise à chaque erreur, il faut trouver à qui est la chaîne. */
export function ThumbnailGuessBoard({ universeId, data, modes }: ThumbnailGuessBoardProps) {
  const thumbnails = data.entries;
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(
    () => playableCharacters.filter((c) => thumbnails[c.id]?.length).map((c) => c.id),
    [playableCharacters, thumbnails]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => thumbnails[c.id]?.length).map((c) => c.id),
    [dailyPoolCharacters, thumbnails]
  );

  const { state, update, newGame, daily } = useDailyGame<ThumbnailGameState>({
    kind: "miniature",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => {
      const list = thumbnails[targetId];
      return { targetId, video: list[Math.floor(rand() * list.length)].video, guessIds: [], won: false, gaveUp: false };
    },
    isValid: (s) => Boolean(thumbnails[s.targetId]?.some((t) => t.video === s.video)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const thumbnail = state ? thumbnails[state.targetId]?.find((t) => t.video === state.video) : undefined;

  if (!state || !target || !thumbnail) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucune miniature jouable avec tes réglages." : "Chargement…")}
      </p>
    );
  }

  /** Une chaîne peut être tenue à plusieurs (McFly et Carlito) : chacun est une bonne réponse. */
  const ownerIds = [target.id, ...(data.accept?.[target.id] ?? [])];
  const isRight = (id: string) => ownerIds.includes(id);
  const ownerNames = ownerIds.map((id) => byId.get(id)?.name ?? id).join(" et ");
  const wrongCount = state.guessIds.filter((id) => !isRight(id)).length;
  const finished = state.won || state.gaveUp;
  const blocks = finished ? null : PIXEL_STEPS[Math.min(wrongCount, PIXEL_STEPS.length - 1)];
  const imageSrc = thumbnailImageSrc(data.imageUniverse ?? universeId, thumbnail.video);

  const handleGuess = (guess: Character) => {
    if (finished) return;
    const won = isRight(guess.id);
    update({ ...state, guessIds: [guess.id, ...state.guessIds], won });
    if (won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!finished) update({ ...state, gaveUp: true });
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("À qui est la chaîne qui a publié cette vidéo ? La miniature se précise à chaque erreur.")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">{finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}</span>
      </div>

      <div
        className="wd-panel relative aspect-video w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40"
        role="img"
        aria-label={stripAccents(finished ? `Miniature de « ${thumbnail.title} », ${ownerNames}` : "Miniature à deviner")}
      >
        <PixelatedImage src={imageSrc} blocks={blocks} aspect={THUMBNAIL_ASPECT} />
      </div>

      <ul className="grid w-full max-w-xl grid-cols-3 gap-2" aria-label={stripAccents("Indices")}>
        {CLUES.map((clue) => {
          const open = finished || wrongCount >= clue.after;
          const left = clue.after - wrongCount;
          const Icon = clue.icon;
          const text = clue === CLUES[CLUES.length - 1] && finished ? thumbnail.title : clue.value(thumbnail, target);
          return (
            <li
              key={clue.label}
              className={`flex min-h-[5.5rem] flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-xs last:col-span-3 ${
                open ? "border-white/25 bg-white/10 text-gray-100" : "border-white/10 bg-black/25 text-gray-500"
              }`}
            >
              <Icon className={`h-4 w-4 ${open ? "text-[var(--acc-link)]" : "opacity-40"}`} aria-hidden />
              <span className="font-semibold">{stripAccents(clue.label)}</span>
              {open ? (
                <span className="max-w-full break-words text-sm leading-tight text-white">{stripAccents(text)}</span>
              ) : (
                <span>{stripAccents(`${left} essai${left > 1 ? "s" : ""}`)}</span>
              )}
            </li>
          );
        })}
      </ul>

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(ownerNames)}</strong>
          </p>
          <a
            href={`https://www.youtube.com/watch?v=${thumbnail.video}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm text-[var(--acc-link)] underline-offset-4 hover:underline"
          >
            <FaYoutube className="h-4 w-4" aria-hidden />
            {stripAccents("Voir la vidéo sur YouTube")}
          </a>
          <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
            hideSuggestionAvatars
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={imageSrc}
            alt=""
            draggable={false}
            className="mx-auto aspect-video w-full max-w-xs rounded-lg border border-white/15 object-cover"
          />
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${ownerNames} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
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
