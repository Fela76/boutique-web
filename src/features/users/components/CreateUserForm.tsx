"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { useCreateUser } from "../api/useCreateUser";
import { createUserFormSchema, type CreateUserForm as Form } from "../api/schemas";

const TEXT_FIELDS = [
  { name: "nom", type: "text" },
  { name: "identifiant", type: "tel" },
  { name: "motDePasseProvisoire", type: "password" },
] as const;

export function CreateUserForm() {
  const t = useTranslations("utilisateurs");
  const tErreurs = useTranslations("erreurs");
  const create = useCreateUser();
  const form = useForm<Form>({
    resolver: zodResolver(createUserFormSchema),
    defaultValues: {
      nom: "",
      identifiant: "",
      motDePasseProvisoire: "",
      role: "VENDEUR",
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    create.mutate(values, {
      onSuccess: () => form.reset(),
      onError: (error) => {
        // Le code d'erreur désigne le champ fautif (docs/error-codes.md de l'API).
        if (isApiError(error) && error.code === "IDENTIFIANT_ALREADY_USED") {
          form.setError("identifiant", { message: error.message });
        }
      },
    });
  });

  const identifiantError = form.formState.errors.identifiant?.message;
  const apiError =
    create.error !== null &&
    !(isApiError(create.error) && create.error.code === "IDENTIFIANT_ALREADY_USED")
      ? tErreurs("generique")
      : null;

  return (
    <form
      onSubmit={(e) => void onSubmit(e)}
      className="grid gap-3 md:grid-cols-5"
      noValidate
    >
      {TEXT_FIELDS.map(({ name, type }) => (
        <div key={name} className="flex flex-col gap-1.5">
          <Label htmlFor={name}>{t(name)}</Label>
          <Input
            id={name}
            type={type}
            aria-invalid={form.formState.errors[name] !== undefined}
            {...form.register(name)}
          />
        </div>
      ))}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="role">{t("role")}</Label>
        <select
          id="role"
          className="min-h-11 rounded-md border border-border bg-background px-3"
          {...form.register("role")}
        >
          <option value="VENDEUR">{t("roles.VENDEUR")}</option>
          <option value="ADMIN">{t("roles.ADMIN")}</option>
        </select>
      </div>
      <div className="flex items-end">
        <Button type="submit" className="w-full" disabled={create.isPending}>
          {t("creer")}
        </Button>
      </div>
      <div className="md:col-span-5">
        <FormError message={identifiantError ?? apiError} />
      </div>
    </form>
  );
}
