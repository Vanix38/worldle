"use client";

import { useEffect, useRef } from "react";

/**
 * Vidéo en boucle (sans son) pixelisée : chaque image est dessinée en `blocks` gros pixels
 * sur la largeur puis agrandie sans lissage. `blocks` null = vidéo nette.
 */
export function PixelatedVideo({ src, blocks, className }: { src: string; blocks: number | null; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || blocks === null) return;
    const ctx = canvas.getContext("2d");
    const small = document.createElement("canvas");
    const sctx = small.getContext("2d");
    if (!ctx || !sctx) return;
    let raf = 0;
    const draw = () => {
      const w = video.videoWidth;
      const h = video.videoHeight;
      if (w > 0 && h > 0 && video.readyState >= 2) {
        const bw = blocks;
        const bh = Math.max(1, Math.round((blocks * h) / w));
        if (small.width !== bw || small.height !== bh) {
          small.width = bw;
          small.height = bh;
        }
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = "high";
        sctx.drawImage(video, 0, 0, bw, bh);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(small, 0, 0, w, h);
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [blocks, src]);

  return (
    <div className={className ?? "relative h-full w-full"}>
      <video
        ref={videoRef}
        key={src}
        src={src}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        disablePictureInPicture
        className={`h-full w-full object-contain ${blocks === null ? "" : "invisible"}`}
      />
      {blocks !== null ? <canvas ref={canvasRef} className="absolute inset-0 h-full w-full object-contain" /> : null}
    </div>
  );
}
