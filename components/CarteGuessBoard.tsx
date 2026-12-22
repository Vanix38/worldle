"use client";

import { useEffect, useMemo, useState } from "react";
import { FaArrowRight, FaCheck, FaTrophy, FaUserTag } from "react-icons/fa";
import worldData from "@/data/carte/monde.json";
import type { CarteModeData, LonLat } from "@/types/carte";
import type { GameModes } from "@/types/game-modes";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { useDailyGame } from "@/hooks/useDailyGame";
import { stripAccents } from "@/lib/utils";
import { shuffle } from "@/lib/frise";
import { CARTE_MAX_POINTS, carteAttempts, countryAt, decodeWorld, judgePick } from "@/lib/carte";
import { DAILY_SLOTS, DAILY_SLOT_COUNT, dailyRanking, getParisDateKey } from "@/lib/daily";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { WorldMap } from "@/components/WorldMap";

const STORAGE_KEY = "worlddle-carte";
const WORLD = decodeWorld(worldData);

interface CarteGameState {
  /** Premier portrait (celui du créneau du défi du jour). */
  targetId: string;
  /** Portraits de la partie, dans l'ordre. */
  ids: string[];
  /** Endroit validé pour chaque portrait déjà joué. */
  picks: LonLat[];
  /** Portraits dont le nom a été demandé (points divisés par 2). */
  named: string[];
  /** Portrait affiché. */
  round: number;
}

interface CarteGuessBoardProps {
  universeId: string;
  carte: CarteModeData;
  modes?: GameModes | null;
}

const formatKm = (km: number) => `${km.toLocaleString("fr-FR")} km`;
const formatPoints = (n: number) => `${n.toLocaleString("fr-FR")} point${n > 1 ? "s" : ""}`;

/**
 * Mode « Sur la carte » : un portrait, on place l'épingle sur son pays. 1000 points dans le bon
 * pays, sinon de moins en moins avec la distance. Une seule réponse par portrait.
 */
