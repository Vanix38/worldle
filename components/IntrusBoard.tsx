"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaArrowRight, FaCheck, FaRedo, FaTimes, FaUserSecret } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { stripAccents } from "@/lib/utils";
import {
  INTRUS_ROUNDS,
  buildIntrusIndex,
  generateIntrusGame,
  isValidIntrusRound,
  sharedTraits,
  type IntrusRound,
} from "@/lib/intrus";
import { CHARACTER_IMAGE_EXTENSIONS, characterImageSrc } from "@/lib/character-image";
import { getUniverseSkin } from "@/lib/universe-skin";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { Button } from "@/components/ui/Button";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const STORAGE_KEY = "worlddle-intrus";
/** Points communs affichés au plus sous la réponse. */
const MAX_TRAITS_SHOWN = 3;

interface IntrusGameState {
  rounds: IntrusRound[];
  /** Perso choisi à chaque manche (null = pas encore répondu). */
  picks: (string | null)[];
  current: number;
}

function loadState(universeId: string): IntrusGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, IntrusGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(universeId: string, state: IntrusGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, IntrusGameState>;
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
      className={`select-none object-cover object-top ${className}`}
    />
  );
}

interface IntrusBoardProps {
  universeId: string;
  /** Colonnes forcées (JSON `intrusFields`), sinon choisies automatiquement. */
  fields?: string[];
  /** Persos qui ont une image (seuls tirés). */
  imageIds: string[];
  modes?: GameModes | null;
}

