"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaCheck, FaFlag, FaRedo, FaTimes } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";
import { buildGridCriteria, buildGridPuzzle, generateGridPuzzle, type GridCriterion, type GridPuzzle } from "@/lib/grid";
import { CHARACTER_IMAGE_EXTENSIONS, characterImageSrc } from "@/lib/character-image";
import { getUniverseSkin } from "@/lib/universe-skin";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const STORAGE_KEY = "worlddle-grille";

interface GridGameState {
  rows: string[];
  cols: string[];
  /** Personnage placé dans chaque case (index = ligne * 3 + colonne). */
  cells: (string | null)[];
  errors: number;
  gaveUp: boolean;
}

function loadState(universeId: string): GridGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, GridGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(universeId: string, state: GridGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, GridGameState>;
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

function Portrait({ universeId, character, className = "" }: { universeId: string; character: Character; className?: string }) {
  const [ext, setExt] = useState(0);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={characterImageSrc(universeId, character.id, ext)}
      alt=""
      draggable={false}
      onError={() => setExt((i) => (i < CHARACTER_IMAGE_EXTENSIONS.length - 1 ? i + 1 : i))}
      className={`select-none object-cover ${className}`}
    />
  );
}

function CriterionLabel({ criterion, className = "" }: { criterion: GridCriterion; className?: string }) {
  return (
    <div className={`flex min-w-0 flex-col items-center justify-center text-center leading-tight ${className}`}>
      <span className="text-[0.6rem] font-bold uppercase tracking-[0.1em] text-gray-400 sm:text-[0.65rem]">
        {stripAccents(criterion.header)}
      </span>
      <span className="mt-0.5 break-words text-[0.8rem] font-bold text-white sm:text-base">
        {stripAccents(criterion.label)}
      </span>
    </div>
  );
}

interface GridBoardProps {
  universeId: string;
  /** Colonnes du jeu utilisées comme critères (JSON `gridFields`). */
  fields: string[];
  modes?: GameModes | null;
}

