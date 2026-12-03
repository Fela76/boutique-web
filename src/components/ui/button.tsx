import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

/**
 * Bouton du design : toujours en pilule. Hauteurs : 48 px (principal, défaut),
 * 44 px (`md`, secondaire), 40 px (`sm`, compact). Les boutons icône font au
 * moins 40 px de zone visible ; `icon` garde 44 px de zone tactile.
 */
const buttonVariants = cva(
  "press inline-flex items-center justify-center gap-2 rounded-full px-5 text-base font-bold transition-colors disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
  {
    variants: {
      variant: {
        /** Primaire : bleu nuit en clair, jaune en sombre. */
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover disabled:bg-disabled disabled:text-primary-foreground/70",
        /** Accent jaune (Scanner, actions mises en avant). */
        accent:
          "bg-accent text-accent-foreground hover:bg-accent-hover disabled:bg-disabled",
        /** Fantôme avec contour (« Fermer », « Annuler »). */
        outline:
          "border border-border-strong bg-card text-foreground hover:bg-muted disabled:text-subtle",
        ghost: "text-foreground hover:bg-muted disabled:text-subtle",
        destructive:
          "bg-destructive text-background hover:bg-destructive/90 disabled:bg-disabled",
      },
      size: {
        default: "min-h-12",
        md: "min-h-11 px-4 text-sm",
        sm: "min-h-10 px-4 text-sm",
        lg: "min-h-14 px-6 text-lg",
        icon: "size-11 px-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
