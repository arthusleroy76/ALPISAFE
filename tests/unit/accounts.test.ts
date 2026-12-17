import { describe, expect, it } from "vitest";
import { checkPassword, resetPasswordOutcome, signInOutcome, signUpOutcome } from "@/domain/accounts/accounts";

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
