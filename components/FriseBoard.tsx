"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FaArrowDown, FaArrowUp, FaCheck, FaChevronDown, FaChevronUp, FaGripVertical } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { FriseField, FriseModeData } from "@/types/frise";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { DAILY_SLOTS, DAILY_SLOT_COUNT, dailyRanking, getParisDateKey } from "@/lib/daily";
import { friseYear, moveInFrise, pickFriseIds, shuffle, startOrder } from "@/lib/frise";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-frise";

/** Indice (décennie des personnes mal placées) après ce nombre d'essais ratés. */
const CLUE_AFTER = 3;

/** Hauteur d'une ligne + espace entre deux lignes (px) : sert au glisser-déposer. */
const ROW_HEIGHT = 68;
const ROW_GAP = 8;
const STEP = ROW_HEIGHT + ROW_GAP;

interface FriseGameState {
  /** Première personne tirée (créneau du défi du jour). */
  targetId: string;
  /** Date utilisée (clé du champ). */
  field: string;
  /** Ordre actuel, du plus ancien au plus récent. */
  order: string[];
  /** Ordres déjà vérifiés. */
  tries: string[][];
}

interface DragState {
  id: string;
  pointerId: number;
  startY: number;
  from: number;
  to: number;
  dy: number;
}

interface FriseBoardProps {
  universeId: string;
  frise: FriseModeData;
  modes?: GameModes | null;
}

/**
 * Mode « Frise » : remettre des personnes dans l'ordre chronologique (naissance, débuts, arrivée
 * au pouvoir). « Vérifier » compte un essai ; les personnes à leur place sont fixées et leur date
 * s'affiche. Glisser-déposer (poignée au doigt) ou flèches haut / bas.
 */
