import { getUniverseEntryHref, getUniverses } from "@/lib/universes-data";
import { getLogoQuizPack, getLogoQuizPacks } from "@/lib/logo-quiz-data";
import { UNIVERSE_CATEGORIES } from "@/lib/universe-categories";
import { stripAccents } from "@/lib/utils";
import { HomeUniverseGrid } from "@/components/HomeUniverseGrid";
import { getUniverseSearchTerms } from "@/lib/universe-search";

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
          searchTerms: getUniverseSearchTerms(u.id, u.name),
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
        searchTerms: getUniverseSearchTerms(p.id, `${p.name} icones`),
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

      <HomeUniverseGrid groups={groups} />
    </div>
  );
}
