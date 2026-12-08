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

/** Niveaux de difficulté : plus c'est difficile, plus il y a de pièces (côté x côté). */
export const PUZZLE_LEVELS = [
  { id: "facile", label: "Facile", size: 3 },
  { id: "moyen", label: "Moyen", size: 4 },
  { id: "difficile", label: "Difficile", size: 6 },
] as const;
type LevelId = (typeof PUZZLE_LEVELS)[number]["id"];

const levelOf = (id: string | undefined) => PUZZLE_LEVELS.find((l) => l.id === id) ?? PUZZLE_LEVELS[0];

const STORAGE_KEY = "worlddle-puzzle";

interface PuzzleGameState {
  level: LevelId;
  targetId: string;
  /** Apparence (skin) affichée. */
  skinNum: number;
  /** order[case] = pièce posée dans cette case ; résolu quand order[i] === i partout. */
  order: number[];
  moves: number;
  /** Propositions pour deviner le champion (facultatif, plus récente en premier). */
  guessIds: string[];
  /** Nombre de coups joués quand le champion a été trouvé. */
  championFoundAtMove?: number;
  solved: boolean;
  gaveUp: boolean;
}

function loadAll(): Record<string, PuzzleGameState> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, PuzzleGameState>;
  } catch {
    return {};
  }
}

