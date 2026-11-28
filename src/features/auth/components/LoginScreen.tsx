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
import { useLogin } from "../api/useLogin";
import { loginFormSchema, type LoginForm } from "../api/schemas";

export function LoginScreen({ expired = false }: { expired?: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const login = useLogin();
  const form = useForm<LoginForm>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { identifiant: "", motDePasse: "" },
  });

  function errorMessage(): string | null {
    const error = login.error;
    if (error === null) {
      return expired ? t("connexion.expiree") : null;
    }
    if (!isApiError(error)) return t("erreurs.generique");
    if (error.code === "NETWORK") return t("connexion.horsLigne");
    // Message de l'API : il contient le temps d'attente exact.
    if (error.code === "LOGIN_TEMPORARILY_LOCKED") return error.message;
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
    // Grand écran : carte de 460 px centrée sur un fond dégradé bleu nuit.
    <main className="flex min-h-dvh items-center justify-center p-4 md:bg-[radial-gradient(circle_at_50%_40%,var(--hero-from),var(--hero-to))]">
      <Card className="w-full max-w-sm md:max-w-[460px] md:p-8">
        <CardTitle>{t("connexion.titre")}</CardTitle>
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="mt-4 flex flex-col gap-4"
          noValidate
        >
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="identifiant">{t("connexion.identifiant")}</Label>
            <Input
              id="identifiant"
              inputMode="tel"
              autoComplete="username"
              aria-invalid={form.formState.errors.identifiant !== undefined}
              {...form.register("identifiant")}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="motDePasse">{t("connexion.motDePasse")}</Label>
            <Input
              id="motDePasse"
              type="password"
              autoComplete="current-password"
              aria-invalid={form.formState.errors.motDePasse !== undefined}
              {...form.register("motDePasse")}
            />
          </div>
          <FormError message={errorMessage()} />
          <Button type="submit" size="lg" disabled={login.isPending}>
            {login.isPending ? t("connexion.enCours") : t("connexion.valider")}
          </Button>
        </form>
      </Card>
    </main>
  );
}
