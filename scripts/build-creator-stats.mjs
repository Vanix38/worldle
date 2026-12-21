/**
 * Mode « Plus ou moins » des univers de créateurs : youtubeurs-francais, streamers-francais,
 * influenceurs-francais et createurs-de-contenu (mix).
 *
 * Lit les JSON d'univers déjà générés (data/<id>.json) et, pour les chiffres exacts,
 * scripts/youtubeurs-francais/youtube-stats.tsv (vues) et scripts/streamers-francais/streamers.json (followers).
 * Une valeur non numérique (« ? », « Pas de TikTok »…) est simplement absente : le perso n'est pas tiré pour cette stat.
 *
 * Usage : npm run createurs:stats (à relancer après un build d'un de ces univers).
 * Écrit data/stats/<id>.json ({ source, stats: [{ key, label, decimals? }], characters: { <id>: { <key>: n } } })
 */
import fs from "node:fs";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const norm = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

function write(universeId, source, stats, characters) {
  // Ne garde que les stats qui ont au moins deux valeurs différentes.
  const kept = stats.filter((s) => new Set(Object.values(characters).map((c) => c[s.key]).filter((v) => v !== undefined)).size >= 2);
  const clean = {};
  for (const [id, values] of Object.entries(characters)) {
    const v = Object.fromEntries(Object.entries(values).filter(([, n]) => n !== undefined));
    if (Object.keys(v).length) clean[id] = v;
  }
  fs.mkdirSync("data/stats", { recursive: true });
  fs.writeFileSync(`data/stats/${universeId}.json`, JSON.stringify({ source, stats: kept, characters: clean }, null, 1) + "\n");
  const counts = kept.map((s) => `${s.key} ${Object.values(clean).filter((c) => c[s.key] !== undefined).length}`).join(", ");
  console.log(`${universeId} : ${Object.keys(clean).length} persos (${counts})`);
}

// ---------- YouTubeurs ----------
{
  const data = readJson("data/youtubeurs-francais.json");
  const views = new Map();
  for (const line of fs.readFileSync("scripts/youtubeurs-francais/youtube-stats.tsv", "utf8").split("\n")) {
    if (!line.trim() || line.startsWith("#")) continue;
    const [name, , , total] = line.split("\t");
    if (/^\d+$/.test(total ?? "")) views.set(norm(name), Number(total));
  }
  const characters = {};
  for (const c of data.characters) {
    characters[c.id] = {
      subscribers: num(c.subscribers),
      views: views.get(norm(c.name)),
      videos: num(c.videos),
      debutYear: num(c.debutYear),
    };
  }
  write(
    "youtubeurs-francais",
    "Chaînes YouTube principales, relevés de décembre 2026",
    [
      { key: "subscribers", label: "Abonnés (millions)", decimals: 1 },
      { key: "views", label: "Vues totales" },
      { key: "videos", label: "Vidéos publiées" },
      { key: "debutYear", label: "Année de création" },
    ],
    characters
  );
}

// ---------- Streamers ----------
{
  const data = readJson("data/streamers-francais.json");
  const raw = new Map(
    readJson("scripts/streamers-francais/streamers.json").map((s) => [
      // même id que scripts/streamers-francais/build.py (slug du login)
      s.login.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
      s,
    ])
  );
  const characters = {};
  for (const c of data.characters) {
    const s = raw.get(c.id);
    if (!s) console.warn(`streamer ${c.id} absent de streamers.json`);
    characters[c.id] = {
      followers: num(s?.followers),
      twitchSince: num(c.twitchSince),
      zevent: num(c.zevent),
    };
  }
  write(
    "streamers-francais",
    "Twitch (relevé du 19 décembre 2026) et listes Wikipédia du ZEvent",
    [
      { key: "followers", label: "Followers Twitch" },
      { key: "twitchSince", label: "Année d'arrivée sur Twitch" },
      { key: "zevent", label: "Participations au ZEvent" },
    ],
    characters
  );
}

// ---------- Influenceurs ----------
{
  const data = readJson("data/influenceurs-francais.json");
  const characters = {};
  for (const c of data.characters) {
    const main = num(c.followers);
    const other = num(c.otherFollowers);
    const onTikTok = c.platform === "TikTok";
    characters[c.id] = {
      tiktok: onTikTok ? main : other,
      instagram: onTikTok ? other : main,
      tiktokSince: num(c.tiktokSince),
    };
  }
  write(
    "influenceurs-francais",
    "TikTok et Instagram, relevés du 20 décembre 2026 (Instagram arrondit au million au-delà d'un million)",
    [
      { key: "tiktok", label: "Abonnés TikTok (M)", decimals: 1 },
      { key: "instagram", label: "Abonnés Instagram (M)", decimals: 1 },
      { key: "tiktokSince", label: "Année d'arrivée sur TikTok" },
    ],
    characters
  );
}

// ---------- Créateurs de contenu (mix) ----------
{
  const data = readJson("data/createurs-de-contenu.json");
  const characters = {};
  for (const c of data.characters) {
    characters[c.id] = { audience: num(c.audience), debutYear: num(c.debutYear) };
  }
  write(
    "createurs-de-contenu",
    "Abonnés sur la plus grosse plateforme et année des débuts (relevés de décembre 2026)",
    [
      { key: "audience", label: "Abonnés (millions)", decimals: 1 },
      { key: "debutYear", label: "Année des débuts" },
    ],
    characters
  );
}
