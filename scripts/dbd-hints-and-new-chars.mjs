// Dead by Daylight (12-08) : ajoute les 7 persos manquants et remplit les 3 indices.
// Indice 1 = un talent unique, Indice 2 = pouvoir (tueur) ou 2e talent (survivant), Indice 3 = chapitre / DLC.
// Source : wiki DBD français (deadbydaylight.wiki.gg/fr). Idempotent.
// Ensuite : node scripts/fill-dbd-columns.mjs <csv> pour les colonnes.
import fs from "node:fs";

const FILE = "data/dead-by-daylight.json";
const data = JSON.parse(fs.readFileSync(FILE, "utf8"));
const chars = data.characters;

const NEW = [
  { id: "kwon-tae-young", name: "Kwon Tae-young", aliases: ["Tae-young"], gender: "Homme", role: "Survivant", license: "Personnage Original", releaseDate: "17 mars 2026" },
  { id: "shane-wiigwaas", name: "Shane Wiigwaas", aliases: [], gender: "Homme", role: "Survivant", license: "Personnage Original", releaseDate: "25 juin 2026" },
  { id: "aurora-stardotter", name: "Aurora Stardotter", aliases: [], gender: "Femme", role: "Survivant", license: "Personnage Original", releaseDate: "25 août 2026" },
  { id: "sienna-shaw", name: "Sienna Shaw", aliases: [], gender: "Femme", role: "Survivant", license: "Terrifier", releaseDate: "24 novembre 2026" },
  { id: "le-slasher", name: "Le Slasher", aliases: ["Jason Voorhees", "Jason", "The Slasher"], gender: "Homme", role: "Tueur", license: "Vendredi 13", releaseDate: "16 juin 2026" },
  { id: "le-jugement", name: "Le Jugement", aliases: ["The Judgment", "Judgment"], gender: "Non défini", role: "Tueur", license: "Personnage Original", releaseDate: "25 août 2026" },
  { id: "le-terrifier", name: "Le Terrifier", aliases: ["Art le Clown", "Art the Clown", "The Terrifier"], gender: "Homme", role: "Tueur", license: "Terrifier", releaseDate: "24 novembre 2026" },
];
for (const n of NEW) {
  if (chars.some((c) => c.id === n.id)) continue;
  const c = { ...n, hint1: "", hint2: "", hint3: "" };
  if (n.role === "Survivant") {
    const lastSurv = chars.map((x) => x.role).lastIndexOf("Survivant");
    chars.splice(lastSurv + 1, 0, c);
  } else chars.push(c);
}
const clown = chars.find((c) => c.id === "le-clown");
if (clown && !clown.aliases.includes("Kenneth Chase")) clown.aliases.splice(0, 0, "Kenneth Chase");

