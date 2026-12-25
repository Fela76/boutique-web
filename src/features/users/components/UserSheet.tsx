"use client";

import { ActionRow } from "@/components/shared/ActionRow";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmStatusModal } from "@/components/shared/ConfirmStatusModal";
import { DeleteRecord } from "@/components/shared/DeleteRecord";
import { FormError } from "@/components/shared/FormError";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import type { User } from "../api/schemas";
import { useResetPassword, useUpdateUser } from "../api/useManageUser";

const MIN_PASSWORD = 6;

/** Fiche d'un compte : renommer, rôle, suspendre, nouveau mot de passe, supprimer. */
export function UserSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const t = useTranslations("utilisateurs");
  const me = useCurrentUser().data;
  const update = useUpdateUser(user.id);
  const reset = useResetPassword(user.id);
  const [nom, setNom] = useState(user.nom);
  const [role, setRole] = useState(user.role);
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isMe = me?.id === user.id;
  const [confirmSuspend, setConfirmSuspend] = useState(false);

  function fail(failure: unknown): void {
    setMessage(null);
    setError(
      isApiError(failure) && failure.status === 409 ? failure.message : t("erreur"),
    );
  }

  function save(
    changes: { nom?: string; role?: "ADMIN" | "VENDEUR"; actif?: boolean },
    done: string,
  ): void {
    setError(null);
    setMessage(null);
    update.mutate(changes, { onSuccess: () => setMessage(done), onError: fail });
  }

  return (
    <Modal open title={user.nom} onClose={onClose}>
      <div className="flex flex-col gap-4 pb-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="user-nom">{t("nom")}</Label>
          <Input id="user-nom" value={nom} onChange={(e) => setNom(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="user-role">{t("role")}</Label>
          <select
            id="user-role"
            value={role}
            disabled={isMe}
            onChange={(e) => setRole(e.target.value === "ADMIN" ? "ADMIN" : "VENDEUR")}
            className="min-h-[52px] rounded-field bg-muted px-4 font-medium"
          >
            <option value="VENDEUR">{t("roles.VENDEUR")}</option>
            <option value="ADMIN">{t("roles.ADMIN")}</option>
          </select>
        </div>
        <ActionRow>
          <Button
            type="button"
            disabled={update.isPending || nom.trim().length < 2}
            onClick={() => save({ nom: nom.trim(), role }, t("enregistre"))}
          >
            {t("enregistrer")}
          </Button>
        </ActionRow>

        <div className="flex flex-col gap-1.5 border-t border-border pt-4">
          <Label htmlFor="user-mdp">{t("nouveauMotDePasse")}</Label>
          <Input
            id="user-mdp"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <ActionRow className="mt-1.5">
            <Button
              type="button"
              variant="outline"
              disabled={reset.isPending || password.length < MIN_PASSWORD}
              onClick={() => {
                setError(null);
                reset.mutate(password, {
                  onSuccess: () => {
                    setPassword("");
                    setMessage(t("motDePasseChange"));
                  },
                  onError: fail,
                });
              }}
            >
              {t("changerMotDePasse")}
            </Button>
          </ActionRow>
        </div>

        <FormError message={error} />
        {message !== null ? (
          <p role="status" className="text-sm font-semibold text-success">
            {message}
          </p>
        ) : null}

        {isMe ? (
          <p className="text-sm text-muted-foreground">{t("cestVous")}</p>
        ) : (
          <div className="flex flex-col gap-2 border-t border-border pt-4">
            <ActionRow layout="split">
              <Button
                type="button"
                variant={user.actif ? "destructive" : "outline"}
                disabled={update.isPending}
                onClick={() =>
                  user.actif
                    ? setConfirmSuspend(true)
                    : save({ actif: true }, t("reactive"))
                }
              >
                {user.actif ? t("suspendre") : t("reactiver")}
              </Button>
              <DeleteRecord
                kind="user"
                id={user.id}
                name={user.nom}
                backHref="/reglages/utilisateurs"
              />
            </ActionRow>
            <p className="text-center text-xs text-muted-foreground">
              {t("noteSuppression")}
            </p>
          </div>
        )}
      </div>
      <ConfirmStatusModal
        open={confirmSuspend}
        title={t("suspendreTitre", { nom: user.nom })}
        message={t("suspendreMessage")}
        confirmLabel={t("suspendreOui")}
        pending={update.isPending}
        onClose={() => setConfirmSuspend(false)}
        onConfirm={() => {
          setConfirmSuspend(false);
          save({ actif: false }, t("suspendu"));
        }}
      />
    </Modal>
  );
}
