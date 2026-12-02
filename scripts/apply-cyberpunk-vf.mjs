/**
 * Colonne « Voix » (hint1) de Cyberpunk (règle de Vanix, 12-02) :
 * doubleurs VF précédés de 🇫🇷, puis doubleurs anglais précédés de 🇬🇧.
 * Les voix japonaises / polonaises ne sont pas gardées.
 * VF : table VF ci-dessous. VO anglaise : scripts/cyberpunk-voix-en.json
 * (valeurs du wiki Fandom EN, champ voiced_by, sans les annotations).
 *
 *   node scripts/apply-cyberpunk-vf.mjs            # applique
 *   node scripts/apply-cyberpunk-vf.mjs --csv out  # + export CSV ';' (id;nom;voix VF;voix EN;source VF)
 *
 * Sources : Wikipédia FR (articles du jeu, des deux saisons d'Edgerunners et fiches des comédiens),
 * RS Doublage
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
const WP = (p) => `https://fr.wikipedia.org/wiki/${p.replace(/ /g, "_")}`; // fiche du comédien
const RS_GAME = "https://www.rsdoublage.com/jeuvideo-23270-Cyberpunk+2077.html";
const RS_PL = "https://www.rsdoublage.com/jeuvideo-29239-Cyberpunk+2077+-+Phantom+Liberty.html";
const RS_ER = "https://www.rsdoublage.com/dessinanime-27393-Cyberpunk+%3A+Edgerunners.html";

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
  // RS Doublage (fiches Cyberpunk 2077, Phantom Liberty, Edgerunners)
  "cassidy-righter": ["Jean-François Kopf", RS_GAME],
  "dakota-smith": ["Armelle Gallaud", RS_GAME],
  "delamain": ["Pierre Tessier", RS_GAME],
  "finn-gerstatt": ["Thierry Kazazian", RS_GAME], // Fingers
  "henry-stints": ["Gérard Darier", RS_GAME],
  "jago-szabo": ["Rémi Caillebot", RS_GAME],
  "kaoru-fujioka": ["Luc Boulad", RS_GAME],
  "kirk-sawyer": ["Fabrice Lelyon", RS_GAME],
  "mateo-thiago": ["Julien Chatelet", RS_GAME], // la fiche WP de J.-F. Aupied cite aussi « Mateo »
  "milt-nauman": ["Loïc Houdré", RS_GAME],
  "paco-torres": ["Sébastien Baulain", RS_GAME],
  "pepe-najarro": ["Stéphane Bazin", RS_GAME],
  "nadia-petrova": ["Kelly Marot", RS_GAME],
  "rachel-casich": ["Elsa Davoine", RS_GAME],
  "ruby-collins": ["Jessica Barrier", RS_GAME],
  "santiago": ["Antoine Tomé", RS_GAME], // « Santiago » sans nom : le nomade Aldecaldo, a priori
  "saul-bright": ["Gérard Darier", RS_GAME],
  "driss-meriana": ["Fabrice Lelyon", RS_GAME], // Scorpion
  "steve-sanchez": ["Gabriel Bismuth-Bienaimé", RS_GAME], // « Steve »
  "tom": ["Gabriel Bismuth-Bienaimé", RS_GAME],
  "oswald-forrest": ["Cédric Dumond", RS_GAME], // Woodman
  "aaron-waines": ["Arthur Khong", RS_PL],
  "angelica-whelan": ["Meaghan Dendrael", RS_PL], // Angie
  "chester-bennett": ["Günther Germain", RS_PL],
  "aldo": ["Patrice Dozier", RS_ER],
  "kate-miller": ["Véronique Desmadryl", RS_ER],
  "katsuo-tanaka": ["Anatole de Bodinat", RS_ER],
  "principal": ["Stéphane Bazin", RS_ER],
  "wakako-okada": ["Nathalie Homs", RS_ER],
  // Fiches Wikipédia FR des comédiens (filmographie « Cyberpunk 2077 : rôle »)
  "mitch-anderson": ["Patrick d'Assumçao", WP("Patrick d'Assumçao")],
  "jefferson-peralez": ["Philippe Valmont", WP("Philippe Valmont")],
  "michael-maldonado": ["Emmanuel Karsen", WP("Emmanuel Karsen")],
  "coach-fred": ["Gérard Darier", WP("Gérard Darier")],
  "placide": ["Asto Montcho", WP("Asto Montcho")],
  "toshiro-harada": ["Guillaume Lebon", WP("Guillaume Lebon")],
  "andrew-jones": ["Guillaume Lebon", WP("Guillaume Lebon")],
  "lyle-thompson": ["Jean-François Aupied", WP("Jean-François Aupied")], // « Thompson »
  "charles-graham": ["Jean-François Aupied", WP("Jean-François Aupied")], // « Charles » (Phantom Liberty)
  "dennis-cranmer": ["Antoine Tomé", WP("Antoine Tomé")],
  "brendan": ["Laurent Morteau", WP("Laurent Morteau")],
  "lucius-rhyne": ["Pierre-François Pistorio", WP("Pierre-François Pistorio")],
  "cassius-ryder": ["Paul Borne", WP("Paul Borne")],
  "tanaka": ["Paul Borne", WP("Paul Borne")], // Edgerunners
  "lina-malina": ["Camille Donda", WP("Camille Donda")],
  "chang-hoon-nam": ["Philippe Ariotti", WP("Philippe Ariotti")],
  "bill-mitchel": ["Jim Redler", WP("Jim Redler")], // « Bill » (Phantom Liberty)
  "sammy-taylor": ["Marc Arnaud", WP("Marc Arnaud")], // « Taylor » (Phantom Liberty)
  "crispin-weyland": ["Gilles Morvan", WP("Gilles Morvan")],
};

const data = JSON.parse(fs.readFileSync(DATA, "utf8"));
const ids = new Set(data.characters.map((c) => c.id));
const unknown = Object.keys(VF).filter((id) => !ids.has(id));
if (unknown.length) throw new Error(`ids inconnus : ${unknown.join(", ")}`);

const EN = JSON.parse(fs.readFileSync(path.join(ROOT, "scripts", "cyberpunk-voix-en.json"), "utf8"));
const EN_SRC = {};
for (const id of Object.keys(EN)) EN_SRC[id] = "https://cyberpunk.fandom.com/wiki/ (voiced_by)";
// Persos sans voix anglaise, cherchés à la main (12-02) : crédits IMDb du jeu et de Phantom Liberty.
const IMDB_PL = "https://www.imdb.com/title/tt25808274/fullcredits/";
const IMDB_GAME = "https://www.imdb.com/title/tt3810192/fullcredits/";
const EN_EXTRA = {
  "carl-robinson": ["Cyril Nri", IMDB_PL],
  "hideshi-hino": ["Noshir Dalal", IMDB_PL],
  "leon-rinder": ["Ray Chase", IMDB_PL],
  "nele-springer": ["Rebecca LaChance", IMDB_PL],
  "nuka-shank-ohlone": ["Kalani Queypo", IMDB_PL],
  "odell-blanco": ["Joe Hernandez-Kolski", IMDB_PL],
  "ana-friedman": ["Valeria Silva", IMDB_PL],
  "jago-szabo": ["Shaan Dasani", IMDB_PL],
  "michael-maldonado": ["Luis Bermudez", IMDB_PL],
  "mike-kowalsky": ["Keisuke Hoashi", IMDB_GAME], // crédité « Mike Kowalski »
  "josh-kavorkin": ["Eric Meyers", IMDB_GAME],
};
for (const [id, [name, src]] of Object.entries(EN_EXTRA)) {
  if (!ids.has(id)) throw new Error(`id inconnu : ${id}`);
  EN[id] = [...(EN[id] ?? []), name];
  EN_SRC[id] = src;
}
const split = (s) => (s ? s.split(/,\s*/) : []);
for (const c of data.characters) {
  c.hint1 = [...split(VF[c.id]?.[0]).map((n) => `🇫🇷 ${n}`), ...(EN[c.id] ?? []).map((n) => `🇬🇧 ${n}`)].join(", ");
}
// Colonne retirée du jeu (Vanix, 12-02 : 45 % de vides) ; données gardées pour un futur indice.
// « Indice » sans méta hint = ni colonne ni indice. Pour en refaire un indice : remettre
// hint: { prompt: "Voix", icon: "FaMicrophoneLines", unlockAfter: 10 }.
data.fieldMapping.hint1 = {
  header: "Voix",
  fonction: "Indice",
  description: "Doubleurs : 🇫🇷 VF puis 🇬🇧 VO anglaise ; vide si aucun n'est documenté. Masqué en jeu (ni colonne ni indice).",
};
fs.writeFileSync(DATA, JSON.stringify(data, null, 2) + "\n");

const i = process.argv.indexOf("--csv");
if (i !== -1) {
  const esc = (s) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const rows = [["id", "nom", "difficulté", "voix VF", "voix EN", "source VF", "source EN", "colonne Voix"]];
  for (const c of data.characters)
    rows.push([c.id, c.name, c.difficulty, VF[c.id]?.[0] ?? "", (EN[c.id] ?? []).join(", "), VF[c.id]?.[1] ?? "", EN_SRC[c.id] ?? "", c.hint1]);
  fs.writeFileSync(process.argv[i + 1], "﻿" + rows.map((r) => r.map(esc).join(";")).join("\n") + "\n");
}
const n = (f) => data.characters.filter(f).length;
console.log(`VF : ${Object.keys(VF).length}, EN : ${n((c) => EN[c.id])}, les deux : ${n((c) => VF[c.id] && EN[c.id])}, aucune : ${n((c) => !c.hint1)}.`);
