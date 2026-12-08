/** Un objet du jeu (mode « Objets »). Client-safe. */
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

export function itemImageSrc(universeId: string, itemId: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/items/${itemId}.webp`.replace(/^\/+/, "/");
}
