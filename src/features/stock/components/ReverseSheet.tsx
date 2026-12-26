"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useReverseMovement } from "../api/queries";
import type { Movement } from "../api/schemas";
import { formatSignedQuantity } from "../lib/movement-display";

/**
 * « Annuler ce mouvement » : un mouvement inverse est créé, l'original reste
 * (RG-25). Le motif est obligatoire.
 */
export function ReverseSheet({
  movement,
  open,
  onClose,
  onReversed,
}: {
  movement: Movement;
  open: boolean;
  onClose: () => void;
  /** Reçoit le mouvement inverse créé ; sans Internet, le mouvement lui-même, en attente. */
  onReversed: (inverse: Movement) => void;
}) {
  const t = useTranslations("stock.mouvements.annuler");
  const reverse = useReverseMovement();
  const [motif, setMotif] = useState("");
  const [error, setError] = useState<string | null>(null);

  function messageFor(failure: unknown): string {
    if (isApiError(failure)) {
      if (failure.code === "MOVEMENT_ALREADY_REVERSED") return t("dejaAnnule");
      if (failure.code === "MOVEMENT_NOT_REVERSIBLE") return t("nonAnnulable");
    }
    return t("erreur");
  }

  function submit(event: FormEvent): void {
    event.preventDefault();
    const text = motif.trim();
    if (text.length < 2) {
      setError(t("motifObligatoire"));
      return;
    }
    setError(null);
    reverse.mutate(
      { movement, motif: text },
      {
        onSuccess: (inverse) => {
          setMotif("");
          onReversed(inverse);
        },
        onError: (failure) => setError(messageFor(failure)),
      },
    );
  }

  return (
    <FullScreenSheet
      open={open}
      title={t("titre")}
      onClose={onClose}
      footer={
        <Button
          type="submit"
          form="reverse-form"
          size="lg"
          className="w-full"
          disabled={reverse.isPending}
        >
          {reverse.isPending ? t("enCours") : t("valider")}
        </Button>
      }
    >
      <form
        id="reverse-form"
        onSubmit={submit}
        className="flex flex-col gap-4"
        noValidate
      >
        <p className="text-sm text-muted-foreground">
          {t("explication", { quantite: formatSignedQuantity(-movement.quantite) })}
        </p>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="reverse-motif">{t("motif")}</Label>
          <Input
            kind="text"
            id="reverse-motif"
            value={motif}
            maxLength={200}
            placeholder={t("exemple")}
            aria-invalid={error !== null}
            onChange={(event) => setMotif(event.target.value)}
          />
        </div>
        <FormError message={error} />
      </form>
    </FullScreenSheet>
  );
}
