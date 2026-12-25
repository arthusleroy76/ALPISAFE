import { describe, expect, it } from "vitest";
import {
  garminLink, isShareToken, reconcileShareState, shareErrorKind, latestSharedPoint, pendingSharePoints, readSharedView, shareDurationHours, shareTokenFromHash,
  shareUrl, sharedAgeMs, sharedSegments, sharedViewNowMs, sharedViewState, SHARE_LIMITS, SHARE_DURATIONS, type SharedPoint,
} from "@/features/partage-gps/logique/share";
import type { LiveTrackState } from "@/features/partage-gps/logique/live";

// Données fictives : aucune vraie position, aucun vrai jeton.
const T0 = Date.parse("2026-12-18T08:00:00.000Z");
const at = (ms: number) => new Date(T0 + ms).toISOString();
const MIN = 60_000;
const shared = (offsetMs: number, lat = 45, lon = 6, receivedOffsetMs = offsetMs + 5_000): SharedPoint => ({ lat, lon, accuracyM: 8, measuredAt: at(offsetMs), receivedAt: at(receivedOffsetMs) });

describe("durées de partage", () => {
  it("propose 4 h, 12 h, 24 h et 3 jours, jamais plus", () => {
    expect(SHARE_DURATIONS.map((d) => d.hours)).toEqual([4, 12, 24, 72]);
    expect(shareDurationHours("72h")).toBe(72);
    expect(shareDurationHours("999h")).toBeNull();
  });
});

describe("liens Garmin", () => {
  it("accepte seulement https vers les domaines Garmin officiels", () => {
    expect(garminLink("livetrack", "https://livetrack.garmin.com/session/abc")).toEqual({ ok: true, url: "https://livetrack.garmin.com/session/abc" });
    expect(garminLink("mapshare", "https://share.garmin.com/ExempleFictif")).toEqual({ ok: true, url: "https://share.garmin.com/ExempleFictif" });
  });
  it("laisse un champ vide : le lien est facultatif", () => {
    expect(garminLink("livetrack", "  ")).toEqual({ ok: true, url: null });
  });
  it("refuse http, un autre domaine, un faux sous-domaine, des identifiants et le mauvais type de lien", () => {
    for (const bad of [
      "http://livetrack.garmin.com/session/abc", "https://exemple.test/livetrack", "https://livetrack.garmin.com.exemple.test/x",
      "https://livetrack.garmin.com@exemple.test/x", "https://utilisateur:mdp@livetrack.garmin.com/x", "https://share.garmin.com/x", "javascript:alert(1)", "pas un lien",
    ]) expect(garminLink("livetrack", bad), bad).toEqual({ ok: false });
    expect(garminLink("mapshare", "https://livetrack.garmin.com/session/abc")).toEqual({ ok: false });
  });
  it("refuse un lien trop long", () => {
    expect(garminLink("mapshare", `https://share.garmin.com/${"a".repeat(400)}`)).toEqual({ ok: false });
  });
});

describe("jeton et lien", () => {
  const token = "A".repeat(43);
  it("reconnaît un jeton de 32 octets en base64url", () => {
    expect(isShareToken(token)).toBe(true);
    expect(isShareToken("trop-court")).toBe(false);
    expect(isShareToken(`${"A".repeat(42)}+`)).toBe(false);
  });
  it("met le jeton dans le fragment, jamais dans le chemin ni la requête", () => {
    const url = shareUrl("https://exemple.test", token);
    expect(url).toBe(`https://exemple.test/fr/suivi#${token}`);
    expect(new URL(url).search).toBe("");
  });
  it("relit le jeton depuis le fragment, ou rien", () => {
    expect(shareTokenFromHash(`#${token}`)).toBe(token);
    expect(shareTokenFromHash("")).toBeNull();
    expect(shareTokenFromHash("#abc")).toBeNull();
  });
});

