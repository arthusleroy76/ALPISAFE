import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { declarationIds, DeclaredView, type DeclaredRead } from "@/features/refuges/composants/catalogue/DeclaredBlock";
import { TextsProvider } from "@/features/refuges/composants/catalogue/texts";
import { choicesFor, DECLARED_FIELDS, readDeclarations, type Declaration } from "@/features/refuges/logique/declarations";
import { de } from "@/shared/i18n/refuges/declarations/de";
import { en } from "@/shared/i18n/refuges/declarations/en";
import { es } from "@/shared/i18n/refuges/declarations/es";
import { fr as words } from "@/shared/i18n/refuges/declarations/fr";
import { it as italian } from "@/shared/i18n/refuges/declarations/it";
import { fr } from "@/shared/i18n/refuges/fr";
import { claim, structure } from "./fixtures-catalogue";

// Déclarations fictives sur un refuge fictif.
const TODAY = "2027-01-15";
const declaration = (over: Partial<Declaration> = {}): Declaration => ({
  structure: "r000000000001", field: "ouverture", value: "ouvert", role: "gardien",
  start: "2027-01-10", end: null, declaredOn: "2027-01-10", confirmedOn: "2027-01-10", validDays: 14, ...over,
});

const render = (read: DeclaredRead, sheet = structure(), retried = false) =>
  renderToStaticMarkup(createElement(TextsProvider, { words: fr, locale: "fr" },
    createElement(DeclaredView, { read, structure: sheet, today: TODAY, sheetDay: TODAY, words, retry: () => {}, retried })));
const declared = (...declarations: Declaration[]) => render({ status: "ok", declarations });

