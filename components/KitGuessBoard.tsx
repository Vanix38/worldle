"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { FaFlag } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import type { KitAbility } from "@/types/kits";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { DailyPoolScope, useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { useCharacterImage } from "@/hooks/useCharacterImage";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { CharacterAvatar } from "@/components/CharacterAvatar";
import { GameModeSuggestions } from "@/components/GameModeSwitch";
import { DailyModeBar, DailyRankingCard, NextGameButton } from "@/components/DailyModeBar";
import { useDailyGame } from "@/hooks/useDailyGame";

const STORAGE_KEY = "worlddle-kit";
const MASK = "{{X}}";

/** Libellés AZERTY des touches (les données restent en QWER, comme le mode Compétence). */
const KEY_LABEL: Record<string, string> = { P: "Passif", Q: "A", W: "Z", E: "E", R: "R" };

interface KitGameState {
  targetId: string;
  /** Touches des compétences dans l'ordre où elles sont révélées (la 1re est celle de départ). */
  order: string[];
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

interface KitGuessBoardProps {
  universeId: string;
  kits: Record<string, KitAbility[]>;
  modes?: GameModes | null;
}

type Clue = { label: string; text?: string; value?: string };

const plainLength = (t: string) => t.split(MASK).join("").length;
const maskCount = (t: string) => t.split(MASK).length - 1;

/** Ordre des compétences : celle de départ assez longue et peu caviardée, puis deux autres au hasard. */
function pickOrder(kit: KitAbility[], rand: () => number): string[] {
  const shuffled = [...kit].map((a) => ({ a, r: rand() })).sort((x, y) => x.r - y.r).map((x) => x.a);
  const good = shuffled.filter((a) => plainLength(a.text) >= 60 && maskCount(a.text) <= 4);
  const first = good[0] ?? shuffled[0];
  return [first.key, ...shuffled.filter((a) => a !== first).map((a) => a.key)];
}

/** Texte avec les noms masqués rendus comme des bandes noires. */
function Redacted({ text }: { text: string }) {
  const parts = text.split(MASK);
  return (
    <>
      {parts.map((p, i) => (
        <Fragment key={i}>
          {stripAccents(p)}
          {i < parts.length - 1 ? (
            <span
              className="mx-0.5 inline-block h-[1em] w-14 translate-y-[0.15em] rounded-sm bg-black ring-1 ring-white/20"
              role="img"
              aria-label={stripAccents("masqué")}
            />
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

/**
 * Mode « Kit caviardé » : deviner le champion à partir de la description d'une de ses compétences,
 * noms masqués. Un indice de plus à chaque erreur : touche, autres compétences, nom, classe.
 */
export function KitGuessBoard({ universeId, kits, modes }: KitGuessBoardProps) {
  const { characters } = useUniverseData();
  const { playableCharacters, dailyPoolCharacters, hydrated } = useSpoilerProgress();
  const [victoryDismissed, setVictoryDismissed] = useState(true);

  const candidates = useMemo(() => playableCharacters.filter((c) => kits[c.id]?.length), [playableCharacters, kits]);
  const dailyCandidateIds = useMemo(
    () => dailyPoolCharacters.filter((c) => kits[c.id]?.length).map((c) => c.id),
    [dailyPoolCharacters, kits]
  );
  const rankingIds = useMemo(() => characters.map((c) => c.id), [characters]);
  const candidateIds = useMemo(() => candidates.map((c) => c.id), [candidates]);

  const { state, update, newGame, daily } = useDailyGame<KitGameState>({
    kind: "kit",
    themeId: universeId,
    storageKey: STORAGE_KEY,
    ready: hydrated,
    rankingIds,
    candidateIds,
    dailyCandidateIds,
    create: (targetId, rand) => ({
      targetId,
      order: pickOrder(kits[targetId] ?? [], rand),
      guessIds: [],
      won: false,
      gaveUp: false,
    }),
    isValid: (s) => Boolean(kits[s.targetId]?.length) && s.order?.length > 0,
    isFinished: (s) => s.won || s.gaveUp,
    isWon: (s) => s.won,
    getAttempts: (s) => s.guessIds.length,
  });

  useEffect(() => setVictoryDismissed(true), [daily?.mode]);

  const byId = useMemo(() => new Map(characters.map((c) => [c.id, c])), [characters]);
  const target = state ? byId.get(state.targetId) : undefined;
  const targetImage = useCharacterImage(universeId, target?.id);

  const clues: Clue[] = useMemo(() => {
    if (!state || !target) return [];
    const kit = kits[state.targetId] ?? [];
    const byKey = new Map(kit.map((a) => [a.key, a]));
    const [a, b, c] = state.order.map((k) => byKey.get(k)).filter((x): x is KitAbility => Boolean(x));
    if (!a) return [];
    const list: Clue[] = [{ label: "Compétence", text: a.text }];
    list.push({ label: "Touche", value: a.key === "R" ? "R (ultime)" : (KEY_LABEL[a.key] ?? a.key) });
    if (b) list.push({ label: `Autre compétence : ${KEY_LABEL[b.key] ?? b.key}`, text: b.text });
    if (c) list.push({ label: `Autre compétence : ${KEY_LABEL[c.key] ?? c.key}`, text: c.text });
    list.push({ label: "Nom", value: a.name });
    const cls = Array.isArray(target.class) ? target.class.join(", ") : typeof target.class === "string" ? target.class : "";
    if (cls) list.push({ label: "Classe", value: cls });
    return list;
  }, [state, target, kits]);

  const finished = Boolean(state?.won || state?.gaveUp);
  const wrongGuesses = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const used = Math.min(clues.length, 1 + wrongGuesses);
  const revealed = finished ? clues.length : used;

  const handleGuess = (character: Character) => {
    if (!state || finished) return;
    const next: KitGameState = {
      ...state,
      guessIds: [character.id, ...state.guessIds],
      won: character.id === state.targetId,
    };
    update(next);
    if (next.won) setVictoryDismissed(false);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    update({ ...state, gaveUp: true });
  };

  if (!state || !target) {
    return (
      <p className="py-16 text-center text-gray-400">
        {stripAccents(hydrated && candidates.length === 0 ? "Aucun personnage disponible à ta progression." : "Chargement…")}
      </p>
    );
  }

  const firstKey = state.order[0];

  return (
    <DailyPoolScope active={daily?.mode === "daily"}>
      <div className="flex flex-col items-center gap-5">
        <DailyModeBar daily={daily} />
        <p className="max-w-md text-center text-sm text-gray-300">
          {stripAccents("À quel champion appartient cette compétence ? Les noms sont caviardés.")}
        </p>

        <div className="flex w-full max-w-xl items-center justify-between gap-2 text-sm text-gray-300">
          <span>
            {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
          </span>
          <span className="text-right">
            {finished
              ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
              : revealed < clues.length
                ? stripAccents("Un indice de plus à chaque erreur")
                : stripAccents("Tous les indices sont révélés")}
          </span>
        </div>

        <ol
          className="flex w-full max-w-xl flex-col gap-2 rounded-2xl border-2 border-white/15 bg-gray-950/85 px-4 py-5 shadow-2xl shadow-black/50 sm:px-6"
          aria-label={stripAccents("Indices")}
        >
          {clues.map((c, i) => {
            const visible = i < revealed;
            const left = i - wrongGuesses;
            const isText = c.text !== undefined;
            return (
              <li
                key={i}
                className={`flex flex-col gap-1 rounded-xl border px-3 py-2 transition ${
                  visible ? "border-white/20 bg-white/5" : "border-dashed border-white/15"
                }`}
              >
                <span className="text-xs uppercase tracking-wide text-gray-400">{stripAccents(c.label)}</span>
                {visible ? (
                  isText ? (
                    <p className={`leading-relaxed text-white ${i === 0 ? "sm:text-lg" : "text-sm sm:text-base"}`}>
                      <Redacted text={c.text!} />
                    </p>
                  ) : (
                    <span className="font-semibold text-white sm:text-lg">{stripAccents(c.value ?? "")}</span>
                  )
                ) : (
                  <span className="text-sm text-gray-500">
                    {stripAccents(`Dans ${left} erreur${left > 1 ? "s" : ""}`)}
                  </span>
                )}
              </li>
            );
          })}
        </ol>

        {finished ? (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <div className="flex items-end gap-3">
              <div
                className="relative aspect-square w-32 overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-xl shadow-black/50 sm:w-40"
                role="img"
                aria-label={stripAccents(target.name)}
              >
                {targetImage ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={targetImage} alt="" draggable={false} className="pointer-events-none h-full w-full select-none object-cover object-top" />
                ) : null}
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/universes/${universeId}/abilities/${target.id}-${firstKey}.webp`}
                alt=""
                className="h-14 w-14 rounded-lg border border-white/20"
                onError={(e) => (e.currentTarget.style.display = "none")}
              />
            </div>
            <p className="text-center text-lg text-gray-200">
              {stripAccents(state.won ? "Bravo, c'était" : "C'était")}{" "}
              <strong className="text-white">{stripAccents(target.name)}</strong>
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} />
          </div>
        ) : (
          <div className="flex w-full max-w-xl flex-col items-center gap-3">
            <CharacterSearch universeId={universeId} onSubmit={handleGuess} guessedIds={state.guessIds} size="lg" className="w-full" />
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
                `${target.name} trouvé en ${state.guessIds.length} essai${state.guessIds.length > 1 ? "s" : ""} et ${used} indice${used > 1 ? "s" : ""} !`
              )}
            </p>
            <NextGameButton daily={daily} onNewGame={() => newGame(target.id)} className="w-full" />
            <DailyRankingCard daily={daily} />
            <GameModeSuggestions modes={modes} />
          </div>
        </Modal>
      </div>
    </DailyPoolScope>
  );
}
