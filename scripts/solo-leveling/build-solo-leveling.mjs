#!/usr/bin/env node
/**
 * Construit data/solo-leveling.json (Solo Leveling, anime seulement : saison 1 (ép. 1-12)
 * + saison 2 « Arise from the Shadow » (ép. 13-25) ; règle de Vanix : persos vus dans l'anime,
 * pas les simples mentions, pas de perso sans image).
 *
 * Source : scripts/solo-leveling/roster.txt, écrit à la main d'après solo-leveling.fandom.com
 * (sections « Appearances » des pages d'épisode + champ Debut {{AN}} des infobox).
 * Une ombre (Igris, Tusk, Kaisel, Beru, Iron…) = le même perso que la créature d'origine ;
 * son statut passe à « Ombre » à l'épisode où Jinwoo l'extrait.
 *
 * Syntaxe des champs à chronologie (rang, classe, affiliation) : « A>B@19 » = A puis B à partir
 * de l'épisode 19 ; « / » sépare plusieurs valeurs. Statut : vide = Vivant, « Mort » / « Ombre »
 * = dès la 1re apparition, « M@6 » = meurt à l'ép. 6, « M@24,O@25 » = meurt puis devient ombre.
 * Usage : node scripts/solo-leveling/build-solo-leveling.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(DIR, "..", "..");
const OUT = path.join(ROOT, "data", "solo-leveling.json");
const IMG = path.join(ROOT, "public", "universes", "solo-leveling", "characters");

const ep = (n) => `Épisode ${n}`;
const order = {
  "Saison 1": Array.from({ length: 12 }, (_, i) => ep(i + 1)),
  "Saison 2 : Arise from the Shadow": Array.from({ length: 13 }, (_, i) => ep(i + 13)),
};
const flatOrder = Object.values(order).flat();
const rankIdx = (lab) => flatOrder.indexOf(lab);

const ARCS = [
  ["Arc du double donjon", 1, 2],
  ["Arc du réveil", 3, 4],
  ["Arc de la trahison de Hwang Dongsuk", 5, 6],
  ["Arc du donjon des prisonniers", 7, 9],
  ["Arc du raid de Yoo Jinho", 10, 10],
  ["Arc du changement de classe", 11, 12],
  ["Arc de la porte rouge", 13, 14],
  ["Arc du Château du démon", 15, 15],
  ["Arc de la réévaluation", 16, 16],
  ["Arc de la Guilde des Chasseurs", 17, 18],
  ["Arc du retour au Château du démon", 19, 20],
  ["Arc de l'île de Jeju", 21, 25],
];
const arcOf = (n) => ARCS.find(([, a, b]) => a <= n && n <= b)[0];

const RANKS = ["Aucun", "Rang E", "Rang D", "Rang C", "Rang B", "Rang A", "Rang S", "Niveau national"];

const one = (v) => {
  const a = v.split("/").map((s) => s.trim()).filter(Boolean);
  return a.length === 1 ? a[0] : a;
};
/** « A>B@19 » → { value: A, timeline: [{value:A},{value:B,from:"Épisode 19"}] } */
function timed(raw, id, first) {
  const parts = raw.split(">");
  const steps = parts.map((p, i) => {
    if (i === 0) return { value: one(p) };
    const [v, n] = p.split("@");
    if (!n || Number(n) <= first) throw new Error(`${id} : étape « ${p} » invalide`);
    return { value: one(v), from: ep(Number(n)) };
  });
  return { value: steps[0].value, timeline: steps.length > 1 ? steps : null };
}

