"use client";

import { stripAccents } from "@/lib/utils";

/** Width (CSS) of a fixed separator in the answer row; keep in sync with the board's size calc. */
export function logoSeparatorWidth(char: string): string {
  return char === "-" || char === "&" || char === "+" || char === "/" ? "0.875rem" : "0.5rem";
}

interface LogoLetterSlotProps {
  letter: string | null;
  separator?: string;
  onClear?: () => void;
  disabled?: boolean;
  locked?: boolean;
  /** Width formula (may use %). Height follows via aspect-ratio so cells stay square. */
  sizeCss?: string;
}

export function LogoLetterSlot({
  letter,
  separator,
  onClear,
  disabled,
  locked,
  sizeCss = "2.75rem",
}: LogoLetterSlotProps) {
  if (separator !== undefined) {
    return (
      <span
        className="flex shrink-0 items-center justify-center self-stretch font-display text-[length:clamp(0.875rem,3.5vw,1.25rem)] font-bold leading-none text-gray-300"
        style={{ width: logoSeparatorWidth(separator) }}
        aria-hidden={separator === " "}
      >
        {separator === " " ? "" : separator}
      </span>
    );
  }

  const isFilled = Boolean(letter);
  const canClear = isFilled && !locked && !disabled;

  return (
    <button
      type="button"
      onClick={() => {
        if (canClear && onClear) onClear();
      }}
      disabled={!canClear}
      aria-label={
        locked && isFilled
          ? stripAccents(`Lettre ${letter} bien placee`)
          : isFilled
            ? stripAccents(`Retirer la lettre ${letter}`)
            : stripAccents("Emplacement vide")
      }
      className={`box-border flex shrink-0 grow-0 items-center justify-center self-center rounded-xl border-2 font-display text-[length:clamp(0.625rem,2.5vw,1.125rem)] font-bold uppercase transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 ${
        locked && isFilled
          ? "border-emerald-400 bg-[#0d3a24] text-emerald-50 shadow-[inset_0_0_14px_rgba(52,211,153,.35)]"
          : isFilled
            ? "border-[var(--acc)] bg-[#1f1b3d] text-white shadow-[0_0_0_4px_var(--acc-soft)] hover:brightness-110"
            : "border-gray-600 bg-gray-900/80 text-transparent"
      } disabled:cursor-default`}
      style={{
        width: sizeCss,
        aspectRatio: "1 / 1",
        height: "auto",
      }}
    >
      {letter || "·"}
    </button>
  );
}