export function CarteGuessBoard({ universeId, carte, modes }: CarteGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  // Fermée par défaut : ne s'ouvre qu'en demandant son score (pas en revenant sur un défi déjà fini).
  const [victoryDismissed, setVictoryDismissed] = useState(true);
  const [pin, setPin] = useState<LonLat | null>(null);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(
    () => playableCharacters.filter((c) => carte.targets[c.id]).map((c) => c.id),
    [playableCharacters, carte]
  );
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => carte.targets[c.id]).map((c) => c.id),
    [dailyPoolCharacters, carte]
  );

  const judge = (s: CarteGameState, i: number) =>
    judgePick(WORLD, carte.targets[s.ids[i]].codes, s.picks[i], s.named.includes(s.ids[i]));
  const totalOf = (s: CarteGameState) => s.picks.reduce((sum, _, i) => sum + judge(s, i).points, 0);
  const isDone = (s: CarteGameState) => s.picks.length >= s.ids.length;

  const { state, update, newGame, daily } = useDailyGame<CarteGameState>({
    kind: "carte",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand, mode) => {
      const pool = (mode === "daily" ? dailyCandidateIds : candidateIds).filter((id) => id !== targetId);
      let ordered = shuffle(pool, rand);
      if (mode === "daily") {
        // Évite les personnes à deviner aujourd'hui dans les autres modes.
        const ranking = dailyRanking(rankingIds, getParisDateKey(), universeId);
        const avoid = new Set(
          ranking.slice(0, DAILY_SLOT_COUNT * 3).filter((_, i) => i % DAILY_SLOT_COUNT !== DAILY_SLOTS.carte)
        );
        ordered = [...ordered.filter((id) => !avoid.has(id)), ...ordered.filter((id) => avoid.has(id))];
      }
      // Un pays différent à chaque portrait.
      const ids = [targetId];
      const used = new Set(carte.targets[targetId].codes);
      for (const id of ordered) {
        if (ids.length >= carte.rounds) break;
        const { codes } = carte.targets[id];
        if (codes.some((c) => used.has(c))) continue;
        ids.push(id);
        codes.forEach((c) => used.add(c));
      }
      return { targetId, ids, picks: [], named: [], round: 0 };
    },
    isValid: (s) =>
      Array.isArray(s.ids) &&
      s.ids.length > 0 &&
      s.ids.every((id) => Boolean(carte.targets[id]) && byId.has(id)) &&
      Array.isArray(s.picks) &&
      Array.isArray(s.named),
    isFinished: isDone,
    isWon: isDone,
    getAttempts: (s) => (isDone(s) ? carteAttempts(totalOf(s), s.ids.length) : s.picks.length),
  });

  const round = state ? Math.min(state.round, state.ids.length - 1) : 0;
  const currentId = state?.ids[round];
  const current = currentId ? byId.get(currentId) : undefined;
  const target = currentId ? carte.targets[currentId] : undefined;
  const imageSrc = useCharacterImage(universeId, currentId);
  const answered = state ? state.picks.length > round : false;

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);
  useEffect(() => setPin(null), [currentId, daily?.mode]);

  const pick = state?.picks[round];
  const named = Boolean(state && currentId && state.named.includes(currentId));
  const result = useMemo(
    () => (pick && target ? judgePick(WORLD, target.codes, pick, named) : null),
    [pick, target, named]
  );
  const answer = useMemo(
    () => (result && target ? { codes: target.codes, nearest: result.nearest, hit: result.km === 0 } : null),
    [result, target]
  );
  const shownPin = pick ?? pin;
  const pinCountryId = useMemo(() => (shownPin ? countryAt(WORLD, shownPin)?.id : undefined), [shownPin]);

  if (!state || !current || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidateIds.length === 0 ? "Aucune personnalité disponible." : "Chargement…")}
      </p>
    );
  }

  const finished = isDone(state);
  const total = totalOf(state);
  const max = state.ids.length * CARTE_MAX_POINTS;
  const isLast = round >= state.ids.length - 1;

  const handleValidate = () => {
    if (!pin || answered) return;
    update({ ...state, picks: [...state.picks, pin] });
  };

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-3">
        <DailyModeBar daily={daily} />

        <div className="flex w-full items-center gap-3 rounded-2xl border-2 border-white/15 bg-gray-950/85 p-2.5 shadow-2xl shadow-black/50 sm:gap-5 sm:p-4">
          <div className="h-28 w-24 shrink-0 overflow-hidden rounded-xl border-2 border-[var(--acc)] bg-gray-800 sm:h-44 sm:w-36">
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={stripAccents(answered || named ? current.name : "Portrait de la personne à situer")}
                className="h-full w-full object-cover object-top"
                draggable={false}
              />
            ) : null}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap justify-between gap-x-3 text-sm text-gray-300">
              <span>
                {stripAccents("Portrait")}{" "}
                <strong className="text-white">
                  {round + 1}/{state.ids.length}
                </strong>
              </span>
              <span>
                {stripAccents("Total :")}{" "}
                <strong className="tabular-nums text-white">{total.toLocaleString("fr-FR")}</strong>
              </span>
            </p>
            <div aria-live="polite">
              {result ? (
                <>
                  <p className="mt-1 text-lg font-bold leading-snug text-white sm:text-2xl">
                    {stripAccents(`${current.name} · ${target.place}`)}
                  </p>
                  <p
                    className={`mt-0.5 text-lg font-bold sm:text-xl ${
                      result.km === 0 ? "text-emerald-300" : result.points >= 500 ? "text-amber-200" : "text-red-300"
                    }`}
                  >
                    + {formatPoints(result.points)}
                  </p>
                  <p className="mt-0.5 text-sm text-gray-300">
                    {stripAccents(
                      result.km === 0
                        ? `En plein dans le mille !${named ? " (points divisés par 2 : nom affiché)" : ""}`
                        : `Ton épingle : ${result.clicked?.name ?? "en mer"}, à ${formatKm(result.km)}.${named ? " Points divisés par 2." : ""}`
                    )}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 text-lg font-bold leading-snug text-white sm:text-2xl">
                    {stripAccents(named ? current.name : carte.prompt)}
                  </p>
                  {named ? (
                    <p className="mt-1 text-sm text-gray-300">{stripAccents("Points divisés par 2 sur ce portrait.")}</p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => update({ ...state, named: [...state.named, state.ids[round]] })}
                      className="mt-1 inline-flex min-h-[2.75rem] items-center gap-2 text-left text-sm font-semibold text-[var(--acc-link)] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      <FaUserTag className="h-4 w-4 shrink-0" aria-hidden />
                      {stripAccents("Voir son nom (points ÷ 2)")}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <WorldMap world={WORLD} pin={shownPin} pinCountryId={pinCountryId} answer={answer} onPick={setPin} />

        {!answered ? (
          <div className="flex w-full flex-col items-center gap-2 text-center">
            <Button type="button" size="lg" className="w-full sm:w-auto" onClick={handleValidate} disabled={!pin}>
              <span className="inline-flex items-center gap-2">
                <FaCheck className="h-3.5 w-3.5" aria-hidden />
                {stripAccents(pin ? "Valider" : "Place l'épingle sur la carte")}
              </span>
            </Button>
            <p className="text-sm text-gray-300">
              {stripAccents("Zoome pour les petits pays. Plus l'épingle est proche, plus tu marques de points.")}
            </p>
          </div>
        ) : !isLast ? (
          <Button
            type="button"
            size="lg"
            className="w-full sm:w-auto"
            onClick={() => update({ ...state, round: round + 1 })}
          >
            <span className="inline-flex items-center gap-2">
              {stripAccents("Portrait suivant")}
              <FaArrowRight className="h-3.5 w-3.5" aria-hidden />
            </span>
          </Button>
        ) : (
          <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="secondary" onClick={() => setVictoryDismissed(false)}>
              <span className="inline-flex items-center gap-2">
                <FaTrophy className="h-3.5 w-3.5" aria-hidden />
                {stripAccents("Voir mon score")}
              </span>
            </Button>
            <NextGameButton daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        )}

        <Modal
          isOpen={finished && !victoryDismissed}
          onClose={() => setVictoryDismissed(true)}
          title={stripAccents(total >= max * 0.8 ? "Bravo !" : "Partie terminée")}
          closeLabel={stripAccents("Fermer la boîte de dialogue")}
          contentClassName="text-gray-100"
        >
          <div className="space-y-4">
            <p className="text-center text-2xl font-bold tabular-nums">
              {total.toLocaleString("fr-FR")}
              <span className="text-base font-normal text-gray-300"> / {stripAccents(formatPoints(max))}</span>
            </p>
            <ul className="space-y-2">
              {state.ids.map((id, i) => {
                const c = byId.get(id);
                if (!c || !state.picks[i]) return null;
                const r = judge(state, i);
                return (
                  <li key={id} className="flex items-center gap-3">
                    <CharacterAvatar character={c} size="md" />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate font-semibold">{stripAccents(c.name)}</span>
                      <span className="block text-sm text-gray-300">
                        {stripAccents(`${carte.targets[id].place} · ${r.km === 0 ? "bon pays" : `à ${formatKm(r.km)}`}`)}
                      </span>
                    </span>
                    <strong className={`tabular-nums ${r.km === 0 ? "text-emerald-300" : "text-gray-100"}`}>
                      {r.points.toLocaleString("fr-FR")}
                    </strong>
                  </li>
                );
              })}
            </ul>
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} daily={daily} onNewGame={() => newGame(state.targetId)} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
