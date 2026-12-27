import { describe, expect, it } from "vitest";
import { railFor, railStates } from "@/features/carte/logique/rail";

const empty = { hasTrack: false, routeOpen: false, weather: null, gaps: 0, saved: false };

describe("railFor", () => {
  it("place l'onglet ouvert sur sa case ; Préparer se partage entre Organisation et Récapitulatif", () => {
    expect(railFor("trace", "objectif")).toBe("trace");
    expect(railFor("meteo", "objectif")).toBe("meteo");
    expect(railFor("sortie", "itineraire")).toBe("organisation");
    expect(railFor("sortie", "fiche")).toBe("recap");
    expect(railFor("explorer", "objectif")).toBeNull();
  });
});

describe("railStates", () => {
  it("dit ce qui reste à faire, sans score ni « prêt »", () => {
    const states = railStates(empty);
    expect(states).toEqual({ trace: "À choisir", meteo: "À consulter", organisation: "Après la trace", recap: "Après la trace" });
    for (const text of Object.values(railStates({ ...empty, hasTrack: true, saved: true }))) expect(text).not.toMatch(/sûr|prêt|valid|score|%/i);
  });
  it("compte les points à renseigner et distingue enregistrée de non enregistrée", () => {
    expect(railStates({ ...empty, hasTrack: true, gaps: 3 }).organisation).toBe("3 points à renseigner");
    expect(railStates({ ...empty, hasTrack: true, gaps: 1 }).organisation).toBe("1 point à renseigner");
    expect(railStates({ ...empty, hasTrack: true, gaps: 0 }).organisation).toBe("Rien à renseigner");
    expect(railStates({ ...empty, hasTrack: true }).recap).toBe("Non enregistrée");
    expect(railStates({ ...empty, hasTrack: true, saved: true }).recap).toBe("Préparation enregistrée");
  });
  it("une fiche ouverte sans trace chargée n'est pas une trace", () => {
    expect(railStates({ ...empty, routeOpen: true }).trace).toBe("Fiche ouverte");
    expect(railStates({ ...empty, routeOpen: true, hasTrack: true }).trace).toBe("Trace chargée");
  });
  it("donne l'heure de la prévision demandée, jamais un verdict", () => {
    const askedAt = new Date(2026, 11, 22, 14, 5).getTime();
    expect(railStates({ ...empty, weather: { asking: false, askedAt } }).meteo).toBe("Prévision demandée à 14\u00a0h\u00a005");
    expect(railStates({ ...empty, weather: { asking: true, askedAt: null } }).meteo).toBe("Demande en cours");
  });
  it("aucun état ne reprend le nom d'une autre case", () => {
    for (const text of Object.values(railStates({ ...empty, hasTrack: true }))) expect(text).not.toMatch(/sortie|conditions|organisation|récapitulatif/i);
  });
});
