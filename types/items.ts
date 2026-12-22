/** Un objet ou une arme du jeu (modes « Objets » et « Armes »). Client-safe. */
export interface GameItem {
  /** Id de l'objet. Icône : /universes/<univers>/items/<id>.webp */
  id: string;
  /** Nom FR (réponse attendue). */
  name: string;
  /** Autres noms acceptés à la recherche (nom anglais en premier, surnoms). */
  aliases?: string[];
  /**
   * Icône prise dans un autre univers (univers mélangés comme From Software) :
   * chemin sous /universes/, ex. « dark-souls/weapons/zweihander.webp ».
   */
  image?: string;
}

export interface ItemData {
  source?: string;
  items: GameItem[];
}

/** Icône d'un objet (dossier « items ») ou d'une arme (dossier « weapons »). */
export function itemImageSrc(universeId: string, itemId: string, dir = "items", image?: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  const rel = image ?? `${universeId}/${dir}/${itemId}.webp`;
  return `${basePath}/universes/${rel}`.replace(/^\/+/, "/");
}
