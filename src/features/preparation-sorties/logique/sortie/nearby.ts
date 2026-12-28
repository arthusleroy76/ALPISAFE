/**
 * Accès, routes et zones dans la synthèse : où en est chaque recherche, sans l'ouvrir.
 * Jamais un nombre de résultats ni « rien à signaler » : une liste vide se lirait comme un feu vert.
 * Une réponse faite pour un autre départ ou un autre tracé ne compte pas, comme dans les blocs eux-mêmes.
 */
import type { Search } from "@/features/parkings/composants/useParkings";
import type { ParkingList } from "@/features/parkings/donnees/parkings";
import type { StopList } from "@/features/parkings/donnees/stops";
import type { RoadSearch } from "@/features/routes-et-cols/composants/useRoads";
import { fileAge, sectorsFor, type LatLng } from "@/features/routes-et-cols/logique/events";
import type { ZoneSearch } from "@/features/zones-protegees/composants/useZones";
import type { Segments } from "@/features/zones-protegees/logique/geometry";
import { synthesisTexts } from "@/shared/i18n/synthesis";

export type AskState = keyof typeof synthesisTexts.nearby.state;
export type Rubric = { state: AskState; summary: string };

const t = synthesisTexts.nearby;
const moment = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

const rubric = (state: AskState, at?: number): Rubric => ({ state, summary: t.summary[state](at === undefined ? "" : moment.format(at)) });

const elsewhere = (from: LatLng, start: LatLng) => from.lat !== start.lat || from.lng !== start.lng;

function parkingPart(search: Search<ParkingList> | Search<StopList>, start: LatLng): Rubric {
  if (search.step === "idle" || elsewhere(search.from, start)) return rubric("not-asked");
  if (search.step === "found") return rubric("answered", search.askedAt);
  return rubric(search.step === "asking" ? "asking" : "failed");
}

/** Deux demandes distinctes : chacune est dite, et la rubrique n'est « répondue » que si les deux le sont. */
export function parkingsRubric(parkings: Search<ParkingList>, stops: Search<StopList>, start: LatLng): Rubric {
  const parts = [parkingPart(parkings, start), parkingPart(stops, start)];
  const states = parts.map((part) => part.state);
  const state: AskState =
    states.includes("asking") ? "asking"
    : states.every((one) => one === "not-asked") ? "not-asked"
    : states.every((one) => one === "answered") ? "answered"
    : states.includes("answered") ? "partial" : "failed";
  return { state, summary: state === "not-asked" ? parts[0].summary : t.both(parts[0].summary, parts[1].summary) };
}

const fromSources = (answered: number, failed: number, at: number) =>
  failed === 0 ? (answered === 0 ? rubric("no-source") : rubric("answered", at)) : answered === 0 ? rubric("failed") : rubric("partial", at);

export function roadsRubric(search: RoadSearch, start: LatLng, now: number): Rubric {
  const sectors = sectorsFor(start);
  if (!sectors.france && !sectors.bolzano) return rubric("no-source");
  if (search.step === "idle" || elsewhere(search.from, start)) return rubric("not-asked");
  if (search.step !== "found") return rubric(search.step);
  const { bison, ign, bolzano } = search.roads;
  // Un fichier de Bison Futé trop ancien n'est pas affiché : ce n'est pas une réponse.
  const stale = bison?.status === "ok" && fileAge(bison.publishedAt, Math.max(now, search.askedAt)) === "hidden";
  const statuses = [stale ? "failed" : bison?.status, ign?.status, bolzano?.status];
  return fromSources(statuses.filter((status) => status === "ok").length, statuses.filter((status) => status === "failed").length, search.askedAt);
}

export function zonesRubric(search: ZoneSearch, segments: Segments): Rubric {
  if (search.step === "idle" || search.segments !== segments) return rubric("not-asked");
  if (search.step !== "found") return rubric(search.step);
  const statuses = Object.values(search.answer).map((source) => source.status);
  const found = fromSources(statuses.filter((status) => status === "ok").length, statuses.filter((status) => status === "failed").length, search.askedAt);
  return found.state === "no-source" ? { state: "no-source", summary: t.noLayer } : found;
}
