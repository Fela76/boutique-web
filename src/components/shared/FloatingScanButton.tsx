"use client";

import { ScanBarcode } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { cn } from "@/lib/utils";

interface FloatingScanButtonProps {
  onClick: () => void;
  /** Décalage éventuel (sur Vendre, le bouton se place à gauche du panier). */
  className?: string;
}

interface Offset {
  x: number;
  y: number;
}

const STORAGE_KEY = "boutik.bouton-scanner";
/** Marge à garder avec le bord de la fenêtre. */
const EDGE = 8;
/** Au-dessous de ce déplacement (px), c'est un appui, pas un glisser. */
const DRAG_THRESHOLD = 6;
const KEY_STEP = 24;

function readStoredOffset(): Offset {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { x: 0, y: 0 };
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "x" in parsed &&
      "y" in parsed &&
      typeof parsed.x === "number" &&
      typeof parsed.y === "number" &&
      Number.isFinite(parsed.x) &&
      Number.isFinite(parsed.y)
    ) {
      return { x: parsed.x, y: parsed.y };
    }
  } catch {
    // stockage indisponible ou illisible : position d'origine
  }
  return { x: 0, y: 0 };
}

function storeOffset(offset: Offset): void {
  try {
    if (offset.x === 0 && offset.y === 0) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, JSON.stringify(offset));
  } catch {
    // tant pis : la position n'est pas retenue
  }
}

/**
 * Bouton Scanner flottant : pilule jaune de 60 px en bas à droite, présente
 * partout sauf Connexion, Encaisser, Reçu et formulaires (le cadre de l'app
 * décide où l'afficher). Sur tablette et ordinateur, on peut le **déplacer** (glisser, ou flèches du
 * clavier quand il a le focus) s'il cache quelque chose ; sa place est retenue sur l'appareil.
 */
export function FloatingScanButton({ onClick, className }: FloatingScanButtonProps) {
  const t = useTranslations("navigation");
  const ref = useRef<HTMLButtonElement>(null);
  // La position vit hors de React (écrite directement sur le bouton) : pas de rendu à chaque pixel,
  // et rien de différent entre le serveur et le navigateur au chargement.
  const offsetRef = useRef<Offset>({ x: 0, y: 0 });
  const drag = useRef<{
    startX: number;
    startY: number;
    from: Offset;
    moved: boolean;
  } | null>(null);
  const swallowClick = useRef(false);

  const apply = useCallback((next: Offset) => {
    offsetRef.current = next;
    const el = ref.current;
    if (el !== null)
      el.style.transform = `translate(${String(next.x)}px, ${String(next.y)}px)`;
  }, []);

  /** Garde le bouton entièrement visible, quel que soit le décalage voulu. */
  const clamp = useCallback((wanted: Offset): Offset => {
    const el = ref.current;
    if (el === null) return wanted;
    const rect = el.getBoundingClientRect();
    const current = offsetRef.current;
    const baseLeft = rect.left - current.x;
    const baseTop = rect.top - current.y;
    const minX = EDGE - baseLeft;
    const maxX = window.innerWidth - EDGE - rect.width - baseLeft;
    const minY = EDGE - baseTop;
    const maxY = window.innerHeight - EDGE - rect.height - baseTop;
    return {
      x: Math.round(Math.min(Math.max(wanted.x, minX), Math.max(minX, maxX))),
      y: Math.round(Math.min(Math.max(wanted.y, minY), Math.max(minY, maxY))),
    };
  }, []);

  // Place retenue au chargement, puis rattrapée si la fenêtre rétrécit.
  useEffect(() => {
    const stored = readStoredOffset();
    if (stored.x !== 0 || stored.y !== 0) apply(clamp(stored));
    const onResize = () => apply(clamp(offsetRef.current));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [apply, clamp]);

  function onPointerDown(event: PointerEvent<HTMLButtonElement>): void {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    drag.current = {
      startX: event.clientX,
      startY: event.clientY,
      from: offsetRef.current,
      moved: false,
    };
    event.currentTarget.setPointerCapture?.(event.pointerId);
  }

  function onPointerMove(event: PointerEvent<HTMLButtonElement>): void {
    const state = drag.current;
    if (state === null) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    state.moved = true;
    apply(clamp({ x: state.from.x + dx, y: state.from.y + dy }));
  }

  function endDrag(event: PointerEvent<HTMLButtonElement>): void {
    const state = drag.current;
    drag.current = null;
    event.currentTarget.releasePointerCapture?.(event.pointerId);
    if (state?.moved === true) {
      swallowClick.current = true;
      storeOffset(offsetRef.current);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
    const step: Partial<Record<string, Offset>> = {
      ArrowLeft: { x: -KEY_STEP, y: 0 },
      ArrowRight: { x: KEY_STEP, y: 0 },
      ArrowUp: { x: 0, y: -KEY_STEP },
      ArrowDown: { x: 0, y: KEY_STEP },
    };
    const move = step[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = clamp({
      x: offsetRef.current.x + move.x,
      y: offsetRef.current.y + move.y,
    });
    apply(next);
    storeOffset(next);
  }

  return (
    <button
      ref={ref}
      type="button"
      onClick={() => {
        // Le relâchement d'un glisser ne doit pas ouvrir le scanner.
        if (swallowClick.current) {
          swallowClick.current = false;
          return;
        }
        onClick();
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={onKeyDown}
      aria-label={t("scanner")}
      title={t("scannerDeplacer")}
      className={cn(
        "press fixed bottom-28 right-4 z-30 flex h-[60px] touch-none select-none items-center gap-2 rounded-full bg-accent px-6 text-base font-extrabold text-accent-foreground shadow-modal transition-colors hover:bg-accent-hover md:bottom-6 md:right-6",
        className,
      )}
    >
      <ScanBarcode className="size-6" aria-hidden />
      {t("scannerCourt")}
    </button>
  );
}
