/**
 * Cyberpunk : statut sans spoiler (Vanix 12-02). Un perso « Mort » s'affiche « Vivant » tant que le
 * joueur n'a pas coché, dans « Qu'as-tu déjà vu ? », la mission ou l'épisode où il meurt
 * (champ `statusTimeline`, même mécanisme que One Piece).
 * Source : wiki Cyberpunk EN (pages des persos et des épisodes Edgerunners, 12-02).
 *   node scripts/cyberpunk-status-timeline.mjs [--csv fichier.csv]
 *
 * Persos sans chronologie (« Mort » direct) : morts avant ou pendant leur 1re apparition, ou mort jamais
 * montée à l'écran ; listés dans le CSV avec la raison.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

const S2_END = "Saison 2, épisode 10 : Then Everyone Went Home";
const S2_UNKNOWN = "meurt dans la saison 2 (épisode non précisé sur le wiki) : révélé à la fin de la saison";

/** nom → [mission / épisode de la mort, statut après, raison] */
const DEATHS = {
  "Jackie Welles": ["Le casse", "Mort", "meurt pendant le casse de Konpeki Plaza"],
  "T-Bug": ["Le casse", "Mort", "tuée pendant le casse de Konpeki Plaza"],
  "Dexter DeShawn": ["Le casse", "Mort", "abattu par Takemura à la fin du casse"],
  "Evelyn Parker": ["Double Life", "Mort", "se suicide chez Judy (Double Life)"],
  "Lucius Rhyne": ["Playing for Time", "Mort", "mort annoncée au début de l'acte 2 (mai 2077)"],
  "Nash": ["Queen of the Highway", "Mort", "tué à la mine Corp-Bud ou au camp nomade (Queen of the Highway)"],
  "Driss Meriana": ["I'll Fly Away", "Mort", "meurt dans I'll Fly Away (Scorpion)"],
  "Jotaro Shobo": ["Contrat : Monster Hunt", "Selon les choix", "V peut le tuer ou le neutraliser (Gig: Monster Hunt)"],
  "Pilar": ["Saison 1, épisode 4 : Lucky You", "Mort", "abattu par un cyberpsycho"],
  "Maine": ["Saison 1, épisode 6 : Girl on Fire", "Mort", "cyberpsychose, tué par MaxTac"],
  "Dorio Gunnarsdóttir": ["Saison 1, épisode 6 : Girl on Fire", "Mort", "abattue par la police"],
  "Tanaka": ["Saison 1, épisode 6 : Girl on Fire", "Mort", "tué par Maine"],
  "Kiwi": ["Saison 1, épisode 10 : My Moon My Man", "Mort", "abattue par les hommes de Faraday"],
  "Rebecca": ["Saison 1, épisode 10 : My Moon My Man", "Mort", "écrasée par Adam Smasher"],
  "David Martinez": ["Saison 1, épisode 10 : My Moon My Man", "Mort", "tué par Adam Smasher"],
  "Faraday": ["Saison 1, épisode 10 : My Moon My Man", "Mort", "tué à Corporate Plaza"],
  "Kate Miller": [S2_END, "Mort", S2_UNKNOWN],
  "Avida Yang": [S2_END, "Mort", S2_UNKNOWN],
  "Emily": [S2_END, "Mort", S2_UNKNOWN],
  "Hank": [S2_END, "Mort", S2_UNKNOWN],
  "Kiril Yang": [S2_END, "Mort", S2_UNKNOWN],
  "Kitano": [S2_END, "Mort", S2_UNKNOWN],
  "Kyoko Tanaami": [S2_END, "Mort", S2_UNKNOWN],
  "Meshuga": [S2_END, "Mort", S2_UNKNOWN],
  "Yupi": [S2_END, "Mort", S2_UNKNOWN],
};
/** « Mort » sans chronologie : raison (pour le CSV). */
const NO_TIMELINE = {
  Akira: "mort en 2013 (souvenir de Johnny)",
  "Toshiro Harada": "mort en 2013 (souvenir de Johnny)",
  "Yishen Rhee": "mort en 2023 (souvenir de Johnny)",
  "Johnny Silverhand": "mort en 2023, présent comme engramme",
  "Rache Bartmoss": "mort en 2020",
  "Richard Night": "mort en 1998",
  "Saburo Arasaka": "tué pendant sa 1re apparition (Le casse)",
  "James Norris": "déjà mort au 1er épisode (braindance de sa mort)",
  "Gloria Martinez": "meurt dès l'épisode 1",
  "Jimmy Kurosaki": "meurt dans l'épisode de sa 1re apparition (épisode 5)",
  Julio: "meurt dans l'épisode de sa 1re apparition (épisode 7)",
  "Carter Smith": "se suicide pendant sa 1re apparition (The Corpo-Rat)",
  "Arthur Jenkins": "exécuté hors écran après The Corpo-Rat (seule mission où il apparaît)",
  "Susan Abernathy": "mort hors écran ; seule mission : The Corpo-Rat",
  "Sam Carter": "exécuté hors écran par Padre (seule apparition : Le Gosse des rues)",
  "Arthur Cormac": "mort dans le comic You Have My Word, pas à l'écran",
  "Earl Conway": "retrouvé mort (exploration)",
  "Euralio Alma": "cyberpsycho, meurt pendant la rencontre",
  "Juliet Horrigan": "déjà morte dans son contrat",
  "Joanne Koch": "cible de son contrat (Guinea Pigs)",
  "Katya Karelina": "retrouvée morte dans son contrat (Spy in the Jungle)",
  "Aurore Cassel": "exécutée dans You Know My Name (sa 1re apparition)",
  "Aymeric Cassel": "exécuté dans You Know My Name (sa 1re apparition)",
  "Péter Horváth": "abattu par River dans I Fought the Law (sa 1re apparition)",
  "Wilky LaGuerre": "seule mission : The Damned",
};

