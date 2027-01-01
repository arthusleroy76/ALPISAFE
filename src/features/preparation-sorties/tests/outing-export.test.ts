import { buildSynthesis } from "@/features/preparation-sorties/logique/sortie/synthesis";
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getDirection } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";
import { describeGlacierChanges, SWISS_INVENTORY, type GlacierData } from "@/features/climat-glaciers/glacier-changes";
import { parseGpx } from "@/shared/gpx/parse";
import type { RouteOrigin } from "@/shared/gpx/types";
import { checkpointsFromFile } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { EMPTY_DETAILS } from "@/features/preparation-sorties/logique/sortie/details";
import { buildGpx, fileSlug } from "@/features/preparation-sorties/logique/sortie/export-gpx";
import { EMPTY_RATING } from "@/features/preparation-sorties/logique/sortie/rating";
import { DEFAULT_TIMING } from "@/features/preparation-sorties/logique/sortie/schedule";
import { synthesisHtml } from "@/features/preparation-sorties/logique/sortie/sheet-synthesis";
import { buildSheet, type SheetInput } from "@/features/preparation-sorties/logique/sortie/sheet";
import { EMPTY_PLAN_B } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { ROUTES_WARNING } from "@/features/itineraires/logique/warning";
import { buildProfile } from "@/shared/trace/profile";
import { frAtelier } from "@/shared/i18n/fr-atelier";

const fixture = (name: string) => parseGpx(readFileSync(`tests/fixtures/${name}`, "utf8"));
const climb = fixture("montee-fictive.gpx");
const samples = buildProfile(climb.segments);
const fromFile = checkpointsFromFile(samples, climb.waypoints).checkpoints;
const added = { id: "ajout-1", index: 3, name: "Lac <fictif> & \"vue\"", origin: "ajout" as const };

// Les heures du soleil de la fiche sont celles de l'appareil : le test les fixe.
const zone = process.env.TZ;
beforeAll(() => { process.env.TZ = "Europe/Paris"; });
afterAll(() => { process.env.TZ = zone; });

