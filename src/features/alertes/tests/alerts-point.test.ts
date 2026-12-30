import { beforeEach, describe, expect, it, vi } from "vitest";

const asked = vi.hoisted(() => ({ forecast: [] as unknown[] }));
vi.mock("@/features/meteo-avalanches/meteo/donnees/weather", () => ({
  fetchForecast: async (point: unknown) => { asked.forecast.push(point); return { status: "error" }; },
}));
vi.mock("@/features/meteo-avalanches/avalanches/donnees/avalanche", () => ({
  fetchBulletin: async () => ({ status: "error" }), fetchEuregioBulletin: async () => ({ status: "error" }),
}));

import { observeOuting } from "@/features/alertes/donnees/follow-observe";
import { readFollows, type FollowEntry, type Observation } from "@/features/alertes/logique/follow-entry";
import { comparedPoint, restarted, settle, snapshotBasis } from "@/features/alertes/logique/point";
import { bulletinDigest } from "@/features/alertes/logique/digest";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

/** Données fictives — ne pas utiliser pour une sortie. */
const gpx = (lat: number) => `<?xml version="1.0"?><gpx version="1.1" creator="t" xmlns="http://www.topografix.com/GPX/1/1"><trk><trkseg><trkpt lat="${lat}" lon="9.6"/><trkpt lat="${lat + 0.01}" lon="9.6"/></trkseg></trk></gpx>`;
const PLACE = { kind: "lieu", name: "Col fictif", where: "", lat: 45.5, lng: 6.5, zoom: 11, source: "osm", url: null };
const outing = ({ track = "" as string, place = null as typeof PLACE | null, date = "2027-01-10" } = {}) => ({
  id: "a", title: "Sortie", details: { date },
  main: track ? { fileName: "t.gpx", text: track, demo: false } : null,
  ...(place && { prep: { place } }),
}) as unknown as SavedOuting;

const digest = bulletinDigest({
  id: "b", publishedAt: 100, validFrom: 0, validTo: 1000, nextUpdate: null, regions: [], rings: [], problems: [],
  ratings: [{ level: 2, word: "", subdivision: "", period: "all_day", elevation: "" }],
});
const snapshot: Observation = {
  bulletins: { SLF: 100, "Météo-France": 90 }, digests: { SLF: digest, "Météo-France": digest },
  forecast: { day: "2027-01-10", freezingMax: 2000, gustsMax: 30, precipitation: 0, askedAt: 1 },
  levels: { "Météo-France": { day: "2027-01-10", level: 2, publishedAt: 90 } },
};
const empty: Observation = { bulletins: {}, forecast: null };
const BEFORE = outing({ place: PLACE });
const entry = (patch: Partial<FollowEntry> = {}): FollowEntry => ({
  title: "Sortie", followedAt: 5, checkedAt: 10, observation: snapshot, basis: snapshotBasis(BEFORE), lastAlertDay: "2027-01-01",
  alert: { day: "2027-01-01", at: 1, changes: [{ kind: "bulletin", source: "SLF", publishedAt: 100 }] },
  same: [{ source: "SLF", publishedAt: 100 }], massif: 3, ...patch,
});
const when = { today: "2027-01-02", now: 500 };
const askOf = (target: SavedOuting, patch: Partial<{ followedAt: number; massif: number | null }> = {}) => ({ followedAt: 5, massif: 3, basis: snapshotBasis(target), ...patch });

beforeEach(() => { asked.forecast = []; });

describe("point comparé", () => {
  it("part du premier point de la trace, même avec un lieu", () => {
    expect(comparedPoint(outing({ track: gpx(46), place: PLACE }))).toEqual({ lat: 46, lng: 9.6, from: "trace" });
  });
  it("sans trace, prend le lieu choisi", () => {
    expect(comparedPoint(outing({ place: PLACE }))).toEqual({ lat: 45.5, lng: 6.5, from: "lieu" });
  });
  it("trace illisible : aucun repli sur le lieu", () => {
    expect(comparedPoint(outing({ track: "<gpx>", place: PLACE }))).toBeNull();
  });
  it("sans trace ni lieu : aucun point", () => {
    expect(comparedPoint(outing())).toBeNull();
  });
  it("la demande de prévision part du lieu quand il n'y a pas de trace", async () => {
    await observeOuting(outing({ place: PLACE }));
    expect(asked.forecast).toEqual([{ lat: 45.5, lng: 6.5, from: "lieu" }].map(({ lat, lng }) => expect.objectContaining({ lat, lng })));
  });
});

