"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Lock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm, useWatch } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { isApiError } from "@/lib/api/errors";
import { isMessageCode, useFieldMessage } from "@/lib/validation";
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
  const fieldText = useFieldMessage();
  const router = useRouter();
  const change = useChangePassword();
  const form = useForm<ChangePasswordForm>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { motDePasseActuel: "", nouveauMotDePasse: "", confirmation: "" },
  });

  const [next, confirm] = useWatch({
    control: form.control,
    name: ["nouveauMotDePasse", "confirmation"],
  });
  const checks = [
    { key: "regleLongueur", ok: next.length >= 8 },
    { key: "regleLettreChiffre", ok: /\p{L}/u.test(next) && /\p{Nd}/u.test(next) },
    { key: "regleIdentiques", ok: next.length > 0 && next === confirm },
  ] as const;
  const confirmationError = form.formState.errors.confirmation?.message;
  const newPasswordMessage = form.formState.errors.nouveauMotDePasse?.message;
  const fieldError =
    confirmationError === "differents"
      ? t("differents")
      : form.formState.errors.nouveauMotDePasse?.message === "identique"
        ? t("identique")
        : newPasswordMessage !== undefined && isMessageCode(newPasswordMessage)
          ? fieldText.message(newPasswordMessage)
          : form.formState.errors.nouveauMotDePasse !== undefined
            ? t("tropCourt")
            : null;
  const apiError =
    change.error === null
      ? null
      : isApiError(change.error) && change.error.status === 401
        ? change.error.message
        : (fieldText.summary(change.error) ?? tErreurs("generique"));

  const onSubmit = form.handleSubmit((values) => {
    change.mutate(values, { onSuccess: () => router.replace("/accueil") });
  });

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <span
        aria-hidden
        className="flex size-[60px] items-center justify-center rounded-card bg-accent text-accent-foreground shadow-card"
      >
        <Lock className="size-6" />
      </span>
      <div>
        <h1 className="text-[26px] font-bold leading-tight">{t("titre")}</h1>
        <p className="mt-1 text-base text-muted-foreground">{t("explication")}</p>
      </div>
      <Card className="rounded-card p-4">
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="flex flex-col gap-3.5"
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
                maxLength={128}
                aria-invalid={form.formState.errors[name] !== undefined}
                {...form.register(name)}
              />
            </div>
          ))}
          <ul className="flex flex-col gap-1.5">
            {checks.map(({ key, ok }) => (
              <li
                key={key}
                className={cn(
                  "flex items-center gap-2 text-sm",
                  ok ? "font-semibold text-success" : "text-muted-foreground",
                )}
              >
                <Check className="size-4" aria-hidden />
                {t(key)}
              </li>
            ))}
          </ul>
          <FormError message={fieldError ?? apiError} />
          <Button type="submit" size="lg" disabled={change.isPending}>
            {t("valider")}
          </Button>
        </form>
      </Card>
      <LogoutButton />
    </div>
  );
}
