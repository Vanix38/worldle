"use client";

import { useState, useRef, useEffect } from "react";
import type { Character } from "@/types/game";
import type { UniverseId } from "@/types/game";
import { useUniverseData } from "@/contexts/UniverseDataContext";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";
import { CharacterAvatar } from "./CharacterAvatar";
import { stripAccents } from "@/lib/utils";
import { getSkinCopy, getUniverseSkin } from "@/lib/universe-skin";

function normalizeSearch(s: string): string {
  return stripAccents(s.trim().toLowerCase()).replace(/\s+/g, " ");
}

function getSearchableStrings(character: Character, searchFieldKeys: string[]): string[] {
  const parts: string[] = [];
  for (const key of searchFieldKeys) {
    const val = character[key];
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      val.forEach((v) => parts.push(normalizeSearch(String(v))));
    } else {
      parts.push(normalizeSearch(String(val)));
    }
  }
  return parts;
}

/** First alias to show under the name (skip if empty or same as name). */
export function getFirstDisplayAlias(char: Character): string | undefined {
  const raw = char.aliases?.[0];
  if (raw === undefined || raw === null) return undefined;
  const a = String(raw).trim();
  if (!a || a.toLowerCase() === char.name.toLowerCase()) return undefined;
  return a;
}

function searchCharacters(
  characters: Character[],
  query: string,
  searchFieldKeys: string[]
): Character[] {
  const normalized = normalizeSearch(query);
  if (!normalized) return [];
  return characters
    .filter((c) => {
      const nameMatch = normalizeSearch(c.name).includes(normalized);
      const aliasMatch = (c.aliases ?? []).some((a) => normalizeSearch(String(a)).includes(normalized));
      const searchFieldsMatch =
        searchFieldKeys.length > 0 &&
        getSearchableStrings(c, searchFieldKeys).some((s) => s.includes(normalized));
      return nameMatch || aliasMatch || searchFieldsMatch;
    })
    .slice(0, 8);
}

interface CharacterSearchProps {
  universeId: UniverseId;
  onSubmit: (character: Character) => void;
  disabled?: boolean;
  guessedIds: string[];
  className?: string;
  /** Taille du champ : "sm" par défaut, "lg" pour une barre en haut de page */
  size?: "sm" | "lg";
  /** Masquer les portraits dans la liste de suggestions (ex. mode défloutage). */
  hideSuggestionAvatars?: boolean;
  /** Liste à proposer à la place des personnages (ex. objets du mode « Objets »). */
  options?: Character[];
  /** Texte du champ (par défaut celui du skin de l'univers). */
  placeholder?: string;
  /** Étiquette du champ et de la liste, ex. « personnage », « objet ». */
  noun?: string;
  /**
   * Données brutes de l'univers au lieu des valeurs « sans spoiler ». Dans tous les cas, la
   * recherche propose TOUS les personnages de l'univers (règle de Vanix) : aussi ceux hors des
   * réglages (« Qu'as-tu déjà vu ? », difficulté, défi du jour) ou qui ne peuvent pas être la
   * réponse du mode (sans compétence, sans arme…). Un mauvais choix compte comme une erreur.
   */
  allCharacters?: boolean;
}

