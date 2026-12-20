"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { motion, type Variants } from "framer-motion";
import { FaFlag, FaRedo } from "react-icons/fa";
import { useGameState } from "@/hooks/useGameState";
import { DailyPoolScope } from "@/contexts/SpoilerProgressContext";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { fieldColumnWidthClass } from "@/lib/field-column-width";
import type { Character, FieldColumnWidth, UniverseId } from "@/types/game";
import { CharacterSearch, getFirstDisplayAlias } from "./CharacterSearch";
import { AttributeCell } from "./AttributeCell";
import { ShareResult } from "./ShareResult";
import { GameModeSuggestions } from "./GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "./DailyModeBar";
import type { GameModes } from "@/types/game-modes";
import { GameHintsBar } from "./GameHintsBar";
import { CharacterAvatar } from "./CharacterAvatar";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";

/** Décale l’apparition de chaque cellule dans une ligne nouvellement ajoutée. */
const guessRowVariants = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.2,
      delayChildren: 0.12,
    },
  },
};

const guessCellVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] },
  },
};

/** Séquence clavier classique (↑↑↓↓←→←→BA), sans Start. */
const KONAMI_SEQUENCE = [
  "ArrowUp",
  "ArrowUp",
  "ArrowDown",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "ArrowLeft",
  "ArrowRight",
  "b",
  "a",
] as const;

function konamiNormalizeKey(e: KeyboardEvent): string | null {
  const t = e.target as HTMLElement | null;
  if (!t) return null;
  const tag = t.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable) {
    return null;
  }
  const k = e.key;
  if (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowLeft" || k === "ArrowRight") {
    return k;
  }
  if (k.length === 1 && /[a-zA-Z]/.test(k)) return k.toLowerCase();
  return null;
}

function useScrollOverflowFade(scrollRef: RefObject<HTMLDivElement | null>) {
  const [showRightFade, setShowRightFade] = useState(false);

  const update = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const overflow = el.scrollWidth > el.clientWidth + 2;
    const gapEnd = el.scrollWidth - el.clientWidth - el.scrollLeft;
    const notAtEnd = gapEnd > 4;
    setShowRightFade(overflow && notAtEnd);
  }, [scrollRef]);

  useLayoutEffect(() => {
    update();
  }, [update]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [scrollRef, update]);

  return { showRightFade, update };
}

interface GameBoardProps {
  universeId: UniverseId;
  /** Autres modes du même thème, proposés dans la fenêtre de victoire. */
  modes?: GameModes | null;
}

