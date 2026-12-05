"use client";

import { Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useSetDeviceActive, useDevices } from "../api/queries";
import type { Device } from "../api/schemas";

const HOUR_MS = 3_600_000;

/** « Vu il y a 2 h » : depuis combien de temps l'appareil a parlé au serveur. */
function useSeen(): (iso: string | null) => string {
  const t = useTranslations("reglages.appareils");
  return (iso) => {
    if (iso === null) return t("jamaisVu");
    const hours = Math.max(
      0,
      Math.floor((Date.now() - new Date(iso).getTime()) / HOUR_MS),
    );
    return hours < 48
      ? t("vuHeures", { count: hours })
      : t("vuJours", { count: Math.floor(hours / 24) });
  };
}

/** Appareils autorisés (admin) : « Cet appareil » pour le courant, « Révoquer » pour les autres. */
export function DevicesList({ currentDeviceId }: { currentDeviceId: string | null }) {
  const t = useTranslations("reglages.appareils");
  const devices = useDevices(true);
  const setActive = useSetDeviceActive();
  const seen = useSeen();

  if (devices.data === undefined || devices.data.length === 0) return null;
  return (
    <section aria-labelledby="appareils-titre">
      <h2 id="appareils-titre" className="mb-2 px-1 text-base font-bold">
        {t("titre")}
      </h2>
      <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5 shadow-card">
        {devices.data.map((device) => (
          <DeviceRow
            key={device.id}
            device={device}
            current={device.id === currentDeviceId}
            seen={seen(device.dernierSyncAt)}
            busy={setActive.isPending}
            onToggle={() => setActive.mutate({ id: device.id, actif: !device.actif })}
          />
        ))}
      </ul>
    </section>
  );
}

function DeviceRow(props: {
  device: Device;
  current: boolean;
  seen: string;
  busy: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations("reglages.appareils");
  const { device } = props;
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-muted text-muted-foreground"
      >
        <Smartphone className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">
          {device.code} · {device.nom}
        </span>
        <span className="block truncate text-[13px] text-muted-foreground">
          {props.seen}
        </span>
      </span>
      {props.current ? (
        <StatusBadge tone="success">{t("cetAppareil")}</StatusBadge>
      ) : (
        <button
          type="button"
          disabled={props.busy}
          onClick={props.onToggle}
          className="press min-h-11 rounded-full px-1 disabled:opacity-50"
        >
          <StatusBadge tone={device.actif ? "danger" : "neutral"}>
            {device.actif ? t("revoquer") : t("reactiver")}
          </StatusBadge>
        </button>
      )}
    </li>
  );
}
