"use client";

import { FaHeart, FaMars, FaQuestion, FaSkull, FaVenus } from "react-icons/fa";
import {
  TbArrowBigDownFilled,
  TbArrowBigLeftFilled,
  TbArrowBigRightFilled,
  TbArrowBigUpFilled,
} from "react-icons/tb";
import type { FeedbackStatus } from "@/types/game";
import { resolveGenderDisplay } from "@/lib/gender-display";
import { resolveVitalityDisplay } from "@/lib/vitality-display";
import { SpecificSymbolsMixedDisplay, symbolsForField } from "@/lib/specific-symbols-display";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { stripAccents } from "@/lib/utils";

interface AttributeCellProps {
  label: string;
  /** Clé du champ JSON (ex. status). */
  fieldKey: string;
  value: string | number;
  status: FeedbackStatus;
}

/** Couleur + symbole : le feedback ne repose jamais sur la couleur seule. */
const statusClasses: Record<FeedbackStatus, string> = {
  exact: "wd-ok",
  partial: "wd-part",
  none: "wd-ko",
  higher: "wd-ko",
  lower: "wd-ko",
};

const statusGlyph: Record<FeedbackStatus, string> = {
  exact: "✓",
  partial: "≈",
  none: "✕",
  higher: "↑",
  lower: "↓",
};

const statusText: Record<FeedbackStatus, string> = {
  exact: "identique",
  partial: "partiel",
  none: "différent",
  higher: "plus haut",
  lower: "plus bas",
};

const horizontalGlyph: Partial<Record<FeedbackStatus, string>> = { higher: "→", lower: "←" };
const horizontalText: Partial<Record<FeedbackStatus, string>> = { higher: "plus à droite", lower: "plus à gauche" };

const arrowIconClass =
  "pointer-events-none h-full min-h-0 max-h-full w-auto max-w-full shrink-0";

export function AttributeCell({ label, fieldKey, value, status }: AttributeCellProps) {
  const { specificSymbols, fieldMapping } = useUniverseData();
  const className = statusClasses[status];
  /** Flèches ← / → (ex. bord politique) : « higher » = la cible est plus loin dans `order`, donc à droite. */
  const horizontal = fieldMapping[fieldKey]?.arrowAxis === "horizontal";
  const vitality = resolveVitalityDisplay(value, fieldKey);
  const gender = vitality === null ? resolveGenderDisplay(value, fieldKey) : null;

  const stringForSymbols =
    typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
  const symbolNode =
    symbolsForField(specificSymbols, fieldKey).length > 0 && stringForSymbols !== "" ? (
      <SpecificSymbolsMixedDisplay
        value={stringForSymbols}
        specificSymbols={specificSymbols}
        fieldKey={fieldKey}
        iconClassName="h-6 w-6 shrink-0 rounded-sm object-contain sm:h-7 sm:w-7"
      />
    ) : null;

  const valueNode =
    vitality === "alive" ? (
      <FaHeart className="inline-block h-5 w-5 shrink-0 text-red-100" aria-hidden />
    ) : vitality === "dead" ? (
      <FaSkull className="inline-block h-5 w-5 shrink-0 text-gray-100" aria-hidden />
    ) : vitality === "unknown" ? (
      <FaQuestion className="inline-block h-4 w-4 shrink-0 text-amber-100" aria-hidden />
    ) : gender === "male" ? (
      <FaMars className="inline-block h-5 w-5 shrink-0 text-sky-200" aria-hidden />
    ) : gender === "female" ? (
      <FaVenus className="inline-block h-5 w-5 shrink-0 text-pink-200" aria-hidden />
    ) : symbolNode !== null ? (
      symbolNode
    ) : (
      <span className="w-full break-words text-center">{stripAccents(String(value))}</span>
    );

  const showArrowIcon = status === "higher" || status === "lower";

  return (
    <div
      className={`wd-cell gap-1.5 ${className}`}
      title={stripAccents(`${label}: ${value}`)}
      aria-label={stripAccents(
        `${label}: ${value} (${horizontal ? horizontalText[status] ?? statusText[status] : statusText[status]})`,
      )}
    >
      <span className="wd-gl" aria-hidden>
        {horizontal ? horizontalGlyph[status] ?? statusGlyph[status] : statusGlyph[status]}
      </span>
      {showArrowIcon ? (
        <span
          className="wd-arw pointer-events-none absolute inset-0 flex items-stretch justify-center px-0.5 py-1"
          aria-hidden
        >
          {horizontal ? (
            status === "higher" ? (
              <TbArrowBigRightFilled className={arrowIconClass} />
            ) : (
              <TbArrowBigLeftFilled className={arrowIconClass} />
            )
          ) : status === "higher" ? (
            <TbArrowBigUpFilled className={arrowIconClass} />
          ) : (
            <TbArrowBigDownFilled className={arrowIconClass} />
          )}
        </span>
      ) : null}
      <span className="wd-val flex min-w-0 w-full flex-1 flex-col items-center justify-center gap-1 text-center break-words">
        {valueNode}
      </span>
    </div>
  );
}
