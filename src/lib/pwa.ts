// App instalable (PWA) para Android, iPhone/iPad y laptop. Solo aplica a la versión web:
// dentro del Artifact de Claude no hay service workers y la app se abre desde la app de Claude.
import { useEffect, useState } from "react";
import { inClaudeViewer } from "./backends";

export type Platform = "ios" | "android" | "mac" | "windows" | "linux" | "chromeos" | "otro";

export function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS se presenta como Mac, pero tiene pantalla táctil.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  if (/CrOS/i.test(ua)) return "chromeos";
  if (/Macintosh|Mac OS X/i.test(ua)) return "mac";
  if (/Windows/i.test(ua)) return "windows";
  if (/Linux/i.test(ua)) return "linux";
  return "otro";
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const canUsePwa = () => import.meta.env.PROD && import.meta.env.MODE !== "artifact" && !inClaudeViewer() && "serviceWorker" in navigator;

/** Registra el service worker (funcionamiento sin conexión) y pide almacenamiento persistente. */
export function registerPwa() {
  if (!canUsePwa()) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  });
  // Evita que el navegador borre los datos locales cuando le falta espacio (Chrome/Android y Safari 17+).
  navigator.storage?.persist?.().catch(() => undefined);
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e as BeforeInstallPromptEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    listeners.forEach((l) => l());
  });
}

export interface InstallState {
  /** La versión web puede instalarse aquí (no es Artifact ni está ya instalada). */
  available: boolean;
  /** El navegador ofrece su propio diálogo de instalación (Chrome/Edge en Android y laptop). */
  canPrompt: boolean;
  installed: boolean;
  platform: Platform;
  prompt: () => Promise<boolean>;
}

export function useInstall(): InstallState {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((x) => x + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  const installed = isStandalone();
  return {
    available: canUsePwa() && !installed,
    canPrompt: !!deferred && !installed,
    installed,
    platform: detectPlatform(),
    prompt: async () => {
      if (!deferred) return false;
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      listeners.forEach((l) => l());
      return outcome === "accepted";
    },
  };
}

/** Instrucciones de instalación según el dispositivo. */
export function installSteps(p: Platform): string[] {
  if (p === "ios")
    return [
      "Abre esta página en Safari (en iPhone y iPad la instalación se hace desde Safari).",
      "Toca el botón Compartir (el cuadro con la flecha hacia arriba).",
      "Elige «Agregar a pantalla de inicio» y confirma con «Agregar».",
      "Abre el Cuaderno desde su ícono: funciona a pantalla completa y sin conexión.",
    ];
  if (p === "android")
    return [
      "Abre esta página en Chrome.",
      "Toca el menú ⋮ (arriba a la derecha).",
      "Elige «Instalar app» o «Agregar a la pantalla principal».",
      "Abre el Cuaderno desde su ícono, como cualquier otra app.",
    ];
  if (p === "mac")
    return [
      "En Chrome o Edge: haz clic en el ícono de instalar en la barra de direcciones.",
      "En Safari (macOS 14 o superior): menú Archivo → «Agregar al Dock».",
      "La app queda en el Dock y en Launchpad.",
    ];
  return [
    "Abre esta página en Chrome o Edge.",
    "Haz clic en el ícono de instalar en la barra de direcciones (o menú ⋮ → «Instalar Cuaderno EAD»).",
    "La app queda en el menú de inicio y en el escritorio.",
  ];
}
