"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { GameModes } from "@/types/game-modes";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { useRouter } from "next/navigation";
import { stripAccents } from "@/lib/utils";
import { resolveLogoDisplayUrl } from "@/lib/logo-quiz-display";
import {
  buildAnswerPattern,
  groupAnswerPatternByWord,
  resolveSlotLetters,
} from "@/lib/logo-quiz-letters";
import { useLogoQuizProgress } from "@/hooks/useLogoQuizProgress";
import { getNextLogoId, useLogoQuizState } from "@/hooks/useLogoQuizState";
import type { LogoQuizPack } from "@/types/logo-quiz";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { LogoDifficultyBadge } from "./LogoDifficultyBadge";
import { LogoLetterSlot } from "./LogoLetterSlot";
import { LogoLetterTileButton } from "./LogoLetterTile";

interface LogoQuizBoardProps {
  pack: LogoQuizPack;
  logoId: string;
  /** Autres modes du même thème, proposés dans la fenêtre de victoire. */
  modes?: GameModes | null;
}

export function LogoQuizBoard({ pack, logoId, modes }: LogoQuizBoardProps) {
  const router = useRouter();
  const {
    state,
    target,
    hydrated,
    wrongFlash,
    availableBank,
    selectFromBank,
    selectLetter,
    removeFromSlot,
    removeLastFromSlot,
    resetGame,
    isMissingLogo,
  } = useLogoQuizState(pack, logoId);
  const { isCompleted, unmarkCompleted } = useLogoQuizProgress(pack.id);

  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const won = state?.won ?? false;
  const nextLogoId = getNextLogoId(pack, logoId);
  const listHref = `/logo/${pack.id}`;

  useEffect(() => {
    if (won) setVictoryDismissed(false);
  }, [won]);

  useEffect(() => {
    if (!hydrated || won) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const eventTarget = event.target as HTMLElement | null;
      if (eventTarget) {
        const tag = eventTarget.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          eventTarget.isContentEditable
        ) {
          return;
        }
      }

      if (event.key === "Backspace") {
        event.preventDefault();
        removeLastFromSlot();
        return;
      }

      if (event.key.length !== 1) return;
      const letter = stripAccents(event.key).toUpperCase();
      if (!/^[A-Z0-9]$/.test(letter)) return;

      event.preventDefault();
      selectLetter(letter);
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hydrated, won, selectLetter, removeLastFromSlot]);

  const handleReset = () => {
    setVictoryDismissed(true);
    unmarkCompleted(logoId);
    resetGame();
  };

  const handleNext = () => {
    if (nextLogoId) router.push(`/logo/${pack.id}/${nextLogoId}`);
    else router.push(listHref);
  };

  if (isMissingLogo) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-gray-400">{stripAccents("Icône introuvable dans ce pack.")}</p>
        <Link
          href={listHref}
          className="inline-flex text-sm font-medium text-ocean-500 hover:text-ocean-400"
        >
          {stripAccents("← Retour a la liste")}
        </Link>
      </div>
    );
  }

  if (!hydrated || !state || !target) {
    return (
      <p className="py-8 text-center text-gray-400" aria-live="polite">
        {stripAccents("Chargement…")}
      </p>
    );
  }

  const pattern = buildAnswerPattern(target.name);
  const wordGroups = groupAnswerPatternByWord(pattern);
  const slotLetters = resolveSlotLetters(state.slots, state.bank);
  const victoryOpen = won && !victoryDismissed;
  const showFullLogo = won || isCompleted(logoId);
  const displayUrl = resolveLogoDisplayUrl(target, showFullLogo);

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-6">
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <Link
          href={listHref}
          className="text-sm font-medium text-gray-400 transition hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500"
        >
          {stripAccents("← Liste")}
        </Link>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleReset}
            aria-label={stripAccents("Recommencer cette icône")}
          >
            {stripAccents("Recommencer")}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={handleNext}
            aria-label={
              nextLogoId
                ? stripAccents("Icône suivante")
                : stripAccents("Retour a la liste")
            }
          >
            {nextLogoId
              ? stripAccents("Suivant")
              : stripAccents("Liste")}
          </Button>
        </div>
      </div>

      {target.difficulty ? (
        <div className="flex items-center justify-center">
          <LogoDifficultyBadge difficulty={target.difficulty} variant="full" />
        </div>
      ) : null}

      <div
        className="flex aspect-square w-full max-w-[16rem] items-center justify-center overflow-hidden rounded-xl border border-gray-700 bg-white p-4 sm:max-w-[18rem]"
        aria-label={
          showFullLogo
            ? stripAccents(`Icône ${target.name}`)
            : stripAccents("Icône à deviner")
        }
      >
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt=""
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="px-4 text-center text-sm text-gray-500">
            {stripAccents("Image manquante")}
          </span>
        )}
      </div>

      <div
        className={`flex w-full max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-2 ${
          wrongFlash ? "animate-logo-shake" : ""
        }`}
        role="group"
        aria-label={stripAccents("Réponse")}
      >
        {wordGroups.map((group, groupIndex) => {
          const letterCount = group.filter((slot) => slot.kind === "letter").length;
          const separatorCount = group.filter((slot) => slot.kind === "separator").length;
          const gapCount = Math.max(0, group.length - 1);
          const slotSizeCss = `min(2.75rem, calc((100% - ${separatorCount} * 0.5rem - ${gapCount} * 0.375rem) / ${Math.max(letterCount, 1)}))`;
          const groupWidth = `min(100%, calc(${letterCount} * 2.75rem + ${separatorCount} * 0.5rem + ${gapCount} * 0.375rem))`;

          return (
            <div
              key={`word-${groupIndex}`}
              className="flex shrink-0 flex-nowrap items-center justify-center gap-1 sm:gap-1.5"
              style={{ width: groupWidth, maxWidth: "100%" }}
            >
              {group.map((slot, index) => {
                if (slot.kind === "separator") {
                  return (
                    <LogoLetterSlot
                      key={`sep-${groupIndex}-${index}`}
                      letter={null}
                      separator={slot.char}
                      sizeCss={slotSizeCss}
                    />
                  );
                }
                const playableIndex = slot.playableIndex ?? 0;
                const isLocked = state.lockedSlots[playableIndex] ?? false;
                return (
                  <LogoLetterSlot
                    key={`slot-${playableIndex}`}
                    letter={slotLetters[playableIndex] || null}
                    onClear={() => removeFromSlot(playableIndex)}
                    disabled={won}
                    locked={isLocked}
                    sizeCss={slotSizeCss}
                  />
                );
              })}
            </div>
          );
        })}
      </div>

      <div
        className="flex flex-wrap items-center justify-center gap-2"
        role="group"
        aria-label={stripAccents("Lettres disponibles")}
      >
        {state.bank.map((tile) =>
          tile.used ? (
            <span
              key={tile.id}
              className="size-10 rounded-lg border border-transparent sm:size-11"
              aria-hidden
            />
          ) : (
            <LogoLetterTileButton
              key={tile.id}
              letter={tile.letter}
              hint={tile.hint}
              onSelect={() => selectFromBank(tile.id)}
              disabled={
                won ||
                tile.hint === "absent" ||
                !availableBank.some((t) => t.id === tile.id)
              }
            />
          )
        )}
      </div>

      <Modal
        isOpen={victoryOpen}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
      >
        <div className="space-y-3 text-left">
          <p>
            {stripAccents("Tu as trouvé :")}{" "}
            <span className="font-semibold text-white">{stripAccents(target.name)}</span>
          </p>
          {nextLogoId ? (
            <Button type="button" variant="primary" onClick={handleNext} className="w-full">
              {stripAccents("Icône suivante")}
            </Button>
          ) : null}
          <Button
            type="button"
            variant={nextLogoId ? "secondary" : "primary"}
            onClick={() => router.push(listHref)}
            className="w-full"
          >
            {stripAccents("Retour a la liste")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