function saveState(universeId: string, state: PuzzleGameState) {
  try {
    const all = loadAll();
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

/** Mélange les pièces en laissant au plus une pièce déjà à sa place. */
function shuffledOrder(count: number): number[] {
  let best: number[] = [];
  let bestCorrect = Infinity;
  for (let attempt = 0; attempt < 50; attempt++) {
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const correct = order.filter((p, i) => p === i).length;
    if (correct < bestCorrect) {
      best = order;
      bestCorrect = correct;
    }
    if (correct <= 1) break;
  }
  return best;
}

const isSolved = (order: number[]) => order.every((p, i) => p === i);

/**
 * Blocs : deux cases voisines sont dans le même bloc quand leurs pièces sont voisines
 * dans le même sens sur l'image d'origine (déjà « collées »). Renvoie le n° de bloc de chaque case.
 */
export function computeGroups(order: number[], size: number): number[] {
  const parent = order.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const join = (a: number, b: number) => {
    parent[find(a)] = find(b);
  };
  for (let cell = 0; cell < order.length; cell++) {
    const piece = order[cell];
    // voisin de droite
    if (cell % size < size - 1 && piece % size < size - 1 && order[cell + 1] === piece + 1) join(cell, cell + 1);
    // voisin du dessous
    if (cell + size < order.length && order[cell + size] === piece + size) join(cell, cell + size);
  }
  return order.map((_, i) => find(i));
}

/**
 * Déplace le bloc qui contient `from` pour que cette case arrive sur `to`. Les pièces de la
 * zone d'arrivée glissent dans les cases libérées par le bloc. Renvoie null si le bloc sort
 * de la grille ou recouvrirait une pièce déjà bien placée.
 */
export function moveGroup(order: number[], size: number, from: number, to: number): number[] | null {
  const groups = computeGroups(order, size);
  const cells = order.map((_, i) => i).filter((i) => groups[i] === groups[from]);
  const dr = Math.floor(to / size) - Math.floor(from / size);
  const dc = (to % size) - (from % size);
  const delta = dr * size + dc;
  const targets: number[] = [];
  for (const c of cells) {
    const r = Math.floor(c / size) + dr;
    const col = (c % size) + dc;
    if (r < 0 || r >= size || col < 0 || col >= size) return null;
    targets.push(r * size + col);
  }
  const inGroup = new Set(cells);
  const inTarget = new Set(targets);
  // Une pièce bien placée reste verrouillée.
  if (targets.some((t) => !inGroup.has(t) && order[t] === t)) return null;
  const next = [...order];
  cells.forEach((c, k) => {
    next[targets[k]] = order[c];
  });
  // Chaque pièce chassée recule du même décalage jusqu'à tomber sur une case libérée.
  for (const t of targets) {
    if (inGroup.has(t)) continue;
    let dest = t - delta;
    while (inTarget.has(dest)) dest -= delta;
    next[dest] = order[t];
  }
  return next;
}

interface PuzzleBoardProps {
  universeId: string;
  splashes: SplashData["characters"];
  modes?: GameModes | null;
}

export function PuzzleBoard({ universeId, splashes, modes }: PuzzleBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  const [state, setState] = useState<PuzzleGameState | null>(null);
  /** Case touchée en 1er (son bloc est sélectionné), en attente de la case d'arrivée. */
  const [selected, setSelected] = useState<number | null>(null);
  /** Message bref quand un bloc ne peut pas aller là. */
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 1800);
    return () => clearTimeout(t);
  }, [notice]);
  const [victoryDismissed, setVictoryDismissed] = useState(false);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (splashes[c.id]?.length ?? 0) > 0),
    [playableCharacters, splashes]
  );

  const update = useCallback(
    (next: PuzzleGameState) => {
      setState(next);
      saveState(universeId, next);
    },
    [universeId]
  );

  const newGame = useCallback(
    (level: LevelId, previousId?: string) => {
      if (candidates.length === 0) return;
      const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== previousId) : candidates;
      const target = pick(pool);
      const size = levelOf(level).size;
      update({
        level,
        targetId: target.id,
        skinNum: pick(splashes[target.id]).num,
        order: shuffledOrder(size * size),
        moves: 0,
        guessIds: [],
        solved: false,
        gaveUp: false,
      });
      setSelected(null);
      setVictoryDismissed(false);
    },
    [candidates, splashes, update]
  );

  useEffect(() => {
    if (!hydrated || state) return;
    const saved = loadAll()[universeId];
    const size = levelOf(saved?.level).size;
    if (
      saved &&
      Array.isArray(saved.order) &&
      saved.order.length === size * size &&
      candidates.some((c) => c.id === saved.targetId) &&
      splashes[saved.targetId]?.some((s) => s.num === saved.skinNum)
    )
      setState(saved);
    else newGame(saved?.level ?? "facile");
  }, [hydrated, state, universeId, candidates, splashes, newGame]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const skin = state ? splashes[state.targetId]?.find((s) => s.num === state.skinNum) : undefined;

  if (!state || !target || !skin) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun splash art disponible." : "Chargement…")}
      </p>
    );
  }

  const level = levelOf(state.level);
  const size = level.size;
  const finished = state.solved || state.gaveUp;
  const championFound = state.championFoundAtMove !== undefined;
  const placed = state.order.filter((p, i) => p === i).length;
  const total = size * size;
  const imageSrc = splashImageSrc(universeId, target.id, skin.num);
  const groups = computeGroups(state.order, size);
  const selectedGroup = selected !== null ? groups[selected] : null;

  const handleTile = (cell: number) => {
    if (finished) return;
    // Une pièce déjà à sa place est verrouillée.
    if (state.order[cell] === cell) return;
    if (selected === null) {
      setSelected(cell);
      return;
    }
    // Toucher le bloc sélectionné le désélectionne.
    if (groups[cell] === groups[selected]) {
      setSelected(null);
      return;
    }
    const order = moveGroup(state.order, size, selected, cell);
    if (!order) {
      setNotice("Le bloc ne rentre pas à cet endroit");
      return;
    }
    setSelected(null);
    setNotice(null);
    update({ ...state, order, moves: state.moves + 1, solved: isSolved(order) });
  };

  const handleGuess = (character: Character) => {
    if (finished || championFound) return;
    const ok = character.id === state.targetId;
    update({
      ...state,
      guessIds: [character.id, ...state.guessIds],
      championFoundAtMove: ok ? state.moves : undefined,
    });
  };

  const handleGiveUp = () => {
    if (finished) return;
    setSelected(null);
    update({ ...state, order: Array.from({ length: total }, (_, i) => i), gaveUp: true });
  };

  const pluralMoves = (n: number) => `${n} coup${n > 1 ? "s" : ""}`;

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(
          "Reconstitue le splash art : touche une pièce puis l'endroit où la poser. Les pièces bien collées forment un bloc qui se déplace d'un coup. Bonus : devine le champion avant la fin !"
        )}
      </p>

      <div
        className="inline-flex gap-1 rounded-full border border-white/10 bg-gray-950/70 p-1"
        role="group"
        aria-label={stripAccents("Difficulté")}
      >
        {PUZZLE_LEVELS.map((l) => {
          const active = l.id === state.level;
          return (
            <button
              key={l.id}
              type="button"
              aria-pressed={active}
              onClick={() => (active && !finished ? undefined : newGame(l.id, target.id))}
              className={`inline-flex min-h-[2.25rem] items-center gap-1 rounded-full px-3 text-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--acc-link,#a99bff)] ${
                active ? "wd-btn-primary font-semibold" : "font-medium text-gray-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              {stripAccents(l.label)}
              <span className="text-xs opacity-75">
                {l.size}×{l.size}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Coups :")} <strong className="text-white">{state.moves}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.solved ? "Puzzle terminé !" : "Solution révélée")
            : stripAccents(`Pièces bien placées : ${placed}/${total}`)}
        </span>
      </div>

      <div
        className="grid aspect-[1215/717] w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50"
        style={{ gridTemplateColumns: `repeat(${size}, 1fr)`, gridTemplateRows: `repeat(${size}, 1fr)` }}
        role={finished ? "img" : "group"}
        aria-label={stripAccents(finished ? `${skin.name}, ${target.name}` : "Pièces du puzzle")}
      >
        {state.order.map((piece, cell) => {
          const row = Math.floor(piece / size);
          const col = piece % size;
          const correct = piece === cell;
          const isSelected = selectedGroup !== null && groups[cell] === selectedGroup;
          // Bords : trait sombre là où la case voisine n'est pas dans le même bloc (couleur
          // d'accent autour du bloc sélectionné). Rien quand le puzzle est fini.
          const edge = (neighbor: number | null) => neighbor === null || groups[neighbor] !== groups[cell];
          const r = Math.floor(cell / size);
          const c = cell % size;
          const edges = {
            top: edge(r > 0 ? cell - size : null),
            bottom: edge(r < size - 1 ? cell + size : null),
            left: edge(c > 0 ? cell - 1 : null),
            right: edge(c < size - 1 ? cell + 1 : null),
          };
          const w = isSelected ? 3 : 1;
          const color = isSelected ? "var(--acc-link,#a99bff)" : "rgba(0,0,0,0.85)";
          const shadows = finished
            ? []
            : [
                edges.top && `inset 0 ${w}px 0 ${color}`,
                edges.bottom && `inset 0 -${w}px 0 ${color}`,
                edges.left && `inset ${w}px 0 0 ${color}`,
                edges.right && `inset -${w}px 0 0 ${color}`,
              ].filter(Boolean);
          return (
            <button
              key={cell}
              type="button"
              disabled={finished || correct}
              onClick={() => handleTile(cell)}
              aria-label={stripAccents(
                `Case ${r + 1}-${c + 1}${correct ? ", bien placée" : ""}`
              )}
              aria-pressed={isSelected}
              className={`relative min-h-0 min-w-0 touch-manipulation select-none bg-no-repeat transition duration-150 focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-white disabled:cursor-default ${
                isSelected ? "brightness-125" : ""
              } ${!finished && !correct && !isSelected ? "hover:brightness-110" : ""}`}
              style={{
                backgroundImage: `url(${imageSrc})`,
                backgroundSize: `${size * 100}% ${size * 100}%`,
                backgroundPosition: `${(col / (size - 1)) * 100}% ${(row / (size - 1)) * 100}%`,
                boxShadow: shadows.length ? shadows.join(", ") : undefined,
              }}
            />
          );
        })}
      </div>

      {notice ? (
        <p role="status" className="-mt-3 text-center text-sm font-semibold text-amber-300">
          {stripAccents(notice)}
        </p>
      ) : null}

      {championFound || finished ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-1">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(championFound ? "Champion trouvé :" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          {championFound ? (
            <p className="text-center text-sm font-semibold text-emerald-300">
              {stripAccents(`Bonus réussi après ${pluralMoves(state.championFoundAtMove!)}`)}
            </p>
          ) : null}
          {finished ? <p className="text-center text-sm text-gray-300">{stripAccents(skin.name)}</p> : null}
        </div>
      ) : null}

      {finished ? (
        <Button type="button" variant="primary" onClick={() => newGame(state.level, target.id)}>
          <span className="inline-flex items-center gap-2">
            <FaRedo className="h-3.5 w-3.5" aria-hidden />
            {stripAccents("Nouvelle partie")}
          </span>
        </Button>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          {!championFound ? (
            <CharacterSearch
              universeId={universeId}
              onSubmit={handleGuess}
              guessedIds={state.guessIds}
              size="lg"
              className="w-full"
            />
          ) : null}
          <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
            <span className="inline-flex items-center gap-2">
              <FaFlag className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Abandonner")}
            </span>
          </Button>
        </div>
      )}

      {state.guessIds.length > 0 ? (
        <ul className="flex w-full max-w-md flex-wrap justify-center gap-2" aria-label={stripAccents("Propositions")}>
          {state.guessIds.map((id) => {
            const c = byId.get(id);
            if (!c) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                title={stripAccents(c.name)}
                className={`flex items-center gap-2 rounded-xl border px-2 py-1 text-sm ${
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
        isOpen={state.solved && !victoryDismissed}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(`Puzzle ${level.label.toLowerCase()} (${size}×${size}) terminé en ${pluralMoves(state.moves)} !`)}
          </p>
          <p className={`text-center text-sm font-semibold ${championFound ? "text-emerald-300" : "text-red-300"}`}>
            {stripAccents(
              championFound
                ? `Bonus réussi : ${target.name} trouvé après ${pluralMoves(state.championFoundAtMove!)}`
                : `Bonus raté : c'était ${target.name}`
            )}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(skin.name)}</p>
          <Button type="button" variant="primary" className="w-full" onClick={() => newGame(state.level, target.id)}>
            {stripAccents("Nouvelle partie")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
