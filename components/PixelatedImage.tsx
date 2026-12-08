"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Image pixelisée : recadrée en carré (comme object-cover object-top), dessinée en
 * `blocks`×`blocks` puis agrandie sans lissage. `blocks` null = image nette.
 */
export function PixelatedImage({ src, blocks, className }: { src: string; blocks: number | null; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);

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
    const size = canvas.width;
    // Recadrage carré centré horizontalement, collé en haut.
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = (img.naturalWidth - side) / 2;
    ctx.clearRect(0, 0, size, size);
    if (blocks === null) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, sx, 0, side, side, 0, 0, size, size);
      return;
    }
    const small = document.createElement("canvas");
    small.width = blocks;
    small.height = blocks;
    const sctx = small.getContext("2d");
    if (!sctx) return;
    sctx.imageSmoothingEnabled = true;
    sctx.imageSmoothingQuality = "high";
    sctx.drawImage(img, sx, 0, side, side, 0, 0, blocks, blocks);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(small, 0, 0, size, size);
  }, [img, blocks]);

  return <canvas ref={canvasRef} width={512} height={512} className={className ?? "block h-full w-full"} />;
}
