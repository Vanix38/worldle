"use client";

import { useCharacterImage } from "@/hooks/useCharacterImage";
import { useState, useEffect, useRef, type ReactNode } from "react";
import type { Character } from "@/types/game";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { HintIcon } from "@/lib/hint-icons";
import {
  DEFAULT_HINT_INTERVAL,
  formatHintValue,
  getHintUnlockAfter,
} from "@/lib/schemas";
import { stripAccents } from "@/lib/utils";

const SILHOUETTE_KEY = "__silhouette";

function hintStatusLabel(unlocked: boolean, remaining: number): string {
  if (unlocked) return stripAccents("Disponible");
  return stripAccents(`${remaining} essai${remaining > 1 ? "s" : ""}`);
}

interface HintCardProps {
  icon: string;
  label: string;
  unlocked: boolean;
  remaining: number;
  flipped: boolean;
  onFlip: () => void;
  /** Dos de la carte (valeur de l'indice). */
  back: ReactNode;
}

/**
 * Carte d'indice : icône / nom / essais restants.
 * Verrouillée = même carte, simplement grisée. Au clic, la carte se retourne pour montrer l'indice.
 */
function HintCard({ icon, label, unlocked, remaining, flipped, onFlip, back }: HintCardProps) {
  // Animation de déblocage seulement quand l'indice se débloque pendant la partie (pas au chargement).
  const wasUnlocked = useRef(unlocked);
  const [justUnlocked, setJustUnlocked] = useState(false);
  useEffect(() => {
    if (unlocked && !wasUnlocked.current) {
      setJustUnlocked(true);
      const t = window.setTimeout(() => setJustUnlocked(false), 900);
      wasUnlocked.current = unlocked;
      return () => window.clearTimeout(t);
    }
    wasUnlocked.current = unlocked;
  }, [unlocked]);

  const state = !unlocked ? "locked" : flipped ? "open" : "available";
  const isFlipped = unlocked && flipped;

  return (
    <button
      type="button"
      disabled={!unlocked}
      onClick={() => unlocked && onFlip()}
      aria-pressed={unlocked ? isFlipped : undefined}
      aria-label={stripAccents(
        `Indice : ${label}, ${!unlocked ? `disponible dans ${remaining} essai${remaining > 1 ? "s" : ""}` : isFlipped ? "affiché" : "masqué"}`
      )}
      data-state={state}
      className={`wd-hint-card h-full w-full ${unlocked ? "cursor-pointer" : "cursor-not-allowed"}`}
    >
      <span className="wd-hint-inner" data-flipped={isFlipped ? "true" : "false"}>
        <span
          className="wd-hint wd-hint-face flex flex-col items-center justify-center gap-1 px-3 py-3 text-center text-sm font-semibold"
          data-state={unlocked ? "available" : "locked"}
          data-just-unlocked={justUnlocked ? "true" : undefined}
          aria-hidden={isFlipped}
        >
          <HintIcon name={icon} className="wd-hint-icon h-6 w-6 shrink-0" />
          <span className="leading-tight">{stripAccents(label)}</span>
          <span className="text-[11px] font-medium leading-tight opacity-85 sm:text-xs">
            {hintStatusLabel(unlocked, remaining)}
          </span>
        </span>
        <span
          className="wd-hint wd-hint-face wd-hint-back flex flex-col items-center justify-center px-3 py-3 text-center"
          data-state="open"
          aria-hidden={!isFlipped}
          role="status"
          aria-live="polite"
        >
          {isFlipped ? back : null}
        </span>
      </span>
    </button>
  );
}

interface GameHintsBarProps {
  target: Character;
  guessCount: number;
}

export function GameHintsBar({ target, guessCount }: GameHintsBarProps) {
  const { hintTiers, hintInterval, silhouetteHint, universeId } = useUniverseData();
  const [flipped, setFlipped] = useState<Record<string, boolean>>({});
  const interval = hintInterval > 0 ? hintInterval : DEFAULT_HINT_INTERVAL;
  const imageSrc = useCharacterImage(universeId, target.id, silhouetteHint);
  // Indice visuel ultime : un palier après le dernier indice texte.
  const silhouetteUnlockAfter =
    Math.max(0, ...hintTiers.map((tier, i) => getHintUnlockAfter(tier, i, interval))) + interval;

  useEffect(() => {
    if (guessCount === 0) setFlipped({});
  }, [guessCount]);

  if (hintTiers.length === 0 && !imageSrc) return null;

  const toggle = (key: string) => setFlipped((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div role="region" aria-label={stripAccents("Indices")} className="flex h-full flex-col">
      <p className="mb-3 font-display text-sm font-bold uppercase tracking-[0.08em] text-gray-100">
        {stripAccents("Indices")}{" "}
        <span className="font-sans text-xs font-medium normal-case tracking-normal text-gray-400">
          {stripAccents(`(un palier tous les ${interval} tentatives)`)}
        </span>
      </p>
      <ul className="grid flex-1 auto-rows-fr grid-cols-2 gap-2 sm:grid-flow-col sm:auto-cols-fr sm:grid-cols-none">
        {hintTiers.map((tier, index) => {
          const unlockAfter = getHintUnlockAfter(tier, index, interval);
          return (
            <li key={tier.fieldKey} className="min-w-0">
              <HintCard
                icon={tier.icon}
                label={tier.prompt}
                unlocked={guessCount >= unlockAfter}
                remaining={unlockAfter - guessCount}
                flipped={Boolean(flipped[tier.fieldKey])}
                onFlip={() => toggle(tier.fieldKey)}
                back={
                  <>
                    <span className="text-[11px] font-medium uppercase tracking-wide opacity-80">
                      {stripAccents(tier.prompt)}
                    </span>
                    <span className="font-display text-base font-bold leading-tight text-gray-50">
                      {stripAccents(formatHintValue(target[tier.fieldKey]))}
                    </span>
                  </>
                }
              />
            </li>
          );
        })}
        {imageSrc && (
          <li className="min-w-0">
            <HintCard
              icon="FaUserSecret"
              label="Silhouette floutée"
              unlocked={guessCount >= silhouetteUnlockAfter}
              remaining={silhouetteUnlockAfter - guessCount}
              flipped={Boolean(flipped[SILHOUETTE_KEY])}
              onFlip={() => toggle(SILHOUETTE_KEY)}
              back={
                <span
                  className="block h-20 w-20 overflow-hidden rounded-lg"
                  role="img"
                  aria-label={stripAccents("Image floutée du personnage")}
                >
                  <img
                    src={imageSrc}
                    alt=""
                    draggable={false}
                    className="pointer-events-none h-full w-full select-none object-cover object-top"
                    style={{ filter: "blur(5px)", transform: "scale(1.15)" }}
                  />
                </span>
              }
            />
          </li>
        )}
      </ul>
    </div>
  );
}
