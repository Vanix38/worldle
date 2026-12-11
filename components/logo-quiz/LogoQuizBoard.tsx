"use client";

import { useEffect, useRef, useState } from "react";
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
  type AnswerSlotDef,
} from "@/lib/logo-quiz-letters";
import { useLogoQuizProgress } from "@/hooks/useLogoQuizProgress";
import {
  getFirstUnfoundLogoInOtherSection,
  getNextLogoId,
  getNextUnfoundLogoId,
  useLogoQuizState,
} from "@/hooks/useLogoQuizState";
import { getCompletedLogoIds } from "@/lib/logo-quiz-progress";
import type { LogoQuizPack } from "@/types/logo-quiz";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { LogoDifficultyBadge } from "./LogoDifficultyBadge";
import {
  LogoFoundToast,
  queueLogoFoundToast,
  getPendingLogoFoundToast,
  type LogoFoundToastData,
} from "./LogoFoundToast";
import { LogoLetterSlot, logoSeparatorWidth } from "./LogoLetterSlot";

/** Gap between two cells of the same word (much smaller than the gap between words). */
const LOGO_SLOT_GAP = "0.25rem";
/** Inner padding + border of a word frame, per side (rounded up so it covers the sm padding too). */
const LOGO_WORD_FRAME = "0.5rem";
/** Gap between a lone separator (« - », « & ») and the word it sticks to (rounded up to cover sm). */
const LOGO_UNIT_GAP = "0.5rem";

/**
 * One cell size for the whole answer (all words get the same squares):
 * the longest word must fit on one line of the answer row (100cqw).
 * Words then wrap whole, never in the middle.
 */
