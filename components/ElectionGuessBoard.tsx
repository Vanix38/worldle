"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { Election, ElectionCandidate } from "@/types/elections";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-election";

/** Le parti du candidat surligné s'affiche après ce nombre d'erreurs (ou dès que tous les autres noms sont connus). */
const PARTY_AFTER = 5;

interface ElectionGameState {
  targetId: string;
  /** Présidentielle affichée (un candidat s'est souvent présenté plusieurs fois). */
  year: number;
  /** Du plus récent au plus ancien. */
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface ElectionGuessBoardProps {
  universeId: string;
  elections: Election[];
  modes?: GameModes | null;
}

const NUMBER = new Intl.NumberFormat("fr-FR");
const formatPercent = (value: number) => `${value.toFixed(2).replace(".", ",")} %`;

/**
 * Rangs (dans election.candidates) des candidats dont le nom est révélé. Chaque erreur en révèle un :
 * le candidat proposé s'il se présentait cette année-là, sinon le moins bien classé encore masqué.
 */
function revealedRanks(election: Election, targetId: string, guessIds: string[]): Set<number> {
  const revealed = new Set<number>();
  for (const id of [...guessIds].reverse()) {
    if (id === targetId) continue;
    let rank = election.candidates.findIndex((c) => c.characterId === id);
    if (rank === -1 || revealed.has(rank)) {
      rank = election.candidates.length - 1;
      while (rank >= 0 && (revealed.has(rank) || election.candidates[rank].characterId === targetId)) rank -= 1;
    }
    if (rank >= 0) revealed.add(rank);
  }
  return revealed;
}

/**
 * Mode « Soirée électorale » : les résultats du premier tour d'une présidentielle, en barres et
 * sans les noms ; il faut retrouver le candidat surligné. La recherche propose tout l'univers.
 */
export function ElectionGuessBoard({ universeId, elections, modes }: ElectionGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const electionsByCandidate = useMemo(() => {
    const m = new Map<string, Election[]>();
    for (const e of elections) {
      for (const { characterId } of e.candidates) {
        if (characterId) m.set(characterId, [...(m.get(characterId) ?? []), e]);
      }
    }
    return m;
  }, [elections]);

  const candidateIds = useMemo(
    () => playableCharacters.filter((c) => electionsByCandidate.has(c.id)).map((c) => c.id),
    [playableCharacters, electionsByCandidate]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => electionsByCandidate.has(c.id)).map((c) => c.id),
    [dailyPoolCharacters, electionsByCandidate]
  );
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);

  const findElection = (s: ElectionGameState) =>
    electionsByCandidate.get(s.targetId)?.find((e) => e.year === s.year);

  const { state, update, newGame, daily } = useDailyGame<ElectionGameState>({
    kind: "election",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => {
      const list = electionsByCandidate.get(targetId) ?? [];
      return { targetId, year: list[Math.floor(rand() * list.length)]?.year ?? 0, guessIds: [], won: false, gaveUp: false };
    },
    isValid: (s) => Boolean(findElection(s)),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const election = state ? findElection(state) : undefined;

  if (!state || !target || !election) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucun candidat jouable avec ces réglages." : "Chargement…")}
      </p>
    );
  }

  const finished = state.won || state.gaveUp;
  const wrongCount = state.guessIds.filter((id) => id !== state.targetId).length;
  const revealed = revealedRanks(election, state.targetId, state.guessIds);
  const allOthersRevealed = revealed.size >= election.candidates.length - 1;
  const showParty = finished || wrongCount >= PARTY_AFTER || allOthersRevealed;
  const targetRank = election.candidates.findIndex((c) => c.characterId === state.targetId);
  const targetResult = election.candidates[targetRank];
  const maxPercent = election.candidates[0].percent;
  const partyIn = Math.min(PARTY_AFTER - wrongCount, election.candidates.length - 1 - revealed.size);

  const handleGuess = (character: Character) => {
    if (finished) return;
    const won = character.id === state.targetId;
    update({ ...state, guessIds: [character.id, ...state.guessIds], won });
    if (won) setVictoryDismissed(false);
  };

  const rowLabel = (c: ElectionCandidate, rank: number): string => {
    if (rank === targetRank && !finished) return showParty ? `??? · ${c.party}` : "???";
    return finished || revealed.has(rank) ? `${c.name} · ${c.party}` : "";
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("Qui est le candidat surligné ? Chaque erreur dévoile le nom d'un autre candidat.")}
        </p>
        <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">
            {stripAccents(
              finished
                ? state.won
                  ? "Trouvé !"
                  : "Réponse révélée"
                : showParty
                  ? "Parti révélé"
                  : `Parti dans ${partyIn} erreur${partyIn > 1 ? "s" : ""}`
            )}
          </span>
        </div>

        <section className="wd-panel w-full max-w-xl px-3 pb-3 pt-4 sm:px-5 sm:pb-5" aria-labelledby="election-title">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3">
            <h2 id="election-title" className="text-lg font-bold text-white sm:text-xl">
              {stripAccents(`Présidentielle ${election.year}`)}
            </h2>
            <p className="text-xs text-gray-300 sm:text-sm">{stripAccents("1er tour, % des suffrages exprimés")}</p>
          </div>
          <ol className="flex flex-col gap-1">
            {election.candidates.map((c, rank) => {
              const isTarget = rank === targetRank;
              const label = rowLabel(c, rank);
              return (
                <li
                  key={c.name}
                  aria-current={isTarget ? "true" : undefined}
                  className={`relative flex h-8 items-center gap-2 overflow-hidden rounded bg-white/5 px-2 text-sm ${
                    isTarget ? "ring-2 ring-amber-300" : ""
                  }`}
                >
                  <span
                    className={`absolute inset-y-0 left-0 min-w-[3px] ${isTarget ? "bg-amber-700" : "bg-blue-800"}`}
                    style={{ width: `${(c.percent / maxPercent) * 100}%` }}
                    aria-hidden
                  />
                  <span className="relative w-5 shrink-0 text-right text-xs tabular-nums text-gray-200">{rank + 1}</span>
                  <span className={`relative min-w-0 flex-1 truncate text-white ${isTarget ? "font-bold" : ""}`}>
                    {label ? stripAccents(label) : <span className="sr-only">{stripAccents("Candidat masqué")}</span>}
                  </span>
                  <span className="relative shrink-0 font-semibold tabular-nums text-white">{formatPercent(c.percent)}</span>
                </li>
              );
            })}
          </ol>
        </section>

        {finished ? (
          <div className="flex flex-col items-center gap-3">
            <div className="flex items-center gap-3">
              <CharacterAvatar character={target} size="md" />
              <p className="text-lg text-gray-200">
                {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
                <strong className="text-white">{stripAccents(target.name)}</strong>
              </p>
            </div>
            <p className="max-w-md text-center text-sm text-gray-300">
              {stripAccents(
                `${NUMBER.format(targetResult.votes)} voix en ${election.year}, soit ${formatPercent(targetResult.percent)} des suffrages exprimés.`
              )}
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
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
              const ok = id === state.targetId;
              const result = election.candidates.find((x) => x.characterId === id);
              return (
                <li
                  key={id}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                    ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                  }`}
                >
                  <CharacterAvatar character={c} size="sm" />
                  <span className="min-w-0 flex-1 font-medium text-white">{stripAccents(c.name)}</span>
                  <span className="shrink-0 text-right text-xs text-gray-300">
                    {stripAccents(result ? formatPercent(result.percent) : `Pas candidat en ${election.year}`)}
                  </span>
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
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(target.id)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
