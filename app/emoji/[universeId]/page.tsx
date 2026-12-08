import { notFound } from "next/navigation";
import { getUniverseData, getUniverseEmojis, getUniverses } from "@/lib/universes-data";
import { getGameModes } from "@/lib/game-modes";
import { EmojiPageClient } from "./EmojiPageClient";

export function generateStaticParams() {
  const params = getUniverses()
    .filter((u) => u.emojiMode)
    .map((u) => ({ universeId: u.id }));
  // output: "export" rejects an empty generateStaticParams array
  return params.length > 0 ? params : [{ universeId: "_placeholder" }];
}

export default async function EmojiPage({ params }: { params: Promise<{ universeId: string }> }) {
  const { universeId } = await params;
  const universe = getUniverses().find((u) => u.id === universeId);
  const universeData = getUniverseData(universeId);
  if (!universe?.emojiMode || !universeData) notFound();
  return (
    <EmojiPageClient
      universeId={universeId}
      universeData={universeData}
      emojis={getUniverseEmojis(universeId)}
      modes={getGameModes("emoji", universeId)}
    />
  );
}
