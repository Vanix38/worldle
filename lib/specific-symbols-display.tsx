"use client";

import { Fragment, type ReactNode } from "react";
import { useSpecificSymbolTap } from "@/contexts/SpecificSymbolTapContext";
import { labelFromSymbolFilename } from "@/lib/specific-symbol-label";
import { stripAccents } from "@/lib/utils";
import type { SpecificSymbolEntry } from "@/types/game";

/**
 * Fichier `public/universes/{universeId}/specific-symbols/{stem}.(svg|png|…)` :
 * toute occurrence du mot (insensible aux accents, espaces → tirets) est remplacée par l’icône.
 * Entre virgules, on tente d’abord l’expression entière, puis des n-grammes consécutifs du plus long
 * au plus court (ex. « Mangekyô Sharingan Éternel » → icône mangekyo-sharingan + texte « Éternel »).
 * Partout dans le tableau de l’univers, tous champs string/number affichables.
 */
function normalizeComparable(s: string): string {
  let t = stripAccents(s.trim());
  if (!t) return "";
  t = t.replace(/\([^)]{1,3}\)$/u, "").trim();
  return t.toLowerCase().replace(/\s+/g, "-");
}

function findSymbol(stemsSorted: SpecificSymbolEntry[], token: string): SpecificSymbolEntry | null {
  const n = normalizeComparable(token);
  if (!n) return null;
  for (const sym of stemsSorted) {
    if (n === sym.stem) return sym;
  }
  return null;
}

function SpecificSymbolIcon({
  entry,
  iconClassName,
}: {
  entry: SpecificSymbolEntry;
  iconClassName: string;
}) {
  const { openStem, toggleStem } = useSpecificSymbolTap();
  const label = labelFromSymbolFilename(entry.filename);
  const tapKey = `${entry.field ?? ""}/${entry.stem}`;
  const isOpen = openStem === tapKey;

  return (
    <button
      type="button"
      data-specific-symbol-trigger
      onClick={(e) => {
        e.stopPropagation();
        toggleStem(tapKey);
      }}
      aria-label={stripAccents(label)}
      aria-expanded={isOpen}
      className="inline-flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-sm border-0 bg-transparent p-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-400 focus-visible:ring-offset-1 focus-visible:ring-offset-transparent"
    >
      <img
        src={entry.url}
        alt=""
        className={`pointer-events-none ${iconClassName}`}
      />
      {isOpen ? (
        <span className="max-w-[5rem] line-clamp-2 text-center text-[10px] leading-tight text-gray-200">
          {stripAccents(label)}
        </span>
      ) : null}
    </button>
  );
}

function PartOrWords({
  part,
  stemsSorted,
  iconClassName,
}: {
  part: string;
  stemsSorted: SpecificSymbolEntry[];
  iconClassName: string;
}) {
  const direct = findSymbol(stemsSorted, part);
  if (direct) {
    return <SpecificSymbolIcon entry={direct} iconClassName={iconClassName} />;
  }

  const words = part.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    return null;
  }

  const chunks: ReactNode[] = [];
  let i = 0;
  while (i < words.length) {
    let found: { sym: SpecificSymbolEntry; len: number } | null = null;
    for (let len = words.length - i; len >= 1; len--) {
      const phrase = words.slice(i, i + len).join(" ");
      const sym = findSymbol(stemsSorted, phrase);
      if (sym) {
        found = { sym, len };
        break;
      }
    }
    if (found) {
      chunks.push(
        <SpecificSymbolIcon
          key={`sym-${i}-${found.sym.stem}`}
          entry={found.sym}
          iconClassName={iconClassName}
        />,
      );
      i += found.len;
    } else {
      chunks.push(
        <span key={`txt-${i}`} className="whitespace-pre-wrap break-words text-center">
          {stripAccents(words[i])}
        </span>,
      );
      i += 1;
    }
  }

  return (
    <span className="flex min-w-0 w-full flex-wrap items-center justify-center gap-1 text-center">
      {chunks}
    </span>
  );
}

/** Icônes valables pour une colonne : celles de la racine + celles du sous-dossier de ce champ. */
export function symbolsForField(
  specificSymbols: SpecificSymbolEntry[],
  fieldKey?: string,
): SpecificSymbolEntry[] {
  return specificSymbols.filter((s) => !s.field || s.field === fieldKey);
}

export function SpecificSymbolsMixedDisplay({
  value,
  specificSymbols: allSymbols,
  fieldKey,
  iconClassName = "h-7 w-7 shrink-0 rounded-sm object-contain",
}: {
  value: string;
  specificSymbols: SpecificSymbolEntry[];
  /** Clé du champ affiché : filtre les icônes réservées à une autre colonne. */
  fieldKey?: string;
  iconClassName?: string;
}) {
  const specificSymbols = symbolsForField(allSymbols, fieldKey);
  const trimmed = value.trim();
  if (!trimmed || specificSymbols.length === 0) {
    return <>{stripAccents(trimmed)}</>;
  }

  if (trimmed === "—") {
    return <>{stripAccents(trimmed)}</>;
  }

  /** Plus long d'abord ; à égalité, l'icône propre à la colonne passe avant celle de la racine. */
  const stemsSorted = [...specificSymbols].sort(
    (a, b) => b.stem.length - a.stem.length || Number(Boolean(b.field)) - Number(Boolean(a.field)),
  );
  const hasComma = trimmed.includes(",");
  const parts = hasComma
    ? trimmed
        .split(/\s*,\s*/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [trimmed];

  return (
    <span className="flex min-w-0 w-full flex-wrap items-center justify-center gap-1">
      {parts.map((part, pi) => (
        <Fragment key={pi}>
          {pi > 0 ? <span className="text-gray-300">,</span> : null}
          <PartOrWords part={part} stemsSorted={stemsSorted} iconClassName={iconClassName} />
        </Fragment>
      ))}
    </span>
  );
}
