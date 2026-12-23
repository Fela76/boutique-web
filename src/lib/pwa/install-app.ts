"use client";

import { useSyncExternalStore } from "react";

/**
 * Installer l'application sur l'appareil. Chrome et Edge annoncent « beforeinstallprompt » une seule
 * fois, souvent avant que l'écran « À propos » existe : on le garde ici pour le déclencher au bouton.
 * Safari (iPhone, iPad) n'a pas cet événement : on explique le geste à faire.
 */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState =
  /** Déjà ouverte comme application : rien à faire. */
  | "installed"
  /** Le navigateur propose l'installation : un bouton suffit. */
  | "prompt"
  /** iPhone / iPad : Partager, puis « Sur l'écran d'accueil ». */
  | "ios"
  /** Autre navigateur : le menu du navigateur propose « Installer ». */
  | "other";

let deferred: InstallPromptEvent | null = null;
let installedNow = false;
let started = false;
const listeners = new Set<() => void>();

function notify(): void {
  listeners.forEach((listener) => listener());
}

function isInstallPromptEvent(event: Event): event is InstallPromptEvent {
  return "prompt" in event && typeof event.prompt === "function";
}

/** À appeler une fois, tôt (le premier écran de l'application). */
export function startInstallCapture(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    if (!isInstallPromptEvent(event)) return;
    event.preventDefault();
    deferred = event;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    installedNow = true;
    notify();
  });
}

function isStandalone(): boolean {
  const nav: Navigator & { standalone?: boolean } = navigator;
  return (
    window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
  );
}

function isAppleMobile(): boolean {
  // Un iPad récent se présente comme un Mac : on le reconnaît à son écran tactile.
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function currentInstallState(): InstallState {
  if (installedNow || isStandalone()) return "installed";
  if (deferred !== null) return "prompt";
  return isAppleMobile() ? "ios" : "other";
}

/** Ouvre la fenêtre d'installation du navigateur ; `false` si elle n'est pas disponible. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (event === null) return false;
  deferred = null;
  notify();
  await event.prompt();
  const choice = await event.userChoice;
  if (choice.outcome === "accepted") {
    installedNow = true;
    notify();
  }
  return choice.outcome === "accepted";
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

export function useInstallApp(): {
  state: InstallState;
  install: () => Promise<boolean>;
} {
  const state = useSyncExternalStore<InstallState>(
    subscribe,
    currentInstallState,
    () => "other",
  );
  return { state, install: promptInstall };
}

/** Pour les tests : repart de zéro. */
export function resetInstallStateForTests(): void {
  deferred = null;
  installedNow = false;
  started = false;
  listeners.clear();
}
