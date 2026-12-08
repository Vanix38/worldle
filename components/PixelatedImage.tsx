"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Image pixelisée : recadrée au format `aspect` (largeur / hauteur, carré par défaut,
 * comme object-cover object-top), dessinée en `blocks` gros pixels sur la largeur puis
 * agrandie sans lissage. `blocks` null = image nette.
 */
export function PixelatedImage({
  src,
  blocks,
  className,
  aspect = 1,
}: {
  src: string;
  blocks: number | null;
  className?: string;
  aspect?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const width = aspect >= 1 ? Math.round(512 * aspect) : 512;
  const height = aspect >= 1 ? 512 : Math.round(512 / aspect);

  useEffect(() => {
    setImg(null);
    const image = new Image();
    image.onload = () => setImg(image);
    image.src = src;
  }, [src]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !img) return;
    // Recadrage au format voulu, centré horizontalement ; collé en haut pour le carré
    // (portraits), centré verticalement sinon (décors).
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const sw = Math.min(iw, ih * aspect);
    const sh = sw / aspect;
    const sx = (iw - sw) / 2;
    const sy = aspect === 1 ? 0 : (ih - sh) / 2;
    ctx.clearRect(0, 0, width, height);
    if (blocks === null) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);
      return;
    }
    const bw = blocks;
    const bh = Math.max(1, Math.round(blocks / aspect));
    const small = document.createElement("canvas");
    small.width = bw;
    small.height = bh;
    const sctx = small.getContext("2d");
    if (!sctx) return;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(img, sx, sy, sw, sh, 0, 0, bw, bh);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, width, height);
  }, [img, blocks, aspect, width, height]);

  return <canvas ref={canvasRef} width={width} height={height} className={className ?? "block h-full w-full"} />;
}
