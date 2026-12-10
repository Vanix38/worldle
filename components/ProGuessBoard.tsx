"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { IconType } from "react-icons";
import { FaFlag, FaFlagCheckered, FaGlobeEurope, FaShieldAlt, FaTrophy, FaUsers } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { proImageSrc, type ProPlayer } from "@/types/pros";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { NextGameButton } from "@/components/DailyModeBar";
import { PixelatedImage } from "@/components/PixelatedImage";
import { PIXEL_STEPS } from "@/components/BlurGuessBoard";

/**
 * Mode « Joueurs pros » : la photo d'un joueur professionnel, pixelisée, devient plus nette
 * à chaque erreur ; des indices (poste, ligue, nationalité, équipe) se débloquent en route.
 * Toujours en mode libre (Vanix : pas de défi du jour).
 */

const STORAGE_KEY = "worlddle-pro";
const POOL_KEY = "worlddle-pro-pool";

type Pool = "stars" | "all";

type ClueKey = "role" | "league" | "nationality" | "team";

const CLUES: { key: ClueKey; after: number; label: string; icon: IconType }[] = [
  { key: "role", after: 2, label: "Poste", icon: FaFlagCheckered },
  { key: "league", after: 4, label: "Ligue", icon: FaTrophy },
  { key: "nationality", after: 6, label: "Nationalité", icon: FaGlobeEurope },
  { key: "team", after: 8, label: "Équipe emblématique", icon: FaUsers },
];

interface ProGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function readJson<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") as T | null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

function loadState(universeId: string): ProGameState | null {
  return readJson<Record<string, ProGameState>>(STORAGE_KEY)?.[universeId] ?? null;
}

function saveState(universeId: string, state: ProGameState) {
  const all = readJson<Record<string, ProGameState>>(STORAGE_KEY) ?? {};
  all[universeId] = state;
  writeJson(STORAGE_KEY, all);
}

function ProThumb({ universeId, id, className = "h-11 w-11" }: { universeId: string; id: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={proImageSrc(universeId, id)}
      alt=""
      draggable={false}
      className={`${className} shrink-0 rounded-full border border-white/15 bg-black/30 object-cover object-top`}
    />
  );
}

interface ProGuessBoardProps {
  universeId: string;
  players: ProPlayer[];
  modes?: GameModes | null;
}

