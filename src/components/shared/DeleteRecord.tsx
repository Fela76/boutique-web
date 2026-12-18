"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { Modal } from "@/components/shared/Modal";
import { Button } from "@/components/ui/button";
import { deleteRecord, type DeletableKind } from "@/lib/api/delete-record";
import { isApiError } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import { useCurrentUser } from "@/lib/auth/use-current-user";

interface DeleteRecordProps {
  kind: DeletableKind;
  id: string;
  /** Le nom montré dans la question de confirmation. */
  name: string;
  /** Où aller une fois la fiche supprimée. */
  backHref: string;
  className?: string;
}

/**
 * « Supprimer » pour l'administrateur (permission `records.delete`). Le serveur n'accepte que
 * les fiches sans historique : sinon son message dit pourquoi et on propose de désactiver.
 */
export function DeleteRecord({ kind, id, name, backHref, className }: DeleteRecordProps) {
  const t = useTranslations("suppression");
  const user = useCurrentUser().data;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!can(user, "records.delete")) return null;

  async function confirm(): Promise<void> {
    setPending(true);
    setError(null);
    try {
      await deleteRecord(kind, id);
      setOpen(false);
      await queryClient.invalidateQueries();
      router.replace(backHref);
    } catch (failure) {
      if (isApiError(failure) && failure.code === "CANNOT_DELETE_HAS_HISTORY") {
        setError(`${failure.message} ${t("desactiverPlutot")}`);
      } else if (isApiError(failure) && failure.code === "NETWORK") {
        setError(t("horsLigne"));
      } else if (isApiError(failure) && failure.status === 409) {
        setError(failure.message);
      } else {
        setError(t("erreur"));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className={className ?? "w-full text-destructive"}
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
      >
        <Trash2 className="size-4" aria-hidden />
        {t("bouton")}
      </Button>
      <Modal
        open={open}
        title={t("titre", { nom: name })}
        onClose={() => setOpen(false)}
        actions={
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() => void confirm()}
          >
            {pending ? t("encours") : t("confirmer")}
          </Button>
        }
      >
        <p className="text-sm text-muted-foreground">{t("avertissement")}</p>
        <div className="mt-3">
          <FormError message={error} />
        </div>
      </Modal>
    </>
  );
}
