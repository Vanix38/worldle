/**
 * Vanix 12-02 : on retire les persos seulement mentionnés (jamais vus dans le jeu ni dans l'anime),
 * d'après leur page wiki Cyberpunk EN. Complète aussi les premières missions de la dernière passe
 * et corrige la 1re apparition de Wilky LaGuerre (Phantom Liberty d'après le wiki).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");
const IMG = (id) => path.join(ROOT, "public", "universes", "cyberpunk", "characters", `${id}.webp`);
const data = JSON.parse(fs.readFileSync(DATA, "utf8"));

const REMOVE = {
  goldhand: "annoncé mais jamais ajouté au jeu (wiki : « due to be introduced »)",
  "slavoj-mcallister": "seulement mentionné (wiki : « mentioned in Cyberpunk 2077 »)",
  "xochi-peralez": "seulement mentionnée (en Europe, citée dans la fiche d'Elizabeth Peralez)",
  "papa-sunrise": "seulement dans les livres / mangas (CEMK, Edgerunners Madness), pas dans l'anime",
  rearview: "seulement dans les livres / mangas, pas dans l'anime ni le jeu",
  "sasha-yakovleva": "seulement dans le clip « Let You Down », pas dans les épisodes",
  santiago: "chef des Aldecaldos du lore (Nomad Santiago), seulement mentionné",
};
const rows = [["id", "nom", "changement", "raison"]];
for (const [id, why] of Object.entries(REMOVE)) {
  const c = data.characters.find((x) => x.id === id);
  if (!c) throw new Error(`introuvable : ${id}`);
  rows.push([id, c.name, "retiré du jeu", why]);
  if (fs.existsSync(IMG(id))) fs.unlinkSync(IMG(id));
}
data.characters = data.characters.filter((c) => !REMOVE[c.id]);

const set = (id, key, value, why) => {
  const c = data.characters.find((x) => x.id === id);
  if (!c) throw new Error(`introuvable : ${id}`);
  rows.push([id, c.name, `${key} : ${c[key] || "(vide)"} → ${value}`, why]);
  c[key] = value;
};
set("wilky-laguerre", "firstAppearance", "Phantom Liberty", "wiki : appears_games = Phantom Liberty seulement");
set("david", "firstMission", "Saison 2, épisode 1 : Last Chance for a Slow Dance", "wiki : liste des personnages de l'épisode (page « D (Edgerunners) »)");
set("ia-de-cerberus", "firstMission", "Somewhat Damaged", "wiki : combat contre le Militech Cerberus, dont vient l'IA");
const michiko = data.characters.find((x) => x.name.startsWith("Michiko Sanderson"));
set(michiko.id, "firstMission", "Play It Safe", "wiki : vue à la parade funéraire de Saburo");

fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");
const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : s);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${Object.keys(REMOVE).length} persos retirés, ${data.characters.length} persos.`);
