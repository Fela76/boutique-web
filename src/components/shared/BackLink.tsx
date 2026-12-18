"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";
import { hasPreviousPage } from "@/lib/navigation/history";

/** Temps laissé au navigateur pour revenir en arrière avant de prendre l'écran parent. */
const BACK_WAIT_MS = 300;

interface BackLinkProps {
  /** Écran parent : utilisé quand on ne vient de nulle part (page ouverte directement). */
  href: string;
  className?: string;
  children: ReactNode;
}

/**
 * Flèche « Retour » : revient à la page d'où l'on vient (Produits → À commander → Retour
 * ramène à Produits), et pas toujours au même écran. Sans page précédente, ou si le retour
 * ne change rien (formulaire remplacé par la fiche), elle mène à l'écran parent.
 */
export function BackLink({ href, className, children }: BackLinkProps) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLAnchorElement>): void {
    const plain =
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey;
    if (!plain || !hasPreviousPage()) return;
    event.preventDefault();
    const before = window.location.pathname;
    router.back();
    window.setTimeout(() => {
      if (window.location.pathname === before) router.push(href);
    }, BACK_WAIT_MS);
  }

  return (
    <Link href={href} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}
