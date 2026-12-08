// Remplit les colonnes Dead by Daylight ajoutées le 12-08 (thread « Proposer de nouvelles colonnes DBD »).
// Sources : infobox du wiki DBD (deadbydaylight.wiki.gg) pour vitesse, rayon de terreur, taille, arme, origine,
// rôle/métier ; Nature, Métier (domaine) et Type de pouvoir = classement fait à partir des pages du wiki.
// Idempotent : node scripts/fill-dbd-columns.mjs  (écrit aussi le CSV de relecture si un chemin est passé).
import fs from "node:fs";

const FILE = "data/dead-by-daylight.json";

// id: [nationalité, nature (|), métier, vitesse, rayon, taille, arme, pouvoir (|)]
const K = {
  "le-piegeur": ["États-Unis", "Humain", "Industrie", 4.6, 32, "Grand", "Hachoir", "Piège"],
  "le-spectre": ["Nigeria", "Humain", "Industrie", 4.6, 32, "Grand", "Crâne", "Furtivité|Mobilité"],
  "le-montagnard": ["États-Unis", "Humain", "Aucun", 4.6, 40, "Grand", "Marteau", "Mobilité"],
  "l-infirmiere": ["États-Unis", "Mort-vivant", "Santé", 3.85, 32, "Moyen", "Scie à os", "Téléportation"],
  "la-silhouette": ["États-Unis", "Humain", "Aucun", 4.2, 32, "Grand", "Couteau", "Furtivité"],
  "la-harpie": ["États-Unis", "Humain", "Aucun", 4.4, 24, "Moyen", "Griffes", "Piège|Téléportation"],
  "le-docteur": ["États-Unis", "Humain", "Santé", 4.6, 32, "Grand", "Matraque", "Effet de statut|Distance"],
  "la-chasseuse": ["Russie", "Humain", "Chasse", 4.4, 20, "Grand", "Hache", "Distance"],
  "le-cannibale": ["États-Unis", "Humain", "Aucun", 4.6, 32, "Grand", "Masse", "Mobilité"],
  "le-cauchemar": ["États-Unis", "Démon", "Aucun", 4.6, 32, "Moyen", "Griffes", "Effet de statut|Téléportation|Piège"],
  "le-cochon": ["États-Unis", "Humain", "Aucun", 4.6, 24, "Moyen", "Lame", "Piège|Furtivité"],
  "le-clown": ["États-Unis", "Humain", "Spectacle", 4.6, 32, "Grand", "Couteau", "Distance|Effet de statut"],
  "l-esprit": ["Japon", "Esprit", "Études", 4.4, 24, "Moyen", "Katana", "Furtivité|Mobilité"],
  "la-legion": ["Canada", "Humain", "Études", 4.6, 32, "Moyen", "Couteau", "Mobilité|Effet de statut"],
  "l-epidemie": ["Babylone", "Humain", "Religion", 4.6, 32, "Grand", "Encensoir", "Distance|Effet de statut"],
  "ghostface": ["États-Unis", "Humain", "Médias", 4.6, 24, "Moyen", "Couteau", "Furtivité"],
  "le-demogorgon": ["Autre monde", "Monstre", "Aucun", 4.6, 32, "Grand", "Griffes", "Téléportation|Mobilité"],
  "l-oni": ["Japon", "Démon", "Armée", 4.6, 32, "Grand", "Katana", "Mobilité"],
  "le-lance-mort": ["États-Unis", "Humain", "Ingénierie", 4.4, 32, "Grand", "Fusil", "Distance"],
  "le-bourreau": ["Autre monde", "Monstre", "Justice", 4.6, 32, "Grand", "Grand couteau", "Distance|Effet de statut"],
  "le-fleau": ["Royaume-Uni", "Humain|Mutant", "Science", 4.4, 40, "Moyen", "Canne", "Mobilité"],
  "les-jumeaux": ["France", "Humain|Mutant", "Criminalité", 4.6, 32, "Grand", "Lame", "Invocation"],
  "le-farceur": ["Corée du Sud", "Humain", "Musique", 4.4, 24, "Moyen", "Lame", "Distance"],
  "le-nemesis": ["Aucune", "Mutant", "Aucun", 4.6, 32, "Grand", "Poings", "Distance|Effet de statut|Invocation"],
  "le-cenobite": ["Royaume-Uni", "Démon", "Aucun", 4.6, 32, "Grand", "Crochet et chaîne", "Distance|Téléportation"],
  "l-artiste": ["Chili", "Humain|Esprit", "Art", 4.6, 32, "Moyen", "Couteau", "Distance|Invocation"],
  "l-onryo": ["Japon", "Esprit", "Aucun", 4.6, 24, "Petit", "Anneau", "Téléportation|Furtivité|Effet de statut"],
  "le-dragage": ["Autre monde", "Monstre", "Aucun", 4.6, 32, "Grand", "Appendice", "Téléportation"],
  "le-mastermind": ["États-Unis", "Humain|Mutant", "Science", 4.6, 40, "Moyen", "Couteau", "Mobilité|Effet de statut"],
  "le-chevalier": ["Hongrie", "Humain", "Armée", 4.6, 32, "Moyen", "Épée", "Invocation"],
  "la-marchande-de-cranes": ["Brésil", "Humain", "Commerce", 4.6, 24, "Moyen", "Lame", "Piège|Invocation"],
  "la-singularite": ["Aucune", "Robot", "Aucun", 4.6, 32, "Moyen", "Griffes", "Téléportation|Distance"],
  "le-xenomorphe": ["Autre monde", "Extraterrestre", "Aucun", 4.6, 32, "Moyen", "Bras", "Mobilité|Distance"],
  "le-brave-gars": ["États-Unis", "Poupée", "Criminalité", 4.4, 32, "Petit", "Couteau", "Furtivité|Mobilité"],
  "l-inconnu": ["Inconnue", "Monstre", "Aucun", 4.6, 32, "Moyen", "Hache", "Distance|Téléportation|Effet de statut"],
  "la-liche": ["Autre monde", "Mort-vivant", "Occultisme", 4.6, 32, "Moyen", "Dague", "Distance|Mobilité"],
  "le-seigneur-des-tenebres": ["Roumanie", "Vampire", "Noblesse", 4.6, 32, "Grand", "Griffes", "Distance|Mobilité|Téléportation"],
  "la-maitresse-des-molosses": ["Caraïbes", "Humain", "Navigation", 4.6, 32, "Moyen", "Canne", "Invocation"],
  "la-goule": ["Japon", "Humain|Goule", "Études", 4.6, 40, "Moyen", "Tentacules", "Mobilité"],
  "l-animatronique": ["États-Unis", "Mort-vivant|Robot", "Ingénierie", 4.4, 24, "Moyen", "Couteau", "Téléportation|Distance"],
  "le-krasue": ["Thaïlande", "Esprit", "Musique", 4.6, 32, "Moyen", "Couteau", "Mobilité|Effet de statut"],
  "le-premier": ["États-Unis", "Humain", "Aucun", 4.4, 32, "Moyen", "Mains", "Distance|Téléportation"],
  "le-slasher": ["États-Unis", "Mort-vivant", "Aucun", 4.4, 32, "Moyen", "Machette", "Mobilité"],
  "le-jugement": ["Autre monde", "Céleste", "Justice", 4.4, 32, "Grand", "Bâton", "Distance|Effet de statut"],
  "le-terrifier": ["États-Unis", "Mort-vivant", "Aucun", 4.6, 32, "Moyen", "Pied de table", "Distance|Effet de statut"],
};