describe("bloc « Déclaré par le refuge »", () => {
  it("actuel : valeur, rôle, date de confirmation et date de reconfirmation", () => {
    const html = declared(declaration());
    expect(html).toContain("Déclaré par le refuge");
    expect(html).toContain("Ouverture du refuge");
    expect(html).toContain("Bâtiment ouvert au public");
    expect(html).toContain("Déclaré par le gardien");
    expect(html).toContain("Dernière confirmation : 10 janvier 2027");
    expect(html).toContain("À reconfirmer après le 24 janvier 2027");
    expect(html).not.toContain("À actualiser");
  });

  it("périmée : « À actualiser » en tête, jamais présentée comme actuelle", () => {
    const html = declared(declaration({ role: "gestionnaire", start: "2026-12-01", declaredOn: "2026-12-01", confirmedOn: "2026-12-01" }));
    expect(html).toContain("<strong>À actualiser</strong>");
    expect(html).toContain("Dernière information : Bâtiment ouvert au public");
    expect(html).toContain("Déclaré par le gestionnaire");
    expect(html).not.toContain("À reconfirmer");
  });

  it("fermeture annoncée non reconfirmée : la valeur reste en tête, avec ses dates et l'année", () => {
    const html = declared(declaration({ value: "ferme", start: "2026-12-01", end: "2027-02-10", declaredOn: "2026-11-01", confirmedOn: "2026-11-01" }));
    expect(html).toContain("<strong>Refuge fermé</strong>");
    expect(html).toContain("Annoncé du 1er décembre 2026 au 10 février 2027, déclaré le 1er novembre 2026, pas reconfirmé depuis");
    expect(html).not.toContain("À actualiser");
  });

  it("à venir : après le reste, avec l'année", () => {
    const html = declared(declaration(), declaration({ field: "gardiennage", value: "garde", start: "2027-06-15", end: "2027-09-15" }));
    expect(html.indexOf("À venir")).toBeGreaterThan(html.indexOf("Bâtiment ouvert au public"));
    expect(html).toContain("Période gardée");
    expect(html).toContain("Du 15 juin 2027 au 15 septembre 2027");
  });

  it("refuge fermé et local d'hiver accessible : les deux sont dits", () => {
    const html = declared(declaration({ value: "ferme" }), declaration({ field: "espaceHiver", value: "disponible", validDays: 30 }));
    expect(html).toContain("Refuge fermé");
    expect(html).toContain("Local hors gardiennage (local d’hiver)");
    expect(html).toContain("<strong>Accessible</strong>");
  });

  it("ouvert et sans gardien : aucune présence déduite", () => {
    const html = declared(declaration(), declaration({ field: "gardiennage", value: "non-garde", validDays: 30 }));
    expect(html).toContain("Hors gardiennage, aucun gardien en poste");
    expect(html).not.toContain("Gardien sur place");
  });

  it("contradiction avec le bloc « État » : dite sans trancher, seulement si les deux valeurs sont connues", () => {
    const sheet = structure({ claims: [claim({ field: "ouverture", value: "ouvert", confirmedOn: "2027-01-12", sourceDate: "2027-01-12" })] });
    const read: DeclaredRead = { status: "ok", declarations: [declaration({ value: "ferme" })] };
    expect(render(read, sheet)).toContain("Ne concorde pas avec le bloc «\u00a0État\u00a0» de cette fiche, qui indique «\u00a0Ouvert\u00a0» (OpenStreetMap, vérifié le 12 janvier 2027 selon la source). AlpiSafe ne tranche pas.");
    expect(render(read)).not.toContain("Ne concorde pas");
    expect(render({ status: "ok", declarations: [declaration()] }, sheet)).not.toContain("Ne concorde pas");
    const stale: DeclaredRead = { status: "ok", declarations: [declaration({ value: "ferme", confirmedOn: "2026-12-01", start: "2026-12-01" })] };
    expect(render(stale, sheet)).not.toContain("Ne concorde pas");
  });

  it("annoncée puis reconfirmée : la date de la dernière confirmation est dite", () => {
    const html = declared(declaration({ value: "ferme", start: "2026-12-01", end: "2027-02-10", declaredOn: "2026-11-01", confirmedOn: "2026-12-05" }));
    expect(html).toContain("déclaré le 1er novembre 2026, pas reconfirmé depuis le 5 décembre 2026");
  });

  it("pas de « À reconfirmer après » quand la période finit avant", () => {
    for (const end of ["2027-01-20", "2027-01-24"]) expect(declared(declaration({ value: "ferme", end }))).not.toContain("À reconfirmer");
    expect(declared(declaration({ value: "ferme", end: "2027-01-25" }))).toContain("À reconfirmer après le 24 janvier 2027");
  });

  it("fermeture datée annoncée, non reconfirmée : la contradiction avec « État » reste dite", () => {
    const sheet = structure({ claims: [claim({ field: "ouverture", value: "ouvert", confirmedOn: "2027-01-12", sourceDate: "2027-01-12" })] });
    const closure = declaration({ value: "ferme", start: "2026-12-01", end: "2027-02-10", declaredOn: "2026-11-01", confirmedOn: "2026-11-01" });
    expect(render({ status: "ok", declarations: [closure] }, sheet)).toContain("Ne concorde pas");
  });

  it("à venir : la date de début est toujours écrite, les champs sous le titre « À venir »", () => {
    const html = declared(declaration({ start: "2027-06-15", declaredOn: "2027-06-15", confirmedOn: "2027-01-15" }));
    expect(html).toContain("À partir du 15 juin 2027");
    expect(html).toMatch(/<h4[^>]*>À venir<\/h4>.*<h5[^>]*>Ouverture du refuge<\/h5>/);
  });

  it("zone d'état toujours montée ; après une nouvelle tentative ratée, recharger est proposé", () => {
    for (const read of [{ status: "loading" }, { status: "failed" }, { status: "ok", declarations: [] }, { status: "ok", declarations: [declaration()] }] as DeclaredRead[]) {
      expect(render(read)).toContain('role="status"');
    }
    expect(render({ status: "failed" })).not.toContain("Recharger la page");
    expect(render({ status: "failed" }, structure(), true)).toContain("Recharger la page");
  });

  it("deux fermetures en cours : chacune avec ses dates et son statut, la contradiction dite une seule fois", () => {
    const sheet = structure({ claims: [claim({ field: "ouverture", value: "ouvert", confirmedOn: "2027-01-12", sourceDate: "2027-01-12" })] });
    const long = declaration({ value: "ferme", start: "2027-01-01", end: "2027-01-31", declaredOn: "2026-12-01", confirmedOn: "2026-12-01" });
    const short = declaration({ value: "ferme", start: "2027-01-14", end: "2027-01-16", declaredOn: "2027-01-14", confirmedOn: "2027-01-14" });
    const html = render({ status: "ok", declarations: [short, long] }, sheet);
    expect(html.match(/<strong>Refuge fermé<\/strong>/g)).toHaveLength(2);
    expect(html).toContain("Du 14 janvier 2027 au 16 janvier 2027");
    expect(html).toContain("Annoncé du 1er janvier 2027 au 31 janvier 2027, déclaré le 1er décembre 2026, pas reconfirmé depuis");
    expect(html.match(/Ne concorde pas/g)).toHaveLength(1);
  });

  it("à venir et durée passée : annoncé, non reconfirmé, jamais « À actualiser » avant le début", () => {
    const old = { declaredOn: "2026-11-01", confirmedOn: "2026-11-01" };
    const later = (over: Partial<Declaration>) => declared(declaration({ start: "2027-06-01", ...old, ...over }));
    for (const value of ["ferme", "ouvert"]) {
      const html = later({ value, end: "2027-06-30" });
      expect(html).toContain("À venir");
      expect(html).toContain("Annoncé du 1er juin 2027 au 30 juin 2027, déclaré le 1er novembre 2026, pas reconfirmé depuis<");
      expect(html).not.toContain("À actualiser");
    }
    expect(later({})).toContain("Annoncé à partir du 1er juin 2027, déclaré le 1er novembre 2026, pas reconfirmé depuis<");
    expect(later({ confirmedOn: "2026-12-05" })).toContain("déclaré le 1er novembre 2026, pas reconfirmé depuis le 5 décembre 2026");
    // Durée pas encore passée : la période seule.
    expect(later({ confirmedOn: "2027-01-10" })).not.toContain("Annoncé");
  });

  it("italien : aucune date précédée d'un article ou d'une préposition contractable", () => {
    const contractable = /(?<![\p{L}])(il|al|dal|del|nel|per il) \{/iu;
    expect("Il {start}").toMatch(contractable);
    expect(JSON.stringify(italian)).not.toMatch(contractable);
  });

  it("aucun compte affiché, texte libre rendu en texte simple", () => {
    const [row] = readDeclarations([{
      structure: "r000000000001", champ: "information", valeur: "<a href=x>Passerelle retirée</a>", role: "gardien", debut: "2027-01-14", fin: null,
      declare_le: "2027-01-14", confirme_le: "2027-01-14", validite_jours: 7, adresse: "gardien@exemple.test", auteur: "identifiant-de-compte",
    }]);
    const html = declared(row);
    expect(html).toContain("&lt;a href=x&gt;Passerelle retirée&lt;/a&gt;");
    expect(html).not.toContain("<a ");
    expect(html).not.toContain("exemple.test");
    expect(html).not.toContain("identifiant-de-compte");
  });

  it("rien, lecture en cours et échec : trois messages différents", () => {
    const none = "Le refuge n’a rien déclaré ici. Cela ne dit pas qu’il est ouvert ou fermé.";
    expect(declared()).toContain(none);
    expect(render({ status: "loading" })).toContain("Lecture des déclarations…");
    const failed = render({ status: "failed" });
    expect(failed).toContain("Réessayer");
    expect(failed).not.toContain(none);
    expect(render({ status: "loading" })).not.toContain(none);
  });

  it("relecture ratée : les valeurs lues restent sous l'avertissement ; sans rien à montrer, jamais « rien déclaré »", () => {
    const stale = "n’est peut-être plus à jour";
    const html = render({ status: "ok", declarations: [declaration()], reread: "failed" });
    expect(html).toContain("Bâtiment ouvert au public");
    expect(html).toContain("Réessayer");
    expect(html.indexOf(stale)).toBeGreaterThan(0);
    expect(html.indexOf(stale)).toBeLessThan(html.indexOf("Bâtiment ouvert au public"));
    const empty = render({ status: "ok", declarations: [], reread: "failed" });
    expect(empty).toContain("Cela ne veut pas dire qu’il n’a rien déclaré.");
    expect(empty).not.toContain("Cela ne dit pas qu’il est ouvert ou fermé.");
    expect(empty).not.toContain(stale);
  });

  it("seulement des périodes à venir : pas de « rien déclaré »", () => {
    expect(declared(declaration({ start: "2027-06-15" }))).not.toContain("rien déclaré");
  });

  it("champs dans l'ordre de l'espace gardien, texte libre en graisse normale", () => {
    const html = declared(declaration({ field: "information", value: "Passerelle retirée.", validDays: 7 }), declaration({ field: "presence", value: "present", start: TODAY, confirmedOn: TODAY, validDays: 1 }), declaration());
    const at = ["Ouverture du refuge", "Gardien sur place", "Information exceptionnelle"].map((label) => html.indexOf(label));
    expect(at).toEqual(at.toSorted((a, b) => a - b));
    expect(html).not.toMatch(/<strong>[^/]*Passerelle retirée/);
  });

  it("places : singulier et pluriel", () => {
    expect(declared(declaration({ field: "capacite", value: "1", validDays: 365 }))).toContain("<strong>1 place</strong>");
    expect(declared(declaration({ field: "capaciteHiver", value: "12", validDays: 365 }))).toContain("<strong>12 places</strong>");
  });

  it("eau et local d'hiver : la limite de ce qui est déclaré est dite sous la valeur", () => {
    const water = "Ne dit pas si elle est potable.";
    const winter = "Accessible ne promet pas une place.";
    const shelter = (value: string) => declaration({ field: "espaceHiver", value, validDays: 30 });
    const tap = (value: string, over: Partial<Declaration> = {}) => declaration({ field: "eau", value, ...over });
    expect(declared(tap("oui"))).toContain(`<strong>Eau disponible</strong><span class="hint">${water}</span>`);
    expect(declared(shelter("disponible"))).toContain(`<strong>Accessible</strong><span class="hint">${winter}</span>`);
    // Périmée ou à venir, la limite suit la valeur.
    expect(declared(tap("oui", { start: "2026-12-01", declaredOn: "2026-12-01", confirmedOn: "2026-12-01" }))).toContain(water);
    expect(declared(tap("oui", { start: "2027-06-15" }))).toContain(water);
    // Sans eau ou local inaccessible, la phrase n'aurait pas de sens.
    expect(declared(tap("non"))).not.toContain(water);
    expect(declared(shelter("indisponible"))).not.toContain(winter);
  });

  it.each([["en", en], ["it", italian], ["es", es], ["de", de]])("%s : les deux limites sont traduites", (_locale, language) => {
    const { eau, espaceHiver } = language.limits;
    expect(eau?.oui).toBeTruthy();
    expect(eau?.oui).not.toBe(words.limits.eau?.oui);
    expect(espaceHiver?.disponible).toContain(language.fields.espaceHiver.values.disponible);
    expect(espaceHiver?.disponible).not.toBe(words.limits.espaceHiver?.disponible);
  });

  it("guillemets français : jamais séparés de leur mot en fin de ligne", () => {
    expect(words.contradiction).not.toMatch(/« | »/);
  });

  it("jamais « sûr » ni « Confirmé » comme fiabilité, dans aucune langue", () => {
    // Les textes seuls : les noms des clés ne s'affichent pas.
    const texts = (value: unknown): string[] => (typeof value === "string" ? [value] : Object.values(value as object).flatMap(texts));
    const all = [words, en, italian, es, de].flatMap(texts).join(" ");
    expect(all).not.toMatch(/(?<![\p{L}])(sûr|safe|sicuro|seguro|sicher)(?![\p{L}])/iu);
    // « Confirmé » ne qualifie jamais une déclaration ; dater la dernière confirmation de son auteur reste permis.
    expect(all.replace(/\{\w+\}|neu bestätigt/g, "")).not.toMatch(/(?<![\p{L}])(confirmée?|confirmed|confermat[oa]|confirmad[oa]|bestätigt)(?![\p{L}])/iu);
  });

  it.each([["en", en], ["it", italian], ["es", es], ["de", de]])("%s : chaque champ a les valeurs que la base accepte", (_locale, language) => {
    for (const field of DECLARED_FIELDS) {
      expect(Object.keys(language.fields[field].values).sort(), field).toEqual(field.startsWith("capacite") ? [] : [...(choicesFor(field) ?? [])].sort());
    }
  });

  it("fiche réunie : le nouvel identifiant puis les anciens, 5 au plus", () => {
    const moved = { a: "z", b: "autre", c: "z", d: "z", e: "z", f: "z", g: "z" };
    expect(declarationIds("z", moved)).toEqual(["z", "a", "c", "d", "e"]);
    expect(declarationIds("y", moved)).toEqual(["y"]);
  });
});