const characters = [];
for (const line of fs.readFileSync(path.join(DIR, "roster.txt"), "utf8").split("\n")) {
  if (!line.trim() || line.startsWith("#")) continue;
  const f = line.split("|");
  if (f.length !== 14) throw new Error(`Ligne invalide (${f.length} champs) : ${line}`);
  const [id, name, aliases, gender, race, rank, cls, affiliation, country, firstEp, status, role, ability, difficulty] = f;
  const first = Number(firstEp);
  if (!(first >= 1 && first <= 25)) throw new Error(`${id} : épisode ${firstEp}`);
  if (!fs.existsSync(path.join(IMG, `${id}.webp`))) throw new Error(`${id} : pas d'image`);
  const c = {
    id,
    name,
    aliases: aliases
      .split(",")
      .map((s) => s.trim())
      .filter((a) => a && a !== "—" && a !== name),
    gender,
    race,
  };
  const r = timed(rank, id, first);
  for (const v of [r.value].concat((r.timeline ?? []).map((s) => s.value)))
    if (v !== "?" && !RANKS.includes(v)) throw new Error(`${id} : rang ${v}`);
  c.rank = r.value;
  const k = timed(cls, id, first);
  c.class = k.value;
  const a = timed(affiliation, id, first);
  c.affiliation = a.value;
  c.country = country;
  c.firstAppearance = ep(first);

  // Statut
  let st = "Vivant";
  const stl = [];
  if (status === "Mort" || status === "Ombre") st = status;
  else if (status) {
    stl.push({ value: "Vivant" });
    for (const s of status.split(",")) {
      const [t, n] = s.split("@");
      if (Number(n) <= first && t !== "O") throw new Error(`${id} : statut ${s}`);
      const value = t === "M" ? "Mort" : "Ombre";
      if (Number(n) === first) {
        stl.length = 0;
        stl.push({ value });
      } else stl.push({ value, from: ep(Number(n)) });
    }
    st = stl[0].value;
  }
  c.status = st;
  c.role = role;
  c.ability = ability;
  c.arc = arcOf(first);
  c.difficulty = difficulty;
  if (r.timeline) c.rankTimeline = r.timeline;
  if (k.timeline) c.classTimeline = k.timeline;
  if (a.timeline) c.affiliationTimeline = a.timeline;
  if (stl.length > 1) c.statusTimeline = stl;
  characters.push(c);
}
const ids = new Set();
for (const c of characters) {
  if (ids.has(c.id)) throw new Error(`id en double : ${c.id}`);
  ids.add(c.id);
}

const fieldMapping = {
  gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme, Femme ou Inconnu (la plupart des monstres)." },
  race: {
    header: "Race",
    fonction: "Classique",
    columnWidth: "small",
    description: "Humain, Bête magique, Démon, Fourmi, Orc, Elfe des glaces, Dragon, Mort-vivant, Humanoïde, Statue ou Monarque. Une ombre garde la race de la créature d'origine.",
  },
  rank: {
    header: "Rang",
    fonction: "Comparaison",
    columnWidth: "small",
    description: "Rang de chasseur (ou rang de la créature d'après le wiki) : de E à S, puis Niveau national. « Aucun » pour les non-chasseurs, « ? » si inconnu. Sans spoiler : le rang de Jinwoo change avec ta progression.",
    order: RANKS,
  },
  class: {
    header: "Classe",
    fonction: "Classique",
    columnWidth: "small",
    description: "Classe de chasseur : Combattant, Mage, Assassin, Tank, Soigneur, Ranger, Nécromancien… « Aucune » pour les non-chasseurs et les monstres, « ? » si inconnue.",
  },
  affiliation: {
    header: "Affiliation",
    fonction: "Multivalue",
    description: "Guildes (Chasseurs, Tigre blanc, Fiend, Draw Sword…), Associations, Armée des ombres, Château du démon, Raid de Jeju… Orange si une affiliation est commune.",
  },
  country: {
    header: "Pays",
    fonction: "Classique",
    columnWidth: "small",
    description: "Corée du Sud, Japon, États-Unis, Chine, ou « Autre monde » pour les créatures venues des portails.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    fonction: "Comparaison",
    columnWidth: "medium",
    description: "Premier épisode de l'anime où le perso apparaît, même brièvement (flèche avant/après).",
    order,
  },
  status: {
    header: "Statut",
    fonction: "Classique",
    columnWidth: "small",
    description: "Vivant, Mort ou Ombre (extrait par Jinwoo). Sans spoiler : un changement n'apparaît qu'une fois l'épisode où il arrive coché dans ta progression.",
  },
  role: { header: "Rôle", fonction: "Indice", hint: { prompt: "Rôle", icon: "FaUserTag", order: 1 } },
  ability: { header: "Capacité", fonction: "Indice", hint: { prompt: "Capacité", icon: "FaBolt", order: 2 } },
  arc: { header: "Arc", fonction: "Indice", hint: { prompt: "Arc de sa 1ʳᵉ apparition", icon: "FaBookOpen", order: 3 }, order: ARCS.map((a) => a[0]) },
  difficulty: {
    header: "Difficulté",
    fonction: "Comparaison",
    columnWidth: "small",
    order: ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"],
  },
  aliases: { header: "Alias", fonction: "Recherche" },
};

const prevalence = {};
for (const key of Object.keys(fieldMapping)) {
  const filled = characters.filter((c) => {
    const v = c[key];
    return v !== undefined && v !== "" && v !== "?" && !(Array.isArray(v) && v.length === 0);
  }).length;
  prevalence[key] = Math.round((filled / characters.length) * 1000) / 1000;
}

const data = {
  id: "solo-leveling",
  name: "Solo Leveling",
  hintInterval: 5,
  fieldMapping,
  fieldPrevalence: prevalence,
  characters: characters.sort((a, b) => a.name.localeCompare(b.name, "fr")),
};
fs.writeFileSync(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`${characters.length} persos → ${path.relative(ROOT, OUT)}`);
