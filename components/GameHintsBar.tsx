"use client";

import { useState, useEffect } from "react";
import type { Character } from "@/types/game";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { FaLock } from "react-icons/fa";
import { HintIcon } from "@/lib/hint-icons";
import {
  DEFAULT_HINT_INTERVAL,
  formatHintValue,
  getHintUnlockAfter,
} from "@/lib/schemas";
import { stripAccents } from "@/lib/utils";
import { CHARACTER_IMAGE_EXTENSIONS, characterImageSrc } from "@/lib/character-image";

/** Charge la première image existante du perso (webp, png, jpg…) ; null s'il n'en a pas. */
function useCharacterImage(universeId: string, characterId: string, enabled: boolean): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!enabled) return;
    let cancelled = false;
    const tryExt = (i: number) => {
      if (cancelled || i >= CHARACTER_IMAGE_EXTENSIONS.length) return;
      const url = characterImageSrc(universeId, characterId, i);
      const img = new Image();
      img.onload = () => !cancelled && setSrc(url);
      img.onerror = () => tryExt(i + 1);
      img.src = url;
    };
    tryExt(0);
    return () => {
      cancelled = true;
    };
  }, [universeId, characterId, enabled]);
  return src;
}

const SILHOUETTE_KEY = "__silhouette";

function hintStatusLabel(unlocked: boolean, open: boolean, remaining: number): string {
  if (unlocked) return stripAccents(open ? "Ouvert" : "Disponible");
  return stripAccents(`dans ${remaining} essai${remaining > 1 ? "s" : ""}`);
}

interface GameHintsBarProps {
  target: Character;
  guessCount: number;
}

export function GameHintsBar({ target, guessCount }: GameHintsBarProps) {
  const { hintTiers, hintInterval, silhouetteHint, universeId } = useUniverseData();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const interval = hintInterval > 0 ? hintInterval : DEFAULT_HINT_INTERVAL;
  const imageSrc = useCharacterImage(universeId, target.id, silhouetteHint);
  // Indice visuel ultime : un palier après le dernier indice texte.
  const silhouetteUnlockAfter =
    Math.max(0, ...hintTiers.map((tier, i) => getHintUnlockAfter(tier, i, interval))) + interval;
  const silhouetteUnlocked = guessCount >= silhouetteUnlockAfter;
  const silhouetteOpen = Boolean(expanded[SILHOUETTE_KEY]);

  useEffect(() => {
    if (guessCount === 0) setExpanded({});
  }, [guessCount]);

  if (hintTiers.length === 0 && !imageSrc) return null;

  return (
    <div role="region" aria-label={stripAccents("Indices")}>
      <p className="mb-3 font-display text-sm font-bold uppercase tracking-[0.08em] text-gray-100">
        {stripAccents("Indices")}{" "}
        <span className="font-sans text-xs font-medium normal-case tracking-normal text-gray-400">
          {stripAccents(`(un palier tous les ${interval} tentatives)`)}
        </span>
      </p>
      <ul className="flex w-full flex-row flex-wrap gap-2 max-sm:items-stretch sm:items-start sm:justify-start">
        {hintTiers.map((tier, index) => {
          const unlockAfter = getHintUnlockAfter(tier, index, interval);
          const unlocked = guessCount >= unlockAfter;
          const isOpen = Boolean(expanded[tier.fieldKey]);
          const display = formatHintValue(target[tier.fieldKey]);

          return (
            <li
              key={tier.fieldKey}
              className="flex min-w-0 max-w-full flex-col gap-1 max-sm:basis-[calc(50%-0.25rem)] sm:w-auto sm:min-w-[8rem] sm:flex-none"
            >
              <button
                type="button"
                disabled={!unlocked}
                onClick={() =>
                  unlocked &&
                  setExpanded((prev) => ({
                    ...prev,
                    [tier.fieldKey]: !prev[tier.fieldKey],
                  }))
                }
                aria-expanded={unlocked ? isOpen : undefined}
                aria-label={stripAccents(
                  `Indice : ${tier.prompt}, ${!unlocked ? "verrouillé" : isOpen ? "affiché" : "masqué"}`
                )}
                data-state={!unlocked ? "locked" : isOpen ? "open" : "available"}
                className={`wd-hint flex min-h-[3.25rem] w-full items-center justify-start gap-2.5 px-3 py-2 text-left text-sm font-semibold transition-colors sm:w-auto ${
                  unlocked ? "" : "cursor-not-allowed"
                }`}
              >
                {unlocked ? (
                  <HintIcon name={tier.icon} className="wd-hint-icon h-5 w-5 shrink-0" />
                ) : (
                  <FaLock className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <span className="flex min-w-0 flex-col leading-tight">
                  <span>{stripAccents(tier.prompt)}</span>
                  <span className="text-[11px] font-medium opacity-85 sm:text-xs">
                    {hintStatusLabel(unlocked, isOpen, unlockAfter - guessCount)}
                  </span>
                </span>
              </button>
              {unlocked && isOpen && (
                <div
                  className="wd-hint-reveal px-3 py-2 text-center font-display text-base font-bold text-gray-50"
                  role="status"
                  aria-live="polite"
                >
                  {stripAccents(display)}
                </div>
              )}
            </li>
          );
        })}
        {imageSrc && (
          <li className="flex min-w-0 max-w-full flex-col gap-1 max-sm:basis-[calc(50%-0.25rem)] sm:w-auto sm:min-w-[8rem] sm:flex-none">
            <button
              type="button"
              disabled={!silhouetteUnlocked}
              onClick={() =>
                silhouetteUnlocked &&
                setExpanded((prev) => ({ ...prev, [SILHOUETTE_KEY]: !prev[SILHOUETTE_KEY] }))
              }
              aria-expanded={silhouetteUnlocked ? silhouetteOpen : undefined}
              aria-label={stripAccents(
                `Indice : Silhouette floutée, ${!silhouetteUnlocked ? "verrouillé" : silhouetteOpen ? "affiché" : "masqué"}`
              )}
              data-state={!silhouetteUnlocked ? "locked" : silhouetteOpen ? "open" : "available"}
              className={`wd-hint flex min-h-[3.25rem] w-full items-center justify-start gap-2.5 px-3 py-2 text-left text-sm font-semibold transition-colors sm:w-auto ${
                silhouetteUnlocked ? "" : "cursor-not-allowed"
              }`}
            >
              {silhouetteUnlocked ? (
                <HintIcon name="FaUserSecret" className="wd-hint-icon h-5 w-5 shrink-0" />
              ) : (
                <FaLock className="h-4 w-4 shrink-0" aria-hidden />
              )}
              <span className="flex min-w-0 flex-col leading-tight">
                <span>{stripAccents("Silhouette floutée")}</span>
                <span className="text-[11px] font-medium opacity-85 sm:text-xs">
                  {hintStatusLabel(silhouetteUnlocked, silhouetteOpen, silhouetteUnlockAfter - guessCount)}
                </span>
              </span>
            </button>
            {silhouetteUnlocked && silhouetteOpen && (
              <div
                className="wd-hint-reveal mx-auto h-32 w-32 overflow-hidden"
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
              </div>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}