export function FriseBoard({ universeId, frise, modes }: FriseBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà fini).
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const [drag, setDrag] = useState<DragState | null>(null);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => datedIds(playableCharacters, frise.fields), [playableCharacters, frise]);
  const dailyCandidateIds = useMemo(() => datedIds(dailyPoolCharacters, frise.fields), [dailyPoolCharacters, frise]);

  const fieldOf = (s: FriseGameState) => frise.fields.find((f) => f.key === s.field);
  const solutionOf = (s: FriseGameState): string[] => {
    const field = fieldOf(s);
    if (!field) return [];
    return [...s.order].sort((a, b) => (friseYear(byId.get(a), field) ?? 0) - (friseYear(byId.get(b), field) ?? 0));
  };
  const isDone = (s: FriseGameState) => {
    const last = s.tries[s.tries.length - 1];
    if (!last) return false;
    const solution = solutionOf(s);
    return solution.length > 0 && solution.every((id, i) => id === last[i]);
  };

  const { state, update, newGame, daily } = useDailyGame<FriseGameState>({
    kind: "frise",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand, mode) => {
      const fields = frise.fields.filter((f) => friseYear(byId.get(targetId), f) !== null);
      const field = fields[Math.floor(rand() * fields.length)];
      const pool = (mode === "daily" ? dailyCandidateIds : candidateIds).filter((id) => id !== targetId);
      let ordered: string[];
      if (mode === "infinite") {
        ordered = shuffle(pool, rand);
      } else {
        // Défi du jour : d'abord les personnes du créneau du mode dans le classement du jour, pour
        // ne pas montrer celles à deviner dans les autres modes.
        const ranking = dailyRanking(rankingIds, getParisDateKey(), universeId);
        const own = new Set(ranking.filter((_, i) => i % DAILY_SLOT_COUNT === DAILY_SLOTS.frise));
        const avoid = new Set(ranking.slice(0, DAILY_SLOT_COUNT * 3).filter((id) => !own.has(id)));
        ordered = [
          ...shuffle(pool.filter((id) => !avoid.has(id)), rand),
          ...shuffle(pool.filter((id) => avoid.has(id)), rand),
        ];
      }
      const dated = [targetId, ...ordered].flatMap((id) => {
        const year = friseYear(byId.get(id), field);
        return year === null ? [] : [{ id, year }];
      });
      const ids = pickFriseIds(dated, frise.count);
      const base: FriseGameState = { targetId, field: field.key, order: ids, tries: [] };
      return { ...base, order: startOrder(solutionOf(base), rand) };
    },
    isValid: (s) => {
      const field = frise.fields.find((f) => f.key === s.field);
      if (!field || !Array.isArray(s.order) || !Array.isArray(s.tries) || s.order.length < 2) return false;
      const years = s.order.map((id) => friseYear(byId.get(id), field));
      return years.every((y) => y !== null) && new Set(years).size === years.length;
    },
    isFinished: isDone,
    isWon: isDone,
    getAttempts: (s) => s.tries.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const field = state ? fieldOf(state) : undefined;
  const solution = state ? solutionOf(state) : [];
  const finished = state ? isDone(state) : false;
  const locked = new Set(state ? solution.filter((id, i) => state.tries.some((t) => t[i] === id)) : []);
  const order = state?.order ?? [];
  const freeSlots = order.map((_, i) => i).filter((i) => !locked.has(order[i]));

  /** Place libre la plus proche de la ligne déplacée. */
  const slotFor = (from: number, dy: number) => {
    const at = from + dy / STEP;
    return freeSlots.reduce((best, i) => (Math.abs(i - at) < Math.abs(best - at) ? i : best), from);
  };

  const move = (id: string, to: number) => {
    if (!state) return;
    const next = moveInFrise(state.order, id, to, locked);
    if (next.some((x, i) => x !== state.order[i])) update({ ...state, order: next });
  };

  // Suivi du doigt / de la souris sur toute la page pendant un déplacement.
  const handlers = useRef<{ onMove: (e: PointerEvent) => void; onEnd: (e: PointerEvent) => void }>({
    onMove: () => {},
    onEnd: () => {},
  });
  handlers.current = {
    onMove: (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      const min = -drag.from * STEP;
      const max = (order.length - 1 - drag.from) * STEP;
      const dy = Math.max(min, Math.min(max, e.clientY + window.scrollY - drag.startY));
      setDrag({ ...drag, dy, to: slotFor(drag.from, dy) });
    },
    onEnd: (e) => {
      if (!drag || e.pointerId !== drag.pointerId) return;
      setDrag(null);
      if (e.type === "pointerup") move(drag.id, drag.to);
    },
  };
  const dragging = drag !== null;
  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => handlers.current.onMove(e);
    const onEnd = (e: PointerEvent) => handlers.current.onEnd(e);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
    };
  }, [dragging]);

  if (!state || !field) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucune personnalité disponible." : "Chargement…")}
      </p>
    );
  }

  const attempts = state.tries.length;
  const lastTry = state.tries[attempts - 1];
  const alreadyTried = state.tries.some((t) => t.every((id, i) => id === order[i]));
  const showClue = !finished && attempts >= CLUE_AFTER;
  const preview = drag ? moveInFrise(order, drag.id, drag.to, locked) : order;

  const startDrag = (e: React.PointerEvent, id: string, index: number) => {
    if (drag || locked.has(id) || e.button !== 0) return;
    e.preventDefault();
    setDrag({ id, pointerId: e.pointerId, startY: e.clientY + window.scrollY, from: index, to: index, dy: 0 });
  };

  const handleCheck = () => {
    if (finished || alreadyTried) return;
    const next = { ...state, tries: [...state.tries, order] };
    update(next);
    if (isDone(next)) setVictoryDismissed(false);
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-4">
        <DailyModeBar daily={daily} />

        <div className="w-full max-w-xl rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-3 text-center shadow-2xl shadow-black/50">
          <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents(field.label)}</p>
          <p className="mt-1 text-lg font-bold leading-snug text-white sm:text-xl">{stripAccents(field.prompt)}</p>
          {field.note ? <p className="mt-1 text-sm text-gray-400">{stripAccents(field.note)}</p> : null}
        </div>

        <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
          <span aria-live="polite">
            {stripAccents("Bien placés :")}{" "}
            <strong className="text-white">
              {locked.size}/{order.length}
            </strong>
          </span>
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{attempts}</strong>
          </span>
        </div>

        <div className="w-full max-w-xl">
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-300">
            <FaArrowUp className="h-3 w-3" aria-hidden />
            {stripAccents("Le plus ancien")}
          </p>
          <ol
            className="flex flex-col"
            style={{ gap: ROW_GAP }}
            aria-label={stripAccents("Frise, du plus ancien au plus récent")}
          >
            {order.map((id, i) => {
              const c = byId.get(id);
              if (!c) return null;
              const year = friseYear(c, field) ?? 0;
              const isLocked = locked.has(id);
              const isDragged = drag?.id === id;
              const shown = preview.indexOf(id);
              const offset = isDragged ? drag!.dy : (shown - i) * STEP;
              const missed = !isLocked && !drag && lastTry?.[i] === id;
              const rank = freeSlots.indexOf(i);
              const cls = isLocked
                ? "border-emerald-400/70 bg-emerald-950/90"
                : isDragged
                  ? "border-[var(--acc-link)] bg-gray-900 shadow-2xl shadow-black/70"
                  : missed
                    ? "border-red-400/70 bg-red-950/85"
                    : "border-white/20 bg-gray-950/90";
              return (
                <li
                  key={id}
                  onPointerDown={(e) => {
                    // À la souris, toute la ligne se déplace ; au doigt, seulement la poignée (la page défile).
                    if (e.pointerType === "mouse" && !(e.target as HTMLElement).closest("button")) startDrag(e, id, i);
                  }}
                  className={`relative flex select-none items-center gap-2.5 rounded-xl border-2 px-2 sm:gap-3 sm:px-3 ${cls} ${
                    isLocked ? "" : isDragged ? "z-20 cursor-grabbing" : "cursor-grab"
                  } ${drag && !isDragged ? "transition-transform duration-150" : ""}`}
                  style={{ height: ROW_HEIGHT, transform: offset ? `translateY(${offset}px)` : undefined }}
                >
                  {isLocked ? (
                    <span className="flex h-11 w-7 shrink-0 items-center justify-center text-emerald-300">
                      <FaCheck className="h-4 w-4" aria-label={stripAccents("Bien placé")} />
                    </span>
                  ) : (
                    <span
                      className="flex h-11 w-7 shrink-0 touch-none items-center justify-center text-gray-400"
                      onPointerDown={(e) => {
                        if (e.pointerType !== "mouse") startDrag(e, id, i);
                      }}
                      aria-hidden
                    >
                      <FaGripVertical className="h-5 w-5" />
                    </span>
                  )}
                  <CharacterAvatar character={c} size="md" className="pointer-events-none" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-semibold leading-tight text-white">{stripAccents(c.name)}</span>
                    {showClue && !isLocked ? (
                      <span className="block text-xs text-amber-200">
                        {stripAccents(`Années ${Math.floor(year / 10) * 10}`)}
                      </span>
                    ) : null}
                  </span>
                  {isLocked ? (
                    <strong className="shrink-0 px-1 text-xl tabular-nums text-emerald-200">{year}</strong>
                  ) : (
                    <span className="flex shrink-0 gap-1">
                      <MoveButton
                        label={`Monter ${c.name}`}
                        disabled={rank <= 0}
                        onClick={() => move(id, freeSlots[rank - 1])}
                        icon={FaChevronUp}
                      />
                      <MoveButton
                        label={`Descendre ${c.name}`}
                        disabled={rank >= freeSlots.length - 1}
                        onClick={() => move(id, freeSlots[rank + 1])}
                        icon={FaChevronDown}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-gray-300">
            <FaArrowDown className="h-3 w-3" aria-hidden />
            {stripAccents("Le plus récent")}
          </p>
        </div>

        {finished ? (
          <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-2 text-center">
            <Button type="button" size="lg" className="w-full sm:w-auto" onClick={handleCheck} disabled={alreadyTried}>
              <span className="inline-flex items-center gap-2">
                <FaCheck className="h-3.5 w-3.5" aria-hidden />
                {stripAccents("Vérifier l'ordre")}
              </span>
            </Button>
            <p className="text-sm text-gray-300">
              {stripAccents(
                alreadyTried
                  ? "Ordre déjà essayé : déplace les personnes en rouge."
                  : showClue
                    ? "Indice : la décennie des personnes mal placées est affichée."
                    : `Glisse les personnes ou utilise les flèches. Indice dans ${CLUE_AFTER - attempts} essai${CLUE_AFTER - attempts > 1 ? "s" : ""}.`
              )}
            </p>
          </div>
        )}

        <Modal
          isOpen={finished && !victoryDismissed}
          onClose={() => setVictoryDismissed(true)}
          title={stripAccents("Bravo !")}
          closeLabel={stripAccents("Fermer la boîte de dialogue")}
          contentClassName="text-gray-100"
        >
          <div className="space-y-4">
            <p className="text-center">
              {stripAccents(`Tu as remis la frise dans l'ordre en ${attempts} essai${attempts > 1 ? "s" : ""} !`)}
            </p>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}

function datedIds(list: Character[], fields: FriseField[]): string[] {
  return list.filter((c) => fields.some((f) => friseYear(c, f) !== null)).map((c) => c.id);
}

function MoveButton({
  label,
  disabled,
  onClick,
  icon: Icon,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  icon: typeof FaChevronUp;
}) {
  return (
    <button
      type="button"
      aria-label={stripAccents(label)}
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/5 text-gray-200 transition hover:border-white/50 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default disabled:opacity-25 sm:w-11"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}
