/**
 * Mode « Citation » LoL : extrait des répliques FR officielles des textes d'ambiance
 * (flavorText) des cartes Legends of Runeterra (fr_fr), miroir GitHub noxelisdev/LoR_DDragon_*.
 *
 * Usage :
 *   bash scripts/lol/quotes/fetch-lor.sh <dossier>   (télécharge les JSON fr_fr des sets)
 *   node scripts/lol/quotes/build-lol-quotes.mjs <dossier-json-lor> [review.csv]
 *
 * Retenues :
 *  - « … » suivi de « - Champion » (attribution explicite) ;
 *  - une carte de la famille d'un champion (code de base + T1, T2…) dont le texte n'est
 *    qu'une citation entre guillemets (sans attribution : c'est le champion qui parle).
 * Écartées : citation contenant le nom du champion, < 12 ou > 320 caractères, en anglais
 * (paroles de chansons K/DA…), fragments « … » qu'on ne peut pas recoller, et EXCLUDE ci-dessous.
 * Sortie : data/quotes/league-of-legends.json
 */
import fs from "fs";
import path from "path";

const [lorDir, csvPath] = process.argv.slice(2);
if (!lorDir) {
  console.error("Usage: node build-lol-quotes.mjs <dossier-json-lor> [review.csv]");
  process.exit(1);
}
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../..");
const champs = JSON.parse(fs.readFileSync(path.join(ROOT, "data/league-of-legends.json"), "utf8")).characters;

/** Attributions qui ne sont pas le nom exact du champion. */
const WHO_ALIASES = {
  "Jericho Swain": "swain",
  "Professeur Heimerdinger": "heimerdinger",
  "Lux radieuse": "lux",
  "Ambessa Medarda": "ambessa",
  "Mel Medarda": "mel",
  "Elise Elise": "elise",
};
/** Citations écartées à la main (début du texte). */
const EXCLUDE = [];

const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const key = (s) => norm(s).replace(/[^a-z0-9]/g, "");
const byKey = new Map();
for (const c of champs) {
  byKey.set(key(c.name), c);
  for (const a of c.aliases || []) byKey.set(key(a), c);
}
const byId = new Map(champs.map((c) => [c.id, c]));

const cards = [];
for (const f of fs.readdirSync(lorDir).filter((f) => f.endsWith(".json"))) {
  const j = JSON.parse(fs.readFileSync(path.join(lorDir, f), "utf8"));
  if (Array.isArray(j)) cards.push(...j);
}
const byCode = new Map(cards.map((c) => [c.cardCode, c]));

