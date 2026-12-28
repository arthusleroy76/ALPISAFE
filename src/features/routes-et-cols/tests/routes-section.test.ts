import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RoutesSection from "@/features/routes-et-cols/composants/RoutesSection";
import type { RoadsNearby } from "@/features/routes-et-cols/composants/useRoads";
import type { RoadEvent } from "@/features/routes-et-cols/logique/events";
import { departmentsNear } from "@/features/routes-et-cols/logique/departments";

const NOW = Date.parse("2026-12-28T03:00:00+01:00");
const point = { lat: 45.05, lng: 6.4 };
const event = (id: string, extra: Partial<RoadEvent> = {}): RoadEvent => ({
  id, source: "bison", natures: ["closed"], road: "D000", place: null, text: ["Annonce fictive."], lang: "fr",
  start: NOW - 86_400_000, end: null, endAt: null, periods: null, published: NOW, emitter: "Direction fictive", points: [point], ...extra,
});

type Found = Partial<Extract<RoadsNearby["search"], { step: "found" }>["roads"]>;
const render = (roads: Found, { from = point, at = point } = {}) =>
  renderToStaticMarkup(createElement(RoutesSection, {
    point: at,
    roads: { find: async () => {}, search: { step: "found", from, askedAt: NOW, roads: { bison: null, ign: null, bolzano: null, ...roads } } },
  }));
const bison = (events: RoadEvent[], publishedAt = NOW) => ({ status: "ok" as const, publishedAt, events });
const status = (html: string) => /<p role="status"[^>]*>(.*?)<\/p>/.exec(html)?.[1];

describe("RoutesSection", () => {
  it("annonce le résultat dans une zone d'état : nombres, liste vide, fichier ancien ou caché, panne", () => {
    expect(status(render({ bison: bison([event("a"), event("b")]), ign: { status: "ok", list: [], truncated: false } }))).toBe("Bison Futé : 2 événements. IGN : aucune fermeture saisonnière notée.");
    expect(status(render({ bison: bison([], NOW - 3 * 3_600_000), ign: { status: "failed" } }))).toBe("Bison Futé : rien de publié, fichier ancien. IGN : pas de réponse.");
    expect(status(render({ bison: bison([event("a")], NOW - 7 * 3_600_000) }))).toBe("Bison Futé : liste non affichée, fichier de plus de 6 h.");
    expect(status(render({ bolzano: { status: "ok", events: [event("a", { source: "bolzano" })] } }))).toBe("Province de Bolzano : 1 annonce.");
  });

  it("n'attribue à Bolzano que ses propres annonces, et dit « Modifié le » pour elles seules", () => {
    const french = render({ bison: bison([event("a", { emitter: null })]) });
    expect(french).not.toContain("Province autonome de Bolzano");
    expect(french).toContain("Publié le 28 décembre 2026");
    const italian = render({ bolzano: { status: "ok", events: [event("a", { source: "bolzano", emitter: null })] } });
    expect(italian).toContain("Modifié le 28 décembre 2026 · Province autonome de Bolzano");
    expect(italian).not.toContain("Publié le");
    expect(italian).toContain("Les annonces sur les pistes cyclables ne sont pas reprises.");
  });

  it("n'annonce une réouverture prévisionnelle que si une date de fin est publiée", () => {
    const end = Date.parse("2027-05-28T10:00:00+02:00");
    expect(render({ bison: bison([event("a", { natures: ["winterClosed"] })]) })).not.toContain("prévisionnelle");
    const dated = render({ bison: bison([event("a", { natures: ["winterClosed"], end, endAt: end })]) });
    expect(dated).toContain("La date de réouverture est prévisionnelle.");
    expect(dated).toContain("Depuis le 27 décembre 2026 jusqu’au 28 mai 2027");
  });

  it("montre chaque texte dans son paragraphe", () => {
    expect(render({ bison: bison([event("a", { text: ["Premier.", "Second."] })]) })).toContain('<p lang="fr">Premier.</p><p lang="fr">Second.</p>');
  });

  it("plafonne à 10 et replie le reste, au singulier comme au pluriel", () => {
    const events = (count: number) => Array.from({ length: count }, (_, i) => event(`e${i}`));
    expect(render({ bison: bison(events(10)) })).not.toContain("<details");
    expect(render({ bison: bison(events(11)) })).toMatch(/<details class="more"><summary>Voir l’autre, plus loin<\/summary>/);
    expect(render({ bison: bison(events(12)) })).toContain("Voir les 2 autres, plus loin");
  });

  it("dit la liste vide de Bolzano sans parler des départements français", () => {
    const html = render({ bolzano: { status: "ok", events: [] } });
    expect(html).toContain("Ça ne veut pas dire que la route est ouverte.");
    expect(html).not.toContain("départements");
  });

  it("oublie la réponse quand le départ change", () => {
    const html = render({ bison: bison([event("a")]) }, { at: { lat: 45.5, lng: 6.4 } });
    expect(html).not.toContain("Annonce fictive.");
    expect(status(html)).toBe("");
  });
});

describe("liens", () => {
  const hrefs = (at: { lat: number; lng: number }) => [...render({}, { at }).matchAll(/href="([^"]+)"/g)].map((match) => match[1]);

  it("ne propose que les départements à moins de 30 km", () => {
    expect(departmentsNear({ lat: 45.05, lng: 6.4 })).toEqual(["savoie", "isere", "hautesAlpes"]);
    expect(departmentsNear({ lat: 46.0, lng: 6.5 })).toEqual(["savoie", "hauteSavoie"]);
    expect(departmentsNear({ lat: 42.735, lng: -0.01 })).toEqual([]);
  });

  it("donne les adresses vérifiées, et Bison Futé seul ailleurs en France", () => {
    expect(hrefs({ lat: 45.05, lng: 6.4 })).toEqual(["https://www.bison-fute.gouv.fr/", "https://savoie-route.fr/", "https://itinisere.fr/", "https://inforoute.hautes-alpes.fr/"]);
    expect(hrefs({ lat: 42.735, lng: -0.01 })).toEqual(["https://www.bison-fute.gouv.fr/"]);
    expect(render({}, { at: { lat: 42.735, lng: -0.01 } })).toContain("Les routes de col dépendent souvent du département : cherche son site d’information routière.");
    expect(hrefs({ lat: 46.5, lng: 11.35 })).toEqual(["https://traffico.provincia.bz.it/"]);
  });
});
