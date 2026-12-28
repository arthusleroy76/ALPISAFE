import { describe, expect, it } from "vitest";
import { commentAge, commentsUrl, parseComments, recentPointsUrl, RECENT_POINTS_MAX } from "@/features/refuges/logique/comments";
import { createRefuges } from "@/features/refuges/donnees/refuges";
import { areaAlongTrack } from "@/features/refuges/logique/refuges";

/**
 * Réduit d'une réponse réelle de `/api/commentaires?id_point=38&format_texte=texte`, lue le 28/12/2026
 * (refuges.info, CC BY-SA 2.0). Les pseudonymes sont remplacés.
 */
const real = {
  0: { id_point: 38, id_commentaire: 55682, date_commentaire: "2026-08-12 15:27:26.656906+02", texte_commentaire: "Le refuge est toujours en tres bon état. Toilettes sèches à l’arrière. ", auteur_commentaire: "" },
  1: { id_point: 38, id_commentaire: 50151, date_commentaire: "2025-07-03 11:54:14.688251+02", texte_commentaire: "", auteur_commentaire: "Pseudo", "photo-vignette": "/photos_points/50151-vignette.jpeg" },
  2: { id_point: 38, id_commentaire: 47693, date_commentaire: "2024-11-03 12:08:21.601308+01", texte_commentaire: "Hello,\r\nla source près de la bergerie (à 10min) coule.", auteur_commentaire: "Pseudo" },
  copyright: "The data included in this document is from www.refuges.info. The data is made available under CC By-Sa 2.0",
};

describe("commentaires de refuges.info", () => {
  it("demande plusieurs points en une fois, en texte sans balisage", () => {
    const url = new URL(commentsUrl("https://www.refuges.info", [38, 42]));
    expect(url.pathname).toBe("/api/commentaires");
    expect(Object.fromEntries(url.searchParams)).toEqual({ id_point: "38,42", format_texte: "texte" });
  });

  it("demande tous les types de points autour de la trace : un commentaire peut porter sur une source ou un passage", () => {
    const url = new URL(recentPointsUrl("https://www.refuges.info", [6, 45, 7, 46]));
    expect(Object.fromEntries(url.searchParams)).toEqual({ bbox: "6,45,7,46", type_points: "all", nb_points: "200", detail: "simple" });
  });

  it("lit la date, l'auteur et le texte, le plus récent d'abord, sans les envois de photo sans texte", () => {
    expect(parseComments({ ...real, 0: real[2], 2: real[0] })).toEqual([
      { id: 55682, pointId: 38, day: "2026-08-12", text: "Le refuge est toujours en tres bon état. Toilettes sèches à l’arrière.", author: null },
      { id: 47693, pointId: 38, day: "2024-11-03", text: "Hello,\nla source près de la bergerie (à 10min) coule.", author: "Pseudo" },
    ]);
  });

  it("aucun commentaire n'est pas une panne ; une réponse sans la mention de licence est illisible", () => {
    expect(parseComments({ copyright: real.copyright })).toEqual([]);
    expect(parseComments({})).toBeNull();
    expect(parseComments(null)).toBeNull();
    expect(parseComments({ features: [] })).toBeNull();
  });

  it("garde un commentaire à la date illisible, en dernier, sans date inventée", () => {
    const broken = { ...real[0], id_commentaire: 1, date_commentaire: "2026-13-45 10:00:00+02" };
    const absent = { ...real[0], id_commentaire: 2, date_commentaire: undefined };
    const parsed = parseComments({ 0: broken, 1: absent, 2: real[2], copyright: real.copyright })!;
    expect(parsed.map((c) => [c.id, c.day])).toEqual([[47693, "2024-11-03"], [1, null], [2, null]]);
  });

  it("ne compte jamais un âge négatif : une date à venir pour cet appareil vaut aujourd'hui", () => {
    expect(commentAge("2026-12-29", "2026-12-28")).toBe(0);
  });

  it("compte l'âge en jours, changement d'heure compris", () => {
    expect(commentAge("2026-12-28", "2026-12-28")).toBe(0);
    expect(commentAge("2026-03-28", "2026-03-30")).toBe(2);
    expect(commentAge("2026-08-12", "2026-12-28")).toBe(138);
  });
});

describe("commentaires autour d'une trace", () => {
  const provider = { enabled: true, url: "https://www.refuges.info" };
  const area = areaAlongTrack([[{ lat: 45, lon: 6 }, { lat: 45.05, lon: 6 }]], 5000)!;
  const point = (id: number, lng: number) => ({
    geometry: { coordinates: [lng, 45.02] }, properties: { id, nom: `Point inventé ${id}`, lien: `https://www.refuges.info/point/${id}/x/` },
  });
  const answer = (points: unknown[], comments: unknown) => {
    const calls: URL[] = [];
    const fetcher = async (url: string) => {
      calls.push(new URL(url));
      return Response.json(url.includes("/api/bbox") ? { features: points } : comments);
    };
    return { calls, refuges: createRefuges({ provider, fetcher }) };
  };

  it("ne demande que les points à moins de 5 km, les plus proches d'abord, et nomme chaque commentaire", async () => {
    // 6.03 : environ 2,4 km ; 6.09 : environ 7 km, dans le rectangle élargi mais trop loin.
    const { calls, refuges } = answer([point(1, 6.03), point(38, 6.001), point(3, 6.09)], real);
    const found = await refuges.recentComments(area);
    expect(calls[1].searchParams.get("id_point")).toBe("38,1");
    expect(found).toMatchObject({ status: "ok", pointsRead: 2, pointsNear: 2, cut: false });
    expect(found.status === "ok" && found.comments[0]).toMatchObject({ point: "Point inventé 38", link: "https://www.refuges.info/point/38/x/#C55682" });
  });

  it("borne le nombre de points lus, et le dit", async () => {
    const points = Array.from({ length: RECENT_POINTS_MAX + 4 }, (_, i) => point(i + 1, 6.001));
    const { calls, refuges } = answer(points, { copyright: real.copyright });
    expect(await refuges.recentComments(area)).toMatchObject({ pointsRead: RECENT_POINTS_MAX, pointsNear: RECENT_POINTS_MAX + 4, comments: [] });
    expect(calls).toHaveLength(2);
  });

  it("sans point proche, aucune demande de commentaires", async () => {
    const { calls, refuges } = answer([], real);
    expect(await refuges.recentComments(area)).toMatchObject({ status: "ok", pointsNear: 0, comments: [] });
    expect(calls).toHaveLength(1);
  });

  it("une panne n'est pas « aucun commentaire »", async () => {
    const { refuges } = answer([point(38, 6.001)], {});
    expect(await refuges.recentComments(area)).toEqual({ status: "failed" });
  });
});
