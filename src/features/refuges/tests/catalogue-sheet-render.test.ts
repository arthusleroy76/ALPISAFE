import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fr } from "@/shared/i18n/refuges/fr";
import { TextsProvider } from "@/features/refuges/composants/catalogue/texts";
import { describe, expect, it } from "vitest";
import { StructureSheet } from "@/features/refuges/composants/catalogue/StructureSheet";
import { claim, structure, TODAY } from "./fixtures-catalogue";

const render = (...claims: ReturnType<typeof claim>[]) =>
  renderToStaticMarkup(createElement(TextsProvider, { words: fr, locale: "fr" }, createElement(StructureSheet, { structure: structure({ claims }), today: TODAY, heading: null })));
const imported = { level: "importe", confirmedOn: null, sourceDate: "2026-03-01" } as const;

describe("fiche affichée", () => {
  it("une valeur importée dit sa source et sa date, et le bloc dit qu'AlpiSafe n'a rien vérifié", () => {
    const html = render(claim({ field: "capacite", value: "8", ...imported }));
    expect(html).toContain("8 places<small>OpenStreetMap, fiche modifiée le 1er mars 2026</small>");
    expect(html).toContain("Valeurs reprises de la source, non vérifiées par AlpiSafe.");
  });

  it("horaires : une règle par ligne ; un texte illisible reste entier", () => {
    const hours = (value: string) => render(claim({ field: "periodeHabituelle", value, ...imported }));
    expect(hours("Mo-Tu off; We-Su")).toContain("<div>lundi et mardi, fermé</div><div>du mercredi au dimanche</div><small>");
    expect(hours("summer; 2028")).toContain("<div>summer; 2028</div><small>");
  });

  it("services inconnus : tous nommés, sur une seule ligne, après les valeurs connues", () => {
    const html = render(claim({ field: "douche", value: "oui", ...imported }));
    expect(html).toContain("<dt>Inconnu</dt><dd>capacité, eau potable, toilettes, poêle ou cheminée, matelas, repas, électricité et accès en fauteuil</dd>");
    expect(html.indexOf("<dt>Douche</dt>")).toBeLessThan(html.indexOf("<dt>Inconnu</dt>"));
    expect(html).not.toContain("<dt>Capacité</dt>");
  });

  it("état inconnu : dit une fois ; une fiabilité connue reste écrite", () => {
    const html = render(claim({ field: "reservation", value: "obligatoire", ...imported }));
    expect(html.match(/<strong>Inconnue?<\/strong>/g)).toHaveLength(6);
    expect(html).not.toContain("Aucune information");
    expect(html).toContain("À actualiser");
  });

  it("dernière confirmation : nomme ce qui a été vérifié", () => {
    const html = render(claim({ field: "douche", value: "oui", confirmedOn: "2026-05-01" }));
    expect(html).toContain("Douche : vérifié le 1er mai 2026, selon la source.");
  });

  it.each(["2026-03-01", "2020-03-01"])("site de la source (%s) : un lien, jamais l'adresse brute", (sourceDate) => {
    const html = render(claim({ field: "site", value: "https://exemple.test/refuge", ...imported, sourceDate }));
    expect(html).toContain('<a href="https://exemple.test/refuge" target="_blank" rel="noopener noreferrer">exemple.test</a>');
  });

  it("deux sites différents : chacun en lien, avec sa source et sa date", () => {
    const html = render(
      claim({ field: "site", value: "https://un.test/", ...imported }),
      claim({ field: "site", value: "https://deux.test", ...imported, sourceDate: "2026-02-01" }),
    );
    expect(html).toContain("Plusieurs sites indiqués");
    expect(html).not.toContain("Les sources se contredisent");
    for (const host of ["un.test", "deux.test"]) expect(html).toContain(`>${host}</a><small>OpenStreetMap, fiche modifiée le`);
  });

  it("un site écrit avec et sans barre finale : un seul lien", () => {
    const html = render(claim({ field: "site", value: "https://un.test/a/", ...imported }), claim({ field: "site", value: "https://un.test/a", ...imported }));
    expect(html.match(/href=/g)).toHaveLength(1);
    expect(html).not.toContain("Plusieurs sites");
  });

  it("anciennes valeurs différentes : toutes, la plus récente d'abord", () => {
    const html = render(
      claim({ field: "capacite", value: "44", ...imported, sourceDate: "2017-08-04" }),
      claim({ field: "capacite", value: "22", ...imported, sourceDate: "2023-11-04" }),
    );
    expect(html).toContain("Dernières informations, différentes selon les saisies : 22 places, OpenStreetMap, fiche modifiée le 4 novembre 2023 ; 44 places, OpenStreetMap, fiche modifiée le 4 août 2017.");
  });

  it("anciennes valeurs d'un état différentes : toutes ; une seule : comme avant", () => {
    const at = (value: string, sourceDate: string) => claim({ field: "reservation", value, ...imported, sourceDate });
    expect(render(at("obligatoire", "2026-04-21"), at("conseillee", "2026-07-03"))).toContain(
      "Dernières informations, différentes selon les saisies : Conseillée, OpenStreetMap, fiche modifiée le 3 juillet 2026 ; Obligatoire, OpenStreetMap, fiche modifiée le 21 avril 2026.");
    expect(render(at("conseillee", "2026-07-03"))).toContain("Dernière information : Conseillée, OpenStreetMap, fiche modifiée le 3 juillet 2026.");
  });

  it("une adresse qui n'est pas en https reste du texte", () => {
    for (const sourceDate of ["2026-03-01", "2020-03-01"]) {
      expect(render(claim({ field: "site", value: "http://exemple.test", ...imported, sourceDate }))).not.toContain("href");
    }
  });
});

