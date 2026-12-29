/**
 * Range les points d'une trace dans les zones de bulletin, avec les contours déjà utilisés par le site : massifs de
 * Météo-France, micro-régions EAWS (Euregio, AINEVA, Val d'Aran), zones publiées par le SLF dans sa réponse.
 * Tout se calcule sur l'appareil.
 */
import type { BulletinAnswer } from "@/features/meteo-avalanches/avalanches/donnees/avalanche-server";
import { AINEVA_REGIONS, isAinevaRegion, type AinevaRegion } from "@/features/meteo-avalanches/avalanches/logique/aineva";
import type { Bra } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { massifById } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { parseContours } from "@/features/meteo-avalanches/avalanches/logique/caaml";
import { inside, type Bulletin, type Ring } from "@/features/meteo-avalanches/avalanches/logique/common";
import { coverageOf } from "@/features/meteo-avalanches/avalanches/logique/coverage";
import { massifAt, type MassifContour } from "@/features/meteo-avalanches/avalanches/logique/massif-at";
import { extractAt, extractOfBra, pointKey, type BulletinExtract, type BulletinService } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { trackKey } from "@/features/preparation-sorties/logique/parcours/terrain";
import type { ZoneArea, ZoneEntry } from "@/features/preparation-sorties/logique/parcours/zones";
import type { LatLon, TrackPoint } from "@/features/preparation-sorties/logique/sortie/track-terrain";

/** Un bulletin de massif avec le texte lu, un massif qui n'a pas répondu, ou `null` pour un échec d'ensemble. */
export type MassifRead = (Bulletin & { bra?: Bra }) | { failedId: number } | null;

export type Branched = Record<BulletinService, boolean>;
type Local =
  | { service: "france"; massif: number }
  | { service: "aineva"; region: AinevaRegion }
  | { service: "aran" | "slf" }
  | { service: "euregio"; area: string }
  | null;

const EUREGIO_PARTS: Record<string, string> = { "AT-07": "Tyrol", "IT-32-BZ": "Haut-Adige", "IT-32-TN": "Trentin", "AT-02": "Carinthie" };

const regionAt = (contours: Record<string, Ring[][]>, at: { lat: number; lng: number }) =>
  Object.entries(contours).find(([, polygons]) => polygons.some(([outline, ...holes]) => inside(outline, at) && !holes.some((hole) => inside(hole, at))))?.[0];

const lngLat = ({ lat, lon }: LatLon) => ({ lat, lng: lon });

/** La zone de chaque point d'après les seuls contours de l'appareil. Un massif français passe avant, comme à l'écran. */
export async function localZones(points: LatLon[], branched: Branched): Promise<Local[]> {
  const [bra, italyAran, euregio] = await Promise.all([
    import("@/features/meteo-avalanches/avalanches/donnees/bra-massifs.json"),
    import("@/features/meteo-avalanches/avalanches/donnees/eaws-regions-italie-aran.json"),
    import("@/features/meteo-avalanches/avalanches/donnees/eaws-regions.json"),
  ]);
  const massifs = bra.default.massifs as MassifContour[];
  const italy = parseContours(italyAran.default);
  const tyrol = parseContours(euregio.default);
  return points.map((point): Local => {
    const at = lngLat(point);
    const massif = massifAt(massifs, at);
    if (massif !== null) return branched.france ? { service: "france", massif } : null;
    const id = regionAt(italy, at);
    if (id?.startsWith("ES-CT-L")) return branched.aran ? { service: "aran" } : null;
    const region = id?.slice(0, 5);
    if (isAinevaRegion(region)) return branched.aineva ? { service: "aineva", region } : null;
    const micro = regionAt(tyrol, at);
    const area = micro && Object.entries(EUREGIO_PARTS).find(([prefix]) => micro.startsWith(prefix))?.[1];
    if (area) return branched.euregio ? { service: "euregio", area } : null;
    // Le SLF n'a pas de contours ici : l'esquisse propose, sa réponse tranche.
    return branched.slf && coverageOf(at).source === "slf" ? { service: "slf" } : null;
  });
}

export type ZoneAnswers = {
  slf: BulletinAnswer | null;
  euregio: BulletinAnswer | null;
  aineva: Partial<Record<AinevaRegion, BulletinAnswer>>;
  aran: BulletinAnswer | null;
  massifs: MassifRead[];
};

/** `code` : la zone chez son service. `extract` n'existe que pour un bulletin lu et non expiré. */
type Found = { service: BulletinService; code: string; name: string; status: ZoneEntry["status"]; extract: BulletinExtract | null };

const short = (regions: string[]) => (regions.length > 3 ? `${regions.slice(0, 3).join(", ")} et ${regions.length - 3} autres` : regions.join(", "));