// Tueurs : id → [pouvoir, talent, chapitre]
const K = {
  "le-piegeur": ["Pièges à Ours", "Agitation", "Jeu de base"],
  "le-spectre": ["Cloche des Lamentations", "Limier", "Jeu de base"],
  "le-montagnard": ["Tronçonneuse", "Tenace", "Jeu de base"],
  "l-infirmiere": ["Dernier Souffle de Spencer", "Stridor", "The Last Breath"],
  "la-silhouette": ["Mal Intérieur", "Jouer avec la Nourriture", "Halloween"],
  "la-harpie": ["Catalyseur Noirci", "Sort : Le Troisième Sceau", "Of Flesh and Mud"],
  "le-docteur": ["Étincelle de Carter", "Surcharge", "Spark of Madness"],
  "la-chasseuse": ["Hachettes de Chasse", "Instinct Territorial", "A Lullaby for the Dark"],
  "le-cannibale": ["Tronçonneuse de Beauf", "Chili et Barbecue", "Leatherface"],
  "le-cauchemar": ["Démon des Rêves", "Souviens-Toi de Moi", "A Nightmare on Elm Street"],
  "le-cochon": ["Baptême de Jigsaw", "Fais ton Choix", "Saw"],
  "le-clown": ["Tonique Afterpiece", "Coulrophobie", "Curtain Call"],
  "l-esprit": ["Hantise de Yamaoka", "Rancœur", "Shattered Bloodline"],
  "la-legion": ["Frénésie Animale", "Discordance", "Darkness Among Us"],
  "l-epidemie": ["Purge d'Infamie", "Peur Contagieuse", "Demise of the Faithful"],
  "ghostface": ["Linceul Nocturne", "Je Vous Écoute", "Ghost Face"],
  "le-demogorgon": ["Né de l'Abîme", "Surtension", "Stranger Things"],
  "l-oni": ["Colère de Yamaoka", "Tactiques de Zanshin", "Cursed Legacy"],
  "le-lance-mort": ["L'Expiateur", "Dispositif de l'Homme Mort", "Chains of Hate"],
  "le-bourreau": ["Rites du Jugement", "Pénitence Forcée", "Silent Hill"],
  "le-fleau": ["Corruption du Fléau", "Prise du Dragon", "Descend Beyond"],
  "les-jumeaux": ["Lien du Sang", "Oppression", "A Binding of Kin"],
  "le-farceur": ["Succès Fou", "Aucune Issue", "All-Kill"],
  "le-nemesis": ["Virus-T", "Éruption", "Resident Evil"],
  "le-cenobite": ["Invocations Douloureuses", "Impasse", "Hellraiser"],
  "l-artiste": ["Oiseaux de Souffrance", "Sombre Étreinte", "Portrait of a Murder"],
  "l-onryo": ["Déluge de Peur", "Appel de la Mer", "Sadako Rising"],
  "le-dragage": ["Règne des Ténèbres", "Dissolution", "Roots of Dread"],
  "le-mastermind": ["Bond Virulent", "Terminus", "Resident Evil: Project W"],
  "le-chevalier": ["Guardia Compagnia", "Hubris", "Forged in Fog"],
  "la-marchande-de-cranes": ["Yeux dans le Ciel", "Effet de Levier", "Tools of Torment"],
  "la-singularite": ["Instanciation Quantique", "Apprentissage Automatique", "End Transmission"],
  "le-xenomorphe": ["Poursuite Cachée", "Arme Ultime", "Alien"],
  "le-brave-gars": ["Fini de Jouer", "Piles Incluses", "Chucky"],
  "l-inconnu": ["VIX", "Inexorable", "All Things Wicked"],
  "la-liche": ["Viles Ténèbres", "Lien avec la Trame", "Dungeons & Dragons"],
  "le-seigneur-des-tenebres": ["Transformation Vampirique", "Domination", "Castlevania"],
  "la-maitresse-des-molosses": ["Fumet du Sang", "Pas de Quartier", "Doomed Course"],
  "la-goule": ["Œil de la Terreur", "Personne N'est Libre", "Tokyo Ghoul"],
  "l-animatronique": ["Frousse de Fazbear", "On Embauche", "Five Nights at Freddy's"],
  "le-krasue": ["Chair Décorporée", "Vorace", "Sinister Grace"],
  "le-premier": ["Sujet de Test N° 001", "Projet Secret", "Stranger Things Chapitre 2"],
  "le-slasher": ["Mal Omniprésent", "Saccage", "Jason"],
  "le-jugement": ["Volonté des Dieux", "Témoin Céleste", "Chorus of Sin"],
  "le-terrifier": ["Sac à Jouets", "Clownerie", "Terrifier"],
};

