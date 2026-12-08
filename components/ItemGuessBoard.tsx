"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFlag, FaRedo } from "react-icons/fa";
import type { Character } from "@/types/game";
import type { GameModes } from "@/types/game-modes";
import { itemImageSrc, type GameItem } from "@/types/items";
import { stripAccents } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { CharacterSearch } from "@/components/CharacterSearch";
import { GameModeSuggestions } from "@/components/GameModeSwitch";

/**
 * Flou (px, sur l'icône affichée) selon le nombre de mauvaises réponses ;
 * au-delà de la liste, icône nette.
 */
export const ITEM_BLUR_STEPS = [26, 21, 17, 14, 11, 8.5, 6.5, 5, 3.5, 2.5, 1.5];

/** Variantes du mode : « Objets » (LoL) et « Armes » (Elden Ring, Clair Obscur). */
export type ItemModeVariant = "objet" | "arme";

const VARIANTS: Record<
  ItemModeVariant,
  { storageKey: string; dir: string; question: string; noun: string; placeholder: string; blurLabel: string }
> = {
  objet: {
    storageKey: "worlddle-objet",
    dir: "items",
    question: "Quel est cet objet ? Chaque erreur rend l'icône plus nette.",
    noun: "objet",
    placeholder: "Quel objet cherches-tu ?",
    blurLabel: "Icône floutée de l'objet à deviner",
  },
  arme: {
    storageKey: "worlddle-arme",
    dir: "weapons",
    question: "Quelle est cette arme ? Chaque erreur rend l'icône plus nette.",
    noun: "arme",
    placeholder: "Quelle arme cherches-tu ?",
    blurLabel: "Icône floutée de l'arme à deviner",
  },
};

interface ItemGameState {
  targetId: string;
  guessIds: string[];
  won: boolean;
  gaveUp: boolean;
}

function loadState(STORAGE_KEY: string, universeId: string): ItemGameState | null {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ItemGameState>;
    return all[universeId] ?? null;
  } catch {
    return null;
  }
}

function saveState(STORAGE_KEY: string, universeId: string, state: ItemGameState) {
  try {
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}") as Record<string, ItemGameState>;
    all[universeId] = state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // stockage indisponible : partie non sauvegardée
  }
}

function ItemIcon({
  universeId,
  item,
  dir,
  className = "h-10 w-10",
}: {
  universeId: string;
  item: GameItem;
  dir: string;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={itemImageSrc(universeId, item.id, dir)}
      alt=""
      draggable={false}
      className={`${className} shrink-0 rounded-md border border-white/15 ${dir === "weapons" ? "bg-black/30 object-contain" : "object-cover"}`}
    />
  );
}

interface ItemGuessBoardProps {
  universeId: string;
  items: GameItem[];
  modes?: GameModes | null;
  variant?: ItemModeVariant;
}

export function ItemGuessBoard({ universeId, items, modes, variant = "objet" }: ItemGuessBoardProps) {
  const v = VARIANTS[variant];
  const STORAGE_KEY = v.storageKey;
  const [state, setState] = useState<ItemGameState | null>(null);
  const [victoryDismissed, setVictoryDismissed] = useState(false);

  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  /** Les objets au format attendu par la recherche (id, nom, alias). */
  const options = useMemo<Character[]>(
    () => items.map((i) => ({ id: i.id, name: i.name, aliases: i.aliases })),
    [items]
  );

  const newGame = useCallback(
    (previousId?: string) => {
      if (items.length === 0) return;
      const pool = items.length > 1 ? items.filter((i) => i.id !== previousId) : items;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const next: ItemGameState = { targetId: target.id, guessIds: [], won: false, gaveUp: false };
      setState(next);
      setVictoryDismissed(false);
      saveState(STORAGE_KEY, universeId, next);
    },
    [items, universeId, STORAGE_KEY]
  );

  useEffect(() => {
    if (state) return;
    const saved = loadState(STORAGE_KEY, universeId);
    if (saved && byId.has(saved.targetId)) setState(saved);
    else newGame();
  }, [state, universeId, byId, newGame, STORAGE_KEY]);

  const target = state ? byId.get(state.targetId) : undefined;
  const wrongCount = state ? state.guessIds.filter((id) => id !== state.targetId).length : 0;
  const finished = Boolean(state?.won || state?.gaveUp);
  const blur = finished ? 0 : ITEM_BLUR_STEPS[wrongCount] ?? 0;
  const clearAfter = Math.max(0, ITEM_BLUR_STEPS.length - wrongCount);

  const handleGuess = (guess: Character) => {
    if (!state || finished) return;
    const next: ItemGameState = {
      ...state,
      guessIds: [guess.id, ...state.guessIds],
      won: guess.id === state.targetId,
    };
    setState(next);
    saveState(STORAGE_KEY, universeId, next);
  };

  const handleGiveUp = () => {
    if (!state || finished) return;
    const next = { ...state, gaveUp: true };
    setState(next);
    saveState(STORAGE_KEY, universeId, next);
  };

  if (!state || !target) {
    return <p className="py-16 text-center text-gray-400">{stripAccents("Chargement…")}</p>;
  }

  return (
    <div className="flex flex-col items-center gap-5">
      <p className="max-w-md text-center text-sm text-gray-300">
        {stripAccents(v.question)}
      </p>

      <div className="flex w-full max-w-md items-center justify-between gap-2 text-sm text-gray-300">
        <span>
          {stripAccents("Essais :")} <strong className="text-white">{state.guessIds.length}</strong>
        </span>
        <span className="text-right">
          {finished
            ? stripAccents(state.won ? "Trouvé !" : "Réponse révélée")
            : clearAfter > 0
              ? stripAccents(`Icône nette dans ${clearAfter} essai${clearAfter > 1 ? "s" : ""}`)
              : stripAccents("Icône nette")}
        </span>
      </div>

      <div
        className="relative aspect-square w-full max-w-[16rem] overflow-hidden rounded-2xl border-2 border-white/15 bg-gray-900 shadow-2xl shadow-black/50 sm:max-w-[20rem]"
        role="img"
        aria-label={stripAccents(finished ? target.name : v.blurLabel)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={itemImageSrc(universeId, target.id, v.dir)}
          alt=""
          draggable={false}
          className={`pointer-events-none h-full w-full select-none ${variant === "arme" ? "object-contain p-3" : "object-cover"} transition-[filter,transform] duration-700 ease-out`}
          style={{ filter: `blur(${blur}px)`, transform: blur > 0 ? "scale(1.15)" : undefined }}
        />
        {!finished ? (
          <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40" aria-hidden>
            <div
              className="h-full bg-[var(--acc-link,#a99bff)] transition-all duration-700"
              style={{ width: `${Math.min(100, (wrongCount / ITEM_BLUR_STEPS.length) * 100)}%` }}
            />
          </div>
        ) : null}
      </div>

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
            options={options}
            noun={v.noun}
            placeholder={v.placeholder}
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
            const item = byId.get(id);
            if (!item) return null;
            const ok = id === state.targetId;
            return (
              <li
                key={id}
                className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${
                  ok ? "border-emerald-400 bg-emerald-900/50" : "border-red-400/60 bg-red-950/50"
                }`}
              >
                <ItemIcon universeId={universeId} item={item} dir={v.dir} />
                <span className="font-medium text-white">{stripAccents(item.name)}</span>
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
            <ItemIcon universeId={universeId} item={target} dir={v.dir} className="h-20 w-20" />
          </div>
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