export function IntrusBoard({ universeId, fields, imageIds, modes }: IntrusBoardProps) {
  const { characters, fieldMapping } = useUniverseData();
  const skin = getUniverseSkin(universeId);
  const noun = skin === "lol" ? "champions" : skin === "ow" ? "héros" : skin === "ap" ? "légendes" : "personnages";
  const [state, setState] = useState<IntrusGameState | null>(null);
  const [failed, setFailed] = useState(false);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const index = useMemo(
    () => buildIntrusIndex(characters, fieldMapping, { fields, imageIds }),
    [characters, fieldMapping, fields, imageIds]
  );

  const update = useCallback(
    (next: IntrusGameState) => {
      setState(next);
      saveState(universeId, next);
    },
    [universeId]
  );

  const newGame = useCallback(() => {
    const rounds = generateIntrusGame(index, characters);
    if (!rounds) {
      setFailed(true);
      return;
    }
    update({ rounds, picks: rounds.map(() => null), current: 0 });
  }, [index, characters, update]);

  useEffect(() => {
    if (state) return;
    const saved = loadState(universeId);
    if (
      saved &&
      Array.isArray(saved.rounds) &&
      saved.rounds.length > 0 &&
      Array.isArray(saved.picks) &&
      saved.picks.length === saved.rounds.length &&
      saved.rounds.every((r) => isValidIntrusRound(index, r))
    ) {
      setState(saved);
    } else newGame();
  }, [state, universeId, index, newGame]);

  if (failed) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Impossible de créer une partie pour cet univers.")}</p>;
  }
  if (!state) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  }

  const total = state.rounds.length;
  const score = state.rounds.filter((r, i) => state.picks[i] === r.intruderId).length;
  const answered = state.picks.filter(Boolean).length;
  const finished = answered === total && state.current >= total;
  const round = state.rounds[Math.min(state.current, total - 1)];
  const pick = state.picks[Math.min(state.current, total - 1)];
  const traits = pick ? sharedTraits(index, round).slice(0, MAX_TRAITS_SHOWN) : [];
  const intruder = byId.get(round.intruderId);

  const choose = (id: string) => {
    if (pick || finished) return;
    const picks = [...state.picks];
    picks[state.current] = id;
    update({ ...state, picks });
  };

  const next = () => update({ ...state, current: state.current + 1 });

  if (finished) {
    return (
      <div className="flex flex-col items-center gap-5">
        <div className="wd-panel w-full max-w-lg rounded-2xl border border-white/10 bg-gray-950/70 p-5 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.1em] text-gray-400">{stripAccents("Score")}</p>
          <p className="mt-1 text-4xl font-extrabold text-white">
            {score}
            <span className="text-2xl text-gray-400">/{total}</span>
          </p>
          <p className="mt-2 text-gray-300">
            {stripAccents(
              score === total
                ? "Parfait, aucun intrus ne t'a échappé !"
                : score >= total - 1
                  ? "Presque parfait !"
                  : score >= Math.ceil(total / 2)
                    ? "Pas mal !"
                    : "Les intrus t'ont bien eu…"
            )}
          </p>
        </div>

        <ol className="w-full max-w-lg space-y-2">
          {state.rounds.map((r, i) => {
            const ok = state.picks[i] === r.intruderId;
            const intr = byId.get(r.intruderId);
            const main = sharedTraits(index, r)[0];
            return (
              <li
                key={i}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400/60 bg-emerald-950/50" : "border-red-400/50 bg-red-950/40"
                }`}
              >
                {ok ? (
                  <FaCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-label="Trouvé" />
                ) : (
                  <FaTimes className="h-3.5 w-3.5 shrink-0 text-red-300" aria-label="Raté" />
                )}
                {intr ? <Portrait universeId={universeId} character={intr} className="h-9 w-9 shrink-0 rounded-md" /> : null}
                <div className="min-w-0 text-sm leading-tight">
                  <p className="truncate font-semibold text-white">{stripAccents(intr?.name ?? "")}</p>
                  {main ? (
                    <p className="truncate text-gray-400">
                      {stripAccents(`Les autres : ${main.header} · ${main.value}`)}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>

        <Button type="button" variant="primary" onClick={newGame}>
          <span className="inline-flex items-center gap-2">
            <FaRedo className="h-3.5 w-3.5" aria-hidden />
            {stripAccents("Nouvelle partie")}
          </span>
        </Button>
        <div className="w-full max-w-lg">
          <GameModeSuggestions modes={modes} />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(`Trois de ces ${noun} ont un point commun, le quatrième non. Trouve l'intrus !`)}
      </p>

      <div className="flex w-full max-w-2xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Manche")} <strong className="text-white">{state.current + 1}/{total}</strong>
        </span>
        <span className="flex gap-1.5" aria-hidden>
          {state.rounds.map((r, i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full ${
                state.picks[i] ? (state.picks[i] === r.intruderId ? "bg-emerald-400" : "bg-red-400") : i === state.current ? "bg-white/70" : "bg-white/20"
              }`}
            />
          ))}
        </span>
        <span>
          {stripAccents("Score :")} <strong className="text-white">{score}</strong>
        </span>
      </div>

      <ul className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
        {round.ids.map((id) => {
          const ch = byId.get(id);
          if (!ch) return null;
          const isIntruder = id === round.intruderId;
          const isPick = id === pick;
          const status = !pick ? "idle" : isIntruder ? "intruder" : isPick ? "wrong" : "other";
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => choose(id)}
                disabled={Boolean(pick)}
                aria-label={stripAccents(pick ? `${ch.name}${isIntruder ? " (intrus)" : ""}` : `Choisir ${ch.name}`)}
                className={`group relative block w-full overflow-hidden rounded-2xl border-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 ${
                  status === "idle"
                    ? "border-white/15 bg-gray-950/60 hover:-translate-y-1 hover:border-white/60 hover:shadow-lg hover:shadow-black/40"
                    : status === "intruder"
                      ? "border-emerald-400 bg-emerald-950/60 shadow-lg shadow-emerald-900/40"
                      : status === "wrong"
                        ? "border-red-400 bg-red-950/60"
                        : "border-white/10 bg-gray-950/60 opacity-70"
                }`}
              >
                <Portrait universeId={universeId} character={ch} className="aspect-[3/4] w-full" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/95 via-black/70 to-black/0 px-2 pb-2 pt-8 text-center text-sm font-semibold leading-tight text-white sm:text-base">
                  {stripAccents(ch.name)}
                </span>
                {status === "intruder" ? (
                  <span className="absolute left-1/2 top-2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-white shadow">
                    <FaUserSecret className="h-3 w-3" aria-hidden />
                    {stripAccents("Intrus")}
                  </span>
                ) : status === "wrong" ? (
                  <span className="absolute left-1/2 top-2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-red-500 px-2.5 py-0.5 text-xs font-bold text-white shadow">
                    <FaTimes className="h-3 w-3" aria-hidden />
                    {stripAccents("Ton choix")}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      {pick ? (
        <div className="flex w-full max-w-2xl flex-col items-center gap-3">
          <div
            role="status"
            className={`w-full rounded-xl border px-4 py-3 text-sm ${
              pick === round.intruderId ? "border-emerald-400/60 bg-emerald-950/60 text-emerald-50" : "border-red-400/60 bg-red-950/60 text-red-50"
            }`}
          >
            <p className="font-bold">
              {stripAccents(pick === round.intruderId ? "Bien vu !" : `Raté, l'intrus était ${intruder?.name ?? "?"}.`)}
            </p>
            <ul className="mt-1.5 space-y-1">
              {traits.map((t) => (
                <li key={`${t.header}:${t.value}`}>
                  <span className="text-white/70">{stripAccents(`${t.header} : `)}</span>
                  <strong>{stripAccents(t.value)}</strong>
                  <span className="text-white/70">{stripAccents(` pour les trois autres, ${t.intruderValue} pour ${intruder?.name ?? "l'intrus"}.`)}</span>
                </li>
              ))}
            </ul>
          </div>
          <Button type="button" variant="primary" onClick={next}>
            <span className="inline-flex items-center gap-2">
              {stripAccents(state.current + 1 < total ? "Manche suivante" : "Voir mon score")}
              <FaArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
