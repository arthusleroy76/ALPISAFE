import { describe, expect, it } from "vitest";
import { checkPassword, deleteAccountOutcome, emailMatches, resetPasswordOutcome, signInOutcome, signUpOutcome } from "@/features/comptes/logique/accounts";

describe("checkPassword", () => {
  it("refuse moins de 10 caractères, accepte à partir de 10", () => {
    expect(checkPassword("court123")).toEqual({ ok: false, reason: "trop-court" });
    expect(checkPassword("neuf12345")).toEqual({ ok: false, reason: "trop-court" });
    expect(checkPassword("dixcaracteres")).toEqual({ ok: true });
  });
});

describe("signUpOutcome : jamais d'énumération de comptes", () => {
  it("répond « ok » sans erreur", () => {
    expect(signUpOutcome(null)).toBe("ok");
  });
  it("répond « ok » même quand Supabase dit que l'adresse existe déjà (code documenté, pas le texte)", () => {
    expect(signUpOutcome({ message: "User already registered", code: "user_already_exists", status: 422 })).toBe("ok");
    expect(signUpOutcome({ message: "A user with this email address has already been registered", code: "email_exists", status: 422 })).toBe("ok");
  });
  it("répond « erreur » pour une vraie panne technique, même si le texte ressemble à une adresse déjà prise", () => {
    expect(signUpOutcome({ message: "Unable to validate email address: invalid format", code: "validation_failed", status: 400 })).toBe("erreur");
    expect(signUpOutcome({ message: "Request rate limit reached", code: "over_request_rate_limit", status: 429 })).toBe("erreur");
    // Un message qui parle d'adresse déjà prise sans le code documenté ne doit rien révéler de plus que « erreur ».
    expect(signUpOutcome({ message: "already registered, trust me" })).toBe("erreur");
  });
});

describe("signInOutcome", () => {
  it("répond « ok » sans erreur", () => {
    expect(signInOutcome(null)).toBe("ok");
  });
  it("répond « identifiants », sans jamais préciser lequel, pour un vrai refus du service", () => {
    expect(signInOutcome({ message: "Invalid login credentials", code: "invalid_credentials", status: 400 })).toBe("identifiants");
    expect(signInOutcome({ message: "Email not confirmed", code: "email_not_confirmed", status: 400 })).toBe("identifiants");
  });
  it("répond « panne » pour un service injoignable, trop sollicité ou en panne, jamais « identifiants »", () => {
    expect(signInOutcome({ message: "Failed to fetch", status: 0 })).toBe("panne");
    expect(signInOutcome({ message: "Failed to fetch" })).toBe("panne");
    expect(signInOutcome({ message: "Request rate limit reached", code: "over_request_rate_limit", status: 429 })).toBe("panne");
    expect(signInOutcome({ message: "Internal Server Error", status: 500 })).toBe("panne");
    expect(signInOutcome({ message: "Bad Gateway", status: 502 })).toBe("panne");
  });
});

describe("resetPasswordOutcome", () => {
  it("répond « ok » sans erreur : Supabase ne distingue déjà pas les adresses inconnues", () => {
    expect(resetPasswordOutcome(null)).toBe("ok");
  });
  it("répond « erreur » pour une vraie panne technique", () => {
    expect(resetPasswordOutcome({ message: "Request rate limit reached" })).toBe("erreur");
  });
});

describe("emailMatches", () => {
  it("accepte la même adresse, espaces et casse ignorés", () => {
    expect(emailMatches("  Nom@Exemple.Test  ", "nom@exemple.test")).toBe(true);
  });
  it("refuse une adresse différente", () => {
    expect(emailMatches("autre@exemple.test", "nom@exemple.test")).toBe(false);
  });
  it("refuse une saisie vide, même contre une adresse vide", () => {
    expect(emailMatches("", "")).toBe(false);
    expect(emailMatches("   ", "nom@exemple.test")).toBe(false);
  });
});

describe("deleteAccountOutcome", () => {
  it("répond « ok » sans erreur", () => {
    expect(deleteAccountOutcome(null)).toBe("ok");
  });
  it("répond « panne » pour un service injoignable, trop sollicité ou en panne", () => {
    expect(deleteAccountOutcome({ message: "Failed to fetch", status: 0 })).toBe("panne");
    expect(deleteAccountOutcome({ message: "Failed to fetch" })).toBe("panne");
    expect(deleteAccountOutcome({ message: "Request rate limit reached", status: 429 })).toBe("panne");
    expect(deleteAccountOutcome({ message: "Internal Server Error", status: 500 })).toBe("panne");
  });
  it("répond « reconnecte » pour une session expirée (42501, 401 ou codes PostgREST)", () => {
    expect(deleteAccountOutcome({ message: "non_connecte", code: "42501", status: 403 })).toBe("reconnecte");
    expect(deleteAccountOutcome({ message: "Unauthorized", status: 401 })).toBe("reconnecte");
    expect(deleteAccountOutcome({ message: "JWT expired", code: "PGRST301" })).toBe("reconnecte");
  });
  it("répond « refuse » pour toute autre erreur", () => {
    expect(deleteAccountOutcome({ message: "Bad Request", code: "autre", status: 400 })).toBe("refuse");
  });
  it("répond « mot-de-passe » quand l'authentification par mot de passe est trop vieille ou absente", () => {
    expect(deleteAccountOutcome({ message: "mot_de_passe_requis", code: "42501", status: 403 })).toBe("mot-de-passe");
  });
});
