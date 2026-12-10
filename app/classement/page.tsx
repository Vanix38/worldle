import type { Metadata } from "next";
import { getUniverses } from "@/lib/universes-data";
import { UNIVERSE_CATEGORIES } from "@/lib/universe-categories";
import { stripAccents } from "@/lib/utils";
import { ClassementHomeClient } from "./ClassementHomeClient";

export const metadata: Metadata = {
  title: stripAccents("Classement – Worlddle"),
};

export default function ClassementPage() {
  const universes = getUniverses();
  const groups = UNIVERSE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    universes: universes
      .filter((u) => u.category === c.id)
      .map((u) => ({ id: u.id, name: u.name, logo: u.logo ?? null, banner: u.banner ?? null })),
  })).filter((g) => g.universes.length > 0);
  return <ClassementHomeClient groups={groups} />;
}
