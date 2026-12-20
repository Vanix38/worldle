// Génère data/politiques-francais.json à partir de :
//  - scripts/politiques/liste.tsv : liste tenue à la main (bord, parti, fonctions, indices, difficulté)
//  - scripts/politiques/wikidata.json : genre, naissance, décès, lieu de naissance (Wikidata, via fr.wikipedia)
// Usage : node scripts/politiques/build.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const UNIVERSE_ID = "politiques-francais";

const wikidata = JSON.parse(readFileSync(join(here, "wikidata.json"), "utf8"));
const rows = readFileSync(join(here, "liste.tsv"), "utf8")
  .split("\n")
  .filter((l) => l.trim() && !l.startsWith("#"))
  .map((l) => l.split("\t"));

export function slug(s) {
  return s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

const BORDS = ["Extrême gauche", "Gauche", "Centre gauche", "Centre", "Centre droit", "Droite", "Extrême droite"];
const FONCTIONS = [
  "Président de la République",
  "Premier ministre",
  "Président d'assemblée",
  "Ministre",
  "Secrétaire d'État",
  "Parlementaire",
  "Élu local",
  "Aucun mandat",
];
const DIFFICULTES = ["Très facile", "Facile", "Moyen", "Difficile", "Impossible"];
const MANDATS = ["Député", "Sénateur", "Député européen", "Maire", "Président de région", "Président de département", "Aucun"];

const errors = [];
const characters = rows.map((r) => {
  const [name, wiki, aliases, bord, parti, fonction, mandats, hint1, hint2, difficulty] = r;
  const wd = wikidata[wiki];
  if (!wd) errors.push(`${name} : pas de données Wikidata`);
  const [g, birth, death, country, region] = wd ?? [];
  const id = slug(name);
  const mandatList = mandats.split("|").filter(Boolean);
  if (!BORDS.includes(bord)) errors.push(`${name} : bord ${bord}`);
  if (!FONCTIONS.includes(fonction)) errors.push(`${name} : fonction ${fonction}`);
  if (!DIFFICULTES.includes(difficulty)) errors.push(`${name} : difficulté ${difficulty}`);
  for (const m of mandatList) if (!MANDATS.includes(m)) errors.push(`${name} : mandat ${m}`);
  if (!existsSync(join(root, "public", "universes", UNIVERSE_ID, "characters", `${id}.webp`)))
    errors.push(`${name} : pas de photo`);
  const birthPlace = country === "France" ? region : country;
  return {
    id,
    name,
    ...(aliases ? { aliases: aliases.split("|") } : {}),
    gender: g === "F" ? "Femme" : "Homme",
    bord,
    party: parti,
    topRole: fonction,
    mandates: mandatList,
    birthYear: Number(birth),
    birthPlace: birthPlace || "?",
    status: death ? "Mort" : "Vivant",
    difficulty,
    background: hint1,
    highlight: hint2,
  };
});

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

const universe = {
  id: UNIVERSE_ID,
  name: "Politiques français",
  category: "personnalites",
  hintInterval: 5,
  gridFields: ["gender", "bord", "party", "topRole", "mandates", "birthPlace", "status"],
  fieldMapping: {
    gender: { header: "Genre", fonction: "Classique", columnWidth: "small", description: "Homme ou Femme." },
    bord: {
      header: "Boussole",
      fonction: "Comparaison",
      arrowAxis: "horizontal",
      order: BORDS,
      description:
        "Position sur l'échiquier politique : Extrême gauche, Gauche, Centre gauche, Centre, Centre droit, Droite, Extrême droite. La flèche ← ou → indique si la personnalité cherchée est plus à gauche ou plus à droite. Parti d'abord (LFI, PCF, écologistes, PS = Gauche ; Renaissance, MoDem = Centre ; Horizons, UDF, UDI = Centre droit ; LR = Droite ; RN, Reconquête = Extrême droite), ajusté pour les sociaux-libéraux (Centre gauche) et les macronistes venus de la droite (Centre droit).",
    },
    party: {
      header: "Parti",
      fonction: "Classique",
      description:
        "Parti actuel ; pour une personnalité morte ou retirée, le parti de sa carrière (sous le nom de l'époque : RPR, UMP, UDF…). « Sans étiquette » si aucun.",
    },
    topRole: {
      header: "Plus haute fonction",
      fonction: "Comparaison",
      order: FONCTIONS,
      description:
        "Plus haute fonction occupée sous la Vᵉ République : Président de la République, Premier ministre, Président d'assemblée (Assemblée nationale ou Sénat), Ministre (ministres délégués compris), Secrétaire d'État, Parlementaire, Élu local, Aucun mandat. La flèche indique si la personnalité cherchée a occupé une fonction plus haute ou plus basse.",
    },
    mandates: {
      header: "Mandats",
      fonction: "Multivalue",
      description:
        "Mandats électifs exercés : Député, Sénateur, Député européen, Maire, Président de région, Président de département. « Aucun » sinon. Orange si au moins un mandat est commun.",
    },
    birthYear: {
      header: "Naissance",
      fonction: "ComparaisonChiffre",
      columnWidth: "small",
      description: "Année de naissance (Wikidata) ; la flèche indique s'il est né avant ou après.",
    },
    birthPlace: {
      header: "Né(e) en",
      fonction: "Classique",
      description: "Région de naissance (régions actuelles, outre-mer compris), ou pays pour les personnes nées à l'étranger (Wikidata).",
    },
    status: { header: "Statut", fonction: "Classique", columnWidth: "small", description: "Vivant ou Mort (décembre 2026)." },
    difficulty: {
      header: "Difficulté",
      fonction: "Comparaison",
      columnWidth: "small",
      order: DIFFICULTES,
      description: "Facilité à reconnaître la personnalité (notoriété).",
    },
    aliases: { header: "Alias", fonction: "Recherche", description: "Surnoms et sigles, utilisés pour la recherche." },
    background: {
      header: "Parcours",
      fonction: "Indice",
      hint: { prompt: "Formation ou métier d'origine", icon: "FaGraduationCap", order: 1 },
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
console.log(`${characters.length} personnalités écrites dans data/${UNIVERSE_ID}.json`);