describe("instantané refait", () => {
  it("garde l'entrée quand le point et la date n'ont pas changé", () => {
    expect(restarted(entry(), BEFORE, 500)).toBeNull();
  });

  it.each([
    ["le lieu", outing({ place: { ...PLACE, lat: 45.6 } })],
    ["la trace", outing({ place: PLACE, track: gpx(46) })],
    ["la date", outing({ place: PLACE, date: "2027-01-11" })],
  ])("%s change : tout l'ancien relevé est effacé, bulletins compris", (_, after) => {
    expect(restarted(entry(), after, 500)).toEqual({
      title: "Sortie", massif: 3, followedAt: 5, checkedAt: 0, observation: empty, basis: snapshotBasis(after), restartedAt: 500, lastAlertDay: null, alert: null,
    });
  });

  it("une entrée ancienne sans repère continue d'être comparée, et le reçoit à la comparaison", () => {
    const old = entry({ basis: undefined, alert: null });
    const tracked = outing({ track: gpx(46) });
    expect(restarted(old, tracked, 500)).toBeNull();
    const next = settle(old, askOf(tracked), { ...snapshot, forecast: { ...snapshot.forecast!, gustsMax: 90 } }, when)!;
    expect(next.alert?.changes).toMatchObject([{ kind: "forecast", metric: "gusts" }]);
    expect(next.basis).toEqual(snapshotBasis(tracked));
  });

  it("une entrée ancienne dont la trace a disparu ne compare pas le lieu à l'ancienne trace", () => {
    expect(restarted(entry({ basis: undefined }), BEFORE, 500)?.observation).toEqual(empty);
    expect(restarted(entry({ basis: undefined, observation: empty }), BEFORE, 500)).toBeNull();
  });

  it("source en panne pendant le nouveau relevé : son retour ne fait pas de fausse alerte", () => {
    const fresh = restarted(entry(), outing({ place: PLACE, date: "2027-01-11" }), 500)!;
    const after = outing({ place: PLACE, date: "2027-01-11" });
    const first = settle(fresh, askOf(after), empty, { ...when, now: 600 })!;
    expect(first).toMatchObject({ alert: null, restartedAt: 600, checkedAt: 600 });
    const second = settle(first, askOf(after), { ...snapshot, forecast: { ...snapshot.forecast!, day: "2027-01-11" } }, { ...when, now: 700 })!;
    expect(second.alert).toBeNull();
    expect(second.restartedAt).toBe(600);
  });
});

describe("pendant l'attente du réseau", () => {
  const fresh = entry({ alert: null });
  it("suivi arrêté, ou repris depuis : rien n'est écrit", () => {
    expect(settle(undefined, askOf(BEFORE), snapshot, when)).toBeNull();
    expect(settle(fresh, askOf(BEFORE, { followedAt: 4 }), snapshot, when)).toBeNull();
  });
  it("sortie modifiée et relevé déjà remis à zéro : la réponse de l'ancien point est jetée", () => {
    expect(settle(fresh, askOf(outing({ place: { ...PLACE, lat: 45.6 } })), snapshot, when)).toBeNull();
  });
  it("massif changé : ce qui vient de l'ancien massif n'est pas écrit", () => {
    const next = settle(entry({ massif: 4, alert: null, observation: empty }), askOf(BEFORE), snapshot, when)!;
    expect(next.observation.bulletins).toEqual({ SLF: 100 });
    expect(next.observation.digests).toEqual({ SLF: digest });
    expect(next.observation.levels).toEqual({});
  });
  it("alerte lue pendant l'attente : elle ne revient pas", () => {
    expect(settle(fresh, askOf(BEFORE), snapshot, when)!.alert).toBeNull();
  });
});

describe("relecture du repère", () => {
  const stored = (extra: object) => readFollows(JSON.stringify({ a: { title: "t", followedAt: 1, checkedAt: 1, observation: {}, ...extra } })).a;
  it("relit le repère et l'heure du nouveau départ", () => {
    expect(stored({ basis: { point: "45.500,6.500", date: "2027-01-10" }, restartedAt: 9 })).toMatchObject({ basis: { point: "45.500,6.500", date: "2027-01-10" }, restartedAt: 9 });
  });
  it.each([[{ basis: "x", restartedAt: "y" }], [{ basis: { point: 3, date: "" } }], [{}]])("écarte un repère abîmé ou absent (%j) sans perdre le suivi", (extra) => {
    const read = stored(extra);
    expect(read.title).toBe("t");
    expect(read).not.toHaveProperty("basis");
    expect(read).not.toHaveProperty("restartedAt");
  });
});