const f = data.fieldMapping.firstAppearance.order;
const flat = (o) => (Array.isArray(o) ? o : Object.values(o).flatMap(flat));
const labels = flat(f);
const rank = (v) => labels.indexOf(v);

const rows = [["id", "nom", "statut affiché au départ", "statut final", "révélé à partir de", "1re apparition", "raison"]];
const seen = new Set();
data.characters = data.characters.map((c) => {
  const d = DEATHS[c.name];
  const out = {};
  for (const [k, v] of Object.entries(c)) if (k !== "statusTimeline") out[k] = v;
  if (d) {
    seen.add(c.name);
    const [from, after, why] = d;
    if (rank(from) === -1) throw new Error(`${c.name} : « ${from} » absent du filtre`);
    if (c.status !== "Mort" && c.status !== after) throw new Error(`${c.name} : statut ${c.status}, attendu Mort`);
    out.status = after;
    const tl = [{ value: "Vivant" }, { value: after, from }];
    // statusTimeline juste après status
    const o2 = {};
    for (const [k, v] of Object.entries(out)) {
      o2[k] = v;
      if (k === "status") o2.statusTimeline = tl;
    }
    rows.push([c.id, c.name, "Vivant", after, from, c.firstAppearance, why]);
    return o2;
  }
  if (c.status === "Mort") {
    seen.add(c.name);
    if (!NO_TIMELINE[c.name]) throw new Error(`${c.name} : mort sans règle`);
    rows.push([c.id, c.name, "Mort", "Mort", "", c.firstAppearance, NO_TIMELINE[c.name]]);
  }
  return out;
});
const missing = [...Object.keys(DEATHS), ...Object.keys(NO_TIMELINE)].filter((n) => !seen.has(n));
if (missing.length) throw new Error(`introuvables : ${missing.join(", ")}`);
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${rows.length - 1} morts : ${Object.keys(DEATHS).length} avec chronologie, ${rows.length - 1 - Object.keys(DEATHS).length} « Mort » direct.`);
