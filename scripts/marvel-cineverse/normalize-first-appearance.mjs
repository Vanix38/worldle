#!/usr/bin/env node
/**
 * Nettoie data/marvel-cineverse.json (idempotent) :
 * - `firstAppearance` et `hint3` : titres anglais / épisodes du wiki / doublons → libellé FR de
 *   fieldMapping.firstAppearance.order (sinon le filtre « Qu'as-tu déjà vu ? » ne les connaît pas) ;
 * - œuvres hors écran (comics, jeux vidéo) retirées de hint3 ; un perso qui n'a QUE ça est supprimé
 *   (règle Vanix : pas vu à l'écran → retiré) ;
 * - `firstAppearance` = œuvre la plus ancienne de hint3 (ordre de sortie), `hint1` = son année.
 * Lancer : `node scripts/marvel-cineverse/normalize-first-appearance.mjs`
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const FILE = path.join(ROOT, "data/marvel-cineverse.json");
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const order = data.fieldMapping.firstAppearance.order;

/** Libellés ajoutés à l'ordre : [année, libellé, insérer avant (ou null = à la fin)]. */
const NEW_LABELS = [
  ["2006", "Blade : La Série (Saison 1)", null],
  ["2012", "Ghost Rider : L'Esprit de vengeance", null],
  ["2017", "Agents of S.H.I.E.L.D. (Saison 5)", null],
  ["2019", "X-Men : Dark Phoenix", "Spider-Man : Far From Home"],
  ["2025", "Ironheart (Saison 1)", "Les Quatre Fantastiques : Premiers Pas"],
  ["2025", "Eyes of Wakanda (Saison 1)", "Les Quatre Fantastiques : Premiers Pas"],
  ["2026", "Wonder Man (Saison 1)", null],
];
for (const [year, label, before] of NEW_LABELS) {
  const list = (order[year] ??= []);
  if (list.includes(label)) continue;
  const i = before ? list.indexOf(before) : -1;
  if (i === -1) list.push(label);
  else list.splice(i, 0, label);
}

