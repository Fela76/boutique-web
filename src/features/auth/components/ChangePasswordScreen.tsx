"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useChangePassword } from "../api/useChangePassword";
import { changePasswordFormSchema, type ChangePasswordForm } from "../api/schemas";

const FIELDS = ["motDePasseActuel", "nouveauMotDePasse", "confirmation"] as const;
const LABELS = {
  motDePasseActuel: "actuel",
  nouveauMotDePasse: "nouveau",
  confirmation: "confirmation",
} as const;

export function ChangePasswordScreen() {
  const t = useTranslations("motDePasse");
  const tErreurs = useTranslations("erreurs");
  const router = useRouter();
  const change = useChangePassword();
  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { motDePasseActuel: "", nouveauMotDePasse: "", confirmation: "" },
  });

  const confirmationError = form.formState.errors.confirmation?.message;
  const fieldError =
    confirmationError === "differents"
      ? t("differents")
      : form.formState.errors.nouveauMotDePasse !== undefined
        ? t("tropCourt")
        : null;
  const apiError =
    change.error === null
      ? null
      : isApiError(change.error) && change.error.status === 401
        ? change.error.message
        : tErreurs("generique");

  const onSubmit = form.handleSubmit((values) => {
    change.mutate(values, { onSuccess: () => router.replace("/accueil") });
  });

  return (
    <Card className="mx-auto w-full max-w-md rounded-[26px] p-6">
      <CardTitle>{t("titre")}</CardTitle>
      <p className="mt-2 text-muted-foreground">{t("explication")}</p>
      <form
        onSubmit={(e) => void onSubmit(e)}
        className="mt-4 flex flex-col gap-4"
        noValidate
      >
        {FIELDS.map((name) => (
          <div key={name} className="flex flex-col gap-1.5">
            <Label htmlFor={name}>{t(LABELS[name])}</Label>
            <Input
              variant="soft"
              id={name}
              type="password"
              autoComplete={
                name === "motDePasseActuel" ? "current-password" : "new-password"
              }
              aria-invalid={form.formState.errors[name] !== undefined}
              {...form.register(name)}
            />
          </div>
        ))}
        <FormError message={fieldError ?? apiError} />
        <Button type="submit" size="lg" disabled={change.isPending}>
          {t("valider")}
        </Button>
      </form>
    </Card>
  );
}