const clean = (s) =>
  (s || "")
    .replace(/<nbsp>/g, " ")
    .replace(/[  ]/g, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
const tidy = (q) =>
  q
    .replace(/\s+/g, " ")
    .replace(/\s*\.\.\.\s*/g, "… ")
    .replace(/\s*…\s*/g, "… ")
    .replace(/^…\s*/, "… ")
    .replace(/\s+([!?;:])/g, " $1")
    .trim();

const raw = [];
for (const c of cards) {
  const t = clean(c.flavorText);
  if (!t.includes("«")) continue;
  const re = /«\s*([^»]+?)\s*»\s*\n?\s*[-–—]\s*([^\n«]+)/g;
  let m;
  let attributed = false;
  while ((m = re.exec(t))) {
    attributed = true;
    const who = m[2].split(",")[0].trim();
    const ch = byKey.get(key(who)) ?? byId.get(WHO_ALIASES[who]);
    if (ch) raw.push({ id: ch.id, quote: tidy(m[1]), card: c.cardCode, kind: "attribuée" });
  }
  if (attributed) continue;
  const base = byCode.get(c.cardCode.replace(/T\d+$/, ""));
  const ch = base && base.rarityRef === "Champion" ? byKey.get(key(base.name)) : null;
  const qs = [...t.matchAll(/«\s*([^»]+?)\s*»/g)];
  if (ch && qs.length === 1 && t.replace(/«[^»]+»/, "").trim() === "") {
    raw.push({ id: ch.id, quote: tidy(qs[0][1]), card: c.cardCode, kind: "carte du champion" });
  }
}

// Recolle les citations coupées en deux cartes (« La mort est comme le vent… » + « … toujours à mes côtés. »)
const cardBase = (code) => code.replace(/T\d+$/, "");
/** Même carte, ou carte voisine du même set/région (05BW005 + 05BW006). */
const sameFamily = (a, b) => {
  const [x, y] = [cardBase(a), cardBase(b)];
  if (x === y) return true;
  const m = /^(\d\d[A-Z]+)(\d+)$/;
  const [mx, my] = [x.match(m), y.match(m)];
  return Boolean(mx && my && mx[1] === my[1] && Math.abs(Number(mx[2]) - Number(my[2])) === 1);
};
const used = new Set();
const merged = [];
for (const a of raw) {
  if (used.has(a) || a.quote.startsWith("…")) continue;
  if (a.quote.endsWith("…")) {
    const b = raw.find(
      (b) => !used.has(b) && b !== a && b.id === a.id && b.quote.startsWith("…") && sameFamily(a.card, b.card)
    );
    if (b) {
      used.add(b);
      merged.push({ ...a, quote: `${a.quote} ${b.quote.replace(/^…\s*/, "")}`, card: `${a.card}+${b.card}` });
      continue;
    }
  }
  merged.push(a);
}

const ENGLISH = /\b(the|you|and|that|what|got|know|your)\b/gi;
const kept = [];
const dropped = [];
const seen = new Set();
for (const r of merged) {
  const c = byId.get(r.id);
  const q = r.quote;
  const k = r.id + key(q);
  if (seen.has(k)) continue;
  seen.add(k);
  const names = [c.name, ...(c.aliases || []), ...c.name.split(/[ .']/).filter((w) => w.length >= 3)];
  const nq = norm(q);
  let why = null;
  if (names.some((n) => new RegExp(`(^|[^a-z])${norm(n).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z]|$)`).test(nq))) why = "nom du champion";
  else if ((q.match(ENGLISH) || []).length >= 2) why = "anglais";
  else if (q.length < 12) why = "trop courte";
  else if (q.length > 320) why = "trop longue";
  else if (EXCLUDE.some((e) => q.startsWith(e))) why = "exclue à la main";
  else if (q.endsWith("…") && merged.some((o) => o.id === r.id && o !== r && o.quote.startsWith(q) && o.quote.length > q.length))
    why = "début d'une citation recollée";
  (why ? dropped : kept).push({ ...r, why });
}

const quotes = {};
for (const c of champs) {
  const list = kept.filter((r) => r.id === c.id).map((r) => r.quote);
  if (list.length) quotes[c.id] = list;
}
const out = {
  universeId: "league-of-legends",
  source: "Textes d'ambiance FR des cartes Legends of Runeterra (Riot Games), via noxelisdev/LoR_DDragon",
  quotes,
};
fs.mkdirSync(path.join(ROOT, "data/quotes"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "data/quotes/league-of-legends.json"), JSON.stringify(out, null, 2) + "\n");

if (csvPath) {
  const esc = (s) => `"${String(s ?? "").replace(/"/g, '""')}"`;
  const rows = [["Champion", "Statut", "Type", "Carte LoR", "Citation"].join(";")];
  for (const r of [...kept, ...dropped].sort((a, b) => a.id.localeCompare(b.id))) {
    rows.push([byId.get(r.id).name, r.why ? `écartée (${r.why})` : "gardée", r.kind, r.card, r.quote].map(esc).join(";"));
  }
  for (const c of champs.filter((c) => !quotes[c.id])) rows.push([c.name, "aucune citation", "", "", ""].map(esc).join(";"));
  fs.writeFileSync(csvPath, "﻿" + rows.join("\n") + "\n");
}

const missing = champs.filter((c) => !quotes[c.id]).map((c) => c.name);
console.log(`${kept.length} citations gardées pour ${Object.keys(quotes).length}/${champs.length} champions, ${dropped.length} écartées.`);
console.log(`Sans citation (${missing.length}) : ${missing.join(", ")}`);
