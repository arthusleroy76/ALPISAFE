import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SafetyPage from "@/app/[lang]/securite/page";
import { PartySection } from "@/features/preparation-sorties/composants/atelier/PartySection";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { frCompte } from "@/shared/i18n/fr-compte";
import { SiteFooter } from "@/ui/layout/SiteFooter";

const accounts = vi.hoisted(() => ({ enabled: false, url: "", publicKey: "" }));
const guardians = vi.hoisted(() => ({ enabled: false }));
vi.mock("@/shared/providers", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/shared/providers")>();
  return { ...original, providers: { ...original.providers, accounts, guardians } };
});

const texte = <P extends object>(composant: ComponentType<P>, props: P) =>
  renderToStaticMarkup(createElement(composant, props)).replace(/<[^>]+>/g, " ").replaceAll("&#x27;", "'").replace(/\s+/g, " ");

const securite = () => texte(SafetyPage, {});
const groupe = () => texte(PartySection, { details: EMPTY_DETAILS, onChange: () => {} });

beforeEach(() => { accounts.enabled = false; guardians.enabled = false; });

describe("page Sécurité, « Ta trace GPX »", () => {
  it("comptes allumés : la copie dans le compte est dite, et le compte n'est plus nié", () => {
    accounts.enabled = true;
    const rendu = securite();
    expect(rendu).not.toContain("aucun serveur d’AlpiSafe ne la reçoit");
    expect(rendu).not.toContain("ni compte");
    expect(rendu).toContain("« Garder aussi dans mon compte »");
    expect(rendu).toContain("Supabase");
    expect(rendu).toContain("Le compte est facultatif");
    // Le proche à prévenir et les réponses du groupe restent sur l'appareil (`withoutPrivate`).
    expect(rendu).not.toContain("la sortie entière");
    expect(rendu).toContain("mesure d’audience");
  });

  it("comptes allumés : ce que le compte garde d'autre est dit", () => {
    accounts.enabled = true;
    const rendu = securite();
    expect(rendu).toContain("ton adresse e-mail et les sorties que tu y copies");
    expect(rendu).toContain("Ta position n’y part que si tu crées un lien de « Partage en direct ».");
  });

  it("comptes éteints : les phrases sur la copie et les comptes ne changent pas", () => {
    const rendu = securite();
    expect(rendu).toContain("Elle est lue dans ton navigateur : aucun serveur d’AlpiSafe ne la reçoit");
    expect(rendu).toContain("Il n’y a ni compte, ni mesure d’audience.");
    expect(rendu).not.toContain("mon compte");
    expect(rendu).not.toContain("Supabase");
  });

  it.each([true, false])("comptes : %s, la trace jointe dans « Préparer une sortie » est dite gardée avec elle", (enabled) => {
    accounts.enabled = enabled;
    const rendu = securite();
    expect(rendu).toContain("Dans « Préparer une sortie », elle est enregistrée avec la sortie");
    expect(rendu).not.toContain("ne la reçoit, et elle disparaît quand tu fermes");
  });
});

describe("aide du groupe", () => {
  it("comptes allumés : les prénoms partent avec la sortie copiée", () => {
    accounts.enabled = true;
    const rendu = groupe();
    expect(rendu).not.toContain("La liste reste dans ce navigateur, avec la sortie si tu l’enregistres.");
    expect(rendu).toContain("« Garder aussi dans mon compte »");
    expect(rendu).toContain("Supabase");
  });

  it("comptes éteints : le texte ne change pas", () => {
    expect(groupe()).toContain("Un prénom suffit. La liste reste dans ce navigateur, avec la sortie si tu l’enregistres. Le groupe ne change pas l’horaire estimé.");
  });
});

describe("pied de page", () => {
  it("comptes allumés : ne dit plus « sans compte »", () => {
    accounts.enabled = true;
    const rendu = texte(SiteFooter, {});
    expect(rendu).not.toContain("sans compte");
    expect(rendu).toContain("Prototype gratuit, compte facultatif.");
  });

  it("comptes éteints : le texte ne change pas", () => {
    expect(texte(SiteFooter, {})).toContain("Prototype gratuit, sans compte. Il aide à préparer une sortie");
  });
});

it("la phrase du bouton « Garder aussi dans mon compte » dit ce qui reste sur l'appareil", () => {
  expect(frCompte.account.where).not.toContain("toute la sortie");
  expect(frCompte.account.where).toContain("Le prénom et le téléphone du proche à prévenir, et ce que chacun a déjà fait, restent sur cet appareil.");
});

describe("demandes de rattachement à un refuge, page Sécurité", () => {
  it("réseau des gardiens allumé : ce que le compte et le journal gardent est dit", () => {
    accounts.enabled = true;
    guardians.enabled = true;
    const rendu = securite();
    expect(rendu).toContain("Si tu demandes à rattacher un refuge à ton compte, Supabase garde aussi le refuge, le rôle et la réponse.");
    expect(rendu).toContain("Ton message est effacé après la réponse, ou si tu annules la demande.");
    expect(rendu).toContain("journal qui ne s’efface pas");
    // Lue sans geste : dans la bulle (i), la fin du texte passait sous le défilement.
    expect(renderToStaticMarkup(createElement(SafetyPage))).toMatch(/<h2 id="refuge">Rattacher un refuge<\/h2><p>Si tu demandes/);
  });

  it("réseau des gardiens éteint : rien n'en est dit, même avec les comptes", () => {
    accounts.enabled = true;
    expect(securite()).not.toMatch(/rattacher un refuge/i);
  });
});

describe("description de l'accueil", () => {
  const description = async () => {
    vi.resetModules();
    return (await import("@/app/[lang]/page")).metadata.description;
  };

  it("comptes allumés : le compte est dit facultatif", async () => {
    accounts.enabled = true;
    expect(await description()).toMatch(/étape par étape\. Prototype gratuit, compte facultatif\.$/);
  });

  it("comptes éteints : le texte ne change pas", async () => {
    expect(await description()).toMatch(/étape par étape\. Prototype gratuit, sans compte\.$/);
  });
});
