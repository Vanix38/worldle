/**
 * Colonne « Voix » (hint1) de Cyberpunk = doubleurs VF uniquement (choix de Vanix, 12-02).
 * Toutes les autres valeurs (VO anglaise, japonaise, polonaise…) sont vidées ;
 * un perso dont la VF n'est pas documentée reste vide.
 *
 *   node scripts/apply-cyberpunk-vf.mjs            # applique
 *   node scripts/apply-cyberpunk-vf.mjs --csv out  # + export CSV ';' (id;nom;voix VF;source)
 *
 * Sources : Wikipédia FR (articles du jeu et des deux saisons d'Edgerunners)
 * et champ « doubleur » du wiki Fandom FR.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DATA = path.join(ROOT, "data", "cyberpunk.json");

const WP_GAME = "https://fr.wikipedia.org/wiki/Cyberpunk_2077";
const WP_ER1 = "https://fr.wikipedia.org/wiki/Cyberpunk:_Edgerunners";
const WP_ER2 = "https://fr.wikipedia.org/wiki/Cyberpunk:_Edgerunners_2";
const FANDOM = (p) => `https://cyberpunk.fandom.com/fr/wiki/${p}`;

// id -> [voix VF, source]
export const VF = {
  // Jeu vidéo + Phantom Liberty (Wikipédia FR)
  "v": ["Eilias Changuel, Julie Dray", WP_GAME],
  "jackie-welles": ["Jérémie Covillault", WP_GAME],
  "viktor-vektor": ["Lionel Tua", WP_GAME],
  "dexter-deshawn": ["Thierry Mercier", WP_GAME],
  "t-bug": ["Corinne Wellong", WP_GAME],
  "yorinobu-arasaka": ["Akihiro Nishida", WP_GAME],
  "hanako-arasaka": ["Azuki Hagino", WP_GAME],
  "goro-takemura": ["Martial Le Minoux", WP_GAME],
  "johnny-silverhand": ["Jean-Pierre Michaël", WP_GAME],
  "adam-smasher": ["Éric Peter", WP_GAME],
  "rogue-amendiares": ["Ariane Deviègue", WP_GAME],
  "altiera-cunningham": ["Laura Blanc", WP_GAME],
  "panam-palmer": ["Laëtitia Lefebvre", WP_GAME],
  "judy-alvarez": ["Anaïs Delva", WP_GAME],
  "evelyn-parker": ["Claire Morin", WP_GAME],
  "river-ward": ["Jean-Alain Velardo", WP_GAME],
  "kerry-eurodyne": ["Guillaume Orsat", WP_GAME],
  "meredith-stout": ["Audrey Sourdive", WP_GAME],
  "rosalind-myers": ["Déborah Perret", WP_GAME],
  "solomon-reed": ["Frantz Confiac", WP_GAME],
  "song-so-mi": ["Pascale Mompez", WP_GAME],
  "kurt-hansen": ["Augustin Jacob", WP_GAME],
  "alena-xenakis": ["Maud Vincent", WP_GAME],
  // Mr. Hands : Loïc Houdré avant la 2.0, Gabriel Le Doze depuis (comme la VO, 2 voix).
  "wade-bleecker": ["Gabriel Le Doze, Loïc Houdré", FANDOM("Mr._Hands")],
  // Wiki Fandom FR uniquement
  "anders-hellman": ["Guillaume Lebon", FANDOM("Anders_Hellman")],
  "aurore-cassel": ["Leonie Schliesing", FANDOM("Aurore_Cassel")], // même voix en VO et VF
  "aymeric-cassel": ["Donald Reignoux", FANDOM("Aymeric_Cassel")],
  "guadalupe-alejandra-welles": ["Ethel Houbiers", FANDOM("Guadalupe_Alejandra_Welles")],
  "misty-olszewski": ["Jessica Barrier", FANDOM("Misty_Olszewski")],
  "regina-jones": ["Youna Noiret", FANDOM("Regina_Jones")],
  "ruth-dzeng": ["Kelly Marot", FANDOM("Ruth_Dzeng")],
  "stanley-media": ["Damien Ferrette", FANDOM("Stanley")],
  // Edgerunners saison 1
  "david-martinez": ["Alexis Tomassian", WP_ER1],
  "lucyna-kushinada": ["Dorothée Pousséo", WP_ER1],
  "maine": ["Frédéric Souterelle", WP_ER1],
  "dorio-gunnarsdottir": ["Vanessa Van-Geneugden", WP_ER1],
  "kiwi": ["Ingrid Donnadieu", WP_ER1],
  "pilar": ["Jérôme Pauwels", WP_ER1],
  "rebecca": ["Lila Lacombe", WP_ER1],
  "falco": ["David Krüger", WP_ER1],
  "gloria-martinez": ["Déborah Perret", WP_ER1],
  "doc": ["Jean-François Vlérick", WP_ER1], // « Charcudoc » en VF
  "faraday": ["Bruno Choël", WP_ER1],
  "jimmy-kurosaki": ["Boris Rehlinger", WP_ER1],
  "julio": ["Donald Reignoux", WP_ER1],
  // Edgerunners saison 2
  "david": ["Clément Moreau", WP_ER2],
  "roman-carax": ["Sacha Tomassian", WP_ER2],
  "talia-yang": ["Geneviève Doang", WP_ER2],
  "weak-kingsley": ["Patrick Borg", WP_ER2],
  "capricorn": ["Adeline Chetail", WP_ER2],
  "avida-yang": ["Géraldine Asselin", WP_ER2],
  "kiril-yang": ["Xavier Fagnon", WP_ER2],
  "omi": ["Noémie Orphelin", WP_ER2],
  "kyoko-tanaami": ["Céline Ronte", WP_ER2],
  "sal-bigelow": ["Raphaël Cohen", WP_ER2],
  "jessie": ["Léana Montana", WP_ER2],
  "kitano": ["Fabrice Josso", WP_ER2],
  "meshuga": ["Rémi Bichet", WP_ER2],
  "yupi": ["Edwige Lemoine", WP_ER2],
};

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const ids = new Set(data.characters.map((c) => c.id));
const unknown = Object.keys(VF).filter((id) => !ids.has(id));
if (unknown.length) throw new Error(`ids inconnus : ${unknown.join(", ")}`);

for (const c of data.characters) c.hint1 = VF[c.id]?.[0] ?? "";
data.fieldMapping.hint1.header = "Voix VF";
data.fieldMapping.hint1.hint.prompt = "Voix VF";
data.fieldMapping.hint1.description = "Doubleur(s) de la version française uniquement ; vide si la VF n'est pas documentée.";
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [["id", "nom", "voix VF", "source"]];
  for (const c of data.characters) rows.push([c.id, c.name, VF[c.id]?.[0] ?? "", VF[c.id]?.[1] ?? ""]);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
console.log(`${Object.keys(VF).length} persos avec une VF, ${data.characters.length - Object.keys(VF).length} vides.`);
