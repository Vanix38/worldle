"use client";

import type { ReactNode } from "react";
import { useSpoilerProgress } from "@/contexts/SpoilerProgressContext";

interface SpoilerProgressGateProps {
  universeId: string;
  children: ReactNode;
}

/**
 * Attend que les réglages du joueur soient chargés. Plus de renvoi automatique vers le setup :
 * on arrive toujours sur le défi du jour, et l'écran de réglages ne s'ouvre qu'en cliquant sur
 * « Jouer en mode infini » (voir hooks/useDailyGame.ts).
 */
export function SpoilerProgressGate({ children }: SpoilerProgressGateProps) {
  const { hydrated } = useSpoilerProgress();

  if (!hydrated) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-gray-400">
        Chargement…
      </div>
    );
  }

  return <>{children}</>;
}
