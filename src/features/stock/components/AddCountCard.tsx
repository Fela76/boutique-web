"use client";

import { ScanBarcode } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseQuantityInput, sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import type { ProductChoice } from "../api/schemas";
import { ProductPicker } from "./ProductPicker";

/**
 * « Ajouter un produit » à la session : on choisit (recherche ou scan), puis on
 * saisit la quantité comptée. Un produit déjà compté se recompte de la même façon.
 */
export function AddCountCard({
  product,
  onProductChange,
  onScan,
  onAdd,
  pending,
}: {
  product: ProductChoice | null;
  onProductChange: (product: ProductChoice | null) => void;
  onScan: () => void;
  onAdd: (product: ProductChoice, quantity: number) => void;
  pending: boolean;
}) {
  const t = useTranslations("stock.inventaires.ajout");
  const [text, setText] = useState("");
  const [invalid, setInvalid] = useState(false);

  function submit(event: FormEvent): void {
    event.preventDefault();
    const value = parseQuantityInput(text);
    if (product === null || value === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onAdd(product, value);
    setText("");
  }

  return (
    <Card className="flex flex-col gap-4 p-4">
      <ProductPicker
        value={product}
        onChange={(choice) => {
          onProductChange(choice);
          setText((current) => sanitizeQuantityInput(current, choice.unite.decimale));
        }}
      />
      <Button type="button" variant="outline" className="rounded-full" onClick={onScan}>
        <ScanBarcode className="size-4" aria-hidden />
        {t("scanner")}
      </Button>
      {product !== null ? (
        <form onSubmit={submit} className="flex items-end gap-3" noValidate>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <Label htmlFor="count-quantity">
              {t("quantite", { unite: product.unite.nom })}
            </Label>
            <Input
              id="count-quantity"
              inputMode="decimal"
              placeholder="0"
              autoFocus
              value={text}
              aria-invalid={invalid}
              onChange={(event) =>
                setText(sanitizeQuantityInput(event.target.value, product.unite.decimale))
              }
            />
          </div>
          <Button type="submit" disabled={pending}>
            {t("ajouter")}
          </Button>
        </form>
      ) : null}
    </Card>
  );
}
