"use client";

import { stripAccents } from "@/lib/utils";
import type { LogoLetterHint } from "@/types/logo-quiz";

interface LogoLetterTileProps {
  letter: string;
  onSelect: () => void;
  disabled?: boolean;
  hint?: LogoLetterHint;
}

export function LogoLetterTileButton({
  letter,
  onSelect,
  disabled,
  hint,
}: LogoLetterTileProps) {
  const hintClasses =
    hint === "present"
      ? "border-2 border-amber-400 bg-[#43280a] text-amber-300 hover:bg-[#553310]"
      : hint === "absent"
        ? "border-gray-700 bg-gray-950 text-gray-500 line-through"
        : "border-gray-600 bg-gray-800 text-white hover:border-ocean-500 hover:bg-gray-700";

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled || hint === "absent"}
      aria-label={
        hint === "present"
          ? stripAccents(`Lettre ${letter}, presente dans le mot`)
          : hint === "absent"
            ? stripAccents(`Lettre ${letter}, absente du mot`)
            : stripAccents(`Lettre ${letter}`)
      }
      className={`flex size-11 items-center justify-center rounded-xl border-2 font-display text-base font-bold uppercase transition focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 disabled:cursor-not-allowed sm:size-12 sm:text-lg ${hintClasses}`}
    >
      {letter}
    </button>
  );
}
