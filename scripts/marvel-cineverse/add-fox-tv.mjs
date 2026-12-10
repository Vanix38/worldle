#!/usr/bin/env node
/**
 * Ajoute à data/marvel-cineverse.json (idempotent) :
 * - les persos des séries Fox Legion (Terre-17040) et The Gifted (Terre-17372), franchise « Fox X-Men » ;
 * - les persos des 4 Fantastiques de 2015 (Fant4stic, Terre-15866), franchise « Fox Fantastiques ».
 * Source : Marvel Database (fandom), listes d'apparitions par épisode + catégories de statut.
 * Statut sans spoiler : `statusTimeline` (« En Vie » puis « Décédé » à partir de la saison de la mort)
 * quand le perso meurt après sa saison d'arrivée.
 * Persos hors écran ou sans photo ignorés (personnalités de David, Stan Lee, figurants d'un épisode).
 * Ensuite : `node scripts/marvel-cineverse/normalize-first-appearance.mjs && npm run marvel-cineverse:split`.
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const FILE = path.join(ROOT, "data/marvel-cineverse.json");
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const order = data.fieldMapping.firstAppearance.order;

const L = (n) => `Legion (Saison ${n})`;
const G = (n) => `The Gifted (Saison ${n})`;
const FF15 = "Les 4 Fantastiques (2015)";

/** [année, libellé, insérer avant (null) / après (préfixe "+")] */
const NEW_LABELS = [
  ["2015", FF15, "+Ant-Man"],
  ["2017", L(1), "Logan"],
  ["2017", G(1), "Thor : Ragnarok"],
  ["2018", L(2), "+Black Panther"],
  ["2018", G(2), "Venom"],
  ["2019", L(3), "+X-Men : Dark Phoenix"],
];
for (const [year, label, ref] of NEW_LABELS) {
  const list = (order[year] ??= []);
  if (list.includes(label)) continue;
  const after = ref.startsWith("+");
  const i = list.indexOf(after ? ref.slice(1) : ref);
  if (i === -1) throw new Error(`Libellé de référence introuvable : ${ref}`);
  list.splice(after ? i + 1 : i, 0, label);
}
const YEAR = { [L(1)]: "2017", [L(2)]: "2018", [L(3)]: "2019", [G(1)]: "2017", [G(2)]: "2018", [FF15]: "2015" };

const SHOW = {
  legion: { tag: "legion", earth: 17040, label: L, universe: "Fox X-Men" },
  gifted: { tag: "the_gifted", earth: 17372, label: G, universe: "Fox X-Men" },
  ff: { tag: "fox_fantastiques", earth: 15866, universe: "Fox Fantastiques" },
};

/**
 * slug (= nom de l'image), show, nom affiché, alias, espèce, genre, affiliation, capacités,
 * alignement, difficulté, acteur, saisons [première, dernière], statut, mort à partir de la saison.
 */