function zoneOf(point: LatLon, local: Local, answers: ZoneAnswers, { at, now }: { at: number; now: number }): Found | null {
  const here = lngLat(point);
  if (local?.service === "france") {
    const { massif } = local;
    const found = answers.massifs.find((item): item is Bulletin & { bra?: Bra } => !!item && "id" in item && item.id === `bra-${massif}`);
    const base = { service: "france" as const, code: String(massif), name: found?.bra?.massif || massifById(massif)?.name || `massif ${massif}` };
    if (found?.bra) {
      const extract = extractOfBra(found.bra, pointKey(here), now);
      return { ...base, status: extract ? "lu" : "expire", extract };
    }
    const failed = answers.massifs.some((item) => item === null || ("failedId" in item && item.failedId === massif));
    return { ...base, status: failed ? "panne" : "aucun", extract: null };
  }
  const service = local?.service ?? "slf";
  const answer = local?.service === "aineva" ? (answers.aineva[local.region] ?? null) : answers[service as "slf" | "euregio" | "aran"];
  const covering = answer?.status === "ok" ? answer.bulletins.filter((item) => item.rings.some(([outline, ...holes]) => inside(outline, here) && !holes.some((hole) => inside(hole, here)))) : [];
  // Deux jours publiés pour une zone : celui qui couvre la sortie, sinon le premier ; jamais un mélange.
  const bulletin = covering.find((item) => item.validFrom <= at && at < item.validTo) ?? covering[0];
  if (bulletin) {
    const authors = local?.service === "aineva" ? [AINEVA_REGIONS[local.region].producer] : undefined;
    const extract = extractAt(service, [bulletin], here, now, authors);
    const name = short(bulletin.regions) || bulletin.id;
    return { service, code: trackKey(bulletin.regions.join("|") || bulletin.id), name, status: extract ? "lu" : "expire", extract };
  }
  // Hors des contours connus, ou hors des zones que le SLF publie alors qu'il répond.
  if (!local || (local.service === "slf" && answer?.status === "ok" && answer.bulletins.length)) return null;
  const [code, name] = local.service === "aineva" ? [local.region, AINEVA_REGIONS[local.region].area]
    : local.service === "euregio" ? [local.area, local.area]
      : local.service === "aran" ? ["aran", "Val d’Aran"] : ["suisse", "Suisse"];
  return { service, code, name, status: answer?.status === "failed" ? "panne" : "aucun", extract: null };
}

/**
 * Les zones traversées, avec la longueur de trace dans chacune. `points` : tous les 250 m environ ; `locals` : leur zone
 * locale, suivie de celle du point haut quand `high` est donné.
 */
export function traceZones(
  points: TrackPoint[], locals: Local[], high: LatLon | null, answers: ZoneAnswers,
  meta: { track: string; day: string; at: number; now: number },
): { zones: ZoneEntry[]; area: ZoneArea } {
  const found = points.map((point, i) => zoneOf(point, locals[i], answers, meta));
  const top = high ? zoneOf(high, locals[points.length], answers, meta) : null;
  const keyOf = (zone: Found) => `${zone.service}/${zone.code}`;
  const zones = new Map<string, Found & { lengthM: number; first: number }>();
  let totalM = 0;
  let uncoveredM = 0;
  const add = (zone: Found, lengthM: number, first: number) => {
    const kept = zones.get(keyOf(zone)) ?? { ...zone, lengthM: 0, first };
    zones.set(keyOf(zone), { ...kept, lengthM: kept.lengthM + lengthM });
  };
  points.forEach((point, i) => {
    // Chaque point vaut la moitié du chemin vers ses voisins du même segment.
    const [before, after] = [points[i - 1], points[i + 1]].map((other) => (other?.segment === point.segment ? other.atM : point.atM));
    const lengthM = (after - before) / 2;
    totalM += lengthM;
    const zone = found[i];
    if (zone) add(zone, lengthM, i);
    else uncoveredM += lengthM;
  });
  // Un sommet entre deux points de la grille garde sa zone.
  if (top) add(top, 0, points.length);
  const highKey = top && keyOf(top);
  const ordered = [...zones.entries()].sort(([a, x], [b, y]) => Number(b === highKey) - Number(a === highKey) || x.first - y.first);
  return {
    zones: ordered.map(([key, { service, name, status, extract, lengthM }], order) => ({
      key, service, name, order, track: meta.track, day: meta.day, readAt: meta.now,
      lengthM: Math.round(lengthM), totalM: Math.round(totalM), high: key === highKey, status, extract,
    })),
    area: { uncoveredM: Math.round(uncoveredM), totalM: Math.round(totalM), startOutside: !found[0] && zones.size > 0 },
  };
}
