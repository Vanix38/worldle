import { NextResponse } from "next/server";
import { getUniverses } from "@/lib/universes-data";
import { getLogoQuizPack, getLogoQuizPacks } from "@/lib/logo-quiz-data";

/** Noms des univers et des packs Logo Quiz (fenêtre « Mon compte »), pré-rendu pour `output: export`. */
export const dynamic = "force-static";

export async function GET() {
  const universes: Record<string, string> = {};
  for (const u of getUniverses()) universes[u.id] = u.name;
  const packs: Record<string, { name: string; total: number }> = {};
  for (const p of getLogoQuizPacks()) {
    packs[p.id] = { name: p.name, total: getLogoQuizPack(p.id)?.logos.length ?? 0 };
  }
  return NextResponse.json({ universes, packs });
}