const ROWS = [
  // ── Legion ──
  ["david_haller", "legion", "David Haller", ["Legion", "David"], "Mutant", "Homme", "Summerland", ["Psioniques", "Téléportation", "Energétiques"], "neutre", "Facile", "Dan Stevens", [1, 3], "Décédé", 3],
  ["sydney_barrett", "legion", "Sydney Barrett", ["Syd", "Syd Barrett"], "Mutant", "Femme", "Summerland", ["Psioniques"], "gentil", "Moyen", "Rachel Keller", [1, 3], "Décédé", 3],
  ["lenore_busker", "legion", "Lenore Busker", ["Lenny", "Lenny Busker"], "Humain", "Femme", "Indépendant(e)", ["Aucune"], "méchant", "Moyen", "Aubrey Plaza", [1, 3], "Décédé"],
  ["amahl_farouk", "legion", "Amahl Farouk", ["Le Roi d'Ombre", "Shadow King", "Farouk"], "Mutant", "Homme", "Indépendant(e)", ["Psioniques"], "méchant", "Moyen", "Navid Negahban", [1, 3], "Décédé", 3],
  ["clark_debussy", "legion", "Clark DeBussy", ["Clark"], "Humain", "Homme", "Division 3", ["Militaires"], "neutre", "Difficile", "Hamish Linklater", [1, 3], "Décédé", 3],
  ["eye_walter", "legion", "L'Œil", ["The Eye", "Walter"], "Mutant", "Homme", "Division 3", ["Métamorphose"], "méchant", "Impossible", "Mackenzie Gray", [1, 1], "Décédé"],
  ["dennis_kissinger", "legion", "Dennis Kissinger", ["Dr Kissinger"], "Humain", "Homme", "Hôpital psychiatrique Clockworks", ["Aucune"], "neutre", "Impossible", "David Ferry", [1, 1], "Inconnu"],
  ["philly", "legion", "Philly", [], "Humain", "Femme", "Hôpital psychiatrique Clockworks", ["Aucune"], "neutre", "Impossible", "Ellie Araiza", [1, 1], "Inconnu"],
  ["melanie_bird", "legion", "Melanie Bird", ["Melanie"], "Humain", "Femme", "Summerland", ["Intellectuelles"], "gentil", "Difficile", "Jean Smart", [1, 3], "En Vie"],
  ["kerry_loudermilk", "legion", "Kerry Loudermilk", ["Kerry"], "Mutant", "Femme", "Summerland", ["Arts Martiaux", "Dédoublement"], "gentil", "Difficile", "Amber Midthunder", [1, 3], "Décédé", 3],
  ["ptonomy_wallace", "legion", "Ptonomy Wallace", ["Ptonomy"], "Mutant", "Homme", "Summerland", ["Psioniques"], "gentil", "Difficile", "Jeremie Harris", [1, 3], "Inconnu"],
  ["amy_haller", "legion", "Amy Haller", ["Amy"], "Humain", "Femme", "Civil", ["Aucune"], "gentil", "Difficile", "Katie Aselton", [1, 3], "Décédé", 2],
  ["ben", "legion", "Ben (Legion)", ["Ben"], "Humain", "Homme", "Civil", ["Aucune"], "neutre", "Impossible", "Ryan Caldwell", [1, 2], "Décédé", 2],
  ["cary_loudermilk", "legion", "Cary Loudermilk", ["Cary"], "Mutant", "Homme", "Summerland", ["Intellectuelles", "Dédoublement"], "gentil", "Difficile", "Bill Irwin", [1, 3], "Décédé", 3],
  ["oliver_bird", "legion", "Oliver Bird", ["Oliver"], "Mutant", "Homme", "Summerland", ["Psioniques"], "neutre", "Difficile", "Jemaine Clement", [1, 3], "En Vie"],
  ["rudy", "legion", "Rudy", [], "Mutant", "Homme", "Summerland", ["Psioniques"], "gentil", "Impossible", "Brad Mann", [1, 1], "Décédé"],
  ["charles_xavier", "legion", "Charles Xavier (Legion)", ["Professeur X", "Charles Xavier"], "Mutant", "Homme", "Indépendant(e)", ["Psioniques"], "gentil", "Moyen", "Harry Lloyd", [1, 3], "Inconnu"],
  ["gabrielle_xavier", "legion", "Gabrielle Xavier", ["Gabrielle Haller", "Gabrielle"], "Humain", "Femme", "Civil", ["Aucune"], "gentil", "Difficile", "Stephanie Corneliussen", [1, 3], "Inconnu"],
  ["daniel_bohr_debussy", "legion", "Daniel Bohr-DeBussy", ["Daniel"], "Humain", "Homme", "Civil", ["Aucune"], "neutre", "Impossible", "Keir O'Donnell", [1, 3], "Inconnu"],
  ["admiral_fukyama", "legion", "Amiral Fukyama", ["Admiral Fukyama", "Fukyama"], "Humain", "Homme", "Division 3", ["Psioniques", "Technologiques"], "neutre", "Impossible", "Marc Oka", [2, 3], "Inconnu"],
  ["joan_barrett", "legion", "Joan Barrett", ["Joan"], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Stephanie Weir", [2, 3], "En Vie"],
  ["jia_yi", "legion", "Jia-Yi", ["Switch"], "Mutant", "Femme", "Summerland", ["Téléportation"], "gentil", "Difficile", "Lauren Tsai", [3, 3], "En Vie"],
  // ── The Gifted ──
  ["clarice_fong", "gifted", "Clarice Fong", ["Blink", "Clarice"], "Mutant", "Femme", "Clandestinité mutante", ["Téléportation"], "gentil", "Moyen", "Jamie Chung", [1, 2], "En Vie"],
  ["marcos_diaz", "gifted", "Marcos Diaz", ["Eclipse", "Marcos"], "Mutant", "Homme", "Clandestinité mutante", ["Energétiques"], "gentil", "Moyen", "Sean Teale", [1, 2], "En Vie"],
  ["john_proudstar", "gifted", "John Proudstar", ["Thunderbird", "John"], "Mutant", "Homme", "Clandestinité mutante", ["Surhumaines"], "gentil", "Moyen", "Blair Redford", [1, 2], "En Vie"],
  ["lorna_dane", "gifted", "Lorna Dane", ["Polaris", "Lorna"], "Mutant", "Femme", "Cercle des Inners", ["Energétiques"], "neutre", "Moyen", "Emma Dumont", [1, 2], "En Vie"],
  ["andrew_strucker", "gifted", "Andy Strucker", ["Andrew Strucker", "Andy"], "Mutant", "Homme", "Cercle des Inners", ["Psioniques"], "neutre", "Difficile", "Percy Hynes White", [1, 2], "En Vie"],
  ["lauren_strucker", "gifted", "Lauren Strucker", ["Lauren"], "Mutant", "Femme", "Clandestinité mutante", ["Energétiques"], "gentil", "Difficile", "Natalie Alyn Lind", [1, 2], "En Vie"],
  ["reed_strucker", "gifted", "Reed Strucker", ["Reed"], "Mutant", "Homme", "Clandestinité mutante", ["Energétiques"], "gentil", "Difficile", "Stephen Moyer", [1, 2], "Décédé", 2],
  ["caitlin_strucker", "gifted", "Caitlin Strucker", ["Caitlin"], "Humain", "Femme", "Clandestinité mutante", ["Aucune"], "gentil", "Difficile", "Amy Acker", [1, 2], "En Vie"],
  ["carla_jackson", "gifted", "Carla Jackson", [], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Toks Olagundoye", [1, 1], "En Vie"],
  ["shatter", "gifted", "Shatter", [], "Mutant", "Homme", "Clandestinité mutante", ["Surhumaines"], "gentil", "Impossible", "Jermaine Rivers", [1, 2], "Décédé", 2],
  ["teresia_karisik", "gifted", "Sage", ["Teresia Karisik", "Tess"], "Mutant", "Femme", "Cercle des Inners", ["Intellectuelles"], "neutre", "Difficile", "Hayley Lovitt", [1, 2], "Décédé", 2],
  ["pedro", "gifted", "Pedro", [], "Mutant", "Homme", "Clandestinité mutante", ["Psioniques"], "gentil", "Impossible", "Dinarte de Freitas", [1, 2], "En Vie"],
  ["jace_turner", "gifted", "Jace Turner", ["Agent Turner"], "Humain", "Homme", "Sentinel Services", ["Militaires", "Policières"], "méchant", "Difficile", "Coby Bell", [1, 2], "En Vie"],
  ["ed_weeks", "gifted", "Ed Weeks", ["Agent Weeks"], "Humain", "Homme", "Sentinel Services", ["Policières"], "méchant", "Impossible", "Joe Nemmers", [1, 2], "Décédé", 2],
  ["fade_tex", "gifted", "Fade", ["Tex"], "Mutant", "Homme", "Cercle des Inners", ["Energétiques"], "méchant", "Impossible", "Jeff Daniel Phillips", [1, 2], "Décédé", 2],
  ["sonya_simonson", "gifted", "Sonya Simonson", ["Dreamer", "Sonya"], "Mutant", "Femme", "Clandestinité mutante", ["Psioniques"], "gentil", "Difficile", "Elena Satine", [1, 1], "Décédé"],
  ["ellen_strucker", "gifted", "Ellen Strucker", ["Ellen"], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Sharon Gless", [1, 1], "En Vie"],
  ["roderick_campbell", "gifted", "Roderick Campbell", ["Dr Campbell"], "Humain", "Homme", "Trask Industries", ["Sciences"], "méchant", "Difficile", "Garret Dillahunt", [1, 1], "Décédé"],
  ["paula_turner", "gifted", "Paula Turner", ["Paula"], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Frances Turner", [1, 2], "En Vie"],
  ["trader_harry", "gifted", "Trader", ["Harry"], "Mutant", "Homme", "Clandestinité mutante", ["Psioniques"], "neutre", "Impossible", "D. James Jones", [1, 1], "En Vie"],
  ["augustus_madison", "gifted", "Augustus Madison", ["Pulse", "Gus"], "Mutant", "Homme", "Clandestinité mutante", ["Anti-Pouvoir"], "gentil", "Impossible", "Zach Roerig", [1, 1], "Décédé"],
  ["carmen_guerra", "gifted", "Carmen Guerra", ["Carmen"], "Humain", "Femme", "Cartel de Guerra", ["Direction criminelle"], "méchant", "Impossible", "Michelle Veintimilla", [1, 1], "En Vie"],
  ["wes", "gifted", "Wes", [], "Mutant", "Homme", "Clandestinité mutante", ["Psioniques"], "gentil", "Impossible", "Danny Ramirez", [1, 1], "En Vie"],
  ["naya", "gifted", "Naya", [], "Mutant", "Femme", "Clandestinité mutante", ["Hydrokinésiques"], "gentil", "Impossible", "Jessi Goei", [1, 2], "En Vie"],
  ["grace_turner", "gifted", "Grace Turner", ["Grace"], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Ayla Ross", [1, 1], "Décédé"],
  ["esme_frost", "gifted", "Esme Frost", ["Esme", "Sœurs Frost"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "méchant", "Moyen", "Skyler Samuels", [1, 2], "En Vie"],
  ["sophie_frost", "gifted", "Sophie Frost", ["Sophie", "Sœurs Frost"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "neutre", "Difficile", "Skyler Samuels", [1, 2], "En Vie"],
  ["phoebe_frost", "gifted", "Phoebe Frost", ["Phoebe", "Sœurs Frost"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "méchant", "Difficile", "Skyler Samuels", [1, 2], "En Vie"],
  ["otto_strucker", "gifted", "Otto Strucker", ["Otto"], "Mutant", "Homme", "Indépendant(e)", ["Energétiques"], "neutre", "Impossible", "Ethan McDowell", [1, 1], "Décédé"],
  ["andreas_von_strucker", "gifted", "Andreas von Strucker", ["Fenris"], "Mutant", "Homme", "Hellfire Club", ["Energétiques"], "méchant", "Difficile", "Carsten Norgaard", [1, 2], "En Vie"],
  ["andrea_von_strucker", "gifted", "Andrea von Strucker", ["Fenris"], "Mutant", "Femme", "Hellfire Club", ["Energétiques"], "méchant", "Impossible", "Julia Farino", [1, 1], "Décédé"],
  ["evangeline_whedon", "gifted", "Evangeline Whedon", ["Evangeline"], "Mutant", "Femme", "Clandestinité mutante", ["Métamorphose"], "gentil", "Impossible", "Erinn Ruth", [1, 2], "Décédé", 2],
  ["reeva_payge", "gifted", "Reeva Payge", ["Reeva"], "Mutant", "Femme", "Cercle des Inners", ["Energétiques"], "méchant", "Moyen", "Grace Byers", [2, 2], "Décédé"],
  ["erg_leo", "gifted", "Erg", ["Leo"], "Mutant", "Homme", "Morlocks", ["Energétiques"], "gentil", "Impossible", "Michael Luwoye", [2, 2], "En Vie"],
  ["sebastian_diaz", "gifted", "Sebastián Diaz", ["Sebastian Diaz"], "Humain", "Homme", "Cartel de Guerra", ["Direction criminelle"], "méchant", "Impossible", "Andres Perez-Molina", [2, 2], "En Vie"],
  ["ted_wilson", "gifted", "Ted Wilson", [], "Humain", "Homme", "Purificateurs", ["Aucune"], "méchant", "Impossible", "Tom O'Keefe", [2, 2], "Décédé"],
  ["rebecca_hoover", "gifted", "Rebecca Hoover", ["Rebecca"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "méchant", "Impossible", "Anjelica Bette Fellini", [2, 2], "Décédé"],
  ["celeste_frost", "gifted", "Celeste Frost", ["Celeste", "Sœurs Frost"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "méchant", "Impossible", "Skyler Samuels", [2, 2], "Décédé"],
  ["mindee_frost", "gifted", "Mindee Frost", ["Mindee", "Sœurs Frost"], "Mutant", "Femme", "Cercle des Inners", ["Psioniques"], "méchant", "Impossible", "Skyler Samuels", [2, 2], "Décédé"],
  ["benazir_kaur", "gifted", "Benazir Kaur", ["Benazir"], "Mutant", "Femme", "Clandestinité mutante", ["Aucune"], "gentil", "Impossible", "Agam Darshi", [2, 2], "Décédé"],
  ["benedict_ryan", "gifted", "Benedict Ryan", [], "Humain", "Homme", "Purificateurs", ["Politiques"], "méchant", "Difficile", "Peter Gallagher", [2, 2], "En Vie"],
  ["madeline_risman", "gifted", "Madeline Risman", [], "Humain", "Femme", "Purificateurs", ["Politiques"], "méchant", "Impossible", "Kate Burton", [2, 2], "En Vie"],
  // ── Les 4 Fantastiques (2015) ──
  ["reed_richards", "ff", "Reed Richards (2015)", ["Monsieur Fantastique", "Mister Fantastic", "Reed Richards"], "Humain", "Homme", "4 Fantastiques", ["Surhumaines", "Intellectuelles"], "gentil", "Facile", "Miles Teller", null, "En Vie"],
  ["benjamin_grimm", "ff", "Ben Grimm (2015)", ["La Chose", "The Thing", "Ben Grimm"], "Humain", "Homme", "4 Fantastiques", ["Surhumaines"], "gentil", "Facile", "Jamie Bell", null, "En Vie"],
  ["susan_storm", "ff", "Susan Storm (2015)", ["La Femme invisible", "Invisible Woman", "Sue Storm", "Susan Storm"], "Humain", "Femme", "4 Fantastiques", ["Energétiques", "Intellectuelles"], "gentil", "Facile", "Kate Mara", null, "En Vie"],
  ["jonathan_storm", "ff", "Johnny Storm (2015)", ["La Torche humaine", "Human Torch", "Johnny Storm"], "Humain", "Homme", "4 Fantastiques", ["Pyrokinésiques"], "gentil", "Facile", "Michael B. Jordan", null, "En Vie"],
  ["victor_von_doom", "ff", "Victor von Doom (2015)", ["Fatalis", "Doctor Doom", "Victor von Doom"], "Humain", "Homme", "Fondation Baxter", ["Psioniques", "Energétiques"], "méchant", "Facile", "Toby Kebbell", null, "Décédé"],
  ["franklin_storm", "ff", "Franklin Storm", ["Dr Storm"], "Humain", "Homme", "Fondation Baxter", ["Sciences"], "gentil", "Moyen", "Reg E. Cathey", null, "Décédé"],
  ["harvey_allen", "ff", "Harvey Allen", ["Dr Allen"], "Humain", "Homme", "Fondation Baxter", ["Politiques"], "méchant", "Difficile", "Tim Blake Nelson", null, "Décédé"],
  ["mr_kenny", "ff", "M. Kenny", ["Mr. Kenny"], "Humain", "Homme", "Civil", ["Aucune"], "neutre", "Impossible", "Dan Castellaneta", null, "Inconnu"],
  ["jimmy_grimm", "ff", "Jimmy Grimm", [], "Humain", "Homme", "Civil", ["Aucune"], "méchant", "Impossible", "Chet Hanks", null, "Inconnu"],
  ["elsie_grimm", "ff", "Elsie Grimm", [], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "", null, "Inconnu"],
  ["evelyn_richards", "ff", "Evelyn Richards", [], "Humain", "Femme", "Civil", ["Aucune"], "neutre", "Impossible", "Mary-Pat Green", null, "Inconnu"],
  ["mr_richards", "ff", "M. Richards", ["Mr. Richards"], "Humain", "Homme", "Civil", ["Aucune"], "neutre", "Impossible", "Tim Heidecker", null, "Inconnu"],
];

const initials = (name) =>
  name
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/^(M\.|L')\s*/, "")
    .trim()
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + ".")
    .join("");

const byId = new Map(data.characters.map((c, i) => [c.id, i]));
let added = 0;
let updated = 0;
for (const [slug, showKey, name, aliases, species, gender, affiliation, abilities, alignment, difficulty, actor, seasons, status, deathSeason] of ROWS) {
  const show = SHOW[showKey];
  const id = `${slug}-${show.tag}-${show.earth}`;
  if (!fs.existsSync(path.join(ROOT, "public/universes/marvel-cineverse/characters", `${id}.webp`))) {
    throw new Error(`Image manquante : ${id}`);
  }
  const works = seasons ? Array.from({ length: seasons[1] - seasons[0] + 1 }, (_, i) => show.label(seasons[0] + i)) : [FF15];
  const c = {
    id,
    name,
    status,
    aliases,
    species,
    gender,
    affiliation,
    firstAppearance: works[0],
    hint1: YEAR[works[0]],
    hint3: works.join(", "),
    abilities,
    earth: show.earth,
    universe: show.universe,
    difficulty,
    hint4: initials(name),
    alignment,
    actor,
  };
  if (deathSeason) c.statusTimeline = [{ value: "En Vie" }, { value: "Décédé", from: show.label(deathSeason) }];
  if (byId.has(id)) {
    data.characters[byId.get(id)] = c;
    updated++;
  } else {
    data.characters.push(c);
    added++;
  }
}

// Doublon de Ben Grimm (2005) : même perso que ben_grimm-fox_fantastiques-121698.
const before = data.characters.length;
data.characters = data.characters.filter((c) => c.id !== "benjamin_jacob_ben_grimm-fox_fantastiques-121698");
for (const c of data.characters) if (c.affiliation === "Fantastic Four") c.affiliation = "4 Fantastiques";

fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log(`${added} ajoutés, ${updated} mis à jour, ${before - data.characters.length} doublon retiré → ${data.characters.length} persos`);