describe("export GPX", () => {
  it("sur plusieurs jours, ajoute les étapes par jour avec leurs durées, sans rien dire du repos", () => {
    const html = buildSheet({ ...input, details: { ...input.details, days: "2" }, nights: [fromFile[0].id] });
    expect(html).toContain("<h2>Étapes par jour</h2>");
    expect(html).toContain("Col fictif");
    expect(html).toContain("Marche estimée");
    expect(html).toContain("Départ noté");
    expect(html).toContain("Arrivée estimée");
    expect(buildSheet({ ...input, details: { ...input.details, days: "2" } })).toContain("La trace n’est pas découpée par jour");
    expect(buildSheet(input)).not.toContain("Étapes par jour");
  });
  it("écrit l'heure de départ de chaque jour et l'arrivée qui en découle, ou dit qu'elles manquent", () => {
    const two = { ...input, details: { ...input.details, days: "2" }, nights: [fromFile[0].id] };
    const without = read(buildSheet(two));
    expect(without).toMatch(/non noté/);
    expect(without).toMatch(/non estimée/);
    const text = read(buildSheet({ ...two, dayStarts: ["07:30", "06:00"] }));
    expect(text).toMatch(/7 h 30/);
    expect(text).toMatch(/6 h 00/);
    expect(text).toMatch(/Arrivée estimée/);
    expect(text).not.toMatch(/arrivée garantie|à l'heure|sûr/i);
  });
  it("reprend les refuges notés avec le jour de la copie, sans lien, avec l'attribution, et sans dire « ouvert »", () => {
    const html = buildSheet({ ...input, huts: [{ id: 7, name: "Refuge <fictif>", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: "https://www.refuges.info/point/7/", keptOn: "2026-12-01" }] });
    expect(html).toContain("<h2>Refuges et abris notés</h2>");
    expect(html).toContain("Refuge &lt;fictif&gt; : refuge gardé");
    expect(html).toMatch(/copié le [^)]*1(er)? décembre 2026/);
    expect(html).toContain("© Les contributeurs de Refuges.info, licence CC BY-SA 2.0");
    expect(html).not.toContain("refuges.info/point");
    expect(html).not.toContain("<a ");
    expect(buildSheet(input)).not.toContain("Refuges et abris notés");
  });
  it("crédite chaque source présente dans les refuges notés, et elles seules, toujours sans lien", () => {
    const place = { id: "r00000000000a", name: "Cabane fictive", kind: "Cabane", altitude: 2100, places: 12, state: null, link: null, keptOn: "2026-12-01" };
    const hut = { id: 7, name: "Refuge fictif", kind: "refuge gardé", altitude: 2450, places: 40, state: null, link: null, keptOn: "2026-12-01" };
    const alone = buildSheet({ ...input, huts: [place] });
    expect(read(alone)).toMatch(/Cabane fictive : Cabane · 2.100 m · 12 places indiquées \(copié le/);
    expect(alone).toContain("© les contributeurs d’OpenStreetMap, licence ODbL 1.0");
    expect(alone).toContain("opendatacommons.org/licenses/odbl/1-0/");
    expect(alone).not.toMatch(/Refuges\.info|CC BY-SA 2\.0/);
    expect(alone).not.toContain("<a ");
    const both = buildSheet({ ...input, huts: [hut, place] });
    expect(both).toContain("Fiches refuges.info : faits copiés, © Les contributeurs de Refuges.info, licence CC BY-SA 2.0");
    expect(both).toContain("licence ODbL 1.0");
    expect(buildSheet({ ...input, huts: [hut] })).not.toContain("ODbL 1.0");
  });
  it("fiche imprimable d'un sentier public : attribution, licence et sens de la date", () => {
    const origin = {
      source: "off" as const, id: 200000001, name: "Sentier", pageUrl: "https://data.haute-garonne.fr/x#200000001",
      licence: { name: "Conseil départemental de la Haute-Garonne (Licence Ouverte 2.0)", url: "https://www.etalab.gouv.fr/x", attributionUrl: "https://data.haute-garonne.fr/x#200000001" },
      modified: "2026-12-27", copied: "2026-12-28", grades: [], cut: false, gaps: false, unordered: true,
    };
    const html = buildSheet({ ...input, gpx: { ...climb, origin } });
    expect(html).toContain("Conseil départemental de la Haute-Garonne (Licence Ouverte 2.0)");
    expect(html).toContain("Jeu mis à jour le");
    expect(html.split("la source ne donne ni leur ordre ni leur sens").length).toBe(2);
  });
  it("se relit avec la même trace, les repères du fichier et les points ajoutés", () => {
    const read = parseGpx(buildGpx({ name: "Boucle <fictive> & co", gpx: climb, checkpoints: [...fromFile, added] }));
    expect(read.name).toBe("Boucle <fictive> & co");
    expect(read.segments.map((s) => [s.source, s.points])).toEqual(climb.segments.map((s) => [s.source, s.points]));
    // Les repères du fichier, même lointains, une seule fois chacun, puis le point ajouté.
    expect(read.waypoints.map((w) => w.name)).toEqual(["Col fictif", "Repère lointain", added.name]);
    expect(read.waypoints[2]).toMatchObject({ lat: samples[3].lat, lon: samples[3].lon, ele: samples[3].ele });
  });
  it("garde les coupures, et laisse en route les lignes droites", () => {
    for (const name of ["deux-segments-fictif.gpx", "ligne-fictive.gpx", "sans-altitude-fictif.gpx"]) {
      const gpx = fixture(name);
      const read = parseGpx(buildGpx({ name: "x", gpx, checkpoints: [] }));
      expect(read.segments.map((s) => ({ source: s.source, points: s.points })), name).toEqual(gpx.segments.map((s) => ({ source: s.source, points: s.points })));
    }
    const route = parseGpx('<gpx><rte><rtept lat="45" lon="6"/><rtept lat="45.1" lon="6.1"/></rte></gpx>');
    const text = buildGpx({ name: "r", gpx: route, checkpoints: [] });
    expect(text).toContain("<rte>");
    expect(text).not.toContain("<trk>");
    expect(text).toContain("pas un chemin vérifié");
  });
  it("écarte les caractères que XML refuse et n'invente ni altitude ni heure", () => {
    const text = buildGpx({ name: "a\u0001b", gpx: fixture("sans-altitude-fictif.gpx"), checkpoints: [] });
    expect(text).toContain("<name>ab</name>");
    expect(text).not.toContain("<ele>");
    expect(text).not.toContain("<time>");
  });
  it("donne un nom de fichier simple", () => {
    expect(fileSlug("  Pointe d’Été / n°2 : l'été !  ")).toBe("pointe-d-ete-n-2-l-ete");
    expect(fileSlug("***")).toBe("sortie");
    expect(fileSlug("a".repeat(90))).toHaveLength(60);
  });
});

const input: SheetInput = {
  title: "Montée fictive",
  demo: false,
  madeOn: "2026-11-30",
  gpx: climb,
  checkpoints: fromFile,
  timing: { ...DEFAULT_TIMING, start: "07:00" },
  planB: { checkpoint: fromFile[0].id, limit: "08:00", note: "Retour <b>par</b> le même chemin" },
  rating: EMPTY_RATING,
  details: { area: "", date: "2026-12-05", days: "", participants: ["Sam Fictif", "Alix Fictif"], checks: { "Sam Fictif": { dva: "declare", sonde: "non-fait" } } },
  variant: null,
  includeNames: false,
  checklist: [],
  pack: [],
  huts: [],
  nights: [],
  dayStarts: [],
};
/** Le texte tel qu'il se lit, sans les balises. */
const read = (html: string) => html.replace(/<style[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("fiche avec la synthèse : ce qu'elle ne reprend pas", () => {
  const synthesis = buildSynthesis({
    gpx: climb, now: 0, available: { weather: false, webcams: false }, weather: null,
    avalanche: { entries: [], withoutBulletin: [], unreachable: [], frenchMassifMissing: false }, aspects: { status: "unknown" },
    huts: [], webcams: { step: "not-loaded" }, toVerify: [],
  });
  const sentence = "Parkings, transports, routes et zones protégées ne sont pas repris sur cette fiche : vérifie-les avant de partir.";

  it("le dit une fois, près de la note de la synthèse ; rien sans synthèse", () => {
    const text = read(buildSheet({ ...input, synthesisSection: synthesisHtml(synthesis) }));
    expect(text.split(sentence)).toHaveLength(2);
    expect(text.indexOf(sentence) - text.indexOf("redemande les infos le jour du départ")).toBeLessThan(100);
    expect(read(buildSheet(input))).not.toContain(sentence);
  });
});

describe("fiche de préparation", () => {
  it("écrit « Faite », jamais « Reportée », pour une sortie faite", () => {
    const text = read(buildSheet({ ...input, status: "faite" }));
    expect(text).toContain("État Faite");
    expect(text).not.toContain("Reportée");
  });

  it("reprend la checklist avec l'état de chaque ligne, sans jamais la dire complète", () => {
    const html = buildSheet({ ...input, checklist: [{ label: "Frontale <b>", done: true }, { label: "Eau", done: true }, { label: "Carte", done: false }] });
    const text = read(html);
    expect(html).toContain("<h2>Checklist</h2>");
    expect(html).toContain("Frontale &lt;b&gt;");
    expect(text).toMatch(/☒ Frontale[^☒☐]*cochée/);
    expect(text).toMatch(/☐ Carte · à cocher/);
    expect(text).toContain("2 sur 3 cochées");
    expect(text).toContain("AlpiSafe ne sait pas ce qu’il faut emporter");
    expect(text).not.toMatch(/sac (est )?complet|tu es prêt/i);
  });
  it("reprend le sac avec ce qui est pesé, estimé ou sans poids, sans jamais le juger", () => {
    const pack = [
      { name: "Corde <60 m>", weight: { grams: 3100, basis: "pese" as const }, count: 1 },
      { name: "Gourde", weight: { grams: 500, basis: "estime" as const }, count: 2 },
      { name: "Gants", weight: null, count: 1 },
    ];
    const html = buildSheet({ ...input, pack });
    const text = read(html);
    expect(html).toContain("<h2>Sac et poids</h2>");
    expect(html).toContain("Corde &lt;60 m&gt;");
    expect(text).toMatch(/Corde &lt;60 m&gt; 1 3,1 kg pesé/);
    expect(text).toMatch(/Gourde 2 1,0 kg estimé/);
    expect(text).toMatch(/Gants 1 poids non renseigné/);
    expect(text).toContain("Pesé : 3,1 kg · estimé : 1,0 kg · 1 ligne sans poids, non comptée");
    expect(text).toContain("Poids saisis par toi");
    expect(text).not.toMatch(/sac (est )?(complet|léger|prêt)|tu es prêt/i);
  });
  it("se met en page pour l'impression : marges A4, titres jamais seuls en bas de page", () => {
    const html = buildSheet(input);
    expect(html).toContain("@page{size:A4;margin:14mm}");
    expect(html).toContain("h2,h3{break-after:avoid}");
    expect(html).toContain("thead{display:table-header-group}");
  });
  it("n'ajoute aucune section quand le sac est vide", () => {
    expect(buildSheet(input)).not.toContain("Sac et poids");
  });
  it("n'ajoute aucune section quand la checklist est vide", () => {
    expect(buildSheet(input)).not.toContain("Checklist");
  });
  it("rassemble la sortie en disant ce qui est calculé, estimé et saisi", () => {
    const text = read(buildSheet(input));
    expect(text).toContain("Montée fictive");
    expect(text).toContain("samedi 5 décembre 2026");
    expect(text).toContain("Calculé depuis le fichier");
    expect(text).toContain("Marche estimée : 3 h, hors pauses et manipulations.");
    expect(text).toContain("Arrivée estimée vers 10 h 00");
    expect(text).toContain("Col fictif");
    expect(text).toContain("vers 9 h 15");
    expect(text).toContain("La durée la plus longue de l’horaire estimé atteint ou dépasse ta limite");
    expect(text).toContain("Non coté");
    expect(text).toContain("Estimation, pas une promesse");
    expect(text).toContain("AlpiSafe n’a vérifié ni la météo, ni le bulletin d’avalanche");
    expect(text).not.toMatch(/\bsûr\b|sans danger|feu vert/i);
  });
  it("est un fichier autonome, sans script, où la saisie reste du texte", () => {
    const html = buildSheet({ ...input, title: "<script>alert(1)</script>" });
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toContain("<script>");
    expect(html).not.toMatch(/<b>par<\/b>|src=|href=/);
    expect(html).toContain("&lt;script&gt;");
  });
  it("explique la cotation et cite son référentiel, adresse en toutes lettres", () => {
    const html = buildSheet({ ...input, rating: { activity: "ski", scale: "cas-ski", grade: "AD", source: "Topo fictif", year: "2019" } });
    const text = read(html);
    expect(text).toContain("AD · Ski de randonnée");
    expect(text).toContain("35°");
    expect(text).toContain("Échelle CAS pour courses à ski");
    expect(text).toContain("5 septembre 2012");
    expect(text).toContain("consultée le 30 novembre 2026");
    expect(text).toContain("Information ancienne : source de 2019 (7 ans)");
    expect(text).toContain("https://www.sac-cas.ch/");
    expect(html).not.toMatch(/src=|href=/);
    expect(text).not.toMatch(/\bsûr\b|sans danger|feu vert/i);
    const odd = read(buildSheet({ ...input, rating: { activity: "ski", scale: "cas-ski", grade: "5.3", source: "", year: "" } }));
    expect(odd).toContain("À vérifier");
  });
  it("montre les crans du degré, dans les gris du site, avec leur place écrite, imprimables", () => {
    const html = buildSheet({ ...input, rating: { activity: "ski", scale: "cas-ski", grade: "AD", source: "Topo fictif", year: "2025" } });
    expect(read(html)).toContain("3 sur 7");
    expect(html.match(/<i class="g3"><\/i>/g)).toHaveLength(3);
    expect(html.match(/<i><\/i>/g)).toHaveLength(4);
    // Le bord remplit le cran : il s'imprime même sans les fonds.
    const { grades } = getDirection(ACTIVE_DIRECTION).light;
    grades.forEach((color, i) => expect(html).toContain(`.crans .g${i + 1}{border:6px solid ${color}}`));
    expect(buildSheet(input)).not.toContain('<span class="crans"');
  });
  it("ne reprend les prénoms que sur demande", () => {
    expect(buildSheet(input)).not.toContain("Sam Fictif");
    expect(read(buildSheet(input))).toContain("2 personnes (prénoms non repris)");
    expect(read(buildSheet({ ...input, includeNames: true }))).toContain("Sam Fictif, Alix Fictif");
    // Sans prénoms, les déclarations restent, rattachées à « Personne 1 », « Personne 2 ».
    const anonymous = read(buildSheet(input));
    expect(anonymous).toContain("Personne 1 : DVA : déclaré, pelle : non renseignée, sonde : non faite");
    expect(anonymous).toContain("Personne 2 : DVA : non renseigné, pelle : non renseignée, sonde : non renseignée");
    expect(anonymous).toContain("Déclaré par les participants, non vérifié par AlpiSafe");
    expect(read(buildSheet({ ...input, includeNames: true }))).toContain("Sam Fictif : DVA : déclaré");
  });
  it("dit d'où vient un tracé d'itinéraire en ligne, avec l'avertissement, la date, la licence et le lien", () => {
    const origin: RouteOrigin = {
      source: "c2c", id: 845733, name: "Refuge <fictif>", pageUrl: "https://www.camptocamp.org/routes/845733",
      licence: { name: "CC BY-SA", url: "https://creativecommons.org/licenses/by-sa/3.0/", attributionUrl: "https://www.camptocamp.org/routes/history/845733/fr" },
      modified: "2020-11-06", copied: "2026-12-08", grades: [{ scale: "T (CAS)", value: "T3" }], cut: false, gaps: true,
    };
    const html = buildSheet({ ...input, gpx: { ...climb, origin } });
    const text = read(html);
    expect(text).toContain("Provenance du tracé");
    expect(text).toContain(ROUTES_WARNING);
    expect(text).toContain("Itinéraire © contributeurs de camptocamp.org, CC BY-SA");
    expect(text).toContain("https://www.camptocamp.org/routes/history/845733/fr");
    expect(text).toContain("https://www.camptocamp.org/routes/845733");
    // Les dates de la source s'écrivent comme dans l'application : sans jour de la semaine.
    expect(text).toContain("Fiche modifiée le 6 novembre 2020 (ancienne)");
    expect(text).toMatch(/Copié dans AlpiSafe le\s*8 décembre 2026/);
    expect(text).not.toContain("vendredi 6 novembre 2020");
    expect(text).toContain("T3 · T (CAS)");
    expect(text).toContain("Tracé discontinu : vérifie sur la carte");
    expect(text).not.toContain("seule la partie autour de la zone cherchée est chargée");
    expect(html).toContain("Refuge &lt;fictif&gt;");
    expect(html).not.toContain("<a ");

    const osm = read(buildSheet({ ...input, variant: { gpx: { ...climb, origin: { ...origin, source: "osm", modified: null, grades: [], cut: true, gaps: false } } } }));
    expect(osm).toContain("© contributeurs OpenStreetMap, ODbL");
    expect(osm).toContain("Date de modification inconnue");
    expect(osm).toContain("seule la partie autour de la zone cherchée est chargée");
  });
  it("chemin OpenStreetMap coté : échelle, limites et date écrites dans la fiche", () => {
    const origin: RouteOrigin = {
      source: "osm-way", id: 441792850, name: "Sauce Myrtille", pageUrl: "https://www.openstreetmap.org/way/441792850",
      licence: { name: "ODbL", url: "https://opendatacommons.org/licenses/odbl/1-0/", attributionUrl: "https://www.openstreetmap.org/copyright" },
      modified: "2024-05-02", copied: "2026-12-28", grades: [{ scale: "piste:difficulty (OpenStreetMap)", value: "intermediate" }], cut: false, gaps: false,
    };
    const sheetFor = (changes: Partial<RouteOrigin> = {}) => read(buildSheet({ ...input, gpx: { ...climb, origin: { ...origin, ...changes } } }));
    const contributed = "Cotation saisie par un contributeur. Elle ne dit rien de la neige ni du danger d’avalanche.";
    expect(sheetFor()).toContain("intermediate (OpenStreetMap) : le wiki OSM le rapproche de AD, échelle à ski du CAS");
    expect(sheetFor()).toContain(contributed);
    expect(sheetFor()).toContain("Chemin modifié dans OpenStreetMap le 2 mai 2024. Ce n’est pas la date d’un relevé sur le terrain.");
    expect(sheetFor()).toContain("À ski, cette ligne ne tient compte ni de la neige");
    expect(sheetFor({ grades: [] })).not.toContain(contributed);
    // Sans date, rien à préciser sur elle.
    expect(sheetFor({ modified: null })).toContain("Date de modification inconnue");
    expect(sheetFor({ modified: null })).not.toContain("la date d’un relevé");
  });
  it("nomme les contributeurs camptocamp, sinon renvoie vers la page", () => {
    const origin: RouteOrigin = {
      source: "c2c", id: 845733, name: "Refuge", pageUrl: "https://www.camptocamp.org/routes/845733",
      licence: { name: "CC BY-SA", url: "https://creativecommons.org/licenses/by-sa/3.0/", attributionUrl: "https://www.camptocamp.org/routes/history/845733/fr" },
      modified: "2020-11-06", copied: "2026-12-08", grades: [], cut: false, gaps: false, authors: ["Alice <a>", "Bruno"],
    };
    const html = buildSheet({ ...input, gpx: { ...climb, origin } });
    expect(html).toContain('<tr><th scope="row">Contributeurs</th><td>Alice &lt;a&gt;, Bruno</td></tr>');
    const sheetFor = (changes: Partial<RouteOrigin>) => read(buildSheet({ ...input, gpx: { ...climb, origin: { ...origin, ...changes } } }));
    expect(sheetFor({ authors: undefined })).toContain("Contributeurs noms non lus, voir « Historique et auteurs »");
    expect(sheetFor({ source: "osm" })).not.toContain("Contributeurs ");
    // Licence, page et noms : une fois chacun, dans le tableau.
    expect(read(html).split("https://www.camptocamp.org/routes/845733 ")).toHaveLength(2);
  });
  it("sans origine, la fiche reste exactement celle d'avant", () => {
    const expected = readFileSync("tests/fixtures/montee-fictive.sheet.html", "utf8");
    expect(buildSheet({ ...input, variant: { gpx: fixture("ligne-fictive.gpx") } })).toBe(expected);
  });
  it("sur plusieurs jours, ne donne aucune heure de passage", () => {
    const text = read(buildSheet({ ...input, details: { ...EMPTY_DETAILS, days: "2" } }));
    expect(text).toContain("pas d’heures de passage");
    expect(text).not.toContain("vers 9 h 15");
    // Sans les nuits, la trace n'est pas découpée par jour.
    expect(text).toContain("ni durée ni arrivée par journée");
    expect(text).not.toMatch(/Arrivée estimée.*\d+ h \d\d/);
    expect(text).not.toContain("atteint ou dépasse ta limite");
  });
  it("sans altitude ou avec une saisie fausse, dit pourquoi il n'y a pas d'horaire", () => {
    const flat = fixture("sans-altitude-fictif.gpx");
    expect(read(buildSheet({ ...input, gpx: flat, checkpoints: [], planB: EMPTY_PLAN_B }))).toContain("Pas d’horaire estimé : ce fichier n’a pas d’altitude");
    expect(read(buildSheet({ ...input, timing: { ...input.timing, pause: "-3" } }))).toContain("Horaire non calculé : une saisie est hors bornes");
  });
  it("signale la trace fictive et compare la variante", () => {
    const variant = { gpx: fixture("ligne-fictive.gpx") };
    const text = read(buildSheet({ ...input, demo: true, variant }));
    expect(text).toContain("Trace fictive de démonstration");
    expect(text).toContain("Variante");
    expect(text).toContain("Principale");
    expect(text).toContain("Difficulté publiée");
    expect(text).toContain("Non coté Cela ne veut pas dire facile.");
    expect(text).toContain("Pente la plus forte (sur 100 m)");
    // Les points des fixtures sont très espacés : leurs valeurs se disent « à vérifier ».
    expect(text).toContain("4,0 km à vérifier points très espacés");
    expect(text).toContain("Fermetures officielles : donnée indisponible");
    expect(text).toContain("AlpiSafe ne classe pas les deux traces");
    expect(text).not.toMatch(/\bsûr\b|sans danger|feu vert/i);
  });
  it("garde la provenance d'un itinéraire en ligne à l'export", () => {
    const origin = {
      source: "osm" as const, id: 42, name: "Sentier <fictif>", pageUrl: "https://www.openstreetmap.org/relation/42",
      licence: { name: "ODbL", url: "https://opendatacommons.org/licenses/odbl/", attributionUrl: "https://www.openstreetmap.org/relation/42" },
      modified: null, copied: "2026-12-08", grades: [{ scale: "T (CAS)", value: "T2" }], cut: true, gaps: false,
    };
    const withOrigin = { ...climb, origin };
    expect(parseGpx(buildGpx({ name: "Sentier", gpx: withOrigin, checkpoints: [] })).origin).toEqual(origin);
  });
  it("écrit une sortie sans origine octet pour octet comme avant", () => {
    const expected = readFileSync("tests/fixtures/montee-fictive.export.gpx", "utf8");
    expect(buildGpx({ name: "Montée fictive", gpx: climb, checkpoints: [] })).toBe(expected);
  });
  it("relit une apostrophe dans le nom d'un repère et d'une trace", () => {
    const gpx = { ...climb, name: "Col d'Arsine", waypoints: [{ lat: 45, lon: 6, ele: null, name: "Refuge d'Arsine" }] };
    const back = parseGpx(buildGpx({ name: "Col d'Arsine", gpx, checkpoints: [] }));
    expect(back.name).toBe("Col d'Arsine");
    expect(back.waypoints[0].name).toBe("Refuge d'Arsine");
  });
});

describe("« Ce qui a changé »", () => {
  // La trace de montée fictive est hors de la zone suisse des glaciers ; ces points y entrent, autour de (46,0 ; 7,6).
  const inSwissGlacierArea = { ...climb, segments: [{ source: "track" as const, name: null, points: [
    { lat: 46.0, lon: 7.6, ele: 1000, time: null },
    { lat: 46.001, lon: 7.601, ele: 1050, time: null },
  ] }] };
  const base = { ...input, gpx: inSwissGlacierArea, checkpoints: [], planB: EMPTY_PLAN_B };
  const nearby = { type: "Polygon" as const, coordinates: [[[7.59, 45.999], [7.61, 45.999], [7.61, 46.002], [7.59, 46.002], [7.59, 45.999]]] };
  const faraway = { type: "Polygon" as const, coordinates: [[[8.3, 46.5], [8.32, 46.5], [8.32, 46.52], [8.3, 46.52], [8.3, 46.5]]] };

  it("hors du cadre suisse des glaciers, dit qu'aucune donnée n'est branchée", () => {
    const text = read(buildSheet(input));
    expect(text).toContain("Ce qui a changé");
    expect(text).toContain("AlpiSafe ne lit que les contours des glaciers de Suisse et du Haut-Adige");
  });
  it("dans le cadre suisse des glaciers sans fichiers lus, dit que les contours n'ont pas pu être lus", () => {
    const text = read(buildSheet({ ...base }));
    expect(text).toContain("Les contours n’ont pas pu être lus");
  });
  it("dans le cadre suisse des glaciers sans glacier à 2 km, le dit sans rien d'autre", () => {
    const glaciers: GlacierData = { inventory: SWISS_INVENTORY, old: [{ id: "Z9", geometry: faraway }], new: [], fronts: {} };
    const text = read(buildSheet({ ...base, glacierChanges: describeGlacierChanges(base.gpx, [glaciers]) }));
    expect(text).toContain("Aucun glacier à 2 km ou moins");
  });
  it("donne la ligne d'un glacier apparié à 2 km ou moins, avec les phrases de source et de prudence", () => {
    const glaciers: GlacierData = { inventory: SWISS_INVENTORY, old: [{ id: "Z9", geometry: nearby }], new: [{ id: "Z9", name: "Glacier Fictif", areaKm2: 0.5, geometry: nearby }], fronts: {} };
    const text = read(buildSheet({ ...base, glacierChanges: describeGlacierChanges(base.gpx, [glaciers]) }));
    expect(text).toMatch(/Glacier Fictif : 1973 \d,\d km², 2023 0,5 km²/);
    expect(text).toContain("GLAMOS");
    expect(text).toContain("Un contour ne dit rien du passage praticable aujourd’hui");
    expect(text).not.toMatch(/\bsûr\b|sans danger|feu vert/i);
  });
});

describe("« À vérifier »", () => {
  it("dit que la cotation n'est pas précisée", () => {
    expect(read(buildSheet(input))).toContain("Cotation non précisée");
  });
  it("dit que la cotation est saisie sans source", () => {
    const rating = { activity: "ski" as const, scale: "cas-ski" as const, grade: "AD", source: "", year: "" };
    expect(read(buildSheet({ ...input, rating }))).toContain("Cotation saisie sans indiquer sa source");
  });
  it("dit que la source de la cotation est ancienne", () => {
    const rating = { activity: "ski" as const, scale: "cas-ski" as const, grade: "AD", source: "Topo fictif", year: "2019" };
    expect(read(buildSheet({ ...input, rating }))).toContain("Information ancienne");
  });
  it("dit qu'un degré ne s'écrit pas comme ceux du référentiel", () => {
    const rating = { activity: "ski" as const, scale: "cas-ski" as const, grade: "5.3", source: "Topo fictif", year: "2025" };
    expect(read(buildSheet({ ...input, rating }))).toContain("ne s’écrit pas comme les degrés de ce référentiel");
  });
  it("dit que l'altitude manque ou est partielle", () => {
    const entities = (text: string) => text.replace(/'/g, "&#39;");
    expect(read(buildSheet({ ...input, gpx: { ...climb, warnings: [{ code: "no-elevation" as const }] } }))).toContain(entities(frAtelier.gpxWarnings["no-elevation"]));
    expect(read(buildSheet({ ...input, gpx: { ...climb, warnings: [{ code: "partial-elevation" as const }] } }))).toContain(entities(frAtelier.gpxWarnings["partial-elevation"]));
  });
  it("dit la date de modification d'un itinéraire en ligne, ancienne ou non, ou son absence", () => {
    const licence = { name: "CC BY-SA", url: "https://creativecommons.org/licenses/by-sa/3.0/", attributionUrl: "https://www.camptocamp.org/routes/history/1/fr" };
    const origin: RouteOrigin = { source: "c2c", id: 1, name: "X", pageUrl: "https://www.camptocamp.org/routes/1", licence, modified: "2024-01-01", copied: "2026-01-01", grades: [], cut: false, gaps: false };
    expect(read(buildSheet({ ...input, gpx: { ...climb, origin } }))).toMatch(/Itinéraire en ligne : fiche d’origine modifiée le.*1er janvier 2024(?!.*ancienne)/);
    expect(read(buildSheet({ ...input, gpx: { ...climb, origin: { ...origin, modified: "2018-01-01" } } }))).toContain("ancienne");
    expect(read(buildSheet({ ...input, gpx: { ...climb, origin: { ...origin, modified: null } } }))).toContain("Itinéraire en ligne : date de la dernière modification de la fiche d’origine inconnue.");
  });
  it("dit que le nombre de jours est illisible, la date de départ ou le point de demi-tour manquent", () => {
    expect(read(buildSheet(input))).not.toContain("Nombre de jours illisible");
    expect(read(buildSheet({ ...input, details: { ...input.details, days: "trois" } }))).toContain("Nombre de jours illisible");
    expect(read(buildSheet({ ...input, details: { ...input.details, date: "" } }))).toContain("Date de départ non précisée");
    expect(read(buildSheet({ ...input, planB: { ...input.planB, checkpoint: "" } }))).toContain("Aucun point de demi-tour choisi");
  });
  it("sans rien à vérifier, ne liste aucune ligne mais garde la phrase finale", () => {
    const rating = { activity: "ski" as const, scale: "cas-ski" as const, grade: "AD", source: "Topo fictif", year: "2025" };
    const filled = { ...input, rating, details: { ...input.details, days: "1" } };
    const html = buildSheet(filled);
    const section = html.match(/<section><h2>À vérifier<\/h2>([\s\S]*?)<\/section>/)?.[1] ?? "";
    expect(section).not.toContain("<li>");
    expect(read(html)).toContain("Cette fiche ne remplace ni un bulletin, ni une observation récente.");
  });
});

describe("fiche : secteur et état", () => {
  const read = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  it("ajoute le secteur écrit par la personne, échappé, et l'état seulement s'il est reporté ou annulé", () => {
    const plain = read(buildSheet(input));
    expect(plain).not.toContain("Secteur");
    expect(plain).not.toContain("Reportée");
    const html = buildSheet({ ...input, details: { ...input.details, area: "Beaufortain <b>" }, status: "reportee" });
    expect(html).toContain("Beaufortain &lt;b&gt;");
    expect(read(html)).toContain("État Reportée");
    expect(read(buildSheet({ ...input, status: "annulee" }))).toContain("État Annulée");
    expect(read(buildSheet({ ...input, status: "preparation" }))).not.toContain("État");
  });
});
