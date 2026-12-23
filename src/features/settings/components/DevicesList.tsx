"use client";

import { Pencil, Smartphone, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Modal } from "@/components/shared/Modal";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import {
  useDeleteDevice,
  useDevices,
  useRenameDevice,
  useSetDeviceActive,
} from "../api/queries";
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

/**
 * Appareils de la boutique (admin). Chaque navigateur qui se connecte s'enregistre tout seul (A1, A2…) :
 * ici on le renomme, on le retire (il est déconnecté aussitôt) ou on le réactive.
 */
export function DevicesList({ currentDeviceId }: { currentDeviceId: string | null }) {
  const t = useTranslations("reglages.appareils");
  const devices = useDevices(true);
  const seen = useSeen();
  const [renaming, setRenaming] = useState<Device | null>(null);
  const [revoking, setRevoking] = useState<Device | null>(null);
  const [deleting, setDeleting] = useState<Device | null>(null);
  const canDelete = can(useCurrentUser().data, "records.delete");
  const setActive = useSetDeviceActive();

  if (devices.data === undefined) return null;
  return (
    <section aria-labelledby="appareils-titre">
      <h2 id="appareils-titre" className="mb-1 px-1 text-base font-bold">
        {t("titre")}
      </h2>
      <p className="mb-2 px-1 text-sm text-muted-foreground">{t("aide")}</p>
      {devices.data.length === 0 ? (
        <p className="rounded-card border border-border bg-card px-3.5 py-4 text-sm text-muted-foreground shadow-card">
          {t("aucun")}
        </p>
      ) : null}
      <ul className="divide-y divide-border rounded-card border border-border bg-card px-3.5 shadow-card empty:hidden">
        {devices.data.map((device) => (
          <DeviceRow
            key={device.id}
            device={device}
            current={device.id === currentDeviceId}
            seen={seen(device.dernierSyncAt)}
            busy={setActive.isPending}
            canDelete={canDelete && device.id !== currentDeviceId}
            onDelete={() => setDeleting(device)}
            onRename={() => setRenaming(device)}
            onRevoke={() => setRevoking(device)}
            onReactivate={() => setActive.mutate({ id: device.id, actif: true })}
          />
        ))}
      </ul>
      {renaming !== null ? (
        <RenameModal device={renaming} onClose={() => setRenaming(null)} />
      ) : null}
      {deleting !== null ? (
        <DeleteModal device={deleting} onClose={() => setDeleting(null)} />
      ) : null}
      {revoking !== null ? (
        <RevokeModal
          device={revoking}
          busy={setActive.isPending}
          onClose={() => setRevoking(null)}
          onConfirm={() =>
            setActive.mutate(
              { id: revoking.id, actif: false },
              { onSuccess: () => setRevoking(null) },
            )
          }
        />
      ) : null}
    </section>
  );
}

function DeviceRow(props: {
  device: Device;
  current: boolean;
  seen: string;
  busy: boolean;
  canDelete: boolean;
  onDelete: () => void;
  onRename: () => void;
  onRevoke: () => void;
  onReactivate: () => void;
}) {
  const t = useTranslations("reglages.appareils");
  const { device } = props;
  return (
    <li className="flex min-h-16 items-center gap-3 py-3">
      <span
        aria-hidden
        className={`flex size-7 shrink-0 items-center justify-center ${device.actif ? "text-primary" : "text-subtle"}`}
      >
        <Smartphone className="size-6" />
      </span>
      <span className="min-w-0 flex-1">
        <span
          className={`block truncate font-semibold ${device.actif ? "" : "text-muted-foreground line-through"}`}
        >
          {device.code} · {device.nom}
        </span>
        <span className="block truncate text-sm text-muted-foreground">
          {device.actif ? props.seen : t("retire")}
        </span>
      </span>
      <button
        type="button"
        onClick={props.onRename}
        aria-label={t("renommerPour", { nom: device.nom })}
        className="press flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
      >
        <Pencil aria-hidden className="size-4.5" />
      </button>
      {props.canDelete ? (
        <button
          type="button"
          onClick={props.onDelete}
          aria-label={t("supprimerPour", { nom: device.nom })}
          className="press flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
        >
          <Trash2 aria-hidden className="size-4.5" />
        </button>
      ) : null}
      {props.current ? (
        <StatusBadge tone="success">{t("cetAppareil")}</StatusBadge>
      ) : device.actif ? (
        <button
          type="button"
          disabled={props.busy}
          onClick={props.onRevoke}
          className="press min-h-11 rounded-full px-1 disabled:opacity-50"
        >
          <StatusBadge tone="danger">{t("retirer")}</StatusBadge>
        </button>
      ) : (
        <button
          type="button"
          disabled={props.busy}
          onClick={props.onReactivate}
          className="press min-h-11 rounded-full px-1 disabled:opacity-50"
        >
          <StatusBadge tone="neutral">{t("reactiver")}</StatusBadge>
        </button>
      )}
    </li>
  );
}

function RenameModal({ device, onClose }: { device: Device; onClose: () => void }) {
  const t = useTranslations("reglages.appareils");
  const rename = useRenameDevice();
  const [nom, setNom] = useState(device.nom);
  const clean = nom.trim();
  const valid = clean.length >= 2 && clean.length <= 60;
  function save(): void {
    if (!valid) return;
    if (clean === device.nom) {
      onClose();
      return;
    }
    rename.mutate({ id: device.id, nom: clean }, { onSuccess: onClose });
  }
  return (
    <Modal
      open
      title={t("renommerTitre", { code: device.code })}
      onClose={onClose}
      actions={
        <Button size="md" disabled={!valid || rename.isPending} onClick={save}>
          {t("enregistrer")}
        </Button>
      }
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="appareil-nom">{t("nom")}</Label>
        <Input
          id="appareil-nom"
          value={nom}
          maxLength={60}
          autoFocus
          onChange={(event) => setNom(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") save();
          }}
        />
        <p className="text-sm text-muted-foreground">{t("nomAide")}</p>
        {rename.isError ? (
          <p role="alert" className="text-sm text-destructive">
            {t("erreur")}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function RevokeModal(props: {
  device: Device;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const t = useTranslations("reglages.appareils");
  return (
    <Modal
      open
      title={t("retirerTitre", { code: props.device.code })}
      onClose={props.onClose}
      actions={
        <Button
          size="md"
          variant="destructive"
          disabled={props.busy}
          onClick={props.onConfirm}
        >
          {t("retirerConfirmer")}
        </Button>
      }
    >
      <p>{t("retirerTexte", { nom: props.device.nom })}</p>
    </Modal>
  );
}

function DeleteModal({ device, onClose }: { device: Device; onClose: () => void }) {
  const t = useTranslations("reglages.appareils");
  const remove = useDeleteDevice();
  const failure = remove.error;
  const message =
    failure === null
      ? null
      : isApiError(failure) && failure.status === 409
        ? `${failure.message} ${t("supprimerPlutotRetirer")}`
        : t("supprimerErreur");
  return (
    <Modal
      open
      title={t("supprimerTitre", { code: device.code })}
      onClose={onClose}
      actions={
        <Button
          size="md"
          variant="destructive"
          disabled={remove.isPending}
          onClick={() => remove.mutate(device.id, { onSuccess: onClose })}
        >
          {t("supprimerConfirmer")}
        </Button>
      }
    >
      <p>{t("supprimerTexte", { nom: device.nom })}</p>
      {message !== null ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {message}
        </p>
      ) : null}
    </Modal>
  );
}