// id: [nationalité, métier]   (nature = Humain, vitesse 4.0, pas de rayon/taille/arme/pouvoir)
const S = {
  "dwight-fairfield": ["États-Unis", "Bureau"],
  "meg-thomas": ["États-Unis", "Sport"],
  "claudette-morel": ["Canada", "Études"],
  "jake-park": ["Corée du Sud", "Aucun"],
  "nea-karlsson": ["Suède", "Art"],
  "laurie-strode": ["États-Unis", "Études"],
  "ace-visconti": ["Argentine", "Jeux d'argent"],
  "william-bill-overbeck": ["États-Unis", "Armée"],
  "feng-min": ["Chine", "Jeu vidéo"],
  "david-king": ["Royaume-Uni", "Aucun"],
  "quentin-smith": ["États-Unis", "Études"],
  "david-tapp": ["États-Unis", "Police"],
  "kate-denson": ["États-Unis", "Musique"],
  "adam-francis": ["Jamaïque", "Éducation"],
  "jeff-johansen": ["Canada", "Art"],
  "jane-romero": ["États-Unis", "Médias"],
  "ash-williams": ["États-Unis", "Commerce"],
  "nancy-wheeler": ["États-Unis", "Études"],
  "steve-harrington": ["États-Unis", "Études"],
  "yui-kimura": ["Japon", "Sport"],
  "zarina-kassir": ["États-Unis", "Cinéma"],
  "cheryl-mason": ["États-Unis", "Études"],
  "felix-richter": ["Allemagne", "Ingénierie"],
  "elodie-rakoto": ["France", "Occultisme"],
  "yun-jin-lee": ["Corée du Sud", "Musique"],
  "jill-valentine": ["États-Unis", "Police"],
  "leon-s-kennedy": ["États-Unis", "Police"],
  "mikaela-reid": ["États-Unis", "Occultisme"],
  "jonah-vasquez": ["États-Unis", "Science"],
  "yoichi-asakawa": ["Japon", "Science"],
  "haddie-kaur": ["Canada", "Médias"],
  "ada-wong": ["Inconnue", "Espionnage"],
  "rebecca-chambers": ["États-Unis", "Santé"],
  "vittorio-toscano": ["Italie", "Études"],
  "thalita-lyra": ["Brésil", "Sport"],
  "renato-lyra": ["Brésil", "Sport"],
  "gabriel-soma": ["Autre monde", "Ingénierie"],
  "nicolas-cage": ["États-Unis", "Cinéma"],
  "ellen-ripley": ["États-Unis", "Navigation"],
  "alan-wake": ["États-Unis", "Littérature"],
  "sable-ward": ["États-Unis", "Commerce"],
  "la-troupe": ["Autre monde", "Musique"],
  "lara-croft": ["Royaume-Uni", "Science"],
  "trevor-belmont": ["Roumanie", "Chasse"],
  "taurie-cain": ["Royaume-Uni", "Occultisme"],
  "orela-rose": ["États-Unis", "Santé"],
  "rick-grimes": ["États-Unis", "Police"],
  "michonne-grimes": ["États-Unis", "Justice"],
  "vee-boonyasak": ["Thaïlande", "Musique"],
  "dustin-henderson": ["États-Unis", "Études"],
  "onze": ["États-Unis", "Aucun"],
  "kwon-tae-young": ["Corée du Sud", "Ingénierie"],
  "shane-wiigwaas": ["Canada", "Justice"],
  "aurora-stardotter": ["Autre monde", "Aucun"],
  "sienna-shaw": ["États-Unis", "Aucun"],
};