/** Œuvre → libellé de l'ordre. null = pas à l'écran (comics, jeu vidéo) : ignorée. */
const MAP = {
  "X-Men 2": "X-men 2",
  "Punisher : Zone de guerre": "Punisher: War Zone",
  "She-Hulk : Avocate (Saison 1)": "She-Hulk (Saison 1)",
  "She-Hulk: Attorney at Law (Saison 1)": "She-Hulk (Saison 1)",
  "The Fantastic Four: First Steps": "Les Quatre Fantastiques : Premiers Pas",
  "Fantastic Four: First Steps Vol 1 1": null,
  "Dark Phoenix": "X-Men : Dark Phoenix",
  "X-Men: Days of Future Past": "X-Men : Days of Future Past",
  "X-Men: Apocalypse": "X-Men : Apocalypse",
  "X-Men : First Class": "X-Men : Le Commencement",
  "X-Men: First Class": "X-Men : Le Commencement",
  "Les Nouveaux Mutants": "The New Mutants",
  "Les Quatre Fantastiques": "4 Fantastiques",
  "Les 4 Fantastiques": "4 Fantastiques",
  "Fantastic Four (2005 film)": "4 Fantastiques",
  "Fantastic Four: Rise of the Silver Surfer": "Les 4 Fantastiques et le Surfer d'Argent",
  "Venom : The Last Dance": "Venom: The Last Dance",
  "Kraven the Hunter": "Kraven le Chasseur",
  // Web-série du Daily Bugle (SSU d'après le wiki) : rattachée au premier film SSU de 2022.
  "TheDailyBugle.net (web series) Season 3 1": "Morbius",
  "Venom (Sony) Vol 1 1": null,
  "Spider-Man (2002 film)": "Spider-Man",
  "Spider-Man 2: News Report": "Spider-Man 2",
  "The Amazing Spider-Man (2012 film)": "The Amazing Spider-Man",
  "The Amazing Spider-Man: The Movie Vol 1 1": null,
  "Daily Bugle TV 'Spider-Man' Exclusive": "The Amazing Spider-Man",
  "The Amazing Spider-Man : Le Destin d'un héros": "The Amazing Spider-Man 2",
  "Spider-Man: Across the Spider-Verse": "Spider-Man : Across the Spider-Verse",
  "Spider-Man: Into the Spider-Verse": "Spider-Man : New Generation",
  "Blade (1998 film)": "Blade",
  "Blade: Trinity": "Blade : Trinity",
  "Blade: The Series (Saison 1)": "Blade : La Série (Saison 1)",
  "Blade (video game)": null,
  "Ghost Rider: Spirit of Vengeance": "Ghost Rider : L'Esprit de vengeance",
  "Ghost Rider (video game)": null,
  "The Punisher": "Le Punisher",
  "The Punisher (2004 film)": "Le Punisher",
  "Man-Thing": "Homme-Chose",
  "Guardians of the Galaxy": "Les Gardiens de la Galaxie",
  "Guardians of the Galaxy Vol. 2": "Les Gardiens de la Galaxie Vol. 2",
  "Guardians of the Galaxy Vol. 3": "Les Gardiens de la Galaxie Vol. 3",
  "Guardians' Inferno": "Les Gardiens de la Galaxie Vol. 2",
  "The Guardians of the Galaxy Holiday Special": "Les Gardiens de la Galaxie : Les Fêtes des Fêtes",
  "Les Gardiens de la Galaxie : Joyeuses Fêtes": "Les Gardiens de la Galaxie : Les Fêtes des Fêtes",
  "Cloak & Dagger (Saison 1)": "Marvel’s Cloak & Dagger (Saison 1)",
  "Cloak & Dagger (Saison 2)": "Marvel’s Cloak & Dagger (Saison 2)",
  "Inhumans (Saison 1)": "Marvel’s Inhumans (Saison 1)",
  "Runaways (Saison 1)": "Marvel’s Runaways (Saison 1)",
  "Runaways (Saison 2)": "Marvel’s Runaways (Saison 2)",
  "Runaways (Saison 3)": "Marvel’s Runaways (Saison 3)",
  "Captain America: First Vengeance": null,
  "The Avengers Prelude: Fury's Big Week": null,
  "Doctor Strange Prelude": null,
  "Doctor Strange Prelude Infinite Comic": null,
  "Ant-Man Prelude": null,
  "Iron Man 2: Public Identity": null,
  // Courts / web-séries à l'écran : rattachés à l'œuvre liée.
  "The Punisher: One Last Kill": "Le Punisher (Saison 2)",
  "Marvel One-Shot : Item 47": "Avengers",
  "Marvel One-Shot: All Hail the King": "Thor : Le Monde des Ténèbres",
  "WHIH Newsfront (Saison 1)": "Ant-Man",
  "WHIH Newsfront (Saison 2)": "Captain America : Civil War",
  "Ant-Man and the Wasp": "Ant-Man et la Guêpe",
  "The Falcon and The Winter Soldier (Saison 1)": "Falcon et le Soldat de l'Hiver (Saison 1)",
  "The Falcon and The Winter Soldier": "Falcon et le Soldat de l'Hiver (Saison 1)",
  "Avengers: Age of Ultron": "Avengers : L'ère d'Ultron",
  "Captain America: The Winter Soldier": "Captain America : Le Soldat de l'Hiver",
  "Thor: The Dark World": "Thor : Le Monde des Ténèbres",
  "The Incredible Hulk": "L'Incroyable Hulk",
  "Shang-Chi and the Legend of the Ten Rings": "Shang-Chi et la Légende des Dix Anneaux",
  "Daredevil: Born Again (Saison 1)": "Daredevil : Born Again (Saison 1)",
  "Black Panther: Wakanda Forever": "Black Panther : Wakanda Forever",
  "Your Friendly Neighborhood Spider-Man (Saison 1)": "Ton Ami du Quartier Spider-Man (Saison 1)",
};

const labels = [];
const yearOf = {};
for (const [year, list] of Object.entries(order)) for (const l of list) (labels.push(l), (yearOf[l] = year));
const rank = Object.fromEntries(labels.map((l, i) => [l, i]));

function norm(work) {
  if (work in rank) return work;
  if (work in MAP) return MAP[work];
  let m;
  if ((m = work.match(/^What If\.\.\.\? \(animated series\) Season (\d+)/))) return `What If...? (Saison ${m[1]})`;
  if (/^Your Friendly Neighborhood Spider-Man \(TV series\)/.test(work)) return "Ton Ami du Quartier Spider-Man (Saison 1)";
  if (/^Your Friendly Neighborhood Spider-Man Vol /.test(work)) return null;
  if (/^Blade: The Series Season 1/.test(work)) return "Blade : La Série (Saison 1)";
  if (/^Man-Thing Vol /.test(work)) return null;
  throw new Error(`Œuvre inconnue : ${work}`);
}

const removed = [];
let changed = 0;
data.characters = data.characters.filter((c) => {
  const works = [...new Set([c.firstAppearance, ...c.hint3.split(", ")].map(norm).filter(Boolean))];
  works.sort((a, b) => rank[a] - rank[b]);
  if (!works.length) {
    removed.push(`${c.name} (${c.firstAppearance})`);
    return false;
  }
  const before = JSON.stringify([c.firstAppearance, c.hint1, c.hint3]);
  c.firstAppearance = works[0];
  c.hint1 = yearOf[works[0]];
  c.hint3 = works.join(", ");
  if (JSON.stringify([c.firstAppearance, c.hint1, c.hint3]) !== before) changed++;
  return true;
});

fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`${changed} persos corrigés, ${removed.length} retirés (pas à l'écran) → ${data.characters.length} persos`);
for (const r of removed) console.log("  - " + r);
