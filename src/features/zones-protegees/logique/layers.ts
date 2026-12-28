/**
 * Lecture des couches ajoutées le 28/12/2026. Rien n'est déduit d'un champ vide : ni période, ni date de tir.
 * `null` : réponse illisible.
 */
import { object, text } from "@/shared/validation/read";
import type { MultiPolygon } from "./geometry";
import { https, isPath, polygons, type Candidate, type Zone, type ZoneKind } from "./zones";

export type FrenchWfsLayer = "apb" | "rnr" | "rncfs" | "rb";
const WFS_KINDS: Record<FrenchWfsLayer, ZoneKind> = { apb: "biotope", rnr: "reserve-regionale", rncfs: "reserve-chasse", rb: "reserve-biologique" };

const VORARLBERG_SHEET = "https://www.data.gv.at/katalog/datasets/05b8c3ca-5fe2-4f8d-9c8a-8b3a63ad2cbe";
const BOLZANO_SHEET = "https://data.civis.bz.it/it/dataset/parchi-naturali-e-parco-nazionale";
const SHOOTING_BULLETIN = "https://www.armee.ch/avisdetir";

const SPAIN_SHEET = "https://www.miteco.gob.es/es/biodiversidad/servicios/banco-datos-naturaleza/informacion-disponible/enp_descargas.html";

const blank = { status: null, rule: null, period: null, note: null, canton: null };

/** Un contour illisible rend toute la couche illisible : une zone sautée se lirait « pas de zone ». */
function each(items: unknown[], read: (item: Record<string, unknown>, properties: Record<string, unknown>, geometry: MultiPolygon) => Candidate): Candidate[] | null {
  const zones: Candidate[] = [];
  for (const item of items) {
    const feature = object(item);
    const shape = polygons(feature.geometry);
    if (!shape) return null;
    zones.push(read(feature, object(feature.properties), shape));
  }
  return zones;
}

/** « 2014-08-12Z » devient « 12/08/2014 ». */
const day = (value: unknown) => /^(\d{4})-(\d{2})-(\d{2})/.exec(text(value))?.slice(1).reverse().join("/") ?? null;

export function parseFrenchWfs(layer: FrenchWfsLayer, features: unknown[]) {
  // Deux réserves biologiques portent parfois le même nom : leur code les sépare. Le sens des préfixes n'est pas prouvé.
  const names = features.map((feature) => text(object(object(feature).properties).nom_site));
  const siteName = (name: string, code: string) => (layer === "rb" && code && names.indexOf(name) !== names.lastIndexOf(name) ? `${name} (${code})` : name);
  return each(features, (feature, p, geometry) => {
    const [contour, creation] = [day(p.modif_geo), day(p.date_crea)];
    return {
      ...blank, id: `fr-${layer}-${String(feature.id)}`, kind: WFS_KINDS[layer], name: siteName(text(p.nom_site), text(p.id_mnhn)) || null, geometry,
      date: contour ? { of: "contour", value: contour } : creation ? { of: "creation", value: creation } : null,
      link: https(p.url_fiche, "https://inpn.mnhn.fr"),
    };
  });
}

/** La couche porte aussi des périmètres de dégâts de gibier et des itinéraires : ni l'un ni l'autre ne protège la faune. */
export const parseDistricts = (results: unknown[]) =>
  each(
    results.filter((result) => !isPath(result) && text(object(object(result).properties).typ_de) !== "Wildschadenperimeter"),
    (feature, p, geometry) => {
      const sheet = https(p.refobjblatt, "https://map.geo.admin.ch/?lang=fr&layers=ch.bafu.bundesinventare-jagdbanngebiete");
      const revision = /\/(\d{4})revision\//.exec(sheet)?.[1];
      return {
        ...blank, id: `ch-district-${String(feature.featureId)}`, kind: "district-franc", name: text(p.gebietsname) || null, geometry,
        status: text(p.typ_fr) || null, date: revision ? { of: "revision", value: revision } : null, link: sheet,
      };
    },
  );

/** Jours annoncés avec tir, et dernier jour publié. `kein_schiessen` marque les jours sans tir ; des listes qui ne concordent pas ne disent rien. */
function firingDays(p: Record<string, unknown>): Pick<Zone, "shots" | "until"> {
  const { belegungsdatum: dates, zeit_von: from, zeit_bis: to, kein_schiessen: none } = p;
  if (!Array.isArray(dates) || !Array.isArray(none) || none.length !== dates.length) return { shots: [], until: null };
  const hour = (value: unknown) => /^(\d{2})(\d{2})$/.exec(text(value))?.slice(1).join(":");
  const shots = dates.flatMap((date, i) => {
    const listed = written(date);
    if (!listed || none[i] !== false) return [];
    const [start, end] = [hour(Array.isArray(from) && from[i]), hour(Array.isArray(to) && to[i])];
    return [start && end ? `${listed} ${start}-${end}` : listed];
  });
  return { shots, until: latest(dates.flatMap((date) => written(date) ?? [])) };
}

