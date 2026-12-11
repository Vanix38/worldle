/**
 * Écran de réglages (setup) ouvert en passant au mode infini : on revient ensuite sur la page
 * du mode d'où l'on vient (`?retour=/flou/one-piece`...). Client-safe.
 */
export const SETUP_RETURN_PARAM = "retour";

export function setupPageHref(universeId: string, returnPath?: string | null): string {
  const base = `/game/${universeId}/setup`;
  return returnPath ? `${base}?${SETUP_RETURN_PARAM}=${encodeURIComponent(returnPath)}` : base;
}

/** Chemin de retour sûr (interne au site), sinon le jeu de l'univers. */
export function setupReturnPath(universeId: string, search: string): string {
  const raw = new URLSearchParams(search).get(SETUP_RETURN_PARAM);
  if (raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\")) return raw;
  return `/game/${universeId}`;
}
