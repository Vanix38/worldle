import type { Metadata } from "next";
import {
  Almendra,
  Anton,
  Bangers,
  Bebas_Neue,
  Bungee,
  Cinzel,
  Cormorant_Garamond,
  IM_Fell_English,
  Chakra_Petch,
  IM_Fell_English_SC,
  Inter,
  Kanit,
  Playfair_Display,
  Luckiest_Guy,
  Marcellus,
  Marcellus_SC,
  Dela_Gothic_One,
  Exo_2,
  Libre_Baskerville,
  Lilita_One,
  Orbitron,
  Oxanium,
  Permanent_Marker,
  Pirata_One,
  Press_Start_2P,
  Fredoka,
  Righteous,
  Rubik_Dirt,
  Russo_One,
  Saira_Stencil_One,
  Share_Tech_Mono,
  Shippori_Mincho_B1,
  Special_Elite,
  Teko,
  Zen_Antique,
  Zen_Maru_Gothic,
  Mochiy_Pop_One,
  Baloo_2,
  UnifrakturMaguntia,
  Shojumaru,
  Uncial_Antiqua,
  Yuji_Syuku,
  Kaisei_Decol,
  Cabin_Sketch,
  Metamorphous,
  Forum,
} from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import { stripAccents } from "@/lib/utils";

export const metadata: Metadata = {
  title: stripAccents("Worlddle – Devine le personnage ou l'icône"),
  description: stripAccents(
    "Jeu de devinette de personnages par univers et quiz d'icônes. Joue à l'infini."
  ),
};

