"use client";

import { useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { splashImageSrc } from "@/types/splashes";
import type { SkinLineData, SkinLineSkin } from "@/types/skinlines";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

/**
 * Zoom sur le splash art selon le nombre de mauvaises réponses (moins fort qu'en « Splash art » :
 * le décor et les couleurs suffisent souvent à reconnaître une lignée) ; au-delà, splash entier.
 */
export const LINE_ZOOM_STEPS = [3.2, 2.8, 2.4, 2.1, 1.8, 1.5, 1.25];
/** Indices : nom du champion, puis une autre apparence de la même lignée. */
const CHAMPION_HINT_AFTER = 3;
const OTHER_SKIN_HINT_AFTER = 6;
/** Apparences de la lignée montrées avec la réponse. */
const REVEAL_SKINS = 6;

const STORAGE_KEY = "worlddle-lignee";

interface SkinLineGameState {
  /** Id de l'apparence montrée (<persoId>-<num>). */
  targetId: string;
  /** Point zoomé, en fraction de la largeur / hauteur. */
  focusX: number;
  focusY: number;
  /** Autre apparence de la même lignée (indice), d'un autre champion si possible. */
  hintSkinId?: string;
  /** Lignées proposées (ids), la plus récente en premier. */
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

const between = (min: number, max: number, rand: () => number) => min + rand() * (max - min);

interface SkinLineGuessBoardProps {
  universeId: string;
  data: SkinLineData;
  modes?: GameModes | null;
}

function SplashThumb({ universeId, skin, className = "" }: { universeId: string; skin: SkinLineSkin; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={splashImageSrc(universeId, skin.characterId, skin.num)}
      alt={stripAccents(skin.name)}
      title={stripAccents(skin.name)}
      loading="lazy"
      draggable={false}
      className={`aspect-[1215/717] w-full select-none rounded-lg border border-white/15 object-cover ${className}`}
    />
  );
}

export function SkinLineGuessBoard({ universeId, data, modes }: SkinLineGuessBoardProps) {
  const { characters } = useUniverseData();
  // Fermée par défaut : ne s'ouvre qu'au moment où l'on gagne (pas en revenant sur un défi déjà réussi).
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const lineById = useMemo(() => new Map(data.lines.map((l) => [l.id, l])), [data.lines]);
  const skinById = useMemo(() => new Map(data.skins.map((s) => [s.id, s])), [data.skins]);
  const championName = useMemo(() => new Map(characters.map((c) => [c.id, c.name])), [characters]);
  /** Apparences de chaque lignée. */
  const skinsByLine = useMemo(() => {
    const map = new Map<string, SkinLineSkin[]>();
    for (const s of data.skins) for (const l of s.lines) map.set(l, [...(map.get(l) ?? []), s]);
    return map;
  }, [data.skins]);

  /** Apparences à deviner : au moins une de leurs lignées est « à deviner ». */
  const targetIds = useMemo(
    () => data.skins.filter((s) => s.lines.some((l) => lineById.get(l)?.target)).map((s) => s.id),
    [data.skins, lineById]
  );
  /** Lignées au format attendu par la recherche (id, nom, alias). */
  const options = useMemo<Character[]>(
    () => data.lines.map((l) => ({ id: l.id, name: l.name, aliases: l.aliases })),
    [data.lines]
  );

  const { state, update, newGame, daily } = useDailyGame<SkinLineGameState>({
    kind: "lignee",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: true,
    rankingIds: targetIds,
    candidateIds: targetIds,
    create: (targetId, rand) => {
      const skin = skinById.get(targetId)!;
      const others = skin.lines.flatMap((l) => skinsByLine.get(l) ?? []).filter((s) => s.id !== skin.id);
      const otherChamps = others.filter((s) => s.characterId !== skin.characterId);
      const pool = otherChamps.length > 0 ? otherChamps : others;
      return {
        targetId,
        focusX: between(0.25, 0.75, rand),
        focusY: between(0.2, 0.65, rand),
        hintSkinId: pool.length > 0 ? pool[Math.floor(rand() * pool.length)].id : undefined,
        guessIds: [],
        won: false,
        gaveUp: false,
      };
    },
    isValid: (s) => skinById.has(s.targetId),
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const skin = state ? skinById.get(state.targetId) : undefined;
  const hintSkin = state?.hintSkinId ? skinById.get(state.hintSkinId) : undefined;
  const isRight = (lineId: string) => Boolean(skin?.lines.includes(lineId));
  const wrongCount = state ? state.guessIds.filter((id) => !isRight(id)).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const zoom = finished ? 1 : LINE_ZOOM_STEPS[wrongCount] ?? 1;
  const fullAfter = Math.max(0, LINE_ZOOM_STEPS.length - wrongCount);

  /** Lignée affichée comme réponse : celle trouvée, sinon la première de l'apparence. */
  const answerLine = skin
    ? lineById.get(state?.guessIds.find((id) => skin.lines.includes(id)) ?? skin.lines[0])
    : undefined;
  const answerNames = skin ? skin.lines.map((l) => lineById.get(l)?.name ?? l).join(" / ") : "";
  const revealSkins = useMemo(() => {
    if (!skin || !answerLine) return [];
    const all = (skinsByLine.get(answerLine.id) ?? []).filter((s) => s.id !== skin.id);
    // Un par champion d'abord, pour montrer la variété de la lignée.
    const seen = new Set<string>();
    const firstPerChamp = all.filter((s) => (seen.has(s.characterId) ? false : (seen.add(s.characterId), true)));
    return [...firstPerChamp, ...all.filter((s) => !firstPerChamp.includes(s))].slice(0, REVEAL_SKINS);
  }, [skin, answerLine, skinsByLine]);

  const handleGuess = (guess: Character) => {
    if (!state || finished) return;
    const next: SkinLineGameState = {
      ...state,
      guessIds: [guess.id, ...state.guessIds],
      won: isRight(guess.id),
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !skin) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  }

  const champion = championName.get(skin.characterId) ?? skin.characterId;
  const showChampion = finished || wrongCount >= CHAMPION_HINT_AFTER;
  const showOtherSkin = !finished && hintSkin && wrongCount >= OTHER_SKIN_HINT_AFTER;

  return (
    <div className="flex flex-col items-center gap-5">
      <DailyModeBar daily={daily} />
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents("De quelle lignée de skins vient ce splash art ? Chaque erreur dézoome l'image.")}
      </p>

      <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : fullAfter > 0
              ? stripAccents(`Image entière dans ${fullAfter} essai${fullAfter > 1 ? "s" : ""}`)
              : stripAccents("Image entière")}
        </span>
      </div>

      <div
        className="relative aspect-[1215/717] w-full max-w-xl overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50"
        role="img"
        aria-label={stripAccents(finished ? `${skin.name} (${answerNames})` : "Morceau du splash art à deviner")}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={splashImageSrc(universeId, skin.characterId, skin.num)}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-cover transition-transform duration-700 ease-out"
          style={{ transform: `scale(${zoom})`, transformOrigin: `${state.focusX * 100}% ${state.focusY * 100}%` }}
        />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / LINE_ZOOM_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

      {!finished ? (
        <div className="grid w-full max-w-xl grid-cols-2 items-start gap-2 text-sm">
          <div className="rounded-xl border border-white/10 bg-gray-950/70 px-3 py-2 text-center">
            <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Champion")}</p>
            <p className="font-semibold text-white">
              {showChampion
                ? stripAccents(champion)
                : stripAccents(`Après ${CHAMPION_HINT_AFTER} erreurs (${CHAMPION_HINT_AFTER - wrongCount})`)}
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-gray-950/70 px-3 py-2 text-center">
            <p className="text-xs uppercase tracking-wide text-gray-400">{stripAccents("Autre skin de la lignée")}</p>
            {showOtherSkin ? (
              <SplashThumb universeId={universeId} skin={hintSkin} className="mt-1" />
            ) : (
              <p className="font-semibold text-white">
                {stripAccents(
                  hintSkin
                    ? `Après ${OTHER_SKIN_HINT_AFTER} erreurs (${Math.max(0, OTHER_SKIN_HINT_AFTER - wrongCount)})`
                    : "Aucun"
                )}
              </p>
            )}
          </div>
        </div>
      ) : null}

      {finished ? (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <p className="text-center text-lg text-gray-200">
            {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
            <strong className="text-white">{stripAccents(answerNames)}</strong>
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(`${skin.name} (${champion})`)}</p>
          {revealSkins.length > 0 && answerLine ? (
            <div className="w-full rounded-2xl border border-white/10 bg-gray-950/70 px-3 py-3">
              <p className="mb-2 text-center text-xs uppercase tracking-wide text-gray-400">
                {stripAccents(`${answerLine.name} : ${answerLine.count} apparence${answerLine.count > 1 ? "s" : ""}`)}
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {revealSkins.map((s) => (
                  <figure key={s.id} className="flex flex-col gap-1">
                    <SplashThumb universeId={universeId} skin={s} />
                    <figcaption className="truncate text-center text-[11px] text-gray-300">{stripAccents(s.name)}</figcaption>
                  </figure>
                ))}
              </div>
            </div>
          ) : null}
          <NextGameButton daily={daily} onNewGame={() => newGame(skin.id)} />
        </div>
      ) : (
        <div className="flex w-full max-w-xl flex-col items-center gap-3">
          <CharacterSearch
            universeId={universeId}
            onSubmit={handleGuess}
            guessedIds={state.guessIds}
            options={options}
            noun="lignée"
            placeholder="Quelle lignée de skins ?"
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
        <ul className="flex w-full max-w-md flex-col gap-2" aria-label={stripAccents("Propositions")}>
          {state.guessIds.map((id) => {
            const line = lineById.get(id);
            if (!line) return null;
            const ok = isRight(id);
            const example = skinsByLine.get(id)?.[0];
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                {example ? (
                  <div className="w-16 shrink-0">
                    <SplashThumb universeId={universeId} skin={example} />
                  </div>
                ) : null}
                <span className="font-medium text-white">{stripAccents(line.name)}</span>
                <span className="ml-auto text-xs text-gray-400">
                  {stripAccents(`${line.count} skin${line.count > 1 ? "s" : ""}`)}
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
          <SplashThumb universeId={universeId} skin={skin} />
          <p className="text-center">
            {stripAccents(
              `Tu as trouvé ${answerLine?.name ?? answerNames} en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} !`
            )}
          </p>
          <p className="text-center text-sm text-gray-300">{stripAccents(`${skin.name} (${champion})`)}</p>
          <NextGameButton daily={daily} onNewGame={() => newGame(skin.id)} className="w-full" />
          <DailyRankingCard daily={daily} />
          <GameModeSuggestions modes={modes} />
        </div>
      </Modal>
    </div>
  );
}
