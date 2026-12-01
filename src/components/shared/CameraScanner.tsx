"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createCodeDetector } from "@/lib/scan/camera-detector";
import { cn } from "@/lib/utils";

type CameraState = "starting" | "scanning" | "denied" | "unavailable" | "error";

/** On regarde l'image de la caméra quatre fois par seconde : assez pour un scan fluide, léger pour le téléphone. */
const SCAN_INTERVAL_MS = 250;
const VIBRATION_MS = 60;

function isDenied(error: unknown): boolean {
  return (
    error instanceof DOMException &&
    (error.name === "NotAllowedError" || error.name === "SecurityError")
  );
}

/**
 * Ouvre la caméra arrière et lit un code-barres. Appelle `onDetect` une seule
 * fois, avec le code, puis s'arrête. La caméra est coupée dès que le composant
 * disparaît : elle ne reste jamais allumée en arrière-plan.
 */
export function CameraScanner({ onDetect }: { onDetect: (code: string) => void }) {
  const t = useTranslations("scan");
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>("starting");

  // Toujours la dernière fonction, sans rouvrir la caméra à chaque rendu.
  const callback = useRef(onDetect);
  useEffect(() => {
    callback.current = onDetect;
  });

  useEffect(() => {
    let stopped = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    const stop = (): void => {
      stopped = true;
      if (timer !== undefined) clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    async function start(): Promise<void> {
      if (!navigator.mediaDevices?.getUserMedia) {
        setState("unavailable");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
      } catch (error) {
        setState(isDenied(error) ? "denied" : "unavailable");
        return;
      }
      const element = video.current;
      if (stopped || element === null) {
        stop();
        return;
      }
      element.srcObject = stream;
      await element.play().catch(() => undefined);

      let detector;
      try {
        detector = await createCodeDetector();
      } catch {
        if (!stopped) setState("error");
        return;
      }
      if (stopped) return;
      setState("scanning");

      let busy = false;
      timer = setInterval(() => {
        if (busy || stopped || element.readyState < 2) return;
        busy = true;
        detector
          .detect(element)
          .then((code) => {
            if (code === null || stopped) return;
            stop();
            navigator.vibrate?.(VIBRATION_MS);
            callback.current(code);
          })
          .catch(() => undefined)
          .finally(() => {
            busy = false;
          });
      }, SCAN_INTERVAL_MS);
    }

    void start();
    return stop;
  }, []);

  const failed = state === "denied" || state === "unavailable" || state === "error";

  return (
    <div className="flex flex-col gap-3">
      <div
        className={cn(
          "relative aspect-[4/3] w-full overflow-hidden rounded-card bg-muted",
          failed && "hidden",
        )}
      >
        <video
          ref={video}
          muted
          playsInline
          aria-label={t("camera")}
          className="size-full object-cover"
        />
        {/* Cadre de visée : le code doit s'y trouver. */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-[10%] inset-y-[30%] rounded-md border-2 border-accent"
        />
      </div>
      <p
        role={failed ? "alert" : "status"}
        className={cn("text-sm", failed ? "text-destructive" : "text-muted-foreground")}
      >
        {t(`etat.${state}`)}
      </p>
    </div>
  );
}
