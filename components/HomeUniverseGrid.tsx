"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { matchesUniverseSearch } from "@/lib/universe-search";
import { stripAccents } from "@/lib/utils";

export interface HomeUniverseItem {
  key: string;
  href: string;
  name: string;
  banner?: string;
  logo?: string;
  ariaLabel: string;
  /** Termes normalisés pour la recherche (nom, id, sigle, surnoms). */
  searchTerms: string[];
}

export interface HomeUniverseGroup {
  id: string;
  label: string;
  items: HomeUniverseItem[];
}

export function HomeUniverseGrid({ groups }: { groups: HomeUniverseGroup[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const searching = query.trim().length > 0;

  const visibleGroups = useMemo(
    () =>
      groups
        .map((g) => ({ ...g, items: g.items.filter((u) => matchesUniverseSearch(u.searchTerms, query)) }))
        .filter((g) => g.items.length > 0),
    [groups, query]
  );
  const resultCount = visibleGroups.reduce((n, g) => n + g.items.length, 0);

  return (
    <>
      <div role="search" className="mx-auto mb-6 max-w-xl sm:mb-8">
        <label htmlFor="universe-search" className="sr-only">
          {stripAccents("Rechercher un univers")}
        </label>
        <div className="relative">
          <svg
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-gray-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            aria-hidden
          >
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="M20 20l-4.5-4.5" />
          </svg>
          <input
            ref={inputRef}
            id="universe-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
              if (e.key === "Enter" && resultCount === 1) {
                router.push(visibleGroups[0].items[0].href);
              }
            }}
            placeholder={stripAccents("Rechercher un univers (One Piece, LoL, SNK…)")}
            autoComplete="off"
            spellCheck={false}
            className="min-h-[48px] w-full rounded-full border border-gray-600 bg-gray-900/80 py-3 pl-11 pr-11 text-base text-white placeholder-gray-500 shadow-inner transition focus:border-ocean-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-ocean-500/60 [&::-webkit-search-cancel-button]:hidden"
          />
          {searching && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label={stripAccents("Effacer la recherche")}
              className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-gray-400 transition hover:bg-gray-800 hover:text-white"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          )}
        </div>
        <p className="sr-only" aria-live="polite">
          {searching ? stripAccents(`${resultCount} univers trouvé${resultCount > 1 ? "s" : ""}`) : ""}
        </p>
      </div>

      {!searching && (
        <nav aria-label={stripAccents("Types d'univers")} className="mb-8 flex flex-wrap justify-center gap-2 sm:mb-10">
          {groups.map((g) => (
            <a
              key={g.id}
              href={`#${g.id}`}
              className="rounded-full border border-gray-700 bg-gray-900/70 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-gray-300 transition hover:border-ocean-500 hover:text-white sm:text-sm"
            >
              {stripAccents(g.label)}
            </a>
          ))}
        </nav>
      )}

      {searching && resultCount === 0 && (
        <p className="mb-12 text-center text-gray-400">
          {stripAccents(`Aucun univers ne correspond à « ${query.trim()} ».`)}
        </p>
      )}

      {visibleGroups.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-heading`} className="mb-12 scroll-mt-6 sm:mb-14">
          <h2
            id={`${g.id}-heading`}
            className="mb-4 text-center font-display text-xl font-bold uppercase tracking-[0.08em] text-white sm:mb-5 sm:text-2xl"
          >
            {stripAccents(g.label)}
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
            {g.items.map((u) => (
              <li key={u.key} className="flex">
                <Card padding="none" variant="outline" className="flex w-full flex-col overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-ocean-500 hover:shadow-[0_0_0_1px_rgba(169,155,255,.4),0_18px_40px_-18px_rgba(169,155,255,.6)]">
                  <Link
                    href={u.href}
                    className="relative flex min-h-[7rem] flex-1 items-center justify-center overflow-hidden px-4 py-4 transition hover:border-ocean-500/50 hover:bg-gray-800/60 sm:min-h-[8.5rem] sm:px-5 sm:py-5"
                    style={{
                      ...(u.banner && {
                        backgroundImage: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url(${u.banner})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }),
                      ...(!u.banner && { backgroundColor: "rgba(16, 18, 27, 0.95)" }),
                    }}
                    aria-label={stripAccents(u.ariaLabel)}
                  >
                    {u.logo ? (
                      <span className="relative z-10 flex w-full items-center justify-center">
                        {/* Hauteur fixe (assez haute) + largeur max : les logos carrés (Demon Slayer,
                            Clair Obscur…) ne sont plus minuscules, les logos larges restent dans la carte. */}
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u.logo} alt="" className="h-20 w-auto max-w-full object-contain sm:h-24" />
                      </span>
                    ) : (
                      <span className="relative z-10 text-center text-lg font-medium text-white sm:text-xl">
                        {stripAccents(u.name)}
                      </span>
                    )}
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
