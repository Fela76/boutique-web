"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, KeyRound, MailCheck, User } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError, isOfflineError } from "@/lib/api/errors";
import { isMessageCode, useFieldMessage } from "@/lib/validation";
import { useForgotPassword } from "../api/useRecovery";
import { forgotFormSchema, type ForgotForm } from "../api/schemas";

const BACK_LINK =
  "press flex min-h-11 items-center justify-center gap-2 font-semibold text-primary";

/** Page publique : le patron demande un lien de réinitialisation. La réponse ne dit jamais si le compte existe. */
export function ForgotPasswordScreen() {
  const t = useTranslations("recuperation.oubli");
  const tErreurs = useTranslations("erreurs");
  const fieldText = useFieldMessage();
  const forgot = useForgotPassword();
  const form = useForm<ForgotForm>({
    resolver: zodResolver(forgotFormSchema),
    defaultValues: { identifiant: "" },
  });

  const onSubmit = form.handleSubmit((values) => forgot.mutate(values));

  const message = form.formState.errors.identifiant?.message;
  const error = forgot.error;
  const errorText =
    message !== undefined && isMessageCode(message)
      ? fieldText.message(message)
      : error === null
        ? null
        : isOfflineError(error)
          ? t("horsLigne")
          : isApiError(error) && error.status === 429
            ? t("limite")
            : (fieldText.summary(error) ?? tErreurs("generique"));

  if (forgot.isSuccess) {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <span
          aria-hidden
          className="flex size-[60px] items-center justify-center rounded-card bg-accent text-accent-foreground shadow-card"
        >
          <MailCheck className="size-6" />
        </span>
        <h1 className="text-[26px] font-bold leading-tight">{t("envoyeTitre")}</h1>
        <Card className="flex flex-col gap-3 rounded-card p-4">
          <p role="status" className="text-base">
            {t("envoye")}
          </p>
          <p className="text-sm text-muted-foreground">{t("vendeur")}</p>
        </Card>
        <Link href="/connexion" className={BACK_LINK}>
          <ArrowLeft className="size-5" aria-hidden />
          {t("retour")}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <span
        aria-hidden
        className="flex size-[60px] items-center justify-center rounded-card bg-accent text-accent-foreground shadow-card"
      >
        <KeyRound className="size-6" />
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
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="identifiant">{t("champ")}</Label>
            <Input
              variant="soft"
              id="identifiant"
              kind="email"
              icon={<User className="size-5" />}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={form.formState.errors.identifiant !== undefined}
              {...form.register("identifiant")}
            />
          </div>
          <FormError message={errorText} />
          {forgot.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">
              {t("lenteur")}
            </p>
          ) : null}
          <Button type="submit" size="lg" disabled={forgot.isPending}>
            {forgot.isPending ? t("enCours") : t("valider")}
          </Button>
        </form>
      </Card>
      <Link href="/connexion" className={BACK_LINK}>
        <ArrowLeft className="size-5" aria-hidden />
        {t("retour")}
      </Link>
    </div>
  );
}
