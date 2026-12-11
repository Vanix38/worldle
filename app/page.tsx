import Link from "next/link";
import { getUniverseEntryHref, getUniverses } from "@/lib/universes-data";
import { getLogoQuizPack, getLogoQuizPacks } from "@/lib/logo-quiz-data";
import { UNIVERSE_CATEGORIES } from "@/lib/universe-categories";
import { stripAccents } from "@/lib/utils";
import { Card } from "@/components/ui/Card";

export default function Home() {
  const universes = getUniverses();
  const universeIds = new Set(universes.map((u) => u.id));
  // Les packs d'Icônes liés à un univers se jouent depuis cet univers (sélecteur de modes).
  // Seuls les packs sans univers (ex. Voitures) restent sur l'accueil, dans « Divers ».
  const orphanPacks = getLogoQuizPacks().filter(
    (p) => !(getLogoQuizPack(p.id)?.relatedUniverseIds ?? []).some((id) => universeIds.has(id))
  );
  const groups = [
    ...UNIVERSE_CATEGORIES.map((c) => ({
      id: c.id as string,
      label: c.label,
      items: universes
        .filter((u) => u.category === c.id)
        .map((u) => ({
          key: u.id,
          href: getUniverseEntryHref(u),
          name: u.name,
          banner: u.banner,
          logo: u.logo,
          ariaLabel: `Jouer à ${u.name}`,
        })),
    })),
    {
      id: "divers",
      label: "Divers",
      items: orphanPacks.map((p) => ({
        key: `logo-${p.id}`,
        href: `/logo/${p.id}`,
        name: p.name,
        banner: p.banner,
        logo: p.logo,
        ariaLabel: `Jouer aux Icônes ${p.name}`,
      })),
    },
  ].filter((g) => g.items.length > 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="mb-10 text-center sm:mb-12">
        <h1 className="font-display text-4xl font-bold text-white sm:text-6xl">
          Worlddle
        </h1>
        <p className="mt-3 text-base text-gray-400 sm:text-lg">
          {stripAccents("Choisis un univers.")}
        </p>
      </header>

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

      {groups.map((g) => (
        <section key={g.id} id={g.id} aria-labelledby={`${g.id}-heading`} className="mb-12 scroll-mt-6 sm:mb-14">
          <h2
            id={`${g.id}-heading`}
            className="mb-4 text-center font-display text-xl font-bold uppercase tracking-[0.08em] text-white sm:mb-5 sm:text-2xl"
          >
            {stripAccents(g.label)}
          </h2>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:grid-cols-3">
            {g.items.map((u) => (
              <li key={u.key}>
                <Card padding="none" variant="outline" className="overflow-hidden rounded-2xl transition hover:-translate-y-0.5 hover:border-ocean-500 hover:shadow-[0_0_0_1px_rgba(169,155,255,.4),0_18px_40px_-18px_rgba(169,155,255,.6)]">
                  <Link
                    href={u.href}
                    className="relative flex min-h-[4.5rem] items-center justify-center overflow-hidden px-4 py-4 transition hover:border-ocean-500/50 hover:bg-gray-800/60 sm:min-h-[5rem] sm:px-5 sm:py-5"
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
                        <img
                          src={u.logo}
                          alt=""
                          className="h-20 w-auto max-w-full object-contain sm:h-24"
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
      ))}

    </div>
  );
}
