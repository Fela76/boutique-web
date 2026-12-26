"use client";

import { Check, ChevronDown, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Label } from "@/components/ui/label";
import { normalizeText } from "@/lib/text/normalize-name";
import { cn } from "@/lib/utils";

export interface SelectOption {
  id: string;
  label: string;
}

interface SearchSelectProps {
  label: string;
  /** Texte du bouton quand rien n'est choisi. */
  placeholder: string;
  options: readonly SelectOption[];
  value: string | null;
  onChange: (id: string | null) => void;
  /** Permet de vider le choix (champ facultatif). */
  clearLabel?: string;
  /**
   * Crée un élément depuis le texte tapé (« + Créer … »), sans quitter le
   * formulaire. Renvoie l'option créée, qui est alors choisie.
   */
  onCreate?: (name: string) => Promise<SelectOption>;
  invalid?: boolean;
  disabled?: boolean;
}

/** Liste déroulante avec recherche et « + Créer » : unités, catégories (fournisseurs en S-06). */
export function SearchSelect(props: SearchSelectProps) {
  const t = useTranslations("selection");
  const fieldId = useId();
  const [open, setOpen] = useState(false);
  const selected = props.options.find((option) => option.id === props.value);

  return (
    <div className="flex flex-col gap-1.5">
      <Label id={`${fieldId}-label`} htmlFor={fieldId}>
        {props.label}
      </Label>
      <button
        id={fieldId}
        aria-labelledby={`${fieldId}-label ${fieldId}-value`}
        type="button"
        disabled={props.disabled}
        onClick={() => setOpen(true)}
        className={cn(
          "flex min-h-[52px] w-full items-center justify-between gap-2 rounded-field border border-border bg-card px-4 text-left shadow-card text-[16px] disabled:opacity-50",
          props.invalid && "border-destructive",
        )}
      >
        <span
          id={`${fieldId}-value`}
          className={cn("truncate", selected === undefined && "text-muted-foreground")}
        >
          {selected?.label ?? props.placeholder}
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>
      <FullScreenSheet open={open} title={props.label} onClose={() => setOpen(false)}>
        {open ? (
          <Picker
            {...props}
            labels={{
              search: t("rechercher"),
              none: t("aucun"),
              create: (name: string) => t("creer", { nom: name }),
            }}
            onPick={(id) => {
              props.onChange(id);
              setOpen(false);
            }}
          />
        ) : null}
      </FullScreenSheet>
    </div>
  );
}

interface PickerProps extends SearchSelectProps {
  labels: { search: string; none: string; create: (name: string) => string };
  onPick: (id: string | null) => void;
}

function Picker({ options, value, clearLabel, onCreate, labels, onPick }: PickerProps) {
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const wanted = normalizeText(query);
  const visible = options.filter((option) =>
    normalizeText(option.label).includes(wanted),
  );
  const canCreate =
    onCreate !== undefined &&
    wanted !== "" &&
    !options.some((option) => normalizeText(option.label) === wanted);

  async function create(): Promise<void> {
    if (onCreate === undefined) return;
    setCreating(true);
    try {
      const created = await onCreate(query.trim());
      onPick(created.id);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <input
        maxLength={100}
        type="search"
        autoFocus
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={labels.search}
        aria-label={labels.search}
        className="min-h-12 w-full rounded-field border border-border bg-background px-3.5 text-[16px]"
      />
      <ul className="flex flex-col">
        {clearLabel !== undefined && value !== null && wanted === "" ? (
          <li>
            <button
              type="button"
              onClick={() => onPick(null)}
              className="min-h-12 w-full border-b border-border px-1 text-left text-muted-foreground"
            >
              {clearLabel}
            </button>
          </li>
        ) : null}
        {visible.map((option) => (
          <li key={option.id}>
            <button
              type="button"
              onClick={() => onPick(option.id)}
              className="flex min-h-12 w-full items-center justify-between gap-2 border-b border-border px-1 text-left"
            >
              <span className="truncate">{option.label}</span>
              {option.id === value ? (
                <Check className="size-5 shrink-0 text-primary" aria-hidden />
              ) : null}
            </button>
          </li>
        ))}
        {visible.length === 0 && !canCreate ? (
          <li className="px-1 py-3 text-muted-foreground">{labels.none}</li>
        ) : null}
        {canCreate ? (
          <li>
            <button
              type="button"
              disabled={creating}
              onClick={() => void create()}
              className="flex min-h-12 w-full items-center gap-2 px-1 text-left font-semibold text-primary disabled:opacity-50"
            >
              <Plus className="size-5" aria-hidden />
              {labels.create(query.trim())}
            </button>
          </li>
        ) : null}
      </ul>
    </div>
  );
}
