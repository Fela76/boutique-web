"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, User } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useLogin } from "../api/useLogin";
import { loginFormSchema, type LoginForm as LoginValues } from "../api/schemas";

/**
 * Formulaire de connexion (identifiant, mot de passe, message d'erreur, bouton). Sur la tablette
 * et l'ordinateur il est posé sur le panneau bleu nuit : libellés clairs, bouton jaune arrondi.
 */
export function LoginForm({
  expired,
  disabled,
  deviceRevoked = false,
  passwordChanged = false,
}: {
  expired: boolean;
  disabled: boolean;
  deviceRevoked?: boolean;
  passwordChanged?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const login = useLogin();
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifiant: "", motDePasse: "" },
  });

  function errorMessage(): string | null {
    const error = login.error;
    if (error === null) {
      if (disabled) return t("connexion.desactive");
      if (deviceRevoked) return t("connexion.appareilRetire");
      return expired ? t("connexion.expiree") : null;
    }
    if (!isApiError(error)) return t("erreurs.generique");
    if (error.code === "NETWORK") return t("connexion.horsLigne");
    // Message de l'API : il contient le temps d'attente exact.
    if (error.code === "LOGIN_TEMPORARILY_LOCKED") return error.message;
    if (error.code === "ACCOUNT_DISABLED") return t("connexion.desactive");
    if (error.code === "DEVICE_REVOKED") return t("connexion.appareilRetire");
    if (error.status === 401) return t("connexion.erreurIdentifiants");
    return t("erreurs.generique");
  }

  const onSubmit = form.handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: (user) =>
        router.replace(user.mustChangePassword ? "/changer-mot-de-passe" : "/accueil"),
    });
  });

  const label = "font-semibold md:text-white";
  return (
    <form onSubmit={(e) => void onSubmit(e)} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="identifiant" className={label}>
          {t("connexion.identifiant")}
        </Label>
        <Input
          variant="soft"
          id="identifiant"
          icon={<User className="size-5" />}
          inputMode="text"
          autoComplete="username"
          aria-invalid={form.formState.errors.identifiant !== undefined}
          {...form.register("identifiant")}
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="motDePasse" className={label}>
            {t("connexion.motDePasse")}
          </Label>
          <Link
            href="/mot-de-passe-oublie"
            className="press -my-2 -mr-1 rounded-md px-1 py-2 text-xs font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 md:text-accent"
          >
            {t("connexion.motDePasseOublie")}
          </Link>
        </div>
        <Input
          variant="soft"
          id="motDePasse"
          icon={<Lock className="size-5" />}
          type="password"
          autoComplete="current-password"
          aria-invalid={form.formState.errors.motDePasse !== undefined}
          {...form.register("motDePasse")}
        />
      </div>
      {passwordChanged && login.error === null ? (
        <p
          role="status"
          className="rounded-field bg-success-muted p-3 text-sm font-semibold text-success"
        >
          {t("connexion.motDePasseChange")}
        </p>
      ) : null}
      <FormError message={errorMessage()} />
      <Button
        type="submit"
        disabled={login.isPending}
        className="md:min-h-[54px] md:rounded-full md:bg-accent md:text-accent-foreground md:hover:bg-accent-hover"
      >
        {login.isPending ? t("connexion.enCours") : t("connexion.valider")}
      </Button>
    </form>
  );
}
