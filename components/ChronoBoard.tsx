"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FaCheck, FaForward, FaPlay, FaRedo, FaStopwatch, FaTimes, FaTrophy } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { ChronoClueField } from "@/lib/chrono-fields";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

const BEST_KEY = "worlddle-chrono-best";

type Phase = "ready" | "playing" | "done";

interface RoundResult {
  id: string;
  found: boolean;
}

interface ChronoBoardProps {
  universeId: string;
  fields: ChronoClueField[];
  modes?: GameModes | null;
}

function fieldText(c: Character | undefined, key: string): string {
  const raw = c?.[key];
  if (Array.isArray(raw)) return raw.filter((v) => typeof v === "string").join(", ").trim();
  return typeof raw === "string" ? raw.trim() : "";
}

function readBest(universeId: string, field: string): number {
  try {
    return Number((JSON.parse(localStorage.getItem(BEST_KEY) || "{}") as Record<string, number>)[`${universeId}|${field}`]) || 0;
  } catch {
    return 0;
  }
}

function writeBest(universeId: string, field: string, best: number) {
  try {
    const all = JSON.parse(localStorage.getItem(BEST_KEY) || "{}") as Record<string, number>;
    all[`${universeId}|${field}`] = best;
    localStorage.setItem(BEST_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible
  }
}

function shuffle<T>(list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Mode « Contre-la-montre » (toujours libre) : un maximum de persos en un temps limité, à partir
 * d'un indice texte (titre, ultime…). Bonne réponse = suivant, « Passer » = suivant sans point.
 */
export function ChronoBoard({ universeId, fields, modes }: ChronoBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);

  const [fieldKey, setFieldKey] = useState(fields[0].key);
  const field = fields.find((f) => f.key === fieldKey) ?? fields[0];
  const pool = useMemo(
    () => playableCharacters.filter((c) => fieldText(c, field.key) !== ""),
    [playableCharacters, field.key]
  );

  const [phase, setPhase] = useState<Phase>("ready");
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [flash, setFlash] = useState<"ok" | "ko" | null>(null);
  const [remaining, setRemaining] = useState(field.seconds * 1000);
  const [best, setBest] = useState(0);
  const endAt = useRef(0);

  useEffect(() => setBest(readBest(universeId, field.key)), [universeId, field.key]);

  const score = results.filter((r) => r.found).length;
  const currentId = queue[index];
  const current = currentId ? byId.get(currentId) : undefined;
  const clue = fieldText(current, field.key);

  const finish = useCallback(() => {
    setPhase("done");
    setRemaining(0);
  }, []);

  useEffect(() => {
    if (phase !== "playing") return;
    const timer = window.setInterval(() => {
      const left = endAt.current - Date.now();
      if (left <= 0) finish();
      else setRemaining(left);
    }, 100);
    return () => window.clearInterval(timer);
  }, [phase, finish]);

  useEffect(() => {
    if (phase === "done" && score > best) {
      setBest(score);
      writeBest(universeId, field.key, score);
    }
  }, [phase, score, best, universeId, field.key]);

  useEffect(() => {
    if (!flash) return;
    const t = window.setTimeout(() => setFlash(null), 450);
    return () => window.clearTimeout(t);
  }, [flash]);

  const start = () => {
    if (pool.length === 0) return;
    setQueue(shuffle(pool.map((c) => c.id)));
    setIndex(0);
    setResults([]);
    setWrongIds([]);
    setFlash(null);
    endAt.current = Date.now() + field.seconds * 1000;
    setRemaining(field.seconds * 1000);
    setPhase("playing");
  };

  const next = (found: boolean) => {
    if (!currentId) return;
    setResults((r) => [...r, { id: currentId, found }]);
    setWrongIds([]);
    if (index + 1 >= queue.length) finish();
    else setIndex(index + 1);
  };

  const handleGuess = (character: Character) => {
    if (phase !== "playing" || !current) return;
    // Même indice pour plusieurs persos : n'importe lequel est accepté.
    if (character.id === current.id || fieldText(character, field.key) === clue) {
      setFlash("ok");
      next(true);
    } else {
      setFlash("ko");
      setWrongIds((w) => [...w, character.id]);
    }
  };

  const seconds = Math.ceil(remaining / 1000);
  const progress = Math.max(0, Math.min(1, remaining / (field.seconds * 1000)));

  if (!hydrated) return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;

  return (
    <div className="flex flex-col items-center gap-5">
      {phase === "ready" ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-6 text-center shadow-2xl shadow-black/50">
          <FaStopwatch className="h-10 w-10 text-[var(--acc-link)]" aria-hidden />
          <p className="text-gray-200">
            {stripAccents(`Trouve un maximum de personnages en ${field.seconds} secondes. « Passer » fait avancer sans point.`)}
          </p>
          {fields.length > 1 ? (
            <div className="flex flex-col items-center gap-2">
              <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Indice")}</p>
              <div className="flex flex-wrap justify-center gap-2" role="radiogroup">
                {fields.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="radio"
                    aria-checked={f.key === field.key}
                    onClick={() => setFieldKey(f.key)}
                    className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${
                      f.key === field.key
                        ? "border-[var(--acc-link)] bg-white/10 text-white"
                        : "border-white/20 text-gray-300 hover:border-white/40"
                    }`}
                  >
                    {stripAccents(f.label)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <p className="inline-flex items-center gap-1.5 text-sm text-gray-300">
            <FaTrophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
            {stripAccents("Record :")} <strong className="text-white">{best}</strong>
          </p>
          <Button type="button" size="lg" onClick={start} disabled={pool.length === 0}>
            <span className="inline-flex items-center gap-2">
              <FaPlay className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Lancer le chrono")}
            </span>
          </Button>
        </div>
      ) : null}

      {phase === "playing" && current ? (
        <>
          <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
            <span>
              {stripAccents("Score :")} <strong className="text-white">{score}</strong>
            </span>
            <span className={`text-2xl font-bold tabular-nums ${seconds <= 10 ? "text-red-300" : "text-white"}`}>{seconds}s</span>
          </div>
          <div className="h-2 w-full max-w-xl overflow-hidden rounded-full bg-white/10" aria-hidden>
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${seconds <= 10 ? "bg-red-400" : "bg-[var(--acc-link)]"}`}
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div
            className={`w-full max-w-xl rounded-2xl border-2 bg-gray-950/85 px-4 py-6 text-center shadow-2xl shadow-black/50 transition-colors ${
              flash === "ok" ? "border-emerald-400" : flash === "ko" ? "border-red-400" : "border-white/15"
            }`}
          >
            <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents(field.prompt)}</p>
            <p className="wd-title mt-2 text-2xl sm:text-3xl">{stripAccents(clue)}</p>
          </div>
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <CharacterSearch universeId={universeId} onSubmit={handleGuess} guessedIds={wrongIds} size="lg" className="w-full" allCharacters />
            <Button type="button" variant="secondary" size="sm" onClick={() => next(false)}>
              <span className="inline-flex items-center gap-2">
                <FaForward className="h-3.5 w-3.5" aria-hidden />
                {stripAccents("Passer")}
              </span>
            </Button>
          </div>
        </>
      ) : null}

      {phase === "done" ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-4">
          <div className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-5 text-center shadow-2xl shadow-black/50">
            <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Temps écoulé")}</p>
            <p className="wd-title text-4xl">{score}</p>
            <p className="text-gray-200">
              {stripAccents(
                `personnage${score > 1 ? "s" : ""} trouvé${score > 1 ? "s" : ""} (${field.label})${score > 0 && score >= best ? " : record !" : ""}`
              )}
            </p>
            <p className="inline-flex items-center gap-1.5 text-sm text-gray-300">
              <FaTrophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
              {stripAccents("Record :")} <strong className="text-white">{best}</strong>
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={start}>
                <span className="inline-flex items-center gap-2">
                  <FaRedo className="h-3.5 w-3.5" aria-hidden />
                  {stripAccents("Rejouer")}
                </span>
              </Button>
              {fields.length > 1 ? (
                <Button type="button" variant="secondary" onClick={() => setPhase("ready")}>
                  {stripAccents("Changer d'indice")}
                </Button>
              ) : null}
            </div>
          </div>
          {results.length > 0 || current ? (
            <ul className="flex w-full flex-col gap-2" aria-label={stripAccents("Récapitulatif")}>
              {[...results, ...(current && !results.some((r) => r.id === current.id) ? [{ id: current.id, found: false }] : [])].map(
                (r) => {
                  const c = byId.get(r.id);
                  if (!c) return null;
                  return (
                    <li
                      key={r.id}
                      className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                        r.found ? "border-emerald-400/70 bg-emerald-900/40" : "border-red-400/50 bg-red-950/40"
                      }`}
                    >
                      {r.found ? (
                        <FaCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-label={stripAccents("trouvé")} />
                      ) : (
                        <FaTimes className="h-3.5 w-3.5 shrink-0 text-red-300" aria-label={stripAccents("manqué")} />
                      )}
                      <CharacterAvatar character={c} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-white">{stripAccents(c.name)}</span>
                        <span className="block truncate text-xs text-gray-400">{stripAccents(fieldText(c, field.key))}</span>
                      </span>
                    </li>
                  );
                }
              )}
            </ul>
          ) : null}
          <GameModeSuggestions modes={modes} />
        </div>
      ) : null}
    </div>
  );
}
