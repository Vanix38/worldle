/** Un objet ou une arme du jeu (modes « Objets » et « Armes »). Client-safe. */
export interface GameItem {
  /** Id de l'objet. Icône : /universes/<univers>/items/<id>.webp */
  id: string;
  /** Nom FR (réponse attendue). */
  name: string;
  /** Autres noms acceptés à la recherche (nom anglais en premier, surnoms). */
  aliases?: string[];
}

export interface ItemData {
  source?: string;
  items: GameItem[];
}

/** Icône d'un objet (dossier « items ») ou d'une arme (dossier « weapons »). */
export function itemImageSrc(universeId: string, itemId: string, dir = "items"): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/${dir}/${itemId}.webp`.replace(/^\/+/, "/");
}