export function ProGuessBoard({ universeId, players, modes }: ProGuessBoardProps) {
  const [pool, setPool] = useState<Pool | null>(null);
  const [state, setState] = useState<ProGameState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const stars = useMemo(() => players.filter((p) => p.tier === 1), [players]);
  const candidates = pool === "stars" ? stars : players;

  const newGame = useCallback(
    (previousId?: string, from: ProPlayer[] = candidates) => {
      if (from.length === 0) return;
      const list = from.length > 1 ? from.filter((p) => p.id !== previousId) : from;
      const target = list[Math.floor(Math.random() * list.length)];
      const next: ProGameState = { targetId: target.id, guessIds: [], won: false, gaveUp: false };
      setState(next);
      saveState(universeId, next);
    },
    [candidates, universeId]
  );

  // Au chargement : réglage « Stars / Tous » et partie en cours (sinon une nouvelle).
  useEffect(() => {
    if (pool !== null) return;
    const savedPool = readJson<Pool>(POOL_KEY);
    const p: Pool = savedPool === "all" ? "all" : "stars";
    setPool(p);
    const saved = loadState(universeId);
    if (saved && byId.has(saved.targetId)) setState(saved);
    else newGame(undefined, p === "stars" ? stars : players);
  }, [pool, universeId, byId, newGame, stars, players]);

  const changePool = (p: Pool) => {
    if (p === pool) return;
    setPool(p);
    writeJson(POOL_KEY, p);
    // Partie pas commencée : on tire tout de suite dans la nouvelle liste.
    if (state && state.guessIds.length === 0 && !state.gaveUp) newGame(state.targetId, p === "stars" ? stars : players);
  };

  /** Recherche sur tous les joueurs (pseudo + vrai nom), sans vignettes : elles donneraient la réponse. */
  const options = useMemo<Character[]>(
    () => players.map((p) => ({ id: p.id, name: p.name, aliases: p.aliases })),
    [players]
  );

  const target = state ? byId.get(state.targetId) : undefined;
  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blocks = finished ? null : PIXEL_STEPS[wrongCount] ?? null;

  const update = (next: ProGameState) => {
    setState(next);
    saveState(universeId, next);
  };

  const handleGuess = (guess: Character) => {
    if (!state || finished) return;
    const next: ProGameState = { ...state, guessIds: [guess.id, ...state.guessIds], won: guess.id === state.targetId };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target || pool === null) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  }

  const poolButton = (p: Pool, label: string) => (
    <button
      type="button"
      onClick={() => changePool(p)}
      aria-pressed={pool === p}
      className={`rounded-full px-3 py-1 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 ${
        pool === p ? "bg-[var(--acc-link,#a99bff)] font-semibold text-gray-950" : "text-gray-300 hover:text-white"
      }`}
    >
      {stripAccents(label)}
    </button>
  );

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex flex-wrap items-center justify-center gap-2 text-sm">
        <span className="text-gray-400">{stripAccents("Joueurs :")}</span>
        <div className="flex rounded-full border border-white/15 bg-black/30 p-0.5">
          {poolButton("stars", `Stars (${stars.length})`)}
          {poolButton("all", `Tous (${players.length})`)}
        </div>
      </div>

      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("Quel est ce joueur pro ? Chaque erreur rend la photo plus nette.")}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">{finished ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée") : null}</span>
      </div>

      <div
        className="wd-panel relative aspect-square w-full max-w-[18rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900/60 shadow-2xl shadow-black/40 sm:max-w-[22rem]"
        role="img"
        aria-label={stripAccents(finished ? target.name : "Joueur à deviner")}
      >
        <PixelatedImage src={proImageSrc(universeId, target.id)} blocks={blocks} />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / PIXEL_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      <ul className="grid w-full max-w-md grid-cols-2 gap-1.5 sm:grid-cols-4" aria-label={stripAccents("Indices")}>
        {CLUES.map((clue) => {
          const open = finished || wrongCount >= clue.after;
          const left = clue.after - wrongCount;
          const Icon = clue.icon;
          return (
            <li
              key={clue.key}
              className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-2 text-center text-xs ${
                open ? "border-white/20 bg-white/10 text-gray-100" : "border-white/10 bg-black/20 text-gray-500"
              }`}
            >
              <Icon className={`h-4 w-4 ${open ? "text-[var(--acc-link,#a99bff)]" : "opacity-40 grayscale"}`} aria-hidden />
              <span className="font-semibold">{stripAccents(clue.label)}</span>
              <span className={open ? "text-sm text-white" : ""}>
                {stripAccents(open ? target[clue.key] : `dans ${left} essai${left > 1 ? "s" : ""}`)}
              </span>
            </li>
          );
        })}
      </ul>

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")} <strong className="text-white">{stripAccents(target.name)}</strong>
            {target.aliases?.[0] ? <span className="block text-sm text-gray-400">{stripAccents(target.aliases[0])}</span> : null}
          </p>
          <NextGameButton daily={null} onNewGame={() => newGame(target.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
            options={options}
            noun="joueur"
            placeholder="Quel joueur cherches-tu ?"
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
        <ul className="flex w-full max-w-xl flex-col gap-2" aria-label={stripAccents("Propositions")}>
          {state.guessIds.map((id) => {
            const p = byId.get(id);
            if (!p) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <ProThumb universeId={universeId} id={p.id} />
                <div className="min-w-0 flex-1">
                  <span className={`font-medium ${ok ? "text-emerald-50" : "text-rose-50"}`}>{stripAccents(p.name)}</span>
                  {/* Points communs avec le joueur à trouver : vert = pareil. */}
                  <div className="mt-1 flex flex-wrap gap-1">
                    {CLUES.map((clue) => {
                      const same = p[clue.key] === target[clue.key];
                      return (
                        <span
                          key={clue.key}
                          title={stripAccents(clue.label)}
                          className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] ${
                            same ? "bg-emerald-600/80 text-white" : "bg-black/40 text-gray-300"
                          }`}
                        >
                          {stripAccents(p[clue.key])}
                        </span>
                      );
                    })}
                  </div>
                </div>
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
          <div className="flex justify-center">
            <ProThumb universeId={universeId} id={target.id} className="h-24 w-24" />
          </div>
          <p className="text-center">
            {stripAccents(`Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`)}
          </p>
          <p className="flex items-center justify-center gap-2 text-sm text-gray-300">
            <FaShieldAlt className="h-3.5 w-3.5" aria-hidden />
            {stripAccents(`${target.role} · ${target.team} (${target.league}) · ${target.nationality}`)}
          </p>
          <NextGameButton daily={null} onNewGame={() => newGame(target.id)} className="w-full" />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
