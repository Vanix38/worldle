"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { fusionImageSrc, type Fusion } from "@/types/fusions";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { ProgressSettingsLink } from "@/components/ProgressSettingsLink";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-fusion";

/** Indices révélés (pour la tête et le corps) après ce nombre d'erreurs. */
const HINTS: { label: string; after: number; value: (c: Character) => string }[] = [
  {
    label: "Types",
    after: 3,
    value: (c) => [c.type1, c.type2].filter((t) => t && t !== "Aucun").join(" / "),
  },
  { label: "Génération", after: 6, value: (c) => String(c.generation ?? "?") },
  { label: "Initiale", after: 9, value: (c) => c.name.charAt(0) },
];

interface FusionGameState {
  /** Id de la fusion (et non d'un Pokémon). */
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface FusionGuessBoardProps {
  universeId: string;
  fusions: Record<string, Fusion>;
  modes?: GameModes | null;
}

/**
 * Mode « Fusion » : un sprite mélange deux Pokémon (la tête de l'un, le corps de l'autre), il faut
 * trouver les deux, un par un et dans n'importe quel ordre. Un bon Pokémon reste affiché, un mauvais
 * compte une erreur et rapproche d'un indice.
 */
export function FusionGuessBoard({ universeId, fusions, modes }: FusionGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const rankingIds = useMemo(() => Object.keys(fusions), [fusions]);
  // Une fusion est jouable quand ses deux Pokémon le sont.
  const [candidateIds, dailyCandidateIds] = useMemo(
    () =>
      [playableCharacters, dailyPoolCharacters].map((pool) => {
        const ids = new Set(pool.map((c) => c.id));
        return rankingIds.filter((id) => ids.has(fusions[id].head) && ids.has(fusions[id].body));
      }),
    [playableCharacters, dailyPoolCharacters, rankingIds, fusions]
  );

  const { state, update, newGame, daily } = useDailyGame<FusionGameState>({
    kind: "fusion",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId) => ({ targetId, guessIds: [], won: false, gaveUp: false }),
    isValid: (s) => Boolean(fusions[s.targetId]),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const fusion = state ? fusions[state.targetId] : undefined;
  const head = fusion ? byId.get(fusion.head) : undefined;
  const body = fusion ? byId.get(fusion.body) : undefined;

  if (!state || !fusion || !head || !body) {
    const empty = hydrated && daily?.mode === "infinite" && candidateIds.length === 0;
    return (
      <div className="flex flex-col items-center gap-5">
        {empty ? <DailyModeBar daily={daily} /> : null}
        <p className="py-16 text-center text-gray-400">
          {stripAccents(empty ? "Aucune fusion avec les générations choisies." : "Chargement…")}
        </p>
        {empty ? <ProgressSettingsLink universeId={universeId} /> : null}
      </div>
    );
  }

  const isPart = (id: string) => id === fusion.head || id === fusion.body;
  const wrongCount = state.guessIds.filter((id) => !isPart(id)).length;
  const foundCount = state.guessIds.length - wrongCount;
  const finished = state.won || state.gaveUp;
  const nextHint = HINTS.find((h) => wrongCount < h.after);
  const remaining = nextHint ? nextHint.after - wrongCount : 0;
  const status = finished
    ? state.won
      ? "Trouvés !"
      : "Réponse révélée"
    : nextHint
      ? `${nextHint.label} dans ${remaining} erreur${remaining > 1 ? "s" : ""}`
      : "Tous les indices sont révélés";
  const fusionName = `${head.name} + ${body.name}`;

  const handleGuess = (character: Character) => {
    if (finished) return;
    const guessIds = [character.id, ...state.guessIds];
    const won = guessIds.includes(fusion.head) && guessIds.includes(fusion.body);
    update({ ...state, guessIds, won });
    if (won) setVictoryDismissed(false);
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("Quels sont les deux Pokémon fusionnés ? Trouve-les un par un, dans l'ordre que tu veux.")}
        </p>

        <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">{stripAccents(status)}</span>
        </div>

        <figure className="flex flex-col items-center gap-2">
          <div className="overflow-hidden rounded-2xl border-2 border-white/15 bg-gradient-to-b from-gray-100 to-gray-300 p-2 shadow-2xl shadow-black/50">
            {/* Sprite 96 × 96 agrandi par un facteur entier (×3, ×4) pour garder des pixels nets. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={fusionImageSrc(universeId, state.targetId)}
              alt={stripAccents(finished ? `Fusion ${fusionName}` : "Fusion à deviner")}
              width={96}
              height={96}
              className="h-72 w-72 select-none [image-rendering:pixelated] sm:h-96 sm:w-96"
              draggable={false}
            />
          </div>
          <figcaption className="max-w-xs text-center text-xs text-gray-300">
            {stripAccents("Sprite :")} <strong className="text-gray-100">{fusion.artists.join(", ")}</strong>{" "}
            {stripAccents("· Pokémon Infinite Fusion")}
          </figcaption>
        </figure>

        <div className="grid w-full max-w-md grid-cols-2 gap-3">
          {[
            { label: "Tête", pokemon: head },
            { label: "Corps", pokemon: body },
          ].map(({ label, pokemon }) => {
            const found = state.guessIds.includes(pokemon.id);
            const shown = found || finished;
            return (
              <section
                key={label}
                aria-label={stripAccents(label)}
                className={`flex min-w-0 flex-col items-center gap-2 rounded-xl border px-3 py-3 ${
                  found ? "border-emerald-400 bg-emerald-900/70" : "border-white/15 bg-gray-950/75"
                }`}
              >
                <span className="text-xs uppercase tracking-wide text-gray-300">{stripAccents(label)}</span>
                {shown ? (
                  <CharacterAvatar character={pokemon} size="md" />
                ) : (
                  <span
                    className="flex h-11 w-11 items-center justify-center rounded-md border border-dashed border-white/30 text-xl font-bold text-gray-300"
                    aria-hidden
                  >
                    ?
                  </span>
                )}
                <strong className="max-w-full break-words text-center text-white">
                  {shown ? stripAccents(pokemon.name) : stripAccents("À trouver")}
                </strong>
                {!shown && wrongCount >= HINTS[0].after ? (
                  <dl className="w-full space-y-1 border-t border-white/10 pt-2 text-xs">
                    {HINTS.filter((h) => wrongCount >= h.after).map((h) => (
                      <div key={h.label} className="flex flex-col items-center text-center">
                        <dt className="text-gray-400">{stripAccents(h.label)}</dt>
                        <dd className="font-semibold text-gray-100">{stripAccents(h.value(pokemon))}</dd>
                      </div>
                    ))}
                  </dl>
                ) : null}
              </section>
            );
          })}
        </div>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <p className="text-center text-lg text-gray-200">
              {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
              <strong className="text-white">{stripAccents(fusionName)}</strong>
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <CharacterSearch
              universeId={universeId}
              onSubmit={handleGuess}
              guessedIds={state.guessIds}
              size="lg"
              className="w-full"
              placeholder={foundCount > 0 ? "Trouve l'autre Pokémon..." : undefined}
            />
            <Button type="button" variant="ghost" size="sm" onClick={() => update({ ...state, gaveUp: true })}>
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
              return (
                <li
                  key={id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    isPart(id) ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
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
          isOpen={state.won && !victoryDismissed}
          onClose={() => setVictoryDismissed(true)}
          title={stripAccents("Bravo !")}
          closeLabel={stripAccents("Fermer la boîte de dialogue")}
          contentClassName="text-gray-100"
        >
          <div className="space-y-4">
            <p className="text-center">
              {stripAccents(`Tu as trouvé ${fusionName} en ${state.guessIds.length} essais !`)}
            </p>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