// Survivants : id → [talent 1, talent 2, chapitre]
const S = {
  "dwight-fairfield": ["Lien", "Meneur", "Jeu de base"],
  "meg-thomas": ["Rapide et Silencieux", "Adrénaline", "Jeu de base"],
  "claudette-morel": ["Empathie", "Auto-Traitement", "Jeu de base"],
  "jake-park": ["Volonté de Fer", "Saboteur", "Jeu de base"],
  "nea-karlsson": ["Évasion Urbaine", "Débrouillardise", "The Last Breath"],
  "laurie-strode": ["Coup Décisif", "Objet d'Obsession", "Halloween"],
  "ace-visconti": ["Atout dans la Manche", "Le Cœur sur la Main", "Of Flesh and Mud"],
  "william-bill-overbeck": ["Abandonné", "Indéfectible", "Left Behind"],
  "feng-min": ["Technicien", "Vigilant", "Spark of Madness"],
  "david-king": ["Même Pas Mal", "Dur à Cuire", "A Lullaby for the Dark"],
  "quentin-smith": ["Pharmacie", "Veillée", "A Nightmare on Elm Street"],
  "david-tapp": ["Ténacité", "En Planque", "Saw"],
  "kate-denson": ["Danse Avec Moi", "Effusion", "Curtain Call"],
  "adam-francis": ["Diversion", "Autodidacte", "Shattered Bloodline"],
  "jeff-johansen": ["Distorsion", "Suivi des Soins", "Darkness Among Us"],
  "jane-romero": ["De Front", "Solidarité", "Demise of the Faithful"],
  "ash-williams": ["Accrochez-Vous", "Force de Caractère", "Ash vs Evil Dead"],
  "nancy-wheeler": ["Force Intérieure", "Mieux Ensemble", "Stranger Things"],
  "steve-harrington": ["Baby-Sitter", "Second Souffle", "Stranger Things"],
  "yui-kimura": ["Coup de Chance", "Par Tous les Moyens", "Cursed Legacy"],
  "zarina-kassir": ["Pour le Peuple", "Leurre", "Chains of Hate"],
  "cheryl-mason": ["Pacte de Sang", "Alliance Refoulée", "Silent Hill"],
  "felix-richter": ["Visionnaire", "Conçu pour Durer", "Descend Beyond"],
  "elodie-rakoto": ["Bras de Fer", "Estimation", "A Binding of Kin"],
  "yun-jin-lee": ["Voie Rapide", "Instinct de Survie", "All-Kill"],
  "jill-valentine": ["Mine Explosive", "Contre-Force", "Resident Evil"],
  "leon-s-kennedy": ["Grenade Aveuglante", "Serrer les Dents", "Resident Evil"],
  "mikaela-reid": ["Clairvoyance", "Bénédiction : Cercle de Soins", "Hour of the Witch"],
  "jonah-vasquez": ["Surmonter", "Bénédiction : Exponentiel", "Portrait of a Murder"],
  "yoichi-asakawa": ["Conseils Parentaux", "Connexion Empathique", "Sadako Rising"],
  "haddie-kaur": ["Concentration Intérieure", "Excès de Zèle", "Roots of Dread"],
  "ada-wong": ["Profil Bas", "Micro Caché", "Resident Evil: Project W"],
  "rebecca-chambers": ["Hyperconcentration", "Mieux que Neuf", "Resident Evil: Project W"],
  "vittorio-toscano": ["Énergie Potentielle", "Gambit Prompt", "Forged in Fog"],
  "thalita-lyra": ["Compétition Amicale", "Hors de Contrôle", "Tools of Torment"],
  "renato-lyra": ["Coup de Collier", "Joueur Arrière", "Tools of Torment"],
  "gabriel-soma": ["Récupérateur", "Fait Pour Ça", "End Transmission"],
  "nicolas-cage": ["Dramaturgie", "Partenaire de Scène", "Nicolas Cage"],
  "ellen-ripley": ["Bonne Étoile", "À Pas de Chat", "Alien"],
  "alan-wake": ["Champion de la Lumière", "Échéance", "Alan Wake"],
  "sable-ward": ["L'Ombre Fait la Force", "Malice", "All Things Wicked"],
  "la-troupe": ["Inspiration Bardique", "Illusion du Miroir", "Dungeons & Dragons"],
  "lara-croft": ["Finesse", "Endurcie", "Tomb Raider"],
  "trevor-belmont": ["Exultation", "Moment de Gloire", "Castlevania"],
  "taurie-cain": ["Endosse le Fardeau", "Rupture Nette", "Doomed Course"],
  "orela-rose": ["Ne Pas Nuire", "Réaction Rapide", "Steady Pulse"],
  "rick-grimes": ["Viens Me Chercher !", "Ingéniosité Apocalyptique", "The Walking Dead"],
  "michonne-grimes": ["Conviction", "Baroud d'Honneur", "The Walking Dead"],
  "vee-boonyasak": ["Vie sur la Route", "Un-Deux-Trois-Quatre !", "Sinister Grace"],
  "dustin-henderson": ["Changement de Plan", "Bada Bada Boum", "Stranger Things Chapitre 2"],
  "onze": ["Nous Te Voyons", "Perception Extrasensorielle", "Stranger Things Chapitre 2"],
  "kwon-tae-young": ["État de Flux", "Cinq Coups d'Avance", "All-Kill: Comeback"],
  "shane-wiigwaas": ["Contre-Interrogatoire", "Coup de Main", "The Life Road"],
  "aurora-stardotter": ["Bénédiction : Inébranlable", "Cri du Salut", "Chorus of Sin"],
  "sienna-shaw": ["Rage de la Valkyrie", "Traumatisme Partagé", "Terrifier"],
};

for (const c of chars) {
  const row = c.role === "Tueur" ? K[c.id] : S[c.id];
  if (!row) throw new Error("Pas d'indices pour " + c.id);
  if (c.role === "Tueur") { c.hint1 = row[1]; c.hint2 = row[0]; c.hint3 = row[2]; }
  else { c.hint1 = row[0]; c.hint2 = row[1]; c.hint3 = row[2]; }
}

const fm = data.fieldMapping;
fm.hint1 = { header: "Indice 1", fonction: "Indice", hint: { prompt: "Un de ses talents", icon: "FaStar" }, description: "Un talent unique du personnage (nom français du jeu)." };
fm.hint2 = { header: "Indice 2", fonction: "Indice", hint: { prompt: "Son pouvoir (tueur) ou un autre talent (survivant)", icon: "FaMagic" }, description: "Tueur : nom du pouvoir. Survivant : un 2e talent unique." };
fm.hint3 = { header: "Indice 3", fonction: "Indice", hint: { prompt: "Chapitre / DLC", icon: "FaBookOpen" }, description: "Chapitre ou DLC de sortie (« Jeu de base » pour les persos de 2016)." };

fs.writeFileSync(FILE, JSON.stringify(data, null, 2) + "\n");
console.log("OK", chars.length);
