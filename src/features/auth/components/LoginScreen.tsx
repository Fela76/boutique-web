"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CloudOff, Lock, Store, User, Wifi } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { ThemeToggle } from "@/components/shared/ThemeToggle";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BoutiqueLogo } from "@/components/layout/BoutiqueLogo";
import { useBoutiqueBrand } from "@/lib/brand/boutique-brand";
import { isApiError } from "@/lib/api/errors";
import { useOnlineStatus } from "@/lib/offline/use-online-status";
import { cn } from "@/lib/utils";
import { useLogin } from "../api/useLogin";
import { loginFormSchema, type LoginForm } from "../api/schemas";

export function LoginScreen({
  expired = false,
  disabled = false,
}: {
  expired?: boolean;
  /** Déconnecté parce que l'administrateur a désactivé le compte. */
  disabled?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const login = useLogin();
  const online = useOnlineStatus();
  const brand = useBoutiqueBrand();
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifiant: "", motDePasse: "" },
  });

  function errorMessage(): string | null {
    const error = login.error;
    if (error === null) {
      if (disabled) return t("connexion.desactive");
      return expired ? t("connexion.expiree") : null;
    }
    if (!isApiError(error)) return t("erreurs.generique");
    if (error.code === "NETWORK") return t("connexion.horsLigne");
    // Message de l'API : il contient le temps d'attente exact.
    if (error.code === "LOGIN_TEMPORARILY_LOCKED") return error.message;
    if (error.code === "ACCOUNT_DISABLED") return t("connexion.desactive");
    if (error.status === 401) return t("connexion.erreurIdentifiants");
    return t("erreurs.generique");
  }

  const onSubmit = form.handleSubmit((values) => {
    login.mutate(values, {
      onSuccess: (user) =>
        router.replace(user.mustChangePassword ? "/changer-mot-de-passe" : "/accueil"),
    });
  });

  return (
    // Téléphone : héros bleu nuit puis formulaire. Tablette portrait : bandeau et
    // carte qui le chevauche. Paysage et ordinateur : écran partagé, marque à gauche.
    <main className="animate-screen relative flex min-h-dvh flex-col bg-card md:bg-muted lg:flex-row">
      <ThemeToggle className="absolute right-4 top-4 z-20 border border-white/25 bg-white/15 text-white hover:bg-white/25 lg:border-border-strong lg:bg-card lg:text-foreground lg:hover:bg-muted" />

      <section className="hero-surface hero-flat relative flex flex-col items-center px-6 pb-24 pt-16 max-md:min-h-[52dvh] max-md:justify-center text-center md:pb-28 md:pt-10 lg:w-1/2 lg:items-start lg:justify-center lg:px-16 lg:pb-16 lg:pt-16 lg:text-left">
        <div className="relative flex flex-col items-center gap-3 lg:items-start lg:gap-4">
          {brand?.logoUrl != null && brand.logoUrl !== "" ? (
            <BoutiqueLogo
              logoUrl={brand.logoUrl}
              className="size-20 rounded-card bg-card shadow-modal md:size-14 lg:size-[72px]"
            />
          ) : (
            <span
              aria-hidden
              className="flex size-20 items-center justify-center rounded-card bg-accent text-accent-foreground shadow-modal md:size-14 lg:size-[72px]"
            >
              <Store className="size-10 md:size-7 lg:size-9" />
            </span>
          )}
          <h1 className="text-[36px] font-extrabold leading-none tracking-[-0.03em] text-white md:text-[30px] lg:text-[52px]">
            {brand?.nom ?? t("connexion.bienvenue")}
          </h1>
          <p className="text-base font-medium text-sidebar-foreground">
            {t("connexion.accroche")}
          </p>
          <span
            role="status"
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold",
              online ? "bg-success-muted text-success" : "bg-warning-muted text-warning",
            )}
          >
            {online ? (
              <Wifi className="size-3.5" aria-hidden />
            ) : (
              <CloudOff className="size-3.5" aria-hidden />
            )}
            {online ? t("connexionReseau.enLigne") : t("connexionReseau.horsLigne")}
          </span>
        </div>
        {/* Vague de séparation (téléphone seulement). */}
        <svg
          aria-hidden
          viewBox="0 0 400 40"
          preserveAspectRatio="none"
          className="absolute inset-x-0 bottom-0 h-10 w-full text-card md:hidden"
        >
          <path
            d="M0 22 C 80 0, 160 40, 240 22 S 360 4, 400 18 V40 H0 Z"
            fill="currentColor"
          />
        </svg>
      </section>

      <div className="relative z-10 flex flex-1 justify-center px-4 pb-10 md:-mt-16 md:px-8 lg:mt-0 lg:w-1/2 lg:items-center lg:px-12 lg:pb-0">
        <Card className="h-fit w-full max-w-[420px] rounded-modal p-6 shadow-modal max-md:rounded-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none md:p-8">
          <CardTitle className="text-xl max-md:text-sm max-md:font-normal max-md:text-muted-foreground">
            {t("connexion.titre")}
          </CardTitle>
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="mt-4 flex flex-col gap-4"
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="identifiant" className="font-semibold">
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
              <Label htmlFor="motDePasse" className="font-semibold">
                {t("connexion.motDePasse")}
              </Label>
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
            <FormError message={errorMessage()} />
            <Button type="submit" disabled={login.isPending}>
              {login.isPending ? t("connexion.enCours") : t("connexion.valider")}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            {t("connexion.noteHorsLigne")}
          </p>
        </Card>
      </div>
    </main>
  );
}
