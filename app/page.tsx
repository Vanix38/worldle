import Link from "next/link";
import { getUniverseEntryHref, getUniverses } from "@/lib/universes-data";
import { getLogoQuizPacks } from "@/lib/logo-quiz-data";
import { stripAccents } from "@/lib/utils";
import { Card } from "@/components/ui/Card";

export default function Home() {
  const universes = getUniverses();
  const logoPacks = getLogoQuizPacks();

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-10 text-center sm:mb-12">
        <h1 className="font-display text-4xl font-bold text-white sm:text-6xl">
          Worlddle
        </h1>
        <p className="mt-3 text-base text-gray-400 sm:text-lg">
          {stripAccents("Choisis un univers ou un quiz d'icônes.")}
        </p>
      </header>

      <section aria-labelledby="universes-heading" className="mb-12 sm:mb-14">
        <h2
          id="universes-heading"
          className="mb-4 text-center font-display text-xl font-bold uppercase tracking-[0.08em] text-white sm:mb-5 sm:text-2xl"
        >
          {stripAccents("Univers")}
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
          {universes.map((u) => (
            <li key={u.id}>
              <Card padding="none" variant="outline" className="overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-ocean-500 hover:shadow-[0_0_0_1px_rgba(169,155,255,.4),0_18px_40px_-18px_rgba(169,155,255,.6)]">
                <Link
                  href={getUniverseEntryHref(u)}
                  className="relative flex min-h-[4.5rem] items-center justify-center overflow-hidden px-4 py-4 transition hover:border-ocean-500/50 hover:bg-gray-800/60 sm:min-h-[5rem] sm:px-5 sm:py-5"
                  style={{
                    ...(u.banner && {
                      backgroundImage: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url(${u.banner})`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }),
                    ...(!u.banner && { backgroundColor: "rgba(16, 18, 27, 0.95)" }),
                  }}
                  aria-label={stripAccents(`Jouer à ${u.name}`)}
                >
                  {u.logo ? (
                    <span className="relative z-10 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={u.logo}
                        alt=""
                        className="max-h-12 w-auto max-w-full object-contain sm:max-h-14"
                      />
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

      <section aria-labelledby="logo-quiz-heading">
        <h2
          id="logo-quiz-heading"
          className="mb-2 text-center font-display text-xl font-bold uppercase tracking-[0.08em] text-white sm:text-2xl"
        >
          {stripAccents("Icônes")}
        </h2>
        <p className="mb-4 text-center text-sm text-gray-400 sm:mb-5">
          {stripAccents("Devine le nom à partir de l'icône (logo, personnage, objet…), lettre par lettre.")}
        </p>
        {logoPacks.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-gray-700 bg-gray-900/60 px-4 py-8 text-center text-gray-400">
            {stripAccents("Aucun pack pour le moment. Les packs arriveront bientôt.")}
          </p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
            {logoPacks.map((pack) => (
              <li key={pack.id}>
                <Card padding="none" variant="outline" className="overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-ocean-500 hover:shadow-[0_0_0_1px_rgba(169,155,255,.4),0_18px_40px_-18px_rgba(169,155,255,.6)]">
                  <Link
                    href={`/logo/${pack.id}`}
                    className="relative flex h-[5rem] flex-col items-center justify-center gap-0.5 overflow-hidden px-4 py-3 transition hover:border-ocean-500/50 hover:bg-gray-800/60 sm:h-[6rem] sm:px-5 sm:py-4"
                    style={{
                      ...(pack.banner && {
                        backgroundImage: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.65)), url(${pack.banner})`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }),
                      ...(!pack.banner && { backgroundColor: "rgba(16, 18, 27, 0.95)" }),
                    }}
                    aria-label={stripAccents(`Jouer aux Icônes ${pack.name}`)}
                  >
                    {pack.logo ? (
                      <span className="relative z-10 flex min-h-0 max-h-10 items-center justify-center sm:max-h-12">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pack.logo}
                          alt=""
                          className="max-h-full w-auto max-w-full object-contain"
                        />
                      </span>
                    ) : (
                      <span className="relative z-10 text-center text-lg font-medium text-white sm:text-xl">
                        {stripAccents(pack.name)}
                      </span>
                    )}
                    {pack.description ? (
                      <span className="relative z-10 line-clamp-1 max-w-full px-1 text-center text-xs text-gray-300">
                        {stripAccents(pack.description)}
                      </span>
                    ) : null}
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
