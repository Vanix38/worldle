"use client";

import { useCallback, useEffect, useRef } from "react";
import { FaGlobeEurope, FaMinus, FaPlus } from "react-icons/fa";
import type { LonLat } from "@/types/carte";
import { greatCircle, project, unproject, type WorldCountry } from "@/lib/carte";
import { stripAccents } from "@/lib/utils";

/** Partie du monde affichée (sans l'Antarctique). */
const [WEST, SOUTH] = project([-180, -57]);
const [EAST, NORTH] = project([180, 83.7]);
/** Zoom maximal, en pixels par radian de longitude (≈ 60 px par degré). */
const MAX_SCALE = 3500;
/** Déplacement (px) au-delà duquel un appui n'est plus un clic. */
const TAP_SLOP = 8;

interface View {
  /** Centre de la vue, en coordonnées projetées. */
  x: number;
  y: number;
  /** Pixels par radian. */
  k: number;
}

export interface MapAnswer {
  codes: string[];
  nearest: LonLat;
  hit: boolean;
}

interface WorldMapProps {
  world: WorldCountry[];
  /** Endroit choisi. */
  pin: LonLat | null;
  /** Pays sous l'épingle (mis en couleur avant la réponse). */
  pinCountryId?: string;
  /** Réponse à montrer : la carte se recadre dessus et ne prend plus de clic. */
  answer: MapAnswer | null;
  onPick: (point: LonLat) => void;
}

interface Shape {
  country: WorldCountry;
  path: Path2D;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Carte du monde muette (canvas) : glisser pour se déplacer, molette / pincement / boutons pour
 * zoomer, clic pour poser l'épingle. Au clavier : flèches, + et −, Entrée pose l'épingle au centre.
 */
export function WorldMap({ world, pin, pinCountryId, answer, onPick }: WorldMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const size = useRef({ w: 0, h: 0 });
  const view = useRef<View | null>(null);
  const frame = useRef(0);
  const animation = useRef(0);
  const shapes = useRef<Shape[]>([]);
  const keyboard = useRef(false);
  const props = useRef({ pin, pinCountryId, answer, onPick });
  props.current = { pin, pinCountryId, answer, onPick };

  const minScale = () => Math.min(size.current.w / (EAST - WEST), size.current.h / (NORTH - SOUTH));

  /** Garde le monde dans le cadre. */
  const fit = useCallback((v: View): View => {
    const { w, h } = size.current;
    const k = clamp(v.k, minScale(), MAX_SCALE);
    const axis = (value: number, min: number, max: number, half: number) =>
      max - min <= half * 2 ? (min + max) / 2 : clamp(value, min + half, max - half);
    return { k, x: axis(v.x, WEST, EAST, w / 2 / k), y: axis(v.y, SOUTH, NORTH, h / 2 / k) };
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const v = view.current;
    if (!canvas || !ctx || !v) return;
    const { w, h } = size.current;
    const ratio = canvas.width / w;
    const { pin: point, pinCountryId: pinned, answer: result } = props.current;
    const css = getComputedStyle(canvas);
    const accent = css.getPropertyValue("--acc").trim() || "#a99bff";
    const toScreen = (p: LonLat): [number, number] => {
      const [x, y] = project(p);
      return [w / 2 + (x - v.x) * v.k, h / 2 - (y - v.y) * v.k];
    };

    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.fillStyle = "#0c2138";
    ctx.fillRect(0, 0, w, h);

    // Pays : dessinés en coordonnées projetées, traits d'épaisseur constante à l'écran.
    ctx.save();
    ctx.translate(w / 2 - v.x * v.k, h / 2 + v.y * v.k);
    ctx.scale(v.k, -v.k);
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.8 / v.k;
    ctx.strokeStyle = "#0c2138";
    const special: [Shape, string][] = [];
    ctx.fillStyle = "#6d8299";
    for (const s of shapes.current) {
      if (result?.codes.includes(s.country.id)) special.push([s, "#34d399"]);
      else if (s.country.id === pinned) special.push([s, result ? "#f87171" : accent]);
      else {
        ctx.fill(s.path, "evenodd");
        ctx.stroke(s.path);
      }
    }
    for (const [s, color] of special) {
      ctx.fillStyle = color;
      ctx.fill(s.path, "evenodd");
      ctx.stroke(s.path);
    }
    ctx.restore();

    // Micro-États : un point, visible une fois la carte un peu agrandie.
    for (const { country } of shapes.current) {
      if (!country.dot) continue;
      const isAnswer = result?.codes.includes(country.id);
      if (!isAnswer && v.k < 330) continue;
      const [x, y] = toScreen(country.dot);
      ctx.beginPath();
      ctx.arc(x, y, isAnswer ? 6 : 3, 0, Math.PI * 2);
      ctx.fillStyle = isAnswer ? "#34d399" : "#a9bccf";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#0c2138";
      ctx.stroke();
    }

    // Trait entre l'épingle et le bon pays.
    if (result && !result.hit && point) {
      ctx.beginPath();
      let last: LonLat | null = null;
      for (const p of greatCircle(point, result.nearest)) {
        const [x, y] = toScreen(p);
        // Passage de l'antiméridien : on reprend de l'autre côté de la carte.
        if (!last || Math.abs(p[0] - last[0]) > 180) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        last = p;
      }
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (point) {
      const [x, y] = toScreen(point);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 3, y - 9, x - 10, y - 13, x - 10, y - 20);
      ctx.arc(x, y - 20, 10, Math.PI, 0);
      ctx.bezierCurveTo(x + 10, y - 13, x + 3, y - 9, x, y);
      ctx.fillStyle = "#ef4444";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y - 20, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    if (keyboard.current && !result && document.activeElement === canvas) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 9, h / 2);
      ctx.lineTo(w / 2 + 9, h / 2);
      ctx.moveTo(w / 2, h / 2 - 9);
      ctx.lineTo(w / 2, h / 2 + 9);
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#ffffff";
      ctx.stroke();
    }
  }, []);