describe("file d'envoi : points en attente", () => {
  const track = (times: number[], status: LiveTrackState["status"] = "recording"): LiveTrackState => ({
    status, startedAt: at(0),
    segments: [{ points: times.map((t, i) => ({ lat: 45 + i * 0.001, lon: 6, ele: null, accuracyM: 5, time: at(t) })) }],
  });
  it("ne garde que les points mesurés après le dernier point envoyé, dans l'ordre", () => {
    const pending = pendingSharePoints(track([0, 10_000, 20_000, 30_000]), T0 + 10_000, 100);
    expect(pending.map((p) => p.measuredAt)).toEqual([at(20_000), at(30_000)]);
  });
  it("ne renvoie jamais deux fois le même instant de mesure", () => {
    const state = track([0, 10_000]);
    state.segments.push({ points: [{ lat: 45, lon: 6, ele: null, accuracyM: 5, time: at(10_000) }] });
    expect(pendingSharePoints(state, T0 - 1, 100)).toHaveLength(2);
  });
  it("coupe par lots", () => {
    expect(pendingSharePoints(track([0, 1, 2, 3, 4]), T0 - 1, 2).map((p) => p.measuredAt)).toEqual([at(0), at(1)]);
  });
  it("rien en attente sans nouveau point", () => {
    expect(pendingSharePoints(track([0, 1000]), T0 + 1000, 100)).toEqual([]);
  });
  it("la limite d'un lot reste modeste", () => {
    expect(SHARE_LIMITS.batch).toBeLessThanOrEqual(200);
  });
});

describe("lecture de la réponse de voir_partage", () => {
  const raw = {
    etat: "actif", maintenant: at(0), expire_le: at(4 * 60 * MIN), livetrack: "https://livetrack.garmin.com/session/x", mapshare: null,
    points: [[45, 6, 8, at(0), at(5000)]],
  };
  it("relit un partage actif", () => {
    const view = readSharedView(raw);
    expect(view?.status).toBe("actif");
    expect(view?.points[0]).toEqual({ lat: 45, lon: 6, accuracyM: 8, measuredAt: at(0), receivedAt: at(5000) });
    expect(view?.livetrack).toBe("https://livetrack.garmin.com/session/x");
    expect(view?.mapshare).toBeNull();
  });
  it("écarte un lien qui n'est pas un lien Garmin, même renvoyé par le serveur", () => {
    expect(readSharedView({ ...raw, livetrack: "https://exemple.test/x" })?.livetrack).toBeNull();
  });
  it("écarte les points abîmés et refuse une réponse illisible", () => {
    expect(readSharedView({ ...raw, points: [[200, 6, 8, at(0), at(0)], [45, 6, null, at(0), at(0)]] })?.points).toHaveLength(1);
    expect(readSharedView({ etat: "inconnu" })?.status).toBe("inconnu");
    expect(readSharedView({ etat: "n-importe-quoi" })).toBeNull();
    expect(readSharedView(null)).toBeNull();
  });
});

describe("états vus par les proches", () => {
  const view = (status: string, points: SharedPoint[]) => ({ status, serverNow: at(0), expiresAt: null, livetrack: null, mapshare: null, points }) as Parameters<typeof sharedViewState>[0];
  const now = (offsetMs: number) => T0 + offsetMs;
  it("actif quand le dernier point est récent", () => {
    expect(sharedViewState(view("actif", [shared(0)]), now(2 * MIN))).toBe("active");
  });
  it("point ancien au-delà de 15 minutes, sans le présenter comme un arrêt", () => {
    expect(sharedViewState(view("actif", [shared(0)]), now(15 * MIN))).toBe("active");
    expect(sharedViewState(view("actif", [shared(0)]), now(15 * MIN + 1))).toBe("stale");
  });
  it("actif sans aucun point : en attente", () => {
    expect(sharedViewState(view("actif", []), now(0))).toBe("waiting");
  });
  it("pause, terminé, expiré, révoqué, inconnu restent distincts", () => {
    expect(sharedViewState(view("pause", [shared(0)]), now(0))).toBe("paused");
    expect(sharedViewState(view("termine", []), now(0))).toBe("ended");
    expect(sharedViewState(view("expire", []), now(0))).toBe("expired");
    expect(sharedViewState(view("revoque", []), now(0))).toBe("revoked");
    expect(sharedViewState(view("inconnu", []), now(0))).toBe("unknown");
  });
  it("l'heure du serveur corrige une horloge d'appareil décalée", () => {
    // Le serveur répondait à 08:00:00 ; l'appareil lisait 09:00:00 à ce moment, et 30 s ont passé depuis.
    expect(sharedViewNowMs(at(0), T0 + 60 * MIN, T0 + 60 * MIN + 30_000)).toBe(T0 + 30_000);
  });
});

