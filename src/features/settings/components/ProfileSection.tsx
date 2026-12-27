"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Avatar } from "@/components/shared/Avatar";
import { FormSection } from "@/components/shared/FormSection";
import { ImageField } from "@/components/shared/ImageField";
import { SaveBar } from "@/components/shared/SaveBar";
import { FormError } from "@/components/shared/FormError";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCurrentUser } from "@/lib/auth/use-current-user";
import { useUnsavedGuard } from "@/lib/forms/use-unsaved-guard";
import { useUpdateProfile } from "../api/queries";
import { makeProfileFormSchema, type ProfileForm } from "../api/schemas";
import { useFieldMessage } from "@/lib/validation";
import { changedFields } from "../lib/changes";
import { useSaveFeedback } from "../lib/use-save-feedback";
import { IdentifiantCard } from "./IdentifiantCard";
import { MySessionsList } from "./MySessionsList";
import { RecoveryEmailCard } from "./RecoveryEmailCard";
import { SectionFrame } from "./SectionFrame";

/** Mon profil (tous) : photo, nom, téléphone, identifiant, mot de passe, mes appareils. */
export function ProfileSection() {
  const t = useTranslations("reglages");
  const tg = useTranslations("enregistrement");
  const { data: user } = useCurrentUser();
  if (user === undefined) return null;
  return (
    <SectionFrame section="profil" title={t("sections.profil")}>
      <ProfileForm
        key={`${user.id}|${user.nom}|${user.telephone ?? ""}|${user.photoUrl ?? ""}`}
        initial={{ nom: user.nom, telephone: user.telephone ?? "" }}
        initialPhoto={user.photoUrl ?? null}
        guard={tg("quitter")}
      />
      <IdentifiantCard identifiant={user.identifiant ?? ""} />
      {user.role === "ADMIN" ? <RecoveryEmailCard /> : null}
      <FormSection title={t("profil.motDePasse.titre")}>
        <Link
          href="/changer-mot-de-passe"
          className="press flex min-h-11 items-center gap-3 font-semibold text-primary"
        >
          <KeyRound className="size-5" aria-hidden />
          {t("profil.motDePasse.aide")}
        </Link>
      </FormSection>
      <MySessionsList />
    </SectionFrame>
  );
}

function ProfileForm({
  initial,
  initialPhoto,
  guard,
}: {
  initial: ProfileForm;
  initialPhoto: string | null;
  guard: string;
}) {
  const t = useTranslations("reglages.profil");
  const update = useUpdateProfile();
  const fieldText = useFieldMessage();
  const feedback = useSaveFeedback();
  const [photo, setPhoto] = useState<string | null>(initialPhoto);
  const form = useForm<ProfileForm>({
    resolver: zodResolver(makeProfileFormSchema(initial)),
    defaultValues: initial,
  });
  const photoChanged = photo !== initialPhoto;
  const dirty = form.formState.isDirty || photoChanged;
  useUnsavedGuard(dirty, guard);

  const save = form.handleSubmit((values) =>
    feedback.after(
      update.mutateAsync({
        ...changedFields(initial, values),
        ...(photoChanged ? { photo } : {}),
      }),
    ),
  );

  return (
    <form
      onSubmit={(event) => void save(event)}
      noValidate
      className="flex flex-col gap-3.5"
    >
      <FormSection>
        <ImageField
          label={t("photo")}
          value={photo}
          onChange={setPhoto}
          maxPx={256}
          maxKo={60}
          preview={(src) => <Avatar name={initial.nom} photoUrl={src} />}
        />
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profil-nom">{t("nom")}</Label>
          <Input
            id="profil-nom"
            kind="personName"
            autoComplete="name"
            aria-invalid={form.formState.errors.nom !== undefined}
            {...form.register("nom")}
          />
          <FormError
            message={fieldText.messageOrNull(form.formState.errors.nom?.message)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="profil-telephone">{t("telephone")}</Label>
          <Input
            id="profil-telephone"
            kind="phone"
            aria-invalid={form.formState.errors.telephone !== undefined}
            {...form.register("telephone")}
          />
          <FormError
            message={fieldText.messageOrNull(form.formState.errors.telephone?.message)}
          />
          <p className="text-xs text-muted-foreground">{t("telephoneAide")}</p>
        </div>
      </FormSection>
      <SaveBar
        visible={dirty}
        pending={update.isPending}
        onSave={() => void save()}
        onCancel={() => {
          form.reset(initial);
          setPhoto(initialPhoto);
        }}
      />
    </form>
  );
}