  const redraw = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(draw);
  }, [draw]);

  const setView = useCallback(
    (v: View) => {
      view.current = fit(v);
      redraw();
    },
    [fit, redraw]
  );

  const animateTo = useCallback(
    (target: View) => {
      cancelAnimationFrame(animation.current);
      const from = view.current;
      const to = fit(target);
      if (!from || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setView(to);
        return;
      }
      const start = performance.now();
      const tick = (now: number) => {
        const t = clamp((now - start) / 600, 0, 1);
        const e = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        setView({
          x: from.x + (to.x - from.x) * e,
          y: from.y + (to.y - from.y) * e,
          k: from.k * (to.k / from.k) ** e,
        });
        if (t < 1) animation.current = requestAnimationFrame(tick);
      };
      animation.current = requestAnimationFrame(tick);
    },
    [fit, setView]
  );

  /** Zoom autour d'un point de l'écran (px dans le canvas). */
  const zoomAt = useCallback(
    (factor: number, sx: number, sy: number) => {
      const v = view.current;
      if (!v) return;
      cancelAnimationFrame(animation.current);
      const { w, h } = size.current;
      const k = clamp(v.k * factor, minScale(), MAX_SCALE);
      const dx = sx - w / 2;
      const dy = sy - h / 2;
      setView({ k, x: v.x + dx / v.k - dx / k, y: v.y - dy / v.k + dy / k });
    },
    [setView]
  );

  const zoomButton = (factor: number) => {
    const v = view.current;
    if (v) animateTo({ ...v, k: v.k * factor });
  };

  useEffect(() => {
    shapes.current = world.map((country) => {
      const path = new Path2D();
      for (const ring of country.rings) {
        ring.forEach((p, i) => {
          const [x, y] = project(p);
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.closePath();
      }
      return { country, path };
    });
    redraw();
  }, [world, redraw]);

  /** Vue voulue : le monde entier, ou l'épingle et le bon pays une fois la réponse donnée. */
  const homeView = useCallback((): View => {
    const { pin: point, answer: result } = props.current;
    if (!result) return { x: 0, y: 0, k: 0 };
    const points: LonLat[] = world
      .filter((c) => result.codes.includes(c.id))
      .flatMap(({ mainBounds: [w, s, e, n] }): LonLat[] => [[w, s], [e, n]]);
    if (point) points.push(point, ...greatCircle(point, result.nearest, 16));
    const xy = points.map(project);
    const xs = xy.map((p) => p[0]);
    const ys = xy.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const { w, h } = size.current;
    const k = Math.min((w * 0.7) / (x1 - x0 || 0.01), (h * 0.62) / (y1 - y0 || 0.01), 1100);
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, k };
  }, [world]);

  // Taille du canvas (densité de l'écran comprise).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 3);
      size.current = { w, h };
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      view.current = fit(view.current ?? homeView());
      draw();
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      cancelAnimationFrame(animation.current);
    };
  }, [draw, fit, homeView]);

  // La molette zoome sans faire défiler la page (sauf pour dézoomer quand tout est déjà visible).
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e: WheelEvent) => {
      if (e.deltaY > 0 && view.current && view.current.k <= minScale() * 1.001) return;
      e.preventDefault();
      const px = e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY;
      zoomAt(Math.exp(-clamp(px, -200, 200) * 0.0025), e.offsetX, e.offsetY);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  useEffect(redraw, [pin, pinCountryId, answer, redraw]);

  // Réponse donnée ou nouveau portrait : la carte se recadre (à l'ouverture, c'est fait avec la taille).
  useEffect(() => {
    if (view.current) animateTo(homeView());
  }, [answer, homeView, animateTo]);

  // Souris et doigts : un pointeur déplace, deux pincent, un appui sans mouvement pose l'épingle.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef({ moved: 0, multi: false });
  const local = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0) return;
    keyboard.current = false;
    cancelAnimationFrame(animation.current);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 0) gesture.current = { moved: 0, multi: false };
    pointers.current.set(e.pointerId, local(e));
    if (pointers.current.size > 1) gesture.current.multi = true;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const before = pointers.current.get(e.pointerId);
    const v = view.current;
    if (!before || !v) return;
    const now = local(e);
    const other = [...pointers.current].find(([id]) => id !== e.pointerId)?.[1];
    pointers.current.set(e.pointerId, now);
    if (other) {
      const d0 = Math.hypot(before.x - other.x, before.y - other.y);
      const d1 = Math.hypot(now.x - other.x, now.y - other.y);
      const moved = { x: (now.x - before.x) / 2, y: (now.y - before.y) / 2 };
      setView({ ...v, x: v.x - moved.x / v.k, y: v.y + moved.y / v.k });
      if (d0 > 0) zoomAt(d1 / d0, (now.x + other.x) / 2, (now.y + other.y) / 2);
      return;
    }
    gesture.current.moved += Math.hypot(now.x - before.x, now.y - before.y);
    if (gesture.current.moved < TAP_SLOP) return;
    setView({ ...v, x: v.x - (now.x - before.x) / v.k, y: v.y + (now.y - before.y) / v.k });
  };

  const pickAt = (x: number, y: number) => {
    const v = view.current;
    if (!v || props.current.answer) return;
    const { w, h } = size.current;
    const px = v.x + (x - w / 2) / v.k;
    const py = v.y - (y - h / 2) / v.k;
    if (px < WEST || px > EAST || py < SOUTH || py > NORTH) return;
    props.current.onPick(unproject(px, py));
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (e.type !== "pointerup" || gesture.current.multi || gesture.current.moved >= TAP_SLOP) return;
    const { x, y } = local(e);
    pickAt(x, y);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const v = view.current;
    if (!v) return;
    const step = 40 / v.k;
    const moves: Record<string, () => void> = {
      ArrowLeft: () => setView({ ...v, x: v.x - step }),
      ArrowRight: () => setView({ ...v, x: v.x + step }),
      ArrowUp: () => setView({ ...v, y: v.y + step }),
      ArrowDown: () => setView({ ...v, y: v.y - step }),
      "+": () => setView({ ...v, k: v.k * 1.4 }),
      "=": () => setView({ ...v, k: v.k * 1.4 }),
      "-": () => setView({ ...v, k: v.k / 1.4 }),
      Enter: () => pickAt(size.current.w / 2, size.current.h / 2),
    };
    const action = moves[e.key];
    if (!action) return;
    e.preventDefault();
    keyboard.current = true;
    cancelAnimationFrame(animation.current);
    action();
    redraw();
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-2 border-white/20 bg-[#0c2138] shadow-2xl shadow-black/50">
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={stripAccents(
          "Carte du monde. Flèches pour se déplacer, plus et moins pour zoomer, Entrée pour poser l'épingle au centre."
        )}
        className={`block aspect-[5/6] max-h-[52vh] w-full touch-none select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white sm:aspect-[2/1] sm:max-h-[60vh] ${
          answer ? "cursor-grab" : "cursor-crosshair"
        }`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onKeyDown={onKeyDown}
        onFocus={redraw}
        onBlur={redraw}
      />
      <div className="absolute bottom-2 left-2 flex flex-col gap-1.5">
        <MapButton label="Zoomer" icon={FaPlus} onClick={() => zoomButton(2)} />
        <MapButton label="Dézoomer" icon={FaMinus} onClick={() => zoomButton(0.5)} />
        <MapButton label="Voir le monde entier" icon={FaGlobeEurope} onClick={() => animateTo({ x: 0, y: 0, k: 0 })} />
      </div>
    </div>
  );
}

function MapButton({ label, icon: Icon, onClick }: { label: string; icon: typeof FaPlus; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={stripAccents(label)}
      title={stripAccents(label)}
      onClick={onClick}
      className="flex h-11 w-11 items-center justify-center rounded-lg border border-white/25 bg-gray-950/85 text-gray-100 transition hover:border-white/60 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  );
}
