"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { FormSection } from "@/components/shared/FormSection";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isMessageCode, useFieldMessage } from "@/lib/validation";
import { isApiError } from "@/lib/api/errors";
import { useChangeIdentifiant } from "../api/queries";
import { identifiantFormSchema, type IdentifiantForm } from "../api/schemas";

/** Changer l'identifiant de connexion : le mot de passe actuel est exigé, l'identifiant doit être libre. */
export function IdentifiantCard({ identifiant }: { identifiant: string }) {
  const t = useTranslations("reglages.profil.identifiant");
  const toast = useToast();
  const fieldText = useFieldMessage();
  const change = useChangeIdentifiant();
  const form = useForm<IdentifiantForm>({
    resolver: zodResolver(identifiantFormSchema),
    defaultValues: { identifiant: "", motDePasse: "" },
  });

  const submit = form.handleSubmit((values) => {
    change.mutate(values, {
      onSuccess: () => {
        toast.show(t("ok", { identifiant: values.identifiant.trim() }));
        form.reset();
      },
      onError: (error) => {
        if (isApiError(error) && error.code === "IDENTIFIANT_ALREADY_USED") {
          form.setError("identifiant", { message: t("pris") });
        } else if (isApiError(error) && error.code === "WRONG_PASSWORD") {
          form.setError("motDePasse", { message: t("mauvaisMotDePasse") });
        } else {
          toast.show(fieldText.summary(error) ?? error.message, "error");
        }
      },
    });
  });

  const errors = form.formState.errors;
  const textOf = (message: string): string =>
    isMessageCode(message) ? fieldText.message(message) : message;
  return (
    <FormSection title={t("titre")} hint={t("actuel", { identifiant })}>
      <form
        onSubmit={(event) => void submit(event)}
        noValidate
        className="flex flex-col gap-3.5"
      >
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="nouvel-identifiant">{t("nouveau")}</Label>
          <Input
            id="nouvel-identifiant"
            type="text"
            kind="identifiant"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            aria-invalid={errors.identifiant !== undefined}
            {...form.register("identifiant")}
          />
          <FormError
            message={
              errors.identifiant?.message === undefined
                ? null
                : textOf(errors.identifiant.message)
            }
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="identifiant-mot-de-passe">{t("motDePasse")}</Label>
          <Input
            id="identifiant-mot-de-passe"
            type="password"
            autoComplete="current-password"
            aria-invalid={errors.motDePasse !== undefined}
            {...form.register("motDePasse")}
          />
          <FormError
            message={
              errors.motDePasse?.message === undefined
                ? null
                : textOf(errors.motDePasse.message)
            }
          />
        </div>
        <p className="rounded-field bg-muted p-3 text-sm text-muted-foreground">
          {t("avertissement")}
        </p>
        <Button type="submit" variant="outline" size="lg" disabled={change.isPending}>
          {t("bouton")}
        </Button>
      </form>
    </FormSection>
  );
}
