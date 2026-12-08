"use client";

import { useCallback, useEffect, useState } from "react";
import {
  getCompletedLogoIds,
  LOGO_PROGRESS_EVENT,
  markLogoCompleted,
  unmarkLogoCompleted,
} from "@/lib/logo-quiz-progress";

export function useLogoQuizProgress(packId: string) {
  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const sync = () => setCompletedIds(getCompletedLogoIds(packId));
    sync();
    setHydrated(true);
    // Logos récupérés du compte (autre appareil) : la liste se met à jour.
    window.addEventListener(LOGO_PROGRESS_EVENT, sync);
    return () => window.removeEventListener(LOGO_PROGRESS_EVENT, sync);
  }, [packId]);

  const markCompleted = useCallback(
    (logoId: string) => {
      const next = markLogoCompleted(packId, logoId);
      setCompletedIds(next);
      return next;
    },
    [packId]
  );

  const unmarkCompleted = useCallback(
    (logoId: string) => {
      const next = unmarkLogoCompleted(packId, logoId);
      setCompletedIds(next);
      return next;
    },
    [packId]
  );

  const isCompleted = useCallback(
    (logoId: string) => completedIds.includes(logoId),
    [completedIds]
  );

  return {
    completedIds,
    completedCount: completedIds.length,
    hydrated,
    markCompleted,
    unmarkCompleted,
    isCompleted,
  };
}
