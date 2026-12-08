/**
 * Mode « Implant » : deviner un personnage à partir d'une photo zoomée sur son implant.
 * Données : data/implants/<universeId>.json. Client-safe.
 */
export interface ImplantEntry {
  /** Nom de l'implant (FR), donné en indice après quelques erreurs. */
  implant: string;
  /** Image, relative à public/universes/<universeId>/ (ex. "characters/faraday.webp"). */
  image: string;
  /** Centre de l'implant, en fraction de la largeur / hauteur de l'image. */
  x: number;
  y: number;
  /** Zoom de départ (4 = on voit 1/4 de la largeur et de la hauteur). */
  zoom: number;
}

export interface ImplantData {
  source?: string;
  /** Une photo d'implant par id de perso. */
  characters: Record<string, ImplantEntry>;
}

export function implantImageSrc(universeId: string, image: string): string {
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
  return `${basePath}/universes/${universeId}/${image}`.replace(/^\/+/, "/");
}