describe("champs du modèle", () => {
  // Moins de 180 jours : la plus courte durée de validité du tableau.
  const label = (field: string, value: string) => render(claim({ field: field as "lits", value, ...imported, sourceDate: "2026-10-01" }));
  const source = "<small>OpenStreetMap, fiche modifiée le 1er octobre 2026</small>";

  it.each([
    ["lits", "24", "Lits indiqués", "24", null],
    ["capaciteHiver", "8", "Capacité du local d’hiver", "8 places", "Cela ne dit ni quand il est ouvert ni s’il y reste de la place."],
    ["cuisine", "oui", "Cuisine", "Oui", "La source ne dit pas si elle est en libre usage ni ce qu’elle contient."],
    ["cuisine", "non", "Cuisine", "Non", null],
    ["chiens", "admis", "Chiens", "Admis", "Cela ne dit rien des dortoirs ni des règles autour du lieu."],
    ["chiens", "non-admis", "Chiens", "Non admis", null],
    ["chiens", "laisse", "Chiens", "Tenus en laisse", "Cela ne dit rien des dortoirs ni des règles autour du lieu."],
    ["chiens", "sur-demande", "Chiens", "Sur demande", "Cela ne dit rien des dortoirs ni des règles autour du lieu."],
    ["especes", "acceptees", "Espèces", "Acceptées", null],
    ["especes", "uniquement", "Espèces", "Uniquement", null],
    ["carte", "oui", "Carte bancaire", "Oui", null],
    ["carte", "non", "Carte bancaire", "Non", null],
    ["nuitee", "payante", "Nuitée", "Payante", null],
    ["nuitee", "gratuite", "Nuitée", "Gratuite", "Une participation ou un don peut être demandé."],
    ["fermeACle", "oui", "Fermé à clé", "Oui", "La source ne dit pas comment obtenir la clé."],
    ["fermeACle", "non", "Fermé à clé", "Non", "Cela ne dit pas que le lieu est ouvert."],
    ["repas", "oui", "Repas", "Oui", "La source ne dit pas à quelles dates."],
    ["repas", "non", "Repas", "Non", null],
    ["reservationPossible", "oui", "Réservation possible", "Oui", null],
    ["reservationPossible", "non", "Réservation possible", "Non", null],
    ["reservationPossible", "membres", "Réservation possible", "Pour les membres seulement", "Cela ne dit pas que l’accès leur est réservé."],
    ["espaceHiverExistant", "oui", "Local d’hiver signalé", "Oui", "Cela ne dit pas qu’il est disponible."],
  ])("%s=%s : libellé, valeur, source, date et limite", (field, value, name, written, limit) => {
    expect(label(field, value)).toContain(`<dt>${name}</dt><dd>${written}${source}${limit ? `<small>${limit}</small>` : ""}</dd>`);
  });

  it("une valeur trop ancienne : « Inconnu », la dernière information, et aucune phrase de limite", () => {
    const html = render(claim({ field: "fermeACle", value: "oui", ...imported, sourceDate: "2024-03-01" }));
    expect(html).toContain("<dt>Fermé à clé</dt><dd>Inconnu<small>Dernière information : Oui, OpenStreetMap, fiche modifiée le 1er mars 2024.</small></dd>");
    expect(html).not.toContain("comment obtenir la clé");
  });

  it("capacité d'hiver à une place : au singulier", () => {
    expect(label("capaciteHiver", "1")).toContain("<dd>1 place<small>");
  });

  it("capacité d'hiver trop ancienne ou contredite : aucune phrase de limite", () => {
    const at = (value: string, sourceDate: string) => claim({ field: "capaciteHiver", value, ...imported, sourceDate });
    for (const html of [render(at("12", "2023-03-01")), render(at("12", "2026-03-01"), at("8", "2026-03-01"))]) {
      expect(html).toContain("<dt>Capacité du local d’hiver</dt>");
      expect(html).not.toContain("ni quand il est ouvert");
    }
  });

  it("local d'hiver « Non » avec une capacité : la contradiction est dite sous la capacité", () => {
    const denied = "La source se contredit : elle écrit aussi qu’il n’y a pas de local d’hiver.";
    const limit = "<small>Cela ne dit ni quand il est ouvert ni s’il y reste de la place.</small>";
    const capacity = claim({ field: "capaciteHiver", value: "12", ...imported });
    const room = (value: string) => claim({ field: "espaceHiverExistant", value, ...imported });
    expect(render(capacity, room("non"))).toContain(`12 places<small>OpenStreetMap, fiche modifiée le 1er mars 2026</small>${limit}<small>${denied}</small>`);
    expect(render(capacity, room("oui"))).not.toContain(denied);
    expect(render(capacity)).not.toContain(denied);
    expect(render(room("non"))).not.toContain(denied);
  });

  it("les champs ajoutés n'entrent pas dans la phrase « Inconnu »", () => {
    expect(render()).toContain("<dt>Inconnu</dt><dd>capacité, eau potable, douche, toilettes, poêle ou cheminée, matelas, repas, électricité et accès en fauteuil</dd>");
  });
});
