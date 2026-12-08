import { notFound } from "next/navigation";
import { getUniverseData, getUniverseQuotes, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { QuotePageClient } from "./QuotePageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.quoteMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function QuotePage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  if (!universe?.quoteMode || !universeData) notFound();
  return (
    <QuotePageClient
      universeId={universeId}
      universeData={universeData}
      quotes={getUniverseQuotes(universeId)}
      modes={getGameModes("citation", universeId)}
    />
  );
}
