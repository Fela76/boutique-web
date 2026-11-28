import { CircleAlert } from "lucide-react";

/** Message d'erreur sous un formulaire, annoncé aux lecteurs d'écran. */
export function FormError({ message }: { message: string | null }) {
  if (message === null) {
    return null;
  }
  return (
    <p role="alert" className="flex items-center gap-2 text-sm text-destructive">
      <CircleAlert className="size-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}
