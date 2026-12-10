import { FormError } from "@/components/shared/FormError";
import { Label } from "@/components/ui/label";

/** Un champ du formulaire produit : libellé, saisie, aide ou erreur. */
export function FormField({
  label,
  id,
  error,
  hint,
  children,
}: {
  label: string;
  id: string;
  error?: string | null;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint !== undefined && !error ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
      <FormError message={error ?? null} />
    </div>
  );
}
