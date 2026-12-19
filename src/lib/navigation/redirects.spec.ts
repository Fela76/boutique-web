import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { handleGlobalError } from "@/app/providers";
import { resetAccountDisabled } from "@/lib/auth/account-disabled";
import { redirectTo, registerNavigator } from "./redirects";

const navigate = vi.fn();
const assign = vi.fn();

function at(pathname: string): void {
  vi.stubGlobal("window", { location: { pathname, assign } });
}

const mustChange = new ApiError({
  status: 403,
  code: "MUST_CHANGE_PASSWORD",
  message: "Changez votre mot de passe.",
});

describe("redirections globales", () => {
  beforeEach(() => {
    navigate.mockClear();
    assign.mockClear();
    registerNavigator(navigate);
  });
  afterEach(() => {
    resetAccountDisabled();
    registerNavigator(null);
    vi.unstubAllGlobals();
  });

  it("mot de passe provisoire : va à l'écran de changement SANS recharger la page", () => {
    at("/accueil");
    handleGlobalError(mustChange);
    expect(navigate).toHaveBeenCalledWith("/changer-mot-de-passe");
    expect(assign).not.toHaveBeenCalled();
  });

  it("déjà sur l'écran de changement : rien (c'était la boucle de rechargement)", () => {
    at("/changer-mot-de-passe");
    handleGlobalError(mustChange);
    handleGlobalError(mustChange);
    expect(navigate).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("session morte : recharge vers la connexion, une seule fois même si l'on y est", () => {
    at("/stock");
    handleGlobalError(new ApiError({ status: 401, message: "Non connecté." }));
    expect(assign).toHaveBeenCalledWith("/connexion?expire=1");

    assign.mockClear();
    at("/connexion");
    handleGlobalError(new ApiError({ status: 401, message: "Non connecté." }));
    expect(assign).not.toHaveBeenCalled();
  });

  it("sans routeur confié, recharge une fois mais jamais vers la page courante", () => {
    registerNavigator(null);
    at("/stock");
    redirectTo("/changer-mot-de-passe");
    expect(assign).toHaveBeenCalledTimes(1);
    at("/changer-mot-de-passe");
    redirectTo("/changer-mot-de-passe");
    expect(assign).toHaveBeenCalledTimes(1);
  });

  it("compte désactivé : le message part, pas de redirection pendant le compte à rebours", () => {
    at("/stock");
    handleGlobalError(
      new ApiError({ status: 401, code: "ACCOUNT_DISABLED", message: "Désactivé." }),
    );
    // Les requêtes suivantes échouent en 401 (cookies coupés) : elles ne doivent rien couper.
    handleGlobalError(new ApiError({ status: 401, message: "Non connecté." }));
    expect(assign).not.toHaveBeenCalled();
    expect(navigate).not.toHaveBeenCalled();
  });

  it("les autres erreurs ne redirigent pas", () => {
    at("/stock");
    handleGlobalError(new ApiError({ status: 500, message: "Erreur." }));
    handleGlobalError(new Error("autre"));
    expect(navigate).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });
});
