"use client";

import { useEffect, useState } from "react";
import { CHARACTER_IMAGE_EXTENSIONS, characterImageSrc } from "@/lib/character-image";

/** URL of the first existing character image (webp, png, jpg...), or null while loading / missing. */
export function useCharacterImage(
  universeId: string,
  characterId: string | null | undefined,
  enabled = true
): string | null {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    setSrc(null);
    if (!enabled || !characterId) return;
    let cancelled = false;
    const tryExt = (i: number) => {
      if (cancelled || i >= CHARACTER_IMAGE_EXTENSIONS.length) return;
      const url = characterImageSrc(universeId, characterId, i);
      const img = new Image();
      img.onload = () => !cancelled && setSrc(url);
      img.onerror = () => tryExt(i + 1);
      img.src = url;
    };
    tryExt(0);
    return () => {
      cancelled = true;
    };
  }, [universeId, characterId, enabled]);
  return src;
}
