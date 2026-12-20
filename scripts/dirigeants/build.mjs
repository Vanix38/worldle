// Génère data/dirigeants-du-monde.json à partir de :
//  - scripts/dirigeants/liste.src : liste tenue à la main (champs séparés par « @ », voir l'en-tête du fichier)
//  - scripts/dirigeants/wikidata.json : [genre, année de naissance, date de décès, photo Commons, QID] par page fr.wikipedia
// Photos : public/universes/dirigeants-du-monde/characters/<id>.webp (image P18 de Wikidata, 300x400).
// Usage : node scripts/dirigeants/build.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const UNIVERSE_ID = "dirigeants-du-monde";

const wikidata = JSON.parse(readFileSync(join(here, "wikidata.json"), "utf8"));
const rows = readFileSync(join(here, "liste.src"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => l.split("@").map((s) => s.trim()));

export function slug(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const FONCTIONS = {
  P: "Président",
  PM: "Premier ministre",
  CH: "Chancelier",
  M: "Monarque",
  PA: "Pape",
  SG: "Secrétaire général",
  GS: "Guide suprême",
};
const REGIMES = {
  DEM: "Démocratie",
  AUT: "Régime autoritaire",
  DIC: "Dictature",
  MON: "Monarchie absolue",
  THE: "Théocratie",
};
const BORDS = {
  EG: "Extrême gauche",
  G: "Gauche",
  CG: "Centre gauche",
  C: "Centre",
  CD: "Centre droit",
  D: "Droite",
  ED: "Extrême droite",
  N: "Aucun bord",
};
const BORD_ORDER = ["EG", "G", "CG", "C", "CD", "D", "ED"].map((k) => BORDS[k]);
const DIFFICULTES = { TF: "Très facile", F: "Facile", M: "Moyen", D: "Difficile", I: "Impossible" };
const CONTINENTS = {
  Amérique: ["États-Unis", "Canada", "Mexique", "Cuba", "Venezuela", "Brésil", "Argentine", "Chili", "Colombie", "Pérou", "Bolivie", "Salvador", "Nicaragua", "Équateur"],
  Europe: ["Royaume-Uni", "France", "Allemagne", "Allemagne de l'Est", "Italie", "Espagne", "Portugal", "Pays-Bas", "Grèce", "Pologne", "Hongrie", "Ukraine", "Russie", "URSS", "Biélorussie", "Yougoslavie", "Roumanie", "Albanie", "Tchéquie", "Suède", "Finlande", "Danemark", "Belgique", "Vatican"],
  Asie: ["Turquie", "Israël", "Palestine", "Iran", "Irak", "Syrie", "Arabie saoudite", "Jordanie", "Qatar", "Émirats arabes unis", "Afghanistan", "Chine", "Taïwan", "Japon", "Corée du Nord", "Corée du Sud", "Inde", "Pakistan", "Bangladesh", "Viêt Nam", "Cambodge", "Indonésie", "Philippines", "Singapour", "Malaisie", "Birmanie", "Thaïlande", "Kazakhstan"],
  Afrique: ["Égypte", "Libye", "Tunisie", "Maroc", "Algérie", "Afrique du Sud", "Zimbabwe", "Ouganda", "RD Congo", "Rwanda", "Sénégal", "Côte d'Ivoire", "Burkina Faso", "Mali", "Ghana", "Éthiopie", "Tanzanie", "Gabon", "Cameroun", "Centrafrique", "Liberia", "Guinée équatoriale", "Tchad", "Soudan", "Guinée"],
  Océanie: ["Australie", "Nouvelle-Zélande"],
};
const continentOf = Object.fromEntries(Object.entries(CONTINENTS).flatMap(([c, ps]) => ps.map((p) => [p, c])));

const errors = [];
const ids = new Set();
const characters = rows.map((f) => {
  if (f.length !== 13) errors.push(`${f[0]} : ${f.length} champs au lieu de 13`);
  const [name, wiki, aliases, pays, fonction, regime, bord, parti, debut, duree, actuel, fait, diff] = f;
  const wd = wikidata[wiki || name];
  if (!wd) errors.push(`${name} : pas de données Wikidata`);
  const [g, , death] = wd ?? [];
  const id = slug(name);
  if (ids.has(id)) errors.push(`${name} : id en double`);
  ids.add(id);
  if (!continentOf[pays]) errors.push(`${name} : pays sans continent ${pays}`);
  for (const [v, map, label] of [
    [fonction, FONCTIONS, "fonction"],
    [regime, REGIMES, "régime"],
    [bord, BORDS, "bord"],
    [diff, DIFFICULTES, "difficulté"],
  ])
    if (!map[v]) errors.push(`${name} : ${label} ${v}`);
  if (!/^\d{4}$/.test(debut) || !/^\d+$/.test(duree)) errors.push(`${name} : début/durée ${debut}/${duree}`);
  if (actuel && death) errors.push(`${name} : marqué au pouvoir mais mort`);
  if (!existsSync(join(root, "public", "universes", UNIVERSE_ID, "characters", `${id}.webp`)))
    errors.push(`${name} : pas de photo`);
  return {
    id,
    name,
    ...(aliases ? { aliases: aliases.split("|") } : {}),
    gender: g === "F" ? "Femme" : "Homme",
    country: pays,
    continent: continentOf[pays],
    role: FONCTIONS[fonction],
    regime: REGIMES[regime],
    bord: BORDS[bord],
    startYear: Number(debut),
    yearsInPower: Number(duree),
    status: actuel ? "Au pouvoir" : death ? "Mort" : "Vivant",
    difficulty: DIFFICULTES[diff],
    party: parti,
    highlight: fait,
  };
});

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const universe = {
  id: UNIVERSE_ID,
  name: "Dirigeants du monde",
  category: "personnalites",
  hintInterval: 5,
  gridFields: ["gender", "country", "continent", "role", "regime", "bord", "status"],
  fieldMapping: {
    gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
    country: {
      header: "Pays",
      fonction: "Classique",
      description: "Pays dirigé (nom de l'époque pour l'URSS, la Yougoslavie et l'Allemagne de l'Est).",
    },
    continent: {
      header: "Continent",
      fonction: "Classique",
      description: "Amérique, Europe, Asie (Moyen-Orient et Turquie compris), Afrique ou Océanie.",
    },
    role: {
      header: "Fonction",
      fonction: "Classique",
      description:
        "Titre principal : Président, Premier ministre, Chancelier, Monarque, Pape, Secrétaire général (dirigeant d'un parti unique communiste) ou Guide suprême (Guide iranien, Caudillo, Guide libyen, dirigeants nord-coréens…).",
    },
    regime: {
      header: "Régime",
      fonction: "Classique",
      description:
        "Nature du régime pendant son pouvoir : Démocratie (monarchies parlementaires comprises), Régime autoritaire, Dictature, Monarchie absolue ou Théocratie (Vatican, Iran).",
    },
    bord: {
      header: "Boussole",
      fonction: "Comparaison",
      arrowAxis: "horizontal",
      order: BORD_ORDER,
      description:
        "Position sur l'échiquier politique (de l'Extrême gauche à l'Extrême droite). La flèche ← ou → indique si le dirigeant cherché est plus à gauche ou plus à droite. Communistes = Extrême gauche, fascistes et dictatures militaires de droite = Extrême droite. « Aucun bord » pour les monarques, papes, guides religieux et régimes sans idéologie claire (pas de flèche).",
    },
    startYear: {
      header: "Arrivée",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Année de sa première arrivée au pouvoir (chef d'État ou de gouvernement) ; la flèche indique s'il est arrivé avant ou après.",
    },
    yearsInPower: {
      header: "Années",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Nombre d'années complètes au pouvoir, tous mandats cumulés (décembre 2026).",
    },
    status: {
      header: "Statut",
      fonction: "Classique",
      columnWidth: "small",
      description: "Au pouvoir (décembre 2026), Vivant ou Mort (Wikidata).",
    },
    difficulty: {
      header: "Difficulté",
      fonction: "Comparaison",
      columnWidth: "small",
      order: Object.values(DIFFICULTES),
      description: "Facilité à reconnaître le dirigeant depuis la France (notoriété).",
    },
    aliases: { header: "Alias", fonction: "Recherche", description: "Surnoms et autres graphies, utilisés pour la recherche." },
    party: {
      header: "Parti",
      fonction: "Indice",
      hint: { prompt: "Parti, mouvement ou dynastie", icon: "FaFlag", order: 1 },
    },
    highlight: {
      header: "Fait marquant",
      fonction: "Indice",
      hint: { prompt: "Fait marquant", icon: "FaLandmark", order: 2 },
    },
  },
  characters,
};

writeFileSync(join(root, "data", `${UNIVERSE_ID}.json`), JSON.stringify(universe, null, 2) + "\n");
console.log(`${characters.length} dirigeants écrits dans data/${UNIVERSE_ID}.json`);
