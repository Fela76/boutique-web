import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Un groupe de champs dans une carte blanche, comme dans les formulaires du design. */
export function FormSection({
  title,
  hint,
  children,
  className,
}: {
  title?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3.5 rounded-card border border-border bg-card p-4 shadow-card",
        className,
      )}
    >
      {title !== undefined ? (
        <div>
          <h2 className="text-base font-bold">{title}</h2>
          {hint !== undefined ? (
            <p className="text-[13px] text-muted-foreground">{hint}</p>
          ) : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}