/** `JJ.MM.AAAA` de la source, écrit `JJ/MM/AAAA`. */
const written = (date: unknown) => /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(text(date))?.slice(1).join("/");
const chronological = (shot: string) => `${shot.slice(6, 10)}${shot.slice(3, 5)}${shot.slice(0, 2)}${shot.slice(10)}`;

const latest = (days: string[]) => days.sort((a, b) => chronological(a).localeCompare(chronological(b))).at(-1) ?? null;

/** Une place de tir a un contour par emplacement : ils sont réunis en une seule ligne, avec tous ses jours. */
export function parseShooting(results: unknown[]): Candidate[] | null {
  const ranges = each(results.filter((result) => !isPath(result)), (feature, p, geometry) => ({
    ...blank, id: `ch-tir-${text(p.belplan_id) || String(feature.featureId)}`, kind: "avis-tir", name: text(p.bezeichnung) || null, geometry,
    date: null, ...firingDays(p), phone: text(p.infotelefonnr) || null, link: https(p.url_fr, SHOOTING_BULLETIN),
  }));
  if (!ranges) return null;
  const places = new Map<string, Candidate>();
  for (const range of ranges) {
    const place = places.get(range.id);
    if (!place) places.set(range.id, range);
    else {
      place.geometry = [...place.geometry, ...range.geometry];
      place.shots = [...new Set([...(place.shots ?? []), ...(range.shots ?? [])])];
      place.until = latest([place.until, range.until].filter((day): day is string => !!day));
    }
  }
  return [...places.values()].map((place) => ({ ...place, shots: [...(place.shots ?? [])].sort((a, b) => chronological(a).localeCompare(chronological(b))) }));
}

/** Un tiret se lit comme un intervalle : seulement entre deux dates jour.mois, sinon les deux textes sont juxtaposés. */
function asWritten(parts: unknown[]): string | null {
  const written = parts.map((part) => text(part).trim()).filter(Boolean);
  const range = written.every((part) => /^\d{1,2}\.\d{1,2}\.?$/.test(part));
  return written.join(range ? " – " : " ; ") || null;
}

/** Période en texte libre, parfois une phrase, parfois vide : recopiée telle quelle. */
export const parseVorarlberg = (features: unknown[]) =>
  each(features, (feature, p, geometry) => {
    const decided = text(p.bescheid_d).trim();
    return {
      ...blank, id: `at-${String(feature.id)}`, kind: "quietude-vorarlberg", name: text(p.name) || null, geometry,
      period: asWritten([p.befristet_, p.befristet1]),
      note: text(p.zahl).trim() || null, date: decided ? { of: "decision", value: decided } : null, link: VORARLBERG_SHEET,
    };
  });

export const parseBolzano = (features: unknown[]) =>
  each(features, (feature, p, geometry) => ({
    ...blank, id: `it-${String(feature.id)}`, kind: p.PP_TYPE === "PNZ" ? "parc-national-bolzano" : "parc-naturel-bolzano",
    name: [text(p.NSO_DESC_IT), text(p.NSO_DESC_DE)].filter(Boolean).join(" / ") || null, geometry, date: null,
    link: https(p.NSO_LINK_IT, BOLZANO_SHEET),
  }));

const spanishKind = (designation: string): ZoneKind =>
  /^parque/i.test(designation) ? "es-parc" : /^monumento/i.test(designation) ? "es-monument" : /^paraje/i.test(designation) ? "es-site" : "es-reserve";

/** Fichier préparé par `scripts/espaces-espagne.mjs`. Vide ou sans ses dates, il est tenu pour illisible. */
export function parseSpain(file: unknown) {
  const { zones, dataDate, prepared, tolerance } = object(file);
  const made = day(prepared);
  if (!Array.isArray(zones) || !zones.length || !made || !text(dataDate) || typeof tolerance !== "number") return null;
  return each(zones, (zone, _, geometry) => {
    const declared = object(zone.declared);
    const link = https(declared.url, "");
    return {
      ...blank, id: `es-${text(zone.id)}`, kind: spanishKind(text(zone.designation)), name: text(zone.name) || null, geometry,
      status: text(zone.designation) || null, community: text(zone.community), date: { of: "etat", value: text(dataDate) },
      prepared: made, tolerance, link: link || SPAIN_SHEET, declared: link ? { date: day(declared.date) } : null,
    };
  });
}