export function GameBoard({ universeId, modes }: GameBoardProps) {
  const { hintTiers } = useUniverseData();
  const {
    state,
    target,
    guessRows,
    schema,
    submitGuess,
    startNewGame,
    giveUp,
    daily,
  } = useGameState(universeId);
  const isDaily = daily?.mode === "daily";

  const [newGameModalOpen, setNewGameModalOpen] = useState(false);
  const [abandonModalOpen, setAbandonModalOpen] = useState(false);
  /** Personnage mystère de la partie qu’on vient d’abandonner (affiché après la nouvelle partie). */
  const [abandonedReveal, setAbandonedReveal] = useState<{ character: Character; tries: number } | null>(null);
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryModalDismissed, setVictoryModalDismissed] = useState(true);
  const [konamiModalOpen, setKonamiModalOpen] = useState(false);
  const konamiProgressRef = useRef(0);

  const columnWidthByKey = useMemo(() => {
    const m = new Map<string, FieldColumnWidth | undefined>();
    for (const e of schema) {
      m.set(e.key, e.columnWidth);
    }
    return m;
  }, [schema]);
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const tablePanelRef = useRef<HTMLDivElement>(null);
  const searchStickyRef = useRef<HTMLDivElement>(null);
  const { showRightFade, update: updateScrollFade } = useScrollOverflowFade(tableScrollRef);

  const openNewGameModal = useCallback(() => setNewGameModalOpen(true), []);
  const closeNewGameModal = useCallback(() => setNewGameModalOpen(false), []);
  const openAbandonModal = useCallback(() => setAbandonModalOpen(true), []);
  const closeAbandonModal = useCallback(() => setAbandonModalOpen(false), []);

  const confirmNewGame = useCallback(() => {
    startNewGame();
    setNewGameModalOpen(false);
  }, [startNewGame]);

  const confirmAbandon = useCallback(() => {
    if (!target) {
      setAbandonModalOpen(false);
      return;
    }
    const previousTarget = target;
    const tries = guessRows.length;
    giveUp();
    setAbandonModalOpen(false);
    setAbandonedReveal({ character: previousTarget, tries });
  }, [giveUp, target, guessRows.length]);

  const won = state?.won ?? false;
  const gaveUp = Boolean(state?.gaveUp);
  const finished = won || gaveUp;
  const handleGuess = useCallback(
    (character: Character) => {
      submitGuess(character);
      if (state && !finished && character.id === state.targetId) setVictoryModalDismissed(false);
      // Mobile : on descend tout seul jusqu'au tableau pour voir la nouvelle ligne (en haut du
      // tableau), juste sous la recherche collée en haut de l'écran.
      if (typeof window !== "undefined" && window.matchMedia("(max-width: 639px)").matches) {
        window.requestAnimationFrame(() => {
          const panel = tablePanelRef.current;
          const search = searchStickyRef.current;
          if (!panel || !search) return;
          // Position de la recherche une fois collée (valeur CSS « top »), pas sa position actuelle.
          const stickyTop = parseFloat(window.getComputedStyle(search).top) || 0;
          const delta = panel.getBoundingClientRect().top - (stickyTop + search.offsetHeight + 8);
          if (Math.abs(delta) > 4) window.scrollBy({ top: delta, behavior: "smooth" });
        });
      }
    },
    [submitGuess, state, finished]
  );
  useEffect(() => {
    setVictoryModalDismissed(true);
  }, [daily?.mode]);

  useEffect(() => {
    konamiProgressRef.current = 0;
  }, [target?.id]);

  useEffect(() => {
    if (!target) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const k = konamiNormalizeKey(e);
      if (k === null) return;

      const seq = KONAMI_SEQUENCE;
      let i = konamiProgressRef.current;

      if (k === seq[i]) {
        i += 1;
        if (i >= seq.length) {
          konamiProgressRef.current = 0;
          setKonamiModalOpen(true);
        } else {
          konamiProgressRef.current = i;
        }
      } else {
        konamiProgressRef.current = k === seq[0] ? 1 : 0;
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target]);

  useLayoutEffect(() => {
    updateScrollFade();
  }, [guessRows.length, schema.length, updateScrollFade]);

  if (!state) {
    return (
      <div className="flex justify-center py-12 text-gray-400">
        {stripAccents("Chargement...")}
      </div>
    );
  }

  const guessedIds = state.guesses;
  const showHintsBar = Boolean(target && !finished && hintTiers.length > 0);
  const victoryModalOpen = Boolean(won && target && !victoryModalDismissed);

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
    <div className="min-w-0 max-w-full space-y-4 sm:space-y-6">
      <DailyModeBar daily={daily} />
      <div
        className={`wd-panel flex flex-col-reverse gap-3 p-3 sm:flex-row sm:items-stretch sm:gap-4 sm:p-5 ${showHintsBar ? "sm:justify-between" : "sm:justify-end"}`}
      >
        {showHintsBar && target ? (
          <div className="w-full min-w-0 sm:flex-1">
            <GameHintsBar target={target} guessCount={guessRows.length} />
          </div>
        ) : null}
        {showHintsBar ? <div className="hidden w-px self-stretch bg-white/10 sm:block" aria-hidden /> : null}
        {/* Mobile : une seule ligne « Essais » + petits boutons ; ordinateur : colonne à droite. */}
        <div className="flex w-full shrink-0 flex-row flex-wrap items-center justify-end gap-2 sm:w-[13.5rem] sm:max-w-[13.5rem] sm:flex-col sm:flex-nowrap sm:items-stretch sm:justify-center sm:gap-2.5">
          <p className="mr-auto text-sm font-semibold text-gray-400 sm:mr-0 sm:text-right">
            {stripAccents("Essais :")}{" "}
            <b className="font-display text-lg text-[#ffd23f]">{guessRows.length}</b>
          </p>
          {gaveUp && target ? (
            <p className="basis-full text-center text-sm text-gray-300 max-sm:order-last sm:text-right">
              {stripAccents("C'était")} <strong className="text-white">{stripAccents(target.name)}</strong>
            </p>
          ) : null}
          {isDaily ? (
            daily?.dailyDone ? (
              <NextGameButton daily={daily} onNewGame={startNewGame} className="min-h-[2.5rem] sm:min-h-[2.75rem] sm:w-full" />
            ) : null
          ) : (
            <Button
              variant="primary"
              size="md"
              className="min-h-[2.5rem] !px-3 sm:min-h-[2.75rem] sm:w-full sm:!px-4"
              onClick={openNewGameModal}
              aria-label={stripAccents("Nouvelle partie")}
            >
              <span className="flex items-center justify-center gap-2 max-sm:text-sm">
                <FaRedo className="h-4 w-4 shrink-0" aria-hidden />
                {stripAccents("Nouvelle partie")}
              </span>
            </Button>
          )}
          {target && !finished ? (
            <Button
              variant="secondary"
              size="md"
              className="min-h-[2.5rem] !px-3 sm:min-h-[2.75rem] sm:w-full sm:!px-4"
              type="button"
              onClick={openAbandonModal}
              aria-label={stripAccents("Abandonner la partie")}
            >
              <span className="flex items-center justify-center gap-2 max-sm:text-sm">
                <FaFlag className="h-4 w-4 shrink-0" aria-hidden />
                {stripAccents("Abandonner")}
              </span>
            </Button>
          ) : null}
        </div>
      </div>

      {/* Mobile : la recherche reste collée sous la barre du site pendant qu'on fait défiler. */}
      <div
        ref={searchStickyRef}
        className="relative z-20 mx-auto w-full max-w-3xl max-sm:sticky max-sm:top-[57px] max-sm:pb-1 max-sm:pt-2"
      >
        <CharacterSearch
          universeId={universeId}
          onSubmit={handleGuess}
          disabled={finished}
          guessedIds={guessedIds}
          className="w-full"
          size="lg"
        />
      </div>

      <Modal
        isOpen={victoryModalOpen}
        onClose={() => setVictoryModalDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        {target ? (
          <div className="space-y-4">
            <ShareResult character={target} guessCount={guessRows.length} />
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions
              modes={modes}
              daily={daily}
              onNewGame={openNewGameModal}
              onDismiss={() => setVictoryModalDismissed(true)}
            />
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={konamiModalOpen}
        onClose={() => setKonamiModalOpen(false)}
        title={stripAccents("Konami")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
      >
        <p className="text-sm leading-relaxed text-gray-300">
          {stripAccents("Personnage à trouver :")}{" "}
          {target ? (
            <strong className="text-lg text-white">{stripAccents(target.name)}</strong>
          ) : null}
        </p>
      </Modal>

      <Modal
        isOpen={abandonModalOpen}
        onClose={closeAbandonModal}
        title={stripAccents("Abandonner ?")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
      >
        <p className="wd-eyebrow mb-3 text-[#ff8095]">{stripAccents("// ALERTE · SESSION EN COURS")}</p>
        <div className="wd-modal-icon mb-4" aria-hidden>
          <FaFlag className="h-6 w-6" />
        </div>
        <p className="mb-6 text-[15px] leading-relaxed text-gray-300">
          {stripAccents(
            isDaily
              ? "La réponse sera révélée et le défi du jour sera terminé (le mode infini se débloque)."
              : "La progression actuelle sera perdue et une nouvelle partie commencera."
          )}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" size="lg" type="button" onClick={closeAbandonModal}>
            {stripAccents("Annuler")}
          </Button>
          <Button variant="danger" size="lg" type="button" onClick={confirmAbandon}>
            {stripAccents("Abandonner")}
          </Button>
        </div>
      </Modal>

      <Modal
        isOpen={abandonedReveal !== null}
        onClose={() => setAbandonedReveal(null)}
        title={stripAccents("Partie abandonnée")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
      >
        {abandonedReveal ? (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="wd-eyebrow text-[#5ff6ff]">{stripAccents("// CIBLE IDENTIFIÉE")}</p>
            <p className="text-[15px] text-gray-300">{stripAccents("Tu devais trouver :")}</p>
            <CharacterAvatar
              character={abandonedReveal.character}
              size="lg"
              className="wd-reveal"
            />
            <strong className="wd-name-tag px-4 py-1 text-base">
              {stripAccents(abandonedReveal.character.name)}
            </strong>
            <span className="text-sm text-gray-400">
              {(() => {
                const alias = getFirstDisplayAlias(abandonedReveal.character);
                const t = abandonedReveal.tries;
                return stripAccents(`${alias ? `${alias} · ` : ""}${t} essai${t > 1 ? "s" : ""}`);
              })()}
            </span>
            <Button
              variant="primary"
              size="lg"
              type="button"
              className="mt-2 w-full"
              onClick={() => setAbandonedReveal(null)}
            >
              {stripAccents("OK")}
            </Button>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={newGameModalOpen}
        onClose={closeNewGameModal}
        title={stripAccents("Nouvelle partie ?")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
      >
        <p className="mb-6 text-[15px] leading-relaxed">
          {stripAccents(
            "Commencer une nouvelle partie ? La progression actuelle sera perdue."
          )}
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Button variant="secondary" size="lg" type="button" onClick={closeNewGameModal}>
            {stripAccents("Annuler")}
          </Button>
          <Button variant="primary" size="lg" type="button" onClick={confirmNewGame}>
            {stripAccents("Commencer")}
          </Button>
        </div>
      </Modal>

      <div
        ref={tablePanelRef}
        className="wd-panel relative isolate max-w-full overflow-x-auto overflow-y-visible p-2 sm:p-3 lg:overflow-hidden"
      >
        <div
          ref={tableScrollRef}
          onScroll={updateScrollFade}
          className="overflow-x-auto lg:overflow-x-hidden"
        >
          <table
            className="w-max min-w-full table-auto border-separate border-spacing-[5px] text-center lg:w-full lg:min-w-0 lg:table-fixed"
            role="grid"
            aria-label={stripAccents("Tentatives et feedback par catégorie")}
          >
            <thead>
              <tr className="min-h-12">
                <th className="wd-th w-44 min-w-[8rem] max-w-none border-b-2 border-white/10 px-2 pb-2 text-left align-bottom md:px-3 lg:max-w-[32%]">
                  <span className="block break-words">
                    {stripAccents("Personnage")}
                  </span>
                </th>
                {schema.map((entry) => (
                  <th
                    key={entry.key}
                    className={`wd-th min-w-0 border-b-2 border-white/10 px-1 pb-2 text-center align-bottom leading-tight ${fieldColumnWidthClass(columnWidthByKey.get(entry.key))}`}
                  >
                    <span className="block break-words">
                      {stripAccents(entry.label)}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {guessRows.length === 0 ? (
                <tr>
                  <td colSpan={schema.length + 1} className="p-1">
                    <div className="flex flex-col items-center gap-4 rounded-2xl border-2 border-dashed border-white/15 px-6 py-8 text-center max-sm:sticky max-sm:left-0 max-sm:w-[calc(100vw-3rem)] max-sm:px-4 sm:flex-row sm:text-left">
                      <div className="flex gap-1.5" aria-hidden>
                        <span className="wd-cell wd-ok !w-12 font-display !text-2xl">?</span>
                        <span className="wd-cell wd-part !w-12 font-display !text-2xl">?</span>
                        <span className="wd-cell wd-ko !w-12 font-display !text-2xl">?</span>
                      </div>
                      <div className="flex flex-col gap-1">
                        <span className="font-display text-xl font-bold text-white sm:text-2xl">
                          {stripAccents("Le personnage mystère t'attend.")}
                        </span>
                        <span className="text-sm text-gray-400">
                          {stripAccents("Tape un premier nom : chaque case te dira si tu chauffes. Pas de limite d'essais.")}
                        </span>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : null}
              {[...guessRows].reverse().map((row, rowIndex) => {
                const firstAlias = getFirstDisplayAlias(row.character);
                const isWinningRow = won && rowIndex === 0;
                return (
                  <motion.tr
                    key={row.character.id}
                    variants={guessRowVariants}
                    initial="hidden"
                    animate="visible"
                    className={isWinningRow ? "outline outline-[1.5px] outline-emerald-400" : undefined}
                  >
                    <motion.td
                      variants={guessCellVariants}
                      className="w-44 min-w-[8rem] max-w-none px-1 py-0.5 text-left align-middle lg:max-w-[32%]"
                    >
                      <div className="flex min-h-11 min-w-0 items-center justify-start gap-2.5">
                        <CharacterAvatar character={row.character} size="sm" className="wd-av" />
                        <div className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
                          <span className="break-words text-sm font-bold text-white">
                            {stripAccents(row.character.name)}
                          </span>
                          {firstAlias ? (
                            <span className="break-words text-xs text-gray-400">
                              {stripAccents(firstAlias)}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </motion.td>
                    {row.feedback.map((item) => (
                      <motion.td
                        key={item.key}
                        variants={guessCellVariants}
                        className={`min-w-0 p-0 text-center align-middle break-words ${fieldColumnWidthClass(columnWidthByKey.get(item.key))}`}
                      >
                        <AttributeCell
                          label={item.label}
                          fieldKey={item.key}
                          value={item.value}
                          status={item.status}
                        />
                      </motion.td>
                    ))}
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 z-30 w-10 bg-gradient-to-l from-gray-950 via-gray-950/85 to-transparent transition-opacity duration-200 sm:w-12 md:w-14 ${showRightFade ? "opacity-100" : "opacity-0"}`}
          aria-hidden
        />
      </div>
    </div>
    </DailyPoolScope>
  );
}
