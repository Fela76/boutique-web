"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { FormSection } from "@/components/shared/FormSection";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useRecoveryEmail } from "@/lib/auth/recovery-email";
import { isMessageCode, useFieldMessage } from "@/lib/validation";
import {
  emailCodeFormSchema,
  recoveryEmailFormSchema,
  useRequestRecoveryEmail,
  useVerifyRecoveryEmail,
  type EmailCodeForm,
  type RecoveryEmailForm,
} from "../api/recovery-email";

/**
 * E-mail de récupération du patron (réglages > Mon profil). Deux temps : l'adresse et le mot de
 * passe actuel, puis le code à 6 chiffres reçu par e-mail. L'adresse ne sert qu'une fois vérifiée.
 */
export function RecoveryEmailCard() {
  const t = useTranslations("reglages.profil.email");
  const { data } = useRecoveryEmail(true);
  if (data === undefined) return null;
  const pending = data.enAttente;
  return (
    <FormSection title={t("titre")} hint={t("aide")}>
      <div className="flex flex-col gap-1">
        {data.email !== null ? (
          <>
            <StatusBadge tone="success">{t("verifie")}</StatusBadge>
            <p className="text-sm">{t("adresseActuelle", { email: data.email })}</p>
          </>
        ) : pending !== null ? (
          <StatusBadge tone="warning">{t("aVerifier")}</StatusBadge>
        ) : (
          <StatusBadge>{t("aucun")}</StatusBadge>
        )}
      </div>
      {pending !== null ? <CodeForm pending={pending} /> : null}
      <AddressForm changing={data.email !== null || pending !== null} />
    </FormSection>
  );
}

function AddressForm({ changing }: { changing: boolean }) {
  const t = useTranslations("reglages.profil.email");
  const toast = useToast();
  const fieldText = useFieldMessage();
  const request = useRequestRecoveryEmail();
  const form = useForm<RecoveryEmailForm>({
    resolver: zodResolver(recoveryEmailFormSchema),
    defaultValues: { email: "", motDePasse: "" },
  });
  const submit = form.handleSubmit((values) =>
    request.mutate(values, {
      onSuccess: (state) => {
        toast.show(t("codeEnvoye", { email: state.enAttente ?? values.email }));
        form.reset();
      },
      onError: (error) => {
        if (isApiError(error) && error.code === "EMAIL_ALREADY_USED") {
          form.setError("email", { message: t("pris") });
        } else if (isApiError(error) && error.code === "WRONG_PASSWORD") {
          form.setError("motDePasse", { message: t("mauvaisMotDePasse") });
        } else if (isApiError(error) && error.code === "MAIL_UNAVAILABLE") {
          toast.show(t("mailKo"), "error");
        } else if (isApiError(error) && error.status === 429) {
          toast.show(t("limite"), "error");
        } else {
          toast.show(fieldText.summary(error) ?? error.message, "error");
        }
      },
    }),
  );
  const errors = form.formState.errors;
  const textOf = (message: string): string =>
    isMessageCode(message) ? fieldText.message(message) : message;
  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="flex flex-col gap-3.5"
    >
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="recovery-email">{t("nouvelle")}</Label>
        <Input
          id="recovery-email"
          type="text"
          kind="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          aria-invalid={errors.email !== undefined}
          {...form.register("email")}
        />
        <FormError
          message={
            errors.email?.message === undefined ? null : textOf(errors.email.message)
          }
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="recovery-email-mot-de-passe">{t("motDePasse")}</Label>
        <Input
          id="recovery-email-mot-de-passe"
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
      {changing ? (
        <p className="rounded-field bg-muted p-3 text-sm text-muted-foreground">
          {t("avertissement")}
        </p>
      ) : null}
      <Button type="submit" variant="outline" size="lg" disabled={request.isPending}>
        {request.isPending ? t("envoi") : changing ? t("envoyerAutre") : t("envoyer")}
      </Button>
    </form>
  );
}

function CodeForm({ pending }: { pending: string }) {
  const t = useTranslations("reglages.profil.email");
  const toast = useToast();
  const fieldText = useFieldMessage();
  const verify = useVerifyRecoveryEmail();
  const form = useForm<EmailCodeForm>({
    resolver: zodResolver(emailCodeFormSchema),
    defaultValues: { code: "" },
  });
  const submit = form.handleSubmit((values) =>
    verify.mutate(values, {
      onSuccess: () => toast.show(t("ok")),
      onError: (error) => {
        form.reset();
        if (isApiError(error) && error.code === "EMAIL_CODE_INVALID") {
          const restants = Number(error.details?.restants ?? 0);
          form.setError("code", { message: t("codeFaux", { restants }) });
        } else if (isApiError(error) && error.code === "EMAIL_CODE_EXPIRED") {
          form.setError("code", { message: t("codeExpire") });
        } else if (isApiError(error) && error.code === "EMAIL_CODE_TOO_MANY") {
          form.setError("code", { message: t("codeTrop") });
        } else if (isApiError(error) && error.code === "EMAIL_ALREADY_USED") {
          form.setError("code", { message: t("pris") });
        } else {
          toast.show(fieldText.summary(error) ?? error.message, "error");
        }
      },
    }),
  );
  const message = form.formState.errors.code?.message;
  return (
    <form
      onSubmit={(event) => void submit(event)}
      noValidate
      className="flex flex-col gap-3.5 rounded-field bg-muted p-3"
    >
      <p className="text-sm">{t("codeEnvoye", { email: pending })}</p>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="recovery-email-code">{t("code")}</Label>
        <Input
          id="recovery-email-code"
          type="text"
          kind="code"
          aria-invalid={message !== undefined}
          {...form.register("code")}
        />
        <FormError
          message={
            message === undefined
              ? null
              : isMessageCode(message)
                ? fieldText.message(message)
                : message
          }
        />
      </div>
      <Button type="submit" size="lg" disabled={verify.isPending}>
        {verify.isPending ? t("verification") : t("verifierBouton")}
      </Button>
    </form>
  );
}