// Sortie : Jeu de base (16 juin 2016), sinon DLC regroupé par date de sortie.
const RELEASE_OVERRIDES = {
  // Resident Evil: Project W (Wesker + Ada + Rebecca) est un seul chapitre.
  "ada-wong": "Chapitre", "rebecca-chambers": "Chapitre", "le-mastermind": "Chapitre",
};

const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const chars = data.characters;
const missing = chars.filter((c) => !(c.id in K) && !(c.id in S)).map((c) => c.id);
if (missing.length) throw new Error("Persos sans valeur : " + missing.join(", "));

const byDate = new Map();
for (const c of chars) {
  if (!byDate.has(c.releaseDate)) byDate.set(c.releaseDate, new Set());
  byDate.get(c.releaseDate).add(c.role);
}

const fmt = (n) => (n === 3.85 ? "3.85" : n.toFixed(1));

for (const c of chars) {
  const killer = c.role === "Tueur";
  let release;
  if (RELEASE_OVERRIDES[c.id]) release = RELEASE_OVERRIDES[c.id];
  else if (c.releaseDate === "16 juin 2016") release = "Jeu de base";
  else {
    const roles = byDate.get(c.releaseDate);
    release = roles.has("Tueur") && roles.has("Survivant") ? "Chapitre" : killer ? "DLC tueur seul" : "DLC survivant seul";
  }
  const out = {};
  if (killer) {
    const [nat, nature, job, speed, tr, height, weapon, power] = K[c.id];
    Object.assign(out, {
      nationality: nat, nature: nature.split("|"), occupation: job, releaseType: release,
      speed: fmt(speed), terrorRadius: String(tr), height, weapon, powerType: power.split("|"),
    });
  } else {
    const [nat, job] = S[c.id];
    Object.assign(out, {
      nationality: nat, nature: ["Humain"], occupation: job, releaseType: release,
      speed: "4.0", terrorRadius: "Aucun", height: "Survivant", weapon: "Aucune", powerType: [],
    });
  }
  // Réordonne : colonnes connues avant les indices.
  const { hint1, hint2, hint3, ...rest } = c;
  Object.keys(c).forEach((k) => delete c[k]);
  Object.assign(c, rest, out, { hint1, hint2, hint3 });
}

