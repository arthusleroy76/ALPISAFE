import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OutilGpxPage from "@/app/[lang]/outils/gpx/page";
import OutilMeteoPage from "@/app/[lang]/outils/meteo-montagne/page";
import OutilRefugesPage from "@/app/[lang]/outils/refuges/page";
import OutilSacPage from "@/app/[lang]/outils/sac-et-checklist/page";
import { VariantSection } from "@/features/preparation-sorties/composants/atelier/VariantSection";
import { TraceFooter } from "@/features/preparation-sorties/composants/trace/GpxPanel";

const accounts = vi.hoisted(() => ({ enabled: false, url: "", publicKey: "" }));
vi.mock("@/shared/providers", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/shared/providers")>();
  // Catalogue éteint : la page des refuges ne reprend la phrase sur la trace que dans ce cas.
  return { ...original, providers: { ...original.providers, accounts, catalogue: { enabled: false, languages: [] }, weather: { ...original.providers.weather, enabled: true }, refuges: { ...original.providers.refuges, enabled: true } } };
});

const texte = <P extends object>(composant: ComponentType<P>, props: P) =>
  renderToStaticMarkup(createElement(composant, props)).replace(/<[^>]+>/g, " ").replaceAll("&#x27;", "'").replace(/\s+/g, " ");

const SANS_COMPTE = ["Ton fichier reste sur ton appareil.", "AlpiSafe ne l'envoie nulle part. La carte, elle, demande aux fournisseurs les images de la zone affichée."];

const variante = { variant: null, main: { gpx: { points: [], waypoints: [], warnings: [] }, rating: { activity: "" } }, timing: null, severalDays: false, error: null, onRating: () => {}, onImport: () => {}, onSwap: () => {}, onRemove: () => {} };

const ECRANS: [string, () => string][] = [
  ["outil GPX", () => texte(OutilGpxPage, {})],
  ["outil météo", () => texte(OutilMeteoPage, {})],
  ["outil refuges sans catalogue", () => texte(OutilRefugesPage, {})],
  ["bas de l'ancienne carte", () => texte(TraceFooter, { busy: false, onDemo: () => {}, onPlaces: () => {} })],
];

describe("ce qui est dit de l'envoi de la trace", () => {
  beforeEach(() => { accounts.enabled = false; });

  it.each(ECRANS)("comptes allumés, %s : la copie dans le compte est dite", (_nom, rendre) => {
    accounts.enabled = true;
    const rendu = rendre();
    expect(rendu).not.toContain("nulle part");
    expect(rendu).not.toContain("Ton fichier reste sur ton appareil.");
    expect(rendu).toContain("« Garder aussi dans mon compte »");
    expect(rendu).toContain("Supabase");
    expect(rendu).not.toContain("la sortie entière");
    expect(rendu).toContain("La carte, elle, demande aux fournisseurs les images de la zone affichée.");
  });

  it.each(ECRANS)("comptes éteints, %s : le texte ne change pas", (_nom, rendre) => {
    const rendu = rendre();
    for (const phrase of SANS_COMPTE) expect(rendu).toContain(phrase);
    expect(rendu).not.toContain("mon compte");
    expect(rendu).not.toContain("Supabase");
  });

  it("variante de l'ancienne carte : « reste sur ton appareil » a son exception seulement avec les comptes", () => {
    const rendre = () => texte(VariantSection as unknown as ComponentType<typeof variante>, variante);
    expect(rendre()).toContain("Elle s’affiche en trait mixte et reste sur ton appareil. La trace principale");
    accounts.enabled = true;
    expect(rendre()).toContain("reste sur ton appareil, sauf si tu demandes la copie de la sortie dans ton compte. La trace principale");
  });

  it.each([true, false])("page sac et checklist (comptes : %s) : la copie dans un compte est citée, sans promettre que rien ne part", (enabled) => {
    accounts.enabled = enabled;
    const rendu = texte(OutilSacPage, {});
    expect(rendu).toContain("la sortie, avec son sac, sa checklist et ses déclarations, si tu la gardes dans un compte");
    expect(rendu).not.toContain("la sortie entière");
    expect(rendu).not.toContain("nulle part");
  });
});
