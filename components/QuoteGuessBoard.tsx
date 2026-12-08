"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFlag, FaLock, FaQuoteLeft, FaRedo } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

/** Mauvaises réponses avant chaque indice : 2e citation, puis portrait flouté. */
export const QUOTE_HINT_STEPS = { secondQuote: 3, blurredImage: 6 } as const;

const STORAGE_KEY = "worlddle-citation";

interface QuoteGameState {
  targetId: string;
  /** Index de la citation affichée, puis de la citation donnée en indice (-1 si aucune autre). */
  quoteIndex: number;
  hintQuoteIndex: number;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function loadState(universeId: string): QuoteGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, QuoteGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(universeId: string, state: QuoteGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, QuoteGameState>;
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

function QuoteCard({ text, muted }: { text: string; muted?: boolean }) {
  return (
    <figure
      className={`relative w-full rounded-2xl border-2 px-6 py-6 text-center shadow-2xl shadow-black/50 sm:px-10 sm:py-8 ${
        muted ? "border-white/10 bg-gray-900/70" : "border-white/15 bg-gray-950/85"
      }`}
    >
      <FaQuoteLeft className="absolute left-3 top-3 h-5 w-5 text-[var(--acc-link,#a99bff)] opacity-60" aria-hidden />
      <blockquote
        className={`font-serif italic leading-relaxed text-white ${muted ? "text-base sm:text-lg" : "text-lg sm:text-2xl"}`}
      >
        « {stripAccents(text)} »
      </blockquote>
    </figure>
  );
}

interface QuoteGuessBoardProps {
  universeId: string;
  /** Citations par id de personnage (seuls ceux-là peuvent être à deviner). */
  quotes: Record<string, string[]>;
  modes?: GameModes | null;
}

export function QuoteGuessBoard({ universeId, quotes, modes }: QuoteGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, hydrated } = useSpoilerProgress();
  const [state, setState] = useState<QuoteGameState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);

  const candidates = useMemo(
    () => playableCharacters.filter((c) => (quotes[c.id]?.length ?? 0) > 0),
    [playableCharacters, quotes]
  );

  const newGame = useCallback(
    (previousId?: string) => {
      if (candidates.length === 0) return;
      const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== previousId) : candidates;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const count = quotes[target.id].length;
      const quoteIndex = Math.floor(Math.random() * count);
      const hintQuoteIndex =
        count > 1 ? (quoteIndex + 1 + Math.floor(Math.random() * (count - 1))) % count : -1;
      const next: QuoteGameState = {
        targetId: target.id,
        quoteIndex,
        hintQuoteIndex,
        guessIds: [],
        won: false,
        gaveUp: false,
      };
      setState(next);
      setVictoryDismissed(false);
      saveState(universeId, next);
    },
    [candidates, quotes, universeId]
  );

  useEffect(() => {
    if (!hydrated || state) return;
    const saved = loadState(universeId);
    const list = saved ? quotes[saved.targetId] : undefined;
    if (
      saved &&
      list &&
      candidates.some((c) => c.id === saved.targetId) &&
      saved.quoteIndex < list.length &&
      saved.hintQuoteIndex < list.length
    )
      setState(saved);
    else newGame();
  }, [hydrated, state, universeId, candidates, quotes, newGame]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const imageSrc = useCharacterImage(universeId, target?.id);

  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const targetQuotes = state ? quotes[state.targetId] ?? [] : [];
  const hasSecondQuote = Boolean(state && state.hintQuoteIndex >= 0);
  const secondQuoteOpen = hasSecondQuote && (finished || wrongCount >= QUOTE_HINT_STEPS.secondQuote);
  const imageOpen = finished || wrongCount >= QUOTE_HINT_STEPS.blurredImage;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: QuoteGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    setState(next);
    saveState(universeId, next);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    setState(next);
    saveState(universeId, next);
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucune citation disponible." : "Chargement…")}
      </p>
    );
  }

  const hints = [
    ...(hasSecondQuote ? [{ label: "Autre citation", at: QUOTE_HINT_STEPS.secondQuote, open: secondQuoteOpen }] : []),
    { label: "Portrait flouté", at: QUOTE_HINT_STEPS.blurredImage, open: imageOpen },
  ];

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : stripAccents("Qui a dit ça ?")}
        </span>
      </div>

      <div className="flex w-full max-w-xl flex-col gap-3">
        <QuoteCard text={targetQuotes[state.quoteIndex]} />
        {secondQuoteOpen ? <QuoteCard text={targetQuotes[state.hintQuoteIndex]} muted /> : null}
      </div>

      {!finished ? (
        <ul className="flex flex-wrap justify-center gap-2" aria-label={stripAccents("Indices")}>
          {hints.map((h) => {
            const left = h.at - wrongCount;
            return (
              <li
                key={h.label}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
                  h.open
                    ? "border-[var(--acc-link,#a99bff)] bg-white/10 text-white"
                    : "border-white/10 bg-gray-950/60 text-gray-400"
                }`}
              >
                {h.open ? null : <FaLock className="h-3 w-3" aria-hidden />}
                {stripAccents(
                  h.open ? h.label : `${h.label} dans ${left} essai${left > 1 ? "s" : ""}`
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      {imageOpen ? (
        <div
          className="relative aspect-square w-40 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-48"
          role="img"
          aria-label={stripAccents(finished ? target.name : "Portrait flouté du personnage à deviner")}
        >
          {imageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageSrc}
              alt=""
              draggable={false}
              className="pointer-events-none h-full w-full select-none object-cover object-top transition-[filter] duration-700 ease-out"
              style={{ filter: finished ? undefined : "blur(10px)", transform: finished ? undefined : "scale(1.12)" }}
            />
          ) : null}
        </div>
      ) : null}

      {finished ? (
        <div className="flex flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(target.name)}</strong>
          </p>
          <Button type="button" variant="primary" onClick={() => newGame(target.id)}>
            <span className="inline-flex items-center gap-2">
              <FaRedo className="h-3.5 w-3.5" aria-hidden />
              {stripAccents("Nouvelle partie")}
            </span>
          </Button>
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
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
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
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
        isOpen={Boolean(state.won && !victoryDismissed)}
        onClose={() => setVictoryDismissed(true)}
        title={stripAccents("Bravo !")}
        closeLabel={stripAccents("Fermer la boîte de dialogue")}
        contentClassName="text-gray-100"
      >
        <div className="space-y-4">
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${target.name} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
          </p>
          <Button type="button" variant="primary" className="w-full" onClick={() => newGame(target.id)}>
            {stripAccents("Nouvelle partie")}
          </Button>
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