import { GameLayout } from "@/components/layout/GameLayout";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const chakra = Chakra_Petch({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-chakra",
  display: "swap",
});
const pirata = Pirata_One({ subsets: ["latin"], weight: "400", variable: "--font-pirata", display: "swap" });
const orbitron = Orbitron({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-orbitron", display: "swap" });
const bangers = Bangers({ subsets: ["latin"], weight: "400", variable: "--font-bangers", display: "swap" });
const mono = Share_Tech_Mono({ subsets: ["latin"], weight: "400", variable: "--font-mono", display: "swap" });

const bungee = Bungee({ subsets: ["latin"], weight: "400", variable: "--font-bungee", display: "swap" });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", variable: "--font-bebas", display: "swap" });
const teko = Teko({ subsets: ["latin"], weight: ["500", "600"], variable: "--font-teko", display: "swap" });
const elite = Special_Elite({ subsets: ["latin"], weight: "400", variable: "--font-elite", display: "swap" });
const cinzel = Cinzel({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-cinzel", display: "swap" });
const shippori = Shippori_Mincho_B1({ subsets: ["latin"], weight: ["700", "800"], variable: "--font-shippori", display: "swap" });
const fellEn = IM_Fell_English({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], variable: "--font-fell-en", display: "swap" });
const cormorant = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-cormorant", display: "swap" });
const rubikDirt = Rubik_Dirt({ subsets: ["latin"], weight: "400", variable: "--font-rubik-dirt", display: "swap" });
const stencil = Saira_Stencil_One({ subsets: ["latin"], weight: "400", variable: "--font-stencil", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-anton", display: "swap" });
const marker = Permanent_Marker({ subsets: ["latin"], weight: "400", variable: "--font-marker", display: "swap" });
const marcellus = Marcellus({ subsets: ["latin"], weight: "400", variable: "--font-marcellus", display: "swap" });
const luckiest = Luckiest_Guy({ subsets: ["latin"], weight: "400", variable: "--font-luckiest", display: "swap" });
const fell = IM_Fell_English_SC({ subsets: ["latin"], weight: "400", variable: "--font-fell", display: "swap" });
const lilita = Lilita_One({ subsets: ["latin"], weight: "400", variable: "--font-lilita", display: "swap" });
const baskerville = Libre_Baskerville({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-baskerville", display: "swap" });
const oxanium = Oxanium({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-oxanium", display: "swap" });
const zenMaru = Zen_Maru_Gothic({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-zen-maru", display: "swap" });
const mochiy = Mochiy_Pop_One({ subsets: ["latin"], weight: "400", variable: "--font-mochiy", display: "swap" });
const uncial = Uncial_Antiqua({ subsets: ["latin"], weight: "400", variable: "--font-uncial", display: "swap" });
const cabinSketch = Cabin_Sketch({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-cabin-sketch", display: "swap" });
const fraktur = UnifrakturMaguntia({ subsets: ["latin"], weight: "400", variable: "--font-fraktur", display: "swap" });
const marcellusSc = Marcellus_SC({ subsets: ["latin"], weight: "400", variable: "--font-marcellus-sc", display: "swap" });
const pressStart = Press_Start_2P({ subsets: ["latin"], weight: "400", variable: "--font-press-start", display: "swap" });
const righteous = Righteous({ subsets: ["latin"], weight: "400", variable: "--font-righteous", display: "swap" });
const fredoka = Fredoka({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-fredoka", display: "swap" });
const shojumaru = Shojumaru({ subsets: ["latin"], weight: "400", variable: "--font-shojumaru", display: "swap" });
const russo = Russo_One({ subsets: ["latin"], weight: "400", variable: "--font-russo", display: "swap" });
const almendra = Almendra({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-almendra", display: "swap" });
const yuji = Yuji_Syuku({ subsets: ["latin"], weight: "400", variable: "--font-yuji", display: "swap" });
const kaisei = Kaisei_Decol({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-kaisei", display: "swap" });
const exo = Exo_2({ subsets: ["latin"], weight: ["700", "800"], style: ["normal", "italic"], variable: "--font-exo", display: "swap" });
const dela = Dela_Gothic_One({ subsets: ["latin"], weight: "400", variable: "--font-dela", display: "swap" });

/* Polices propres à chaque univers (titres et titres de modales). */
const uNaruto = localFont({ src: "../public/universes/naruto/font.ttf", variable: "--font-u-naruto", display: "swap" });
const uMcu = localFont({ src: "../public/universes/marvel-cineverse/font.ttf", variable: "--font-u-mcu", display: "swap" });
const uRivals = localFont({ src: "../public/universes/marvel-rivals/font.ttf", variable: "--font-u-rivals", display: "swap" });
const uDbd = localFont({ src: "../public/universes/dead-by-daylight/font.ttf", variable: "--font-u-dbd", display: "swap" });
const uInvincible = localFont({ src: "../public/universes/invincible/font.otf", variable: "--font-u-invincible", display: "swap" });

const playfair = Playfair_Display({ subsets: ["latin"], weight: ["600", "800"], style: ["normal", "italic"], variable: "--font-playfair", display: "swap" });
const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "800"], variable: "--font-baloo", display: "swap" });
const kanit = Kanit({ subsets: ["latin"], weight: ["800", "900"], style: ["italic"], variable: "--font-kanit", display: "swap" });

const metamorphous = Metamorphous({ subsets: ["latin"], weight: "400", variable: "--font-metamorphous", display: "swap" });
const forum = Forum({ subsets: ["latin"], weight: "400", variable: "--font-forum", display: "swap" });

const zenAntique = Zen_Antique({ subsets: ["latin"], weight: "400", variable: "--font-zen-antique", display: "swap" });

const fontVars = [
  inter, chakra, pirata, orbitron, bangers, mono, bungee, bebas, teko, elite, luckiest, cinzel, shippori, cormorant, rubikDirt, anton, marker, dela, lilita, fell, fellEn, marcellus, marcellusSc, baskerville, kanit, oxanium, zenMaru, fraktur, stencil, pressStart, fredoka, baloo, zenAntique, cabinSketch, exo, yuji, kaisei, uncial, almendra, playfair, righteous, mochiy, russo, shojumaru, metamorphous, forum,
  uNaruto, uMcu, uRivals, uDbd, uInvincible,
].map((f) => f.variable).join(" ");

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" className={fontVars}>
      <body className="min-h-screen bg-gray-950 font-sans text-gray-100 antialiased">
        <GameLayout>{children}</GameLayout>
      </body>
    </html>
  );
}
