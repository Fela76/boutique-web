"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Modal } from "@/components/shared/Modal";
import { parsePaymentAmount } from "@/components/shared/PaymentSheet";
import { Button } from "@/components/ui/button";
import { isBelowMinimum } from "@/lib/domain/sale-price";
import { formatGNF } from "@/lib/format";
import type { CartLine } from "../lib/cart";
import { AmountField } from "./CheckoutParts";

interface PriceSheetProps {
  line: CartLine;
  isAdmin: boolean;
  onSave: (price: number) => void;
  onClose: () => void;
}

/**
 * Le prix négocié d'un article (RG-26). Un vendeur ne descend pas sous le minimum ;
 * l'administrateur le peut, après avoir lu l'alerte. « Vente à perte » ne se montre qu'à lui.
 */
export function PriceSheet({ line, isAdmin, onSave, onClose }: PriceSheetProps) {
  const t = useTranslations("vente.prix");
  const [text, setText] = useState(
    line.prixUnitaire === null ? "" : String(line.prixUnitaire),
  );
  const price = parsePaymentAmount(text);
  const belowMin = price !== null && isBelowMinimum(price, line.prixMin);
  const atLoss = isAdmin && price !== null && line.cout !== null && price < line.cout;
  const refused = belowMin && !isAdmin;
  const warning = atLoss
    ? t("perte", { montant: formatGNF(line.cout ?? 0) })
    : belowMin && isAdmin
      ? t("sousMinimum", { montant: formatGNF(line.prixMin ?? 0) })
      : null;

  return (
    <Modal
      open
      title={t("titre", { nom: line.nom })}
      onClose={onClose}
      actions={
        <Button
          type="button"
          size="lg"
          disabled={price === null || refused}
          onClick={() => {
            if (price === null || refused) return;
            onSave(price);
            onClose();
          }}
        >
          {warning === null ? t("valider") : t("quandMeme")}
        </Button>
      }
    >
      <div className="flex flex-col gap-4 pb-2">
        <AmountField
          big
          label={t("champ", { unite: line.libelle })}
          value={text}
          onChange={setText}
        />
        <dl className="flex flex-col gap-1.5 text-sm">
          {line.prixIndicatif !== null ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("affiche")}</dt>
              <dd className="font-semibold tabular-nums">
                {formatGNF(line.prixIndicatif)}
              </dd>
            </div>
          ) : null}
          {line.prixMin !== null ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{t("minimum")}</dt>
              <dd className="font-semibold tabular-nums">{formatGNF(line.prixMin)}</dd>
            </div>
          ) : null}
        </dl>
        {refused ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-field bg-destructive/10 p-3 text-sm font-semibold text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t("tropBas", { montant: formatGNF(line.prixMin ?? 0) })}
          </p>
        ) : null}
        {warning !== null ? (
          <p
            role="alert"
            className="flex items-start gap-2 rounded-field bg-destructive/10 p-3 text-sm font-semibold text-destructive"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {warning}
          </p>
        ) : null}
        {line.prixIndicatif !== null && price !== line.prixIndicatif ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => setText(String(line.prixIndicatif))}
          >
            {t("remettre")}
          </Button>
        ) : null}
      </div>
    </Modal>
  );
}