describe("dernier point et segments", () => {
  it("le dernier point est celui mesuré en dernier, pas celui reçu en dernier", () => {
    const late = shared(-20 * MIN, 46, 7, 10 * MIN);
    const recent = shared(5 * MIN, 45, 6, 5 * MIN + 5000);
    expect(latestSharedPoint([recent, late])).toBe(recent);
    expect(latestSharedPoint([])).toBeNull();
  });
  it("l'âge se mesure depuis l'heure de mesure", () => {
    expect(sharedAgeMs(shared(0), T0 + 3 * MIN)).toBe(3 * MIN);
  });
  it("trie par heure de mesure et ne raccorde pas au-delà de 10 minutes", () => {
    const points = [shared(0), shared(MIN), shared(MIN + SHARE_LIMITS.gapMs + 1), shared(2 * MIN + SHARE_LIMITS.gapMs)].reverse();
    const segments = sharedSegments(points);
    expect(segments.map((s) => s.points.length)).toEqual([2, 2]);
    expect(segments[0].points[0].time).toBe(at(0));
  });
  it("une coupure d'exactement 10 minutes reste raccordée", () => {
    expect(sharedSegments([shared(0), shared(SHARE_LIMITS.gapMs)])).toHaveLength(1);
  });
  it("un seul point ne dessine aucune ligne", () => {
    expect(sharedSegments([shared(0)])).toEqual([]);
  });
});

describe("erreurs de la base", () => {
  it("distingue limite, partage inactif, session perdue, partage clos et panne", () => {
    expect(shareErrorKind(null)).toBe("ok");
    expect(shareErrorKind({ code: "P0001", message: "partages_limite" })).toBe("limite");
    expect(shareErrorKind({ code: "P0001", message: "partage_inactif" })).toBe("inactif");
    expect(shareErrorKind({ code: "P0001", message: "partages_frequence" })).toBe("frequence");
    expect(shareErrorKind({ code: "P0001", message: "partage_clos" })).toBe("clos");
    expect(shareErrorKind({ code: "P0001", message: "partage_expire" })).toBe("clos");
    expect(shareErrorKind({ code: "P0001", message: "partage_introuvable" })).toBe("clos");
    expect(shareErrorKind({ code: "42501", message: "non_connecte" })).toBe("session");
    expect(shareErrorKind({ code: "PGRST301" })).toBe("session");
    expect(shareErrorKind({ message: "Failed to fetch" })).toBe("panne");
    expect(shareErrorKind({ code: "23514" })).toBe("refuse");
  });
});

describe("file d'envoi : points invalides ou dans le futur", () => {
  const state = (points: Array<{ lat: number; lon: number; accuracyM: number | null; time: string }>): LiveTrackState => ({
    status: "recording", startedAt: at(0), segments: [{ points: points.map((p) => ({ ...p, ele: null })) }],
  });
  it("écarte un point à plus de 5 minutes dans le futur, sans bloquer les suivants", () => {
    const track = state([
      { lat: 45, lon: 6, accuracyM: 5, time: at(0) },
      { lat: 45.1, lon: 6, accuracyM: 5, time: at(8 * MIN) },
      { lat: 45.2, lon: 6, accuracyM: 5, time: at(MIN) },
    ]);
    expect(pendingSharePoints(track, T0 - 1, 100, T0 + 2 * MIN).map((p) => p.measuredAt)).toEqual([at(0), at(MIN)]);
  });
  it("écarte les coordonnées et les précisions hors des bornes de la base", () => {
    const track = state([
      { lat: 91, lon: 6, accuracyM: 5, time: at(0) },
      { lat: 45, lon: 181, accuracyM: 5, time: at(1000) },
      { lat: 45, lon: 6, accuracyM: -1, time: at(2000) },
      { lat: 45, lon: 6, accuracyM: 200_000, time: at(3000) },
      { lat: 45, lon: 6, accuracyM: null, time: at(4000) },
    ]);
    expect(pendingSharePoints(track, T0 - 1, 100, T0 + MIN).map((p) => p.measuredAt)).toEqual([at(4000)]);
  });
});

describe("pause pendant un envoi", () => {
  it("garde le partage local et suit l'état lu côté serveur quand l'envoi répond « inactif »", () => {
    expect(reconcileShareState("pause")).toBe("pause");
    expect(reconcileShareState("actif")).toBe("actif");
  });
  it("ne ferme le partage local que si le serveur le dit clos ou absent", () => {
    expect(reconcileShareState("termine")).toBeNull();
    expect(reconcileShareState("revoque")).toBeNull();
    expect(reconcileShareState(null)).toBeNull();
  });
});
