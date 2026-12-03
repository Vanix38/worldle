"use client";

import { stripAccents } from "@/lib/utils";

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
        className="flex w-[0.5rem] shrink-0 items-center justify-center self-stretch text-base font-semibold text-gray-500 sm:text-lg"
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
            ? "border-ocean-500 bg-[#1f1b3d] text-white shadow-[0_0_0_4px_rgba(169,155,255,.18)] hover:border-ocean-400"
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
