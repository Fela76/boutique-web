import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-md border border-border bg-background px-3 text-base",
        "focus-visible:outline-2 focus-visible:outline-primary aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}
