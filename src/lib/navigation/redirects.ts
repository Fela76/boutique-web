/**
 * Redirections déclenchées hors d'un composant (erreur d'API). Le routeur de Next est confié ici par
 * `Providers` : on change d'écran sans recharger la page. Jamais de redirection vers l'écran où l'on est.
 */
type Navigate = (path: string) => void;

let navigate: Navigate | null = null;

export function registerNavigator(next: Navigate | null): void {
  navigate = next;
}

export const CHANGE_PASSWORD_PATH = "/changer-mot-de-passe";
export const LOGIN_PATH = "/connexion";

/** Va à `path` sauf si l'on y est déjà ; sans routeur confié, recharge la page une seule fois. */
export function redirectTo(path: string, options: { reload?: boolean } = {}): void {
  if (window.location.pathname === path.split("?")[0]) return;
  if (options.reload === true || navigate === null) {
    window.location.assign(path);
    return;
  }
  navigate(path);
}