const FIELDS = {
  nationality: { header: "Nationalité", fonction: "Classique", description: "Pays d'origine (infobox « Origin » du wiki DBD). « Autre monde » : monde fictif ou autre planète ; « Aucune » : créature fabriquée ; « Inconnue » : jamais révélée." },
  nature: { header: "Nature", fonction: "Multivalue", description: "Nature du personnage (Humain, Mutant, Mort-vivant, Esprit, Démon, Monstre, Extraterrestre, Robot, Vampire, Poupée, Goule, Céleste). Orange si une valeur est commune." },
  occupation: { header: "Métier", fonction: "Classique", description: "Domaine du métier ou de l'activité avant l'Entité (Santé, Police, Études, Musique…). « Aucun » si le wiki n'en donne pas." },
  releaseType: { header: "Type de sortie", fonction: "Classique", description: "Jeu de base, Chapitre (tueur + survivant), DLC tueur seul ou DLC survivant seul." },
  speed: { header: "Vitesse", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Vitesse de déplacement de base en m/s (wiki DBD). Survivants : 4.0." },
  terrorRadius: { header: "Rayon de terreur", fonction: "ComparaisonChiffre", columnWidth: "small", description: "Rayon de terreur de base en mètres (mode par défaut, sans add-on). Survivants : Aucun." },
  height: { header: "Taille", fonction: "Comparaison", order: ["Petit", "Moyen", "Grand"], columnWidth: "small", description: "Catégorie de taille officielle du tueur (Short / Average / Tall). Survivants : Survivant." },
  weapon: { header: "Arme", fonction: "Classique", description: "Type d'arme principale du tueur (infobox Weapon du wiki). Survivants : Aucune." },
  powerType: { header: "Type de pouvoir", fonction: "Multivalue", description: "Ce que fait le pouvoir du tueur : Piège, Furtivité, Mobilité, Téléportation, Distance, Effet de statut, Invocation. Survivants : Aucun." },
};
const fm = data.fieldMapping;
const newFm = {};
for (const [k, v] of Object.entries(fm)) {
  if (k === "aliases") Object.assign(newFm, FIELDS);
  if (!(k in FIELDS)) newFm[k] = v;
}
data.fieldMapping = newFm;
fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");

const csvPath = process.argv[2];
if (csvPath) {
  const cols = ["name", "role", "license", "releaseDate", ...Object.keys(FIELDS)];
  const head = ["Nom", "Rôle", "Licence", "Date de sortie", ...Object.values(FIELDS).map((f) => f.header)];
  const esc = (v) => { const s = Array.isArray(v) ? v.join(", ") : String(v ?? ""); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [head.join(";"), ...chars.map((c) => cols.map((k) => esc(c[k])).join(";"))];
  fs.writeFileSync(csvPath, "﻿" + lines.join("\n") + "\n");
}
console.log("OK", chars.length);
