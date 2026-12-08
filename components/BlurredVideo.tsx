"use client";

import { useEffect, useRef, useState } from "react";

/** Largeur d'affichage de référence pour les valeurs de flou (px). */
const REF_WIDTH = 500;

/**
 * Vidéo en boucle (sans son) floutée. `blur` = rayon du flou en px pour une vidéo affichée
 * sur 500 px de large (ajusté à la taille réelle) ; null = vidéo nette.
 */
export function BlurredVideo({ src, blur, className }: { src: string; blur: number | null; className?: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(REF_WIDTH);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width || REF_WIDTH));
    ro.observe(box);
    return () => ro.disconnect();
  }, []);

  const px = blur === null ? 0 : (blur * width) / REF_WIDTH;

  return (
    <div ref={boxRef} className={`${className ?? "relative h-full w-full"} overflow-hidden`}>
      <video
        key={src}
        src={src}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        className="h-full w-full object-contain transition-[filter,transform] duration-500"
        style={px > 0 ? { filter: `blur(${px.toFixed(1)}px)`, transform: "scale(1.08)" } : undefined}
      />
    </div>
  );
}