function computeLogoSlotSize(wordGroups: AnswerSlotDef[][], answerUnits: number[][]): string {
  const limits = answerUnits
    .map((unit) => {
      const slots = unit.flatMap((index) => wordGroups[index]);
      const letters = slots.filter((slot) => slot.kind === "letter").length;
      if (!letters) return null;
      const lastGroup = wordGroups[unit[unit.length - 1]];
      const seps = slots
        .filter((slot) => slot.kind === "separator")
        .map((slot) => logoSeparatorWidth(slot.char));
      const fixed = [
        `2 * ${LOGO_WORD_FRAME}`,
        `${lastGroup.length - 1} * ${LOGO_SLOT_GAP}`,
        // gap between a lone « - » and the word it sticks to
        `${unit.length - 1} * ${LOGO_UNIT_GAP}`,
        ...seps,
      ].join(" - ");
      return `calc((100cqw - ${fixed}) / ${letters})`;
    })
    .filter((v): v is string => v !== null);
  return `min(2.75rem, ${limits.join(", ") || "2.75rem"})`;
}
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
  /** Section (ou pack) terminée juste maintenant : fenêtre de fin au lieu du passage auto. */
  const [sectionDone, setSectionDone] = useState(false);
  const [toast, setToast] = useState<LogoFoundToastData | null>(null);
  const won = state?.won ?? false;
  const nextLogoId = getNextLogoId(pack, logoId);
  const section = pack.sections?.find((s) => s.logos.some((l) => l.id === logoId));
  // Retour sur l'onglet de la sous-section en cours (packs à sous-sections).
  const listHref = `/logo/${pack.id}${section?.group ? `#${section.group.id}` : ""}`;
  const wonAtLoad = useRef<boolean | null>(null);

  // Popup de l'icône trouvée juste avant d'arriver ici.
  useEffect(() => {
    setToast(getPendingLogoFoundToast());
  }, []);

  // Icône trouvée pendant la partie (pas un état déjà gagné rechargé) :
  // passage automatique à la prochaine icône pas encore trouvée de la section.
  useEffect(() => {
    if (!hydrated || !target) return;
    if (wonAtLoad.current === null) {
      wonAtLoad.current = won;
      return;
    }
    if (!won || wonAtLoad.current) return;
    wonAtLoad.current = true;
    const foundToast = queueLogoFoundToast({
      name: target.name,
      imageUrl: resolveLogoDisplayUrl(target, true),
    });
    const nextUnfound = getNextUnfoundLogoId(pack, logoId, getCompletedLogoIds(pack.id));
    if (nextUnfound) {
      router.push(`/logo/${pack.id}/${nextUnfound}`);
      return;
    }
    setToast(foundToast);
    setSectionDone(true);
    setVictoryDismissed(false);
  }, [won, hydrated, target, pack, logoId, router]);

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
    setSectionDone(false);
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
  // A word group with no letter (« - » in « Étiquette à Bétail - 28 », « & »…)
  // sticks to the next word so it never ends a line on its own.
  const answerUnits: number[][] = [];
  let pendingSeparators: number[] = [];
  wordGroups.forEach((group, index) => {
    if (!group.some((slot) => slot.kind === "letter")) {
      pendingSeparators.push(index);
      return;
    }
    answerUnits.push([...pendingSeparators, index]);
    pendingSeparators = [];
  });
  if (pendingSeparators.length) answerUnits.push(pendingSeparators);
  const slotSizeCss = computeLogoSlotSize(wordGroups, answerUnits);
  const wordNumber = new Map<number, number>();
  answerUnits.forEach((unit) => {
    const last = unit[unit.length - 1];
    if (wordGroups[last].some((slot) => slot.kind === "letter")) {
      wordNumber.set(last, wordNumber.size + 1);
    }
  });
  const renderWordGroup = (groupIndex: number) => {
    const group = wordGroups[groupIndex];
    const isWord = group.some((slot) => slot.kind === "letter");
    return (
      <div
        key={`word-${groupIndex}`}
        className={`flex shrink-0 flex-nowrap items-center justify-center ${
          isWord ? "rounded-2xl border border-white/20 bg-white/[0.06] p-1 sm:p-1.5" : ""
        }`}
        style={{ gap: LOGO_SLOT_GAP }}
        {...(isWord
          ? {
              role: "group",
              "aria-label": stripAccents(`Mot ${wordNumber.get(groupIndex)}`),
            }
          : {})}
      >
        {group.map((slot, index) => {
          if (slot.kind === "separator") {
            return (
              <LogoLetterSlot
                key={`sep-${groupIndex}-${index}`}
                letter={null}
                separator={slot.char}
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
  };
  const slotLetters = resolveSlotLetters(state.slots, state.bank);
  const victoryOpen = won && sectionDone && !victoryDismissed;
  const otherSection = victoryOpen
    ? getFirstUnfoundLogoInOtherSection(pack, logoId, getCompletedLogoIds(pack.id))
    : null;
  const doneLogos = section?.logos ?? pack.logos;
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
        className={`flex w-full max-w-full flex-wrap items-center justify-center gap-x-4 gap-y-2.5 sm:gap-x-6 ${
          wrongFlash ? "animate-logo-shake" : ""
        }`}
        style={{ containerType: "inline-size" }}
        role="group"
        aria-label={stripAccents("Réponse")}
      >
        {answerUnits.map((unit, unitIndex) => (
          <div
            key={`unit-${unitIndex}`}
            className="flex shrink-0 flex-nowrap items-center gap-x-1.5"
          >
            {unit.map((groupIndex) => renderWordGroup(groupIndex))}
          </div>
        ))}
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
                won || tile.hint === "absent" || !availableBank.some((t) => t.id === tile.id)
              }
            />
          )
        )}
      </div>

      <Modal
        isOpen={victoryOpen}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents(otherSection ? "Section terminée !" : "Pack terminé !")}
      >
        <div className="space-y-3 text-left">
          <p>
            {stripAccents(
              section
                ? `Tu as trouvé les ${doneLogos.length} icônes de « ${section.name} ».`
                : `Tu as trouvé les ${doneLogos.length} icônes de « ${pack.name} ».`
            )}
          </p>
          {section && !otherSection ? (
            <p className="text-sm text-gray-400">
              {stripAccents(`Toutes les icônes du pack « ${pack.name} » sont trouvées.`)}
            </p>
          ) : null}
          {otherSection ? (
            <Button
              type="button"
              variant="primary"
              onClick={() => router.push(`/logo/${pack.id}/${otherSection.logoId}`)}
              className="w-full"
            >
              {stripAccents(`Continuer : ${otherSection.sectionName}`)}
            </Button>
          ) : null}
          <Button
            type="button"
            variant={otherSection ? "secondary" : "primary"}
            onClick={() => router.push(listHref)}
            className="w-full"
          >
            {stripAccents("Retour a la liste")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>

      <LogoFoundToast toast={toast} />
    </div>
  );
}
