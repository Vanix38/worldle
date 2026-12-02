/**
 * Cyberpunk : indices (Vanix 12-02).
 *   Indice 1 = Cyberware (vide → « Aucun »), Indice 2 = Occupation, Indice 3 = 1ʳᵉ apparition (mission / épisode),
 *   Indice 4 = silhouette floutée de l'image (silhouetteHint, débloquée un palier après le dernier indice texte).
 * Les trois champs sortent des colonnes ; « Œuvre » reste une colonne. La 1ʳᵉ apparition garde son order
 * groupé : elle pilote toujours le filtre « Qu'as-tu déjà vu ? » (fonction « Indice » acceptée par spoiler-progress).
 *   node scripts/cyberpunk-hints.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const fm = data.fieldMapping;

const HINTS = {
  cyberware: {
    header: "Cyberware",
    hint: { prompt: "Cyberware", icon: "FaMicrochip", order: 1 },
    description: "Indice 1 : cyberware notable (Sandevistan, Kiroshi, bras cybernétique, cyberdeck…). « Aucun » quand le wiki n'en cite pas.",
  },
  occupation: {
    header: "Occupation",
    hint: { prompt: "Occupation", icon: "FaBriefcase", order: 2 },
    description: "Indice 2 : occupation(s) du perso.",
  },
  firstAppearance: {
    header: "1ʳᵉ apparition",
    hint: { prompt: "1ʳᵉ apparition", icon: "FaMapMarkerAlt", order: 3 },
    description:
      "Indice 3 : mission (jeu / Phantom Liberty) ou épisode (Edgerunners) où le perso apparaît pour la première fois, d'après le wiki. Sert aussi au filtre « Qu'as-tu déjà vu ? » : le joueur coche les missions faites et les épisodes vus. « Aucune mission (…) » = perso croisé hors mission (marchand, exploration…).",
  },
};
for (const [k, h] of Object.entries(HINTS)) {
  const { columnWidth, ...rest } = fm[k];
  void columnWidth;
  fm[k] = { ...rest, header: h.header, fonction: "Indice", hint: h.hint, description: h.description };
}

let aucun = 0;
for (const c of data.characters) {
  if (!c.cyberware) {
    c.cyberware = "Aucun";
    aucun++;
  }
}

// silhouetteHint juste après name (comme One Piece)
const out = {};
for (const [k, v] of Object.entries(data)) {
  if (k === "silhouetteHint") continue;
  out[k] = v;
  if (k === "name") out.silhouetteHint = true;
}
fs.writeFileSync(DATA, JSON.stringify(out, null, 2) + "\n");
console.log(`indices : cyberware, occupation, 1re apparition + silhouette ; ${aucun} cyberware vides → « Aucun ».`);
