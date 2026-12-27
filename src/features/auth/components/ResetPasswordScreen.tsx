"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, LinkIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { PasswordChecklist } from "@/components/shared/PasswordChecklist";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError, isOfflineError } from "@/lib/api/errors";
import { isMessageCode, useFieldMessage } from "@/lib/validation";
import { useCheckResetLink, useResetPassword } from "../api/useRecovery";
import { resetFormSchema, type ResetForm } from "../api/schemas";

type LinkState = "lecture" | "verification" | "valide" | "invalide" | "reseau";

/**
 * Lit le jeton dans le fragment de l'adresse (« #jeton=… »), qui ne part jamais vers le serveur,
 * puis le retire de la barre d'adresse : il ne reste ni dans l'historique ni dans un partage d'écran.
 */
function takeTokenFromAddress(): string | null {
  const jeton = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("jeton");
  window.history.replaceState(null, "", window.location.pathname);
  return jeton === null || jeton === "" ? null : jeton;
}

/** Page publique : choisir un nouveau mot de passe avec le lien reçu par e-mail. */
export function ResetPasswordScreen() {
  const t = useTranslations("recuperation.reinit");
  const tMdp = useTranslations("motDePasse");
  const tErreurs = useTranslations("erreurs");
  const fieldText = useFieldMessage();
  const router = useRouter();
  const check = useCheckResetLink();
  const reset = useResetPassword();
  const [state, setState] = useState<LinkState>("lecture");
  // Le jeton ne vit qu'en mémoire : ni stockage du navigateur, ni adresse.
  const [token, setToken] = useState<string | null>(null);
  // En développement React rejoue l'effet : le fragment, déjà retiré de l'adresse, ne se relit pas.
  const read = useRef(false);

  const { mutate: checkLink } = check;
  useEffect(() => {
    if (read.current) return;
    read.current = true;
    const found = takeTokenFromAddress();
    // Les états se posent après l'effet (microtâche), pas pendant lui.
    queueMicrotask(() => {
      setToken(found);
      setState(found === null ? "invalide" : "verification");
    });
    if (found === null) return;
    checkLink(found, {
      onSuccess: () => setState("valide"),
      onError: (error) => setState(isOfflineError(error) ? "reseau" : "invalide"),
    });
  }, [checkLink]);

  const form = useForm<ResetForm>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { nouveauMotDePasse: "", confirmation: "" },
  });
  const [next, confirm] = useWatch({
    control: form.control,
    name: ["nouveauMotDePasse", "confirmation"],
  });

  const onSubmit = form.handleSubmit((values) => {
    if (token === null) return;
    reset.mutate(
      { jeton: token, nouveauMotDePasse: values.nouveauMotDePasse },
      {
        onSuccess: () => router.replace("/connexion?mdp=1"),
        onError: (error) => {
          if (isApiError(error) && error.code === "RESET_LINK_INVALID")
            setState("invalide");
        },
      },
    );
  });

  if (state === "lecture" || state === "verification") {
    return (
      <p role="status" className="text-center text-muted-foreground">
        {t("verification")}
      </p>
    );
  }

  if (state === "invalide" || state === "reseau") {
    return (
      <div className="mx-auto flex w-full max-w-md flex-col gap-4">
        <span
          aria-hidden
          className="flex size-[60px] items-center justify-center rounded-card bg-warning-muted text-warning shadow-card"
        >
          <LinkIcon className="size-6" />
        </span>
        <h1 className="text-[26px] font-bold leading-tight">{t("invalideTitre")}</h1>
        <Card className="flex flex-col gap-3 rounded-card p-4">
          <p role="alert" className="text-base">
            {state === "reseau" ? t("horsLigne") : t("invalideTexte")}
          </p>
        </Card>
        <Link
          href="/mot-de-passe-oublie"
          className="press inline-flex min-h-14 items-center justify-center rounded-full bg-primary px-6 text-lg font-bold text-primary-foreground hover:bg-primary-hover"
        >
          {t("nouveauLien")}
        </Link>
      </div>
    );
  }

  const confirmation = form.formState.errors.confirmation?.message;
  const newMessage = form.formState.errors.nouveauMotDePasse?.message;
  const apiError = reset.error;
  const errorText =
    confirmation === "differents"
      ? tMdp("differents")
      : newMessage !== undefined && isMessageCode(newMessage)
        ? fieldText.message(newMessage)
        : apiError === null ||
            (isApiError(apiError) && apiError.code === "RESET_LINK_INVALID")
          ? null
          : isOfflineError(apiError)
            ? t("horsLigne")
            : isApiError(apiError) && apiError.status === 429
              ? t("limite")
              : (fieldText.summary(apiError) ?? tErreurs("generique"));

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
          {(["nouveauMotDePasse", "confirmation"] as const).map((name) => (
            <div key={name} className="flex flex-col gap-1.5">
              <Label htmlFor={name}>
                {name === "nouveauMotDePasse" ? t("nouveau") : t("confirmation")}
              </Label>
              <Input
                variant="soft"
                id={name}
                type="password"
                autoComplete="new-password"
                maxLength={128}
                aria-invalid={form.formState.errors[name] !== undefined}
                {...form.register(name)}
              />
            </div>
          ))}
          <PasswordChecklist next={next} confirm={confirm} />
          <FormError message={errorText} />
          <Button type="submit" size="lg" disabled={reset.isPending}>
            {reset.isPending ? t("enCours") : t("valider")}
          </Button>
        </form>
      </Card>
    </div>
  );
}
