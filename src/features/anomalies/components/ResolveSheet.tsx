"use client";

import { useTranslations } from "next-intl";
import { validationSummary } from "@/lib/validation";
import { useState } from "react";
import { FormError } from "@/components/shared/FormError";
import { FullScreenSheet } from "@/components/shared/FullScreenSheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiError } from "@/lib/api/errors";
import { parseQuantityInput, sanitizeQuantityInput } from "@/lib/domain/quantity-input";
import { formatQuantity } from "@/lib/format";
import { useResolveAnomaly } from "../api/queries";
import type { Anomaly, ResolvePayload } from "../api/schemas";

/** Feuille « Traiter » : les trois choix de l'admin pour une vente à vérifier. */
export function ResolveSheet({
  anomaly,
  onClose,
}: {
  anomaly: Anomaly | null;
  onClose: () => void;
}) {
  const t = useTranslations("anomalies.traiterFeuille");
  return (
    <FullScreenSheet open={anomaly !== null} title={t("titre")} onClose={onClose}>
      {anomaly !== null ? (
        <Body key={anomaly.id} anomaly={anomaly} onClose={onClose} />
      ) : null}
    </FullScreenSheet>
  );
}

function Body({ anomaly, onClose }: { anomaly: Anomaly; onClose: () => void }) {
  const t = useTranslations("anomalies.traiterFeuille");
  const resolve = useResolveAnomaly(anomaly);
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  function run(payload: ResolvePayload): void {
    setError(null);
    resolve.mutate(payload, {
      onSuccess: onClose,
      onError: (failure) =>
        setError(
          isApiError(failure) && failure.code === "ANOMALY_ALREADY_RESOLVED"
            ? t("erreurs.deja")
            : isApiError(failure) && failure.code === "SALE_ALREADY_CANCELLED"
              ? t("erreurs.venteAnnulee")
              : (validationSummary(failure) ?? t("erreurs.generale")),
        ),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm">{anomaly.message}</p>

      <section className="flex flex-col gap-2">
        <h3 className="font-semibold">{t("accepter.titre")}</h3>
        <p className="text-sm text-muted-foreground">{t("accepter.explication")}</p>
        <Button
          className="h-11"
          disabled={resolve.isPending}
          onClick={() => run({ action: "ACCEPTER" })}
        >
          {t("accepter.bouton")}
        </Button>
      </section>

      {anomaly.produits.length > 0 ? (
        <section className="flex flex-col gap-3">
          <h3 className="font-semibold">{t("corriger.titre")}</h3>
          <p className="text-sm text-muted-foreground">{t("corriger.explication")}</p>
          {anomaly.produits.map((product) => {
            const quantity = parseQuantityInput(counts[product.productId] ?? "");
            return (
              <div
                key={product.productId}
                className="flex flex-col gap-1.5 rounded-field border p-3"
              >
                <Label htmlFor={`compte-${product.productId}`}>
                  {t("corriger.compte", {
                    nom: product.nom,
                    stock: formatQuantity(product.stock),
                  })}
                </Label>
                <div className="flex gap-2">
                  <Input
                    id={`compte-${product.productId}`}
                    kind="quantity"
                    className="h-11"
                    value={counts[product.productId] ?? ""}
                    onChange={(event) =>
                      setCounts({
                        ...counts,
                        [product.productId]: sanitizeQuantityInput(
                          event.target.value,
                          true,
                        ),
                      })
                    }
                  />
                  <Button
                    variant="outline"
                    className="h-11 shrink-0"
                    disabled={resolve.isPending || quantity === null}
                    aria-label={t("corriger.valider", { nom: product.nom })}
                    onClick={() =>
                      quantity !== null &&
                      run({
                        action: "CORRIGER_STOCK",
                        productId: product.productId,
                        quantiteComptee: quantity,
                      })
                    }
                  >
                    {t("corriger.bouton")}
                  </Button>
                </div>
              </div>
            );
          })}
        </section>
      ) : null}

      {anomaly.vente !== null && anomaly.vente.statut === "VALIDEE" ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold">{t("annuler.titre")}</h3>
          <p className="text-sm text-muted-foreground">{t("annuler.explication")}</p>
          <Button
            variant="destructive"
            className="h-11"
            disabled={resolve.isPending}
            onClick={() => run({ action: "ANNULER_VENTE" })}
          >
            {t("annuler.bouton")}
          </Button>
        </section>
      ) : null}

      <FormError message={error} />
    </div>
  );
}
