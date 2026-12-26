"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { FormError } from "@/components/shared/FormError";
import { FormSection } from "@/components/shared/FormSection";
import { ImageField } from "@/components/shared/ImageField";
import { SaveBar } from "@/components/shared/SaveBar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUnsavedGuard } from "@/lib/forms/use-unsaved-guard";
import { useBoutique, useSetLogo, useUpdateBoutique } from "../api/queries";
import { LIMITS, makeShopFormSchema, type Boutique, type ShopForm } from "../api/schemas";
import { useFieldMessage } from "@/lib/validation";
import type { InputKind } from "@/lib/validation";
import { changedFields } from "../lib/changes";
import { useSaveFeedback } from "../lib/use-save-feedback";
import { SectionFrame } from "./SectionFrame";

type TextField = Exclude<keyof ShopForm, "nom">;
type Kind = "tel" | "email" | "legalId";

const IDENTITY: { name: TextField; max: number; type?: Kind }[] = [
  { name: "slogan", max: LIMITS.slogan },
];
const CONTACTS: { name: TextField; max: number; type?: Kind }[] = [
  { name: "adresse", max: 500 },
  { name: "quartier", max: LIMITS.quartier },
  { name: "ville", max: LIMITS.ville },
  { name: "telephone", max: LIMITS.telephone, type: "tel" },
  { name: "telephone2", max: LIMITS.telephone, type: "tel" },
  { name: "whatsapp", max: LIMITS.telephone, type: "tel" },
  { name: "email", max: LIMITS.email, type: "email" },
];
const LEGAL: { name: TextField; max: number; type?: Kind }[] = [
  { name: "rccm", max: LIMITS.rccm, type: "legalId" },
  { name: "nif", max: LIMITS.nif, type: "legalId" },
];

function kindOf(name: TextField, type: Kind | undefined): InputKind {
  if (type === "tel") return "phone";
  if (type === "email") return "email";
  if (type === "legalId") return "legalId";
  return name === "slogan" ||
    name === "adresse" ||
    name === "quartier" ||
    name === "ville"
    ? "text"
    : "text";
}

function toForm(boutique: Boutique): ShopForm {
  return {
    nom: boutique.nom,
    slogan: boutique.slogan ?? "",
    adresse: boutique.adresse ?? "",
    quartier: boutique.quartier ?? "",
    ville: boutique.ville ?? "",
    telephone: boutique.telephone ?? "",
    telephone2: boutique.telephone2 ?? "",
    whatsapp: boutique.whatsapp ?? "",
    email: boutique.email ?? "",
    rccm: boutique.rccm ?? "",
    nif: boutique.nif ?? "",
  };
}

/** Ma boutique (admin) : logo, nom, coordonnées, informations légales. Seul le nom est obligatoire. */
export function ShopSection() {
  const t = useTranslations("reglages");
  const boutique = useBoutique(true);
  return (
    <SectionFrame section="boutique" title={t("sections.boutique")}>
      {boutique.data !== undefined ? (
        <ShopFormView key={boutique.dataUpdatedAt} boutique={boutique.data} />
      ) : null}
    </SectionFrame>
  );
}

function ShopFormView({ boutique }: { boutique: Boutique }) {
  const t = useTranslations("reglages.boutique");
  const tg = useTranslations("enregistrement");
  const initial = toForm(boutique);
  const update = useUpdateBoutique();
  const setLogo = useSetLogo();
  const feedback = useSaveFeedback();
  const [logo, setLogoValue] = useState<string | null>(boutique.logoUrl);
  const fieldText = useFieldMessage();
  const schema = useMemo(() => makeShopFormSchema(initial), [initial]);
  const form = useForm<ShopForm>({
    resolver: zodResolver(schema),
    defaultValues: initial,
  });
  const logoChanged = logo !== boutique.logoUrl;
  const dirty = form.formState.isDirty || logoChanged;
  useUnsavedGuard(dirty, tg("quitter"));
  const errors = form.formState.errors;

  const save = form.handleSubmit(async (values) => {
    try {
      const changes = changedFields(initial, values);
      if (Object.keys(changes).length > 0) await update.mutateAsync(changes);
      if (logoChanged) await setLogo.mutateAsync(logo);
      feedback.saved();
    } catch (error) {
      feedback.failed(error);
    }
  });

  const field = (name: TextField, max: number, type?: Kind) => (
    <div key={name} className="flex flex-col gap-1.5">
      <Label htmlFor={`boutique-${name}`}>{t(name)}</Label>
      <Input
        id={`boutique-${name}`}
        kind={kindOf(name, type)}
        maxLength={type === "tel" ? undefined : max}
        aria-invalid={errors[name] !== undefined}
        {...form.register(name)}
      />
      {name === "slogan" ? (
        <p className="text-xs text-muted-foreground">{t("sloganAide")}</p>
      ) : null}
      <FormError
        message={errors[name] ? fieldText.message(errors[name]?.message) : null}
      />
    </div>
  );

  return (
    <form
      onSubmit={(event) => void save(event)}
      noValidate
      className="flex flex-col gap-3.5"
    >
      <FormSection title={t("identite")}>
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium">{t("logo")}</span>
          <ImageField
            label={t("logo")}
            value={logo}
            onChange={setLogoValue}
            maxPx={512}
            maxKo={150}
            preview={(src) => (
              // eslint-disable-next-line @next/next/no-img-element -- logo compressé sur l'appareil
              <img
                src={src}
                alt=""
                className="size-20 shrink-0 rounded-field object-cover"
              />
            )}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="boutique-nom">{t("nom")}</Label>
          <Input
            id="boutique-nom"
            kind="commercialName"
            aria-invalid={errors.nom !== undefined}
            {...form.register("nom")}
          />
          <FormError
            message={errors.nom ? fieldText.message(errors.nom.message) : null}
          />
        </div>
        {IDENTITY.map(({ name, max, type }) => field(name, max, type))}
      </FormSection>
      <FormSection title={t("coordonnees")}>
        <div className="grid gap-3.5 md:grid-cols-2">
          {CONTACTS.map(({ name, max, type }) => field(name, max, type))}
        </div>
      </FormSection>
      <FormSection title={t("legal")} hint={t("legalAide")}>
        <div className="grid gap-3.5 md:grid-cols-2">
          {LEGAL.map(({ name, max }) => field(name, max))}
        </div>
      </FormSection>
      <SaveBar
        visible={dirty}
        pending={update.isPending || setLogo.isPending}
        onSave={() => void save()}
        onCancel={() => {
          form.reset(initial);
          setLogoValue(boutique.logoUrl);
        }}
      />
    </form>
  );
}
