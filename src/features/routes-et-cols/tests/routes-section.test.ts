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
const show = (search: RoadsNearby["search"], at = point) => renderToStaticMarkup(createElement(RoutesSection, { point: at, roads: { find: async () => {}, search } }));
const render = (roads: Found, { from = point, at = point } = {}) =>
  show({ step: "found", from, askedAt: NOW, roads: { bison: null, ign: null, bolzano: null, navarre: null, osm: null, ...roads } }, at);
const bison = (events: RoadEvent[], publishedAt = NOW) => ({ status: "ok" as const, publishedAt, events });
const status = (html: string) => /<p role="status"[^>]*>(.*?)<\/p>/.exec(html)?.[1];

describe("RoutesSection", () => {
  it("annonce le résultat dans une zone d'état : nombres, liste vide, fichier ancien ou caché, panne", () => {
    const open = "Ça ne veut pas dire que la route est ouverte.";
    expect(status(render({ bison: bison([event("a"), event("b")]), ign: { status: "ok", list: [], truncated: false } }))).toBe(`Bison Futé : 2 événements. IGN : aucune fermeture saisonnière notée. ${open}`);
    expect(status(render({ bison: bison([], NOW - 3 * 3_600_000), ign: { status: "failed" } }))).toBe(`Bison Futé : rien de publié à moins de 30 km, fichier ancien. IGN : pas de réponse. ${open}`);
    expect(status(render({ bolzano: { status: "ok", events: [] } }))).toBe(`Province de Bolzano : aucune annonce reprise ici. ${open}`);
    expect(status(render({ bolzano: { status: "failed" } }))).toBe("Province de Bolzano : pas de réponse.");
    const closure = (road: string) => ({ road, periods: [{ cycle: "Hiver" }], distanceM: 1000, modified: null });
    expect(status(render({ ign: { status: "ok", list: [closure("D1"), closure("D2")], truncated: false } }))).toBe("IGN : 2 fermetures saisonnières.");
    expect(status(render({ bison: bison([event("a")], NOW - 7 * 3_600_000) }))).toBe("Bison Futé : liste non affichée, fichier de plus de 6 h.");
    expect(status(render({ bolzano: { status: "ok", events: [event("a", { source: "bolzano" })] } }))).toBe("Province de Bolzano : 1 annonce.");
  });

  it("ne compte que ce qui vaut maintenant autour du départ", () => {
    const [far, over] = [{ points: [{ lat: 46.05, lng: 6.4 }] }, { end: NOW - 1, endAt: NOW - 1 }];
    expect(status(render({ bison: bison([event("a"), event("loin", far), event("fini", over)]) }))).toBe("Bison Futé : 1 événement.");
    const italian = (id: string, extra = {}) => event(id, { source: "bolzano", ...extra });
    expect(status(render({ bolzano: { status: "ok", events: [italian("a"), italian("loin", far), italian("fini", over)] } }))).toBe("Province de Bolzano : 1 annonce.");
  });

  it("dit la lecture en cours", () => {
    expect(status(show({ step: "asking", from: point }))).toBe("Lecture des sources…");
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
    expect(render({ bison: bison(events(11)) })).toMatch(/<details class="more"><summary class="button button-quiet button-petit">Voir l’autre<\/summary>/);
    expect(render({ bison: bison(events(12)) })).toContain(">Voir les 2 autres</summary>");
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
    // Annecy, Thônes et Megève sont à plus de 50 km de l'Isère ; Morestel, au nord-ouest, y est.
    for (const [lat, lng] of [[45.899, 6.129], [45.881, 6.325], [45.857, 6.617]]) expect(departmentsNear({ lat, lng })).toEqual(["savoie", "hauteSavoie"]);
    expect(departmentsNear({ lat: 45.677, lng: 5.468 })).toContain("isere");
    // Bordeaux et le Pô : à la latitude des Alpes, loin de tout département relié.
    for (const lng of [-0.58, 9.5]) expect(departmentsNear({ lat: 44.84, lng })).toEqual([]);
  });

  it("donne les adresses vérifiées, et Bison Futé seul ailleurs en France", () => {
    expect(hrefs({ lat: 45.05, lng: 6.4 })).toEqual(["https://www.bison-fute.gouv.fr/", "https://savoie-route.fr/", "https://itinisere.fr/", "https://inforoute.hautes-alpes.fr/"]);
    expect(hrefs({ lat: 42.735, lng: -0.01 })).toEqual(["https://www.bison-fute.gouv.fr/"]);
    expect(hrefs({ lat: 45.923, lng: 6.87 })).toEqual(["https://www.bison-fute.gouv.fr/", "https://savoie-route.fr/", "https://www.inforoute74.fr/"]);
    expect(hrefs({ lat: 46.55, lng: 7.98 })).toEqual(["https://www.tcs.ch/fr/tools/inforoute-situation-trafic/cols-en-suisse.php"]);
    expect(hrefs({ lat: 46.5, lng: 11.35 })).toEqual(["https://traffico.provincia.bz.it/"]);
  });

  it("renvoie au site du département partout en France, car un voisin relié ne couvre pas le sien, et nulle part ailleurs", () => {
    const advice = "Les routes de col dépendent souvent du département : cherche son site d’information routière.";
    for (const at of [{ lat: 42.735, lng: -0.01 }, { lat: 44.387, lng: 6.652 }]) expect(render({}, { at })).toContain(advice);
    for (const at of [{ lat: 46.5, lng: 11.35 }, { lat: 46.55, lng: 7.98 }]) expect(render({}, { at })).not.toContain(advice);
  });
});