export function GridBoard({ universeId, fields, modes }: GridBoardProps) {
  const { characters, fieldMapping } = useUniverseData();
  const skin = getUniverseSkin(universeId);
  const noun = skin === "lol" ? "champion" : skin === "ow" ? "héros" : skin === "ap" ? "légende" : "personnage";
  const [state, setState] = useState<GridGameState | null>(null);
  const [activeCell, setActiveCell] = useState<number | null>(null);
  const [wrongMessage, setWrongMessage] = useState<string | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);
  const [failed, setFailed] = useState(false);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const criteria = useMemo(() => buildGridCriteria(characters, fields, fieldMapping), [characters, fields, fieldMapping]);

  const puzzle: GridPuzzle | null = useMemo(
    () => (state ? buildGridPuzzle(criteria, state.rows, state.cols, characters) : null),
    [state, criteria, characters]
  );

  const newGame = useCallback(
    (previous?: GridGameState) => {
      const next = generateGridPuzzle(criteria, characters, Math.random, previous);
      if (!next) {
        setFailed(true);
        return;
      }
      const s: GridGameState = {
        rows: next.rows.map((c) => c.id),
        cols: next.cols.map((c) => c.id),
        cells: Array(9).fill(null),
        errors: 0,
        gaveUp: false,
      };
      setState(s);
      setActiveCell(null);
      setWrongMessage(null);
      setVictoryDismissed(false);
      saveState(universeId, s);
    },
    [criteria, characters, universeId]
  );

  useEffect(() => {
    if (state) return;
    const saved = loadState(universeId);
    if (
      saved &&
      Array.isArray(saved.cells) &&
      saved.cells.length === 9 &&
      buildGridPuzzle(criteria, saved.rows, saved.cols, characters)
    ) {
      setState(saved);
    } else newGame();
  }, [state, universeId, criteria, characters, newGame]);

  const update = (next: GridGameState) => {
    setState(next);
    saveState(universeId, next);
  };

  if (failed) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Impossible de créer une grille pour cet univers.")}</p>;
  }
  if (!state || !puzzle) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  }

  const filled = state.cells.filter(Boolean).length;
  const won = filled === 9;
  const finished = won || state.gaveUp;
  const usedIds = state.cells.filter((id): id is string => Boolean(id));
  const active = activeCell !== null ? { row: puzzle.rows[Math.floor(activeCell / 3)], col: puzzle.cols[activeCell % 3] } : null;

  const handleGuess = (guess: Character) => {
    if (activeCell === null || !active || finished) return;
    const okRow = active.row.matches.has(guess.id);
    const okCol = active.col.matches.has(guess.id);
    if (okRow && okCol) {
      const cells = [...state.cells];
      cells[activeCell] = guess.id;
      update({ ...state, cells });
      setActiveCell(null);
      setWrongMessage(null);
      return;
    }
    const missing = [!okRow ? active.row : null, !okCol ? active.col : null]
      .filter((c): c is GridCriterion => Boolean(c))
      .map((c) => `${c.header} : ${c.label}`)
      .join(" et ");
    setWrongMessage(`${guess.name} ne coche pas ${missing}.`);
    update({ ...state, errors: state.errors + 1 });
  };

  const handleGiveUp = () => {
    if (finished) return;
    update({ ...state, gaveUp: true });
  };

  const openCell = (i: number) => {
    if (!finished && state.cells[i]) return;
    setWrongMessage(null);
    setActiveCell(i);
  };

  const activeAnswers = activeCell !== null ? puzzle.answers[activeCell] : [];

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(
          `Remplis chaque case avec un ${noun} qui coche le critère de sa ligne et celui de sa colonne. Chaque ${noun} ne sert qu'une fois.`
        )}
      </p>

      <div className="flex w-full max-w-lg items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Cases :")} <strong className="text-white">{filled}/9</strong>
        </span>
        <span>
          {stripAccents("Erreurs :")} <strong className="text-white">{state.errors}</strong>
        </span>
      </div>

      <div
        className="grid w-full max-w-lg grid-cols-[minmax(0,0.8fr)_repeat(3,minmax(0,1fr))] gap-1.5 sm:gap-2"
        role="grid"
        aria-label={stripAccents("Grille")}
      >
        <div aria-hidden />
        {puzzle.cols.map((c) => (
          <div key={c.id} role="columnheader" className="flex min-h-[3.5rem] items-end justify-center px-0.5 pb-1">
            <CriterionLabel criterion={c} />
          </div>
        ))}
        {puzzle.rows.map((r, ri) => (
          <div key={r.id} role="row" className="contents">
            <div role="rowheader" className="flex items-center justify-end pr-1">
              <CriterionLabel criterion={r} className="w-full" />
            </div>
            {puzzle.cols.map((c, ci) => {
              const i = ri * 3 + ci;
              const id = state.cells[i];
              const ch = id ? byId.get(id) : undefined;
              const clickable = finished || !id;
              const count = puzzle.answers[i].length;
              return (
                <button
                  key={c.id}
                  type="button"
                  role="gridcell"
                  disabled={!clickable}
                  onClick={() => openCell(i)}
                  aria-label={stripAccents(
                    ch ? `${ch.name} (${r.label} × ${c.label})` : `Case ${r.label} × ${c.label}`
                  )}
                  className={`group relative aspect-square overflow-hidden rounded-xl border-2 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 ${
                    ch
                      ? "border-emerald-400/80 bg-emerald-950/60"
                      : finished
                        ? "border-red-400/50 bg-gray-950/70 hover:border-red-300"
                        : "border-white/15 bg-gray-950/60 hover:-translate-y-0.5 hover:border-white/50 hover:bg-gray-800/80"
                  }`}
                >
                  {ch ? (
                    <>
                      <Portrait universeId={universeId} character={ch} className="absolute inset-0 h-full w-full" />
                      <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/90 to-black/0 px-1 pb-1 pt-4 text-center text-[0.7rem] font-semibold text-white sm:text-sm">
                        {stripAccents(ch.name)}
                      </span>
                    </>
                  ) : finished ? (
                    <span className="flex h-full flex-col items-center justify-center px-1 text-center text-[0.7rem] text-gray-300 sm:text-sm">
                      <strong className="text-lg text-white sm:text-2xl">{count}</strong>
                      {stripAccents(count > 1 ? "réponses" : "réponse")}
                    </span>
                  ) : (
                    <span className="flex h-full items-center justify-center text-2xl text-white/25 transition group-hover:text-white/60" aria-hidden>
                      +
                    </span>
                  )}
                  {ch && finished ? (
                    <span className="absolute right-1 top-1 rounded-full bg-black/70 px-1.5 text-[0.65rem] font-semibold text-gray-200">
                      {count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {finished ? (
        <div className="flex flex-col items-center gap-2">
          <p className="text-center text-gray-200">
            {stripAccents(
              won
                ? `Grille complète avec ${state.errors} erreur${state.errors > 1 ? "s" : ""} !`
                : "Partie abandonnée."
            )}{" "}
            <span className="text-gray-400">{stripAccents("Touche une case pour voir ses réponses possibles.")}</span>
          </p>
          <Button type="button" variant="primary" onClick={() => newGame(state)}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Nouvelle grille")}
            </span>
          </Button>
        </div>
      ) : (
        <Button type="button" variant="ghost" size="sm" onClick={handleGiveUp}>
          <span className="inline-flex items-center gap-2">
            <FaFlag className="h-3.5 w-3.5" aria-hidden />
            {stripAccents("Abandonner")}
          </span>
        </Button>
      )}

      <Modal
        isOpen={activeCell !== null && Boolean(active)}
        onClose={() => {
          setActiveCell(null);
          setWrongMessage(null);
        }}
        title={active ? stripAccents(`${active.row.label} × ${active.col.label}`) : ""}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        {active ? (
          finished ? (
            <div className="space-y-3">
              <p className="text-sm text-gray-300">
                {stripAccents(
                  `${active.row.header} : ${active.row.label} et ${active.col.header} : ${active.col.label} — ${activeAnswers.length} réponse${activeAnswers.length > 1 ? "s" : ""} possible${activeAnswers.length > 1 ? "s" : ""}.`
                )}
              </p>
              <ul className="grid max-h-[55vh] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                {activeAnswers.map((aid) => {
                  const ch = byId.get(aid);
                  if (!ch) return null;
                  const picked = state.cells[activeCell!] === aid;
                  return (
                    <li
                      key={aid}
                      className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${
                        picked ? "border-emerald-400 bg-emerald-900/50" : "border-white/10 bg-gray-900/60"
                      }`}
                    >
                      <Portrait universeId={universeId} character={ch} className="h-8 w-8 shrink-0 rounded-md" />
                      <span className="min-w-0 truncate text-sm text-white">{stripAccents(ch.name)}</span>
                      {picked ? <FaCheck className="ml-auto h-3 w-3 shrink-0 text-emerald-300" aria-label="Ton choix" /> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-300">
                {stripAccents(
                  `Un ${noun} avec ${active.row.header} : ${active.row.label} et ${active.col.header} : ${active.col.label}.`
                )}
              </p>
              {wrongMessage ? (
                <p className="flex items-start gap-2 rounded-lg border border-red-400/60 bg-red-950/60 px-3 py-2 text-sm text-red-100" role="alert">
                  <FaTimes className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  {stripAccents(wrongMessage)}
                </p>
              ) : null}
              {/* place réservée sous la recherche : la liste de suggestions ne doit pas être coupée par la fenêtre */}
              <div className="min-h-[17rem]">
                <CharacterSearch
                  universeId={universeId}
                  onSubmit={handleGuess}
                  guessedIds={usedIds}
                  noun={noun}
                  allCharacters
                  className="w-full"
                />
              </div>
            </div>
          )
        ) : null}
      </Modal>

      <Modal
        isOpen={won && !victoryDismissed && activeCell === null}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(`Grille complète avec ${state.errors} erreur${state.errors > 1 ? "s" : ""} !`)}
          </p>
          <Button type="button" variant="primary" className="w-full" onClick={() => newGame(state)}>
            {stripAccents("Nouvelle grille")}
          </Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setVictoryDismissed(true)}>
            {stripAccents("Voir les réponses possibles")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