export function CharacterSearch({
  universeId,
  onSubmit,
  disabled,
  guessedIds,
  className = "",
  size = "sm",
  hideSuggestionAvatars = false,
  options,
  placeholder,
  noun = "personnage",
  allCharacters = false,
}: CharacterSearchProps) {
  const { searchFieldKeys, characters } = useUniverseData();
  const skinCopy = getSkinCopy(getUniverseSkin(universeId));
  const { spoilerSafeCharacters } = useSpoilerProgress();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Character[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setOpen(false);
      return;
    }
    const pool = options ?? (allCharacters ? characters : spoilerSafeCharacters);
    const list = searchCharacters(pool, query, options ? [] : searchFieldKeys).filter(
      (c) => !guessedIds.includes(c.id)
    );
    setResults(list);
    setSelectedIndex(0);
    setOpen(list.length > 0);
  }, [query, options, allCharacters, characters, spoilerSafeCharacters, guessedIds, searchFieldKeys]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.children[selectedIndex] as HTMLElement;
    el?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex, open]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => (i + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => (i - 1 + results.length) % results.length);
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  const handleSelect = (character: Character) => {
    onSubmit(character);
    setQuery("");
    setResults([]);
    setOpen(false);
    inputRef.current?.focus();
  };

  const inputProps = {
    ref: inputRef,
    type: "text",
    value: query,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setQuery(e.target.value),
    onKeyDown: handleKeyDown,
    onFocus: () => {
      if (query.trim() && results.length > 0) setOpen(true);
    },
    onBlur: () => setTimeout(() => setOpen(false), 150),
    disabled,
    autoComplete: "off",
    "aria-label": stripAccents(`Rechercher un ${noun}`),
    "aria-expanded": open,
    "aria-autocomplete": "list" as const,
    "aria-controls": open ? "character-listbox" : undefined,
    "aria-activedescendant":
      open && results[selectedIndex] ? `character-option-${results[selectedIndex].id}` : undefined,
  };

  return (
    <div className={`wd-search-wrap w-full ${className}`}>
      {size === "lg" ? (
        <>
          <span className="wd-qtag" aria-hidden>
            {`QUERY://${stripAccents(noun).toUpperCase()}`}
          </span>
          <span className="wd-rod" style={{ left: -8 }} aria-hidden />
          <span className="wd-rod" style={{ right: -8 }} aria-hidden />
          <div className="wd-srch">
            <svg className="wd-ico wd-ico-neon h-[22px] w-[22px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="#a3a9c2" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <svg className="wd-ico wd-ico-op h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="#e8b45f" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 3v2M12 19v2M3 12h2M19 12h2" />
              <path d="M15.5 8.5l-2 5-5 2 2-5z" fill="#e8b45f" />
            </svg>
            <svg className="wd-ico wd-ico-cp h-[22px] w-[22px] shrink-0" viewBox="0 0 24 24" fill="none" stroke="#00f0ff" strokeWidth="2" aria-hidden>
              <path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5" />
              <circle cx="12" cy="12" r="3.5" />
            </svg>
            {skinCopy.deco ? (
              <span className="wd-deco" aria-hidden>
                {skinCopy.deco.trim() ? stripAccents(skinCopy.deco) : null}
              </span>
            ) : null}
            <span className="wd-prompt" aria-hidden>
              &gt;_
            </span>
            <svg className="wd-ico wd-ico-xm h-6 w-6 shrink-0" viewBox="0 0 24 24" fill="none" stroke="#0b0b0b" strokeWidth="2.8" strokeLinecap="round" aria-hidden>
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="M20 20l-4.5-4.5" />
            </svg>
            <input
              {...inputProps}
              placeholder={disabled ? stripAccents("Partie terminée") : stripAccents(placeholder ?? skinCopy.searchPlaceholder)}
            />
            <span className="wd-kbd hidden sm:inline" aria-hidden>
              {stripAccents(skinCopy.enterLabel)}
            </span>
          </div>
          <svg className="wd-tail" width="36" height="28" viewBox="0 0 36 28" aria-hidden>
            <path d="M2 0 L8 26 L30 0" fill="#fffdf3" stroke="#0b0b0b" strokeWidth="3" strokeLinejoin="round" />
          </svg>
        </>
      ) : (
        <input
          {...inputProps}
          placeholder={stripAccents(placeholder ?? `Rechercher un ${noun}...`)}
          className="min-h-[44px] w-full rounded-lg border border-gray-600 bg-gray-800 px-3 py-3 text-base text-white placeholder-gray-400 focus:border-ocean-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-offset-2 focus-visible:ring-offset-gray-800 disabled:opacity-50 sm:py-2"
        />
      )}
      {open && results.length > 0 && (
        <div
          ref={listRef}
          id="character-listbox"
          role="listbox"
          className={`wd-sug-box absolute top-full left-0 right-0 z-20 mt-2 overflow-auto p-1.5 ${size === "lg" ? "max-h-80" : "max-h-56"}`}
          aria-label={stripAccents(`Suggestions de ${noun}s`)}
        >
          {results.map((char, i) => {
            const firstAlias = getFirstDisplayAlias(char);
            return (
              <button
                key={char.id}
                id={`character-option-${char.id}`}
                type="button"
                role="option"
                aria-selected={i === selectedIndex}
                onClick={() => handleSelect(char)}
                onMouseEnter={() => setSelectedIndex(i)}
                className={`wd-opt flex min-h-[52px] w-full items-center rounded-[10px] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500 focus-visible:ring-inset ${
                  hideSuggestionAvatars ? "gap-0" : "gap-3"
                } ${size === "lg" ? "px-4 py-2 text-base" : "px-4 py-3"}`}
              >
                {!hideSuggestionAvatars ? (
                  <CharacterAvatar character={char} size={size === "lg" ? "md" : "sm"} className="wd-av" />
                ) : null}
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-semibold">{stripAccents(char.name)}</span>
                  {firstAlias ? (
                    <span className="wd-opt-sub truncate text-sm text-gray-400">
                      {stripAccents(firstAlias)}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
