/**
 * Cyberware des persos qui n'en avaient pas (Vanix 12-02).
 * Sources : wiki Cyberpunk EN (infobox, sections Apparence / Équipement / Cyberware,
 * butin), relu à la main. Les poupées (occupation « Poupée (doll) ») reçoivent
 * « Puce de poupée » par déduction (une poupée fonctionne avec une puce).
 *   node scripts/fill-cyberpunk-cyberware.mjs [--csv fichier.csv]
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

// nom → [cyberware, source]
const W = "wiki EN";
const ADD = {
  "Aldo": ["Bras cybernétique", `${W} : infobox, équipement « Cyberarm »`],
  "Aaron Waines": ["Implant auditif", `${W} : implant de contrôle dans l'oreille interne (posé par Damir)`],
  "Carl Robinson": ["Yeux cybernétiques, Bras cybernétique", `${W} : « ocular implants » et « augmented arms » (Apparence)`],
  "Avida Yang": ["Mains cybernétiques", `${W} : doigt en or cybernétique et cyberware au cou (Apparence)`],
  "Kiril Yang": ["Yeux cybernétiques, Mâchoire cybernétique, Bras Gorilla", `${W} : cyberoptiques, « cyberjaw », Gorilla Arms (Apparence)`],
  "Esquerdo Certo": ["Synchroniseurs neuronaux", `${W} : infobox « Neural Oscillation Synchronizers »`],
  "Goldhand": ["Mains cybernétiques", `${W} : « two golden and metallic cybernetic hands » (Notes)`],
  "Gerald Winkler": ["Implant auditif", `${W} : un implant lui permet d'écouter des canaux de communication`],
  "Euralio Alma": ["Kerenzikov", `${W} : section Cyberware du butin`],
  "Péter Horváth": ["Lames Mantis", `${W} : infobox, Higurashi 20-13 Mantis Blades`],
  "Jesse Johnson": ["Mr. Studd", `${W} : infobox, implant Mr. Studd`],
  "Leon Rinder": ["Bras cybernétique", `${W} : « augmented arms » comme les membres de BARGHEST`],
  "Oleg Darkevich": ["Mains cybernétiques", `${W} : implants sur la main et la nuque (EN et FR)`],
  "Mickey": ["Implant IEM", `${W} : section Équipement, EMP Threading`],
  "Maximum Mike": ["Implant IEM", `${W} : infobox, EMP Threading`],
  "Saki Seo": ["Bras cybernétique", `${W} : bras prothétiques rouges (Apparence)`],
  "Tanaka": ["Yeux cybernétiques, Implant IEM, Lance-projectiles, Bras Gorilla", `${W} : section Cyberware (cyberoptiques, EMP Threading, projectiles aiguilles, bras renforcés)`],
  "Weak Kingsley": ["Bras cybernétique, Mâchoire cybernétique", `${W} : bras cybernétiques, mâchoire partielle (Apparence)`],
  "Talia Yang": ["Jambes cybernétiques", `${W} : implants aux jambes très visibles (Apparence)`],
  "William Hare": ["Bras cybernétique, Kerenzikov, Armure sous-cutanée", `${W} : infobox Cyberarms, Kerenzikov, Subdermal Armor`],
  "Anders Hellman": ["Neuroport", `${W} : il connecte son « personal link » à V`],
  // Vanix 12-02 : cyberware attesté mais non précisé → « Implants non précisés ».
  "Karina Lee": ["Bras cybernétique", `${W} : se fait implanter ce qu'elle présente ; épisode Chip In sur les bras Hausstock-W (validé par Vanix)`],
  "Tommie Walker": ["Implants non précisés", `${W} : cyberware expérimental pendant son programme sportif`],
  "Ziggy Q": ["Implants non précisés", `${W} : « a sept implants »`],
  "Stanley Media": ["Implants non précisés", `${W} : voulait une conversion corporelle complète`],
  "Driss Meriana": ["Implants non précisés", `${W} : « implants de combat haut de gamme »`],
};
for (const c of data.characters) {
  if ((!c.cyberware || c.cyberware === "Aucun" || c.cyberware === "Puce de poupée") && /Poupée/.test(c.occupation || "")) ADD[c.name] = ["Puce de poupée", "déduit : poupée (doll), donc puce de poupée"];
}

const rows = [["id", "nom", "avant", "après", "source"]];
for (const [name, [cw, src]] of Object.entries(ADD)) {
  const c = data.characters.find((x) => x.name === name);
  if (!c) throw new Error(`perso introuvable : ${name}`);
  if (c.cyberware && c.cyberware !== "Aucun" && c.cyberware !== cw) continue;
  c.cyberware = cw;
  rows.push([c.id, c.name, "", cw, src]);
}
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
const empty = data.characters.filter((c) => !c.cyberware || c.cyberware === "Aucun").length;
console.log(`${rows.length - 1} persos complétés, ${empty} restent sans cyberware.`);
