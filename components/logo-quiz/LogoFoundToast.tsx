"use client";

import { useEffect, useState } from "react";
import { stripAccents } from "@/lib/utils";

export interface LogoFoundToastData {
  /** Incrémenté à chaque icône trouvée : relance l'animation. */
  id: number;
  createdAt: number;
  name: string;
  imageUrl?: string;
}

/**
 * Icône trouvée juste avant un passage automatique à la suivante.
 * Gardée au niveau du module : survit au changement de page côté client.
 */
let pendingToast: LogoFoundToastData | null = null;
let toastCounter = 0;
const PENDING_MAX_AGE_MS = 2000;

export function queueLogoFoundToast(
  data: Omit<LogoFoundToastData, "id" | "createdAt">
): LogoFoundToastData {
  toastCounter += 1;
  pendingToast = { ...data, id: toastCounter, createdAt: Date.now() };
  return pendingToast;
}

/**
 * Popup en attente, à l'arrivée sur la nouvelle icône. Pas consommée (les effets
 * peuvent tourner deux fois) : elle n'est plus rendue une fois trop ancienne.
 */
export function getPendingLogoFoundToast(): LogoFoundToastData | null {
  if (!pendingToast || Date.now() - pendingToast.createdAt > PENDING_MAX_AGE_MS) return null;
  return pendingToast;
}

const TOAST_DURATION_MS = 2600;

/** Petite popup « Shyvana trouvé » en bas de l'écran, avec l'icône complète. */
export function LogoFoundToast({ toast }: { toast: LogoFoundToastData | null }) {
  const [visible, setVisible] = useState<LogoFoundToastData | null>(toast);

  useEffect(() => {
    setVisible(toast);
    if (!toast) return;
    const timer = window.setTimeout(() => setVisible(null), TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [toast]);

  if (!visible) return null;

  return (
    <div
      key={visible.id}
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-6 left-1/2 z-[110] flex max-w-[calc(100vw-2rem)] animate-logo-toast items-center gap-3 rounded-xl border border-emerald-500/60 bg-gray-900/95 py-2 pl-2 pr-4 shadow-lg shadow-black/40 backdrop-blur"
    >
      {visible.imageUrl ? (
        <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white p-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={visible.imageUrl} alt="" className="max-h-full max-w-full object-contain" />
        </span>
      ) : null}
      <span className="min-w-0 truncate text-sm font-semibold text-white sm:text-base">
        <span className="mr-1 text-emerald-400" aria-hidden>
          ✓
        </span>
        {stripAccents(`${visible.name} trouvé`)}
      </span>
    </div>
  );
}
