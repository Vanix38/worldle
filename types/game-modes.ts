/**
 * Game modes ("dle" personnages, Logo Quiz, ...). To add a new mode later:
 * 1. add its kind here and in GAME_MODE_KINDS (components/GameModeSwitch.tsx: label + icon),
 * 2. add a provider in lib/game-modes.ts that lists its entries with their themes.
 * Client-safe.
 */
export type GameModeKind = "dle" | "flou" | "arene" | "competence" | "technique" | "splash" | "puzzle" | "citation" | "emoji" | "musique" | "opening" | "perk" | "faveur" | "fruit" | "rire" | "nen" | "frise" | "carte" | "objet" | "arme" | "titan" | "nevron" | "affiche" | "casting" | "miniature" | "arret" | "inspiration" | "lore" | "parcours" | "equipe" | "crescendo" | "implant" | "iconique" | "fusion" | "grille" | "intrus" | "quiestce" | "logo" | "lignee" | "pro" | "son" | "journal" | "kit" | "plusmoins" | "contretype" | "chrono" | "election" | "quiz";

/** One playable entry of a mode (a dle universe, a logo pack...). */
export interface GameModeLink {
  kind: GameModeKind;
  /** Universe id (dle), pack id (logo)... */
  id: string;
  /** Universe or pack name. */
  name: string;
  href: string;
}

/** The current mode plus the other modes of the same theme. */
export interface GameModes {
  current: GameModeLink;
  others: GameModeLink[];
}
