/**
 * Mode « Arme iconique » : deviner le personnage à qui appartient une arme iconique.
 * Données : data/iconic-weapons/<universeId>.json. Client-safe.
 */
export interface IconicWeapon {
  /** Id de l'arme (nom de l'image). */
  id: string;
  /** Nom de l'arme dans le jeu. */
  name: string;
  /** Perso à deviner. */
  characterId: string;
  /** « proprietaire » : son arme d'après le wiki ; « obtenue » : lâchée ou donnée par ce perso. */
  link: "proprietaire" | "obtenue";
  /** Type d'arme en français. */
  type: string;
  /** Mission (ou lieu) où V l'obtient. */
  mission: string;
}

export interface IconicWeaponData {
  description?: string;
  /** Dossier d'univers qui contient les images (partagé entre univers dérivés). */
  imageUniverse?: string;
  weapons: IconicWeapon[];
}

export function iconicWeaponImageSrc(imageUniverse: string, weaponId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${imageUniverse}/iconic-weapons/${weaponId}.webp`.replace(/^\/+/, "/");
}
