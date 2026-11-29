"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { FilterGroup, FilterValues } from "./types";

interface FilterSheetProps {
  open: boolean;
  groups: readonly FilterGroup[];
  values: FilterValues;
  onApply: (values: FilterValues) => void;
  onClose: () => void;
}

/** Feuille « Filtres » : un choix par groupe, qu'on peut défaire en le touchant à nouveau. */
export function FilterSheet({
  open,
  groups,
  values,
  onApply,
  onClose,
}: FilterSheetProps) {
  const t = useTranslations("liste");
  return (
    <FullScreenSheet open={open} title={t("filtres")} onClose={onClose}>
      {/* Le formulaire n'existe que feuille ouverte : il repart des filtres en cours à chaque fois. */}
      {open ? <FilterForm groups={groups} values={values} onApply={onApply} /> : null}
    </FullScreenSheet>
  );
}

function FilterForm({
  groups,
  values,
  onApply,
}: Pick<FilterSheetProps, "groups" | "values" | "onApply">) {
  const t = useTranslations("liste");
  const [draft, setDraft] = useState<FilterValues>(values);

  function toggle(groupId: string, value: string): void {
    setDraft((current) => ({
      ...current,
      [groupId]: current[groupId] === value ? null : value,
    }));
  }

  return (
    <div className="flex flex-col gap-6">
      {groups.map((group) => (
        <fieldset key={group.id} className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-semibold text-muted-foreground">
            {group.label}
          </legend>
          <div className="flex flex-wrap gap-2">
            {group.options.map((option) => {
              const selected = draft[group.id] === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggle(group.id, option.value)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-semibold",
                    selected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={() => setDraft({})}
        >
          {t("toutEffacer")}
        </Button>
        <Button type="button" className="flex-1" onClick={() => onApply(draft)}>
          {t("appliquer")}
        </Button>
      </div>
    </div>
  );
}
