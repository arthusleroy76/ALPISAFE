import { describe, expect, it } from "vitest";
import { areaAroundCenter, areaAlongTrack, hutCommentsUrl, hutUrl, hutsNear, listUrl, parseHut, parseHutComments, parseHuts, HUT_COMMENTS_MAX, LIST_LIMIT } from "@/features/refuges/logique/refuges";

/** Données inventées, à la forme de l'API de refuges.info : aucune ne correspond à un lieu réel. */
const feature = (id: number, lng: number, lat: number, properties: Record<string, unknown> = {}) => ({
  type: "Feature", id, geometry: { type: "Point", coordinates: [lng, lat] },
  properties: {
    id, nom: `Cabane Fictive ${id}`, type: { id: 7, valeur: "cabane non gardée" }, coord: { alt: 2100 }, etat: { valeur: "" },
    places: { nom: "Places prévues pour dormir", valeur: 6 }, lien: `https://www.refuges.info/point/${id}/cabane/fictive/`, ...properties,
  },
});
const answer = (...features: unknown[]) => ({ type: "FeatureCollection", size: features.length, features });

describe("zones de recherche", () => {
  it("entoure le centre d'au moins 8 km dans chaque direction, arrondie vers l'extérieur", () => {
    const area = areaAroundCenter({ lat: 45.9, lng: 6.9 });
    const [west, south, east, north] = area.bbox;
    expect((north - 45.9) * 111.2).toBeGreaterThanOrEqual(8);
    expect((45.9 - south) * 111.2).toBeGreaterThanOrEqual(8);
    expect((east - 6.9) * 111.2 * Math.cos((45.9 * Math.PI) / 180)).toBeGreaterThanOrEqual(8);
    expect(6.9 - west).toBeLessThan(0.12);
    expect(String(west).split(".")[1]?.length ?? 0).toBeLessThanOrEqual(3);
  });

  it("couvre toute la trace avec 3 km de marge, sans envoyer ses points", () => {
    const area = areaAlongTrack([[{ lat: 45.0, lon: 6.0 }, { lat: 45.1, lon: 6.2 }]]);
    expect(area).not.toBeNull();
    const [west, south, east, north] = area!.bbox;
    expect(south).toBeLessThanOrEqual(45.0 - 3 / 111.3);
    expect(north).toBeGreaterThanOrEqual(45.1 + 3 / 111.3);
    expect(west).toBeLessThan(6.0 - 0.037);
    expect(east).toBeGreaterThan(6.2 + 0.037);
  });

  it("ne cherche rien le long d'une trace sans point", () => {
    expect(areaAlongTrack([[]])).toBeNull();
  });
});

describe("demandes envoyées", () => {
  it("demande les seuls hébergements du rectangle", () => {
    const url = new URL(listUrl("https://www.refuges.info", [6.8, 45.85, 6.95, 45.95]));
    expect(url.pathname).toBe("/api/bbox");
    expect(Object.fromEntries(url.searchParams)).toEqual({ bbox: "6.8,45.85,6.95,45.95", type_points: "7,9,10,29", nb_points: String(LIST_LIMIT), detail: "simple" });
  });

  it("demande une fiche en texte sans balisage", () => {
    const url = new URL(hutUrl("https://www.refuges.info", 42));
    expect(url.pathname).toBe("/api/point");
    expect(Object.fromEntries(url.searchParams)).toEqual({ id: "42", detail: "complet", format_texte: "texte" });
  });

  it("demande les commentaires dans une variante différente, sans lien ni date de modification", () => {
    const url = new URL(hutCommentsUrl("https://www.refuges.info", 42));
    expect(url.pathname).toBe("/api/point");
    expect(Object.fromEntries(url.searchParams)).toEqual({ id: "42", detail: "fiche", format_texte: "texte" });
  });
});

describe("lecture de la liste", () => {
  it("lit nom, type, altitude, places et lien", () => {
    expect(parseHuts(answer(feature(1, 6.9, 45.9)))?.huts).toEqual([
      { id: 1, name: "Cabane Fictive 1", kind: "Cabane non gardée", lng: 6.9, lat: 45.9, altitude: 2100, places: 6, state: null, link: "https://www.refuges.info/point/1/cabane/fictive/" },
    ]);
  });

  it("garde l'inconnu inconnu et recopie un état écrit", () => {
    const huts = parseHuts(answer(
      feature(1, 6.9, 45.9, { coord: {}, places: { valeur: null }, etat: undefined }),
      feature(2, 6.9, 45.9, { etat: { valeur: "Détruite" }, places: { valeur: 0 } }),
    ))!.huts;
    expect(huts[0]).toMatchObject({ altitude: null, places: null, state: null });
    expect(huts[1]).toMatchObject({ state: "Détruite", places: 0 });
  });

  it("n'accepte un lien que vers refuges.info", () => {
    expect(parseHuts(answer(feature(1, 6.9, 45.9, { lien: "javascript:alert(1)" })))!.huts[0].link).toBeNull();
    expect(parseHuts(answer(feature(1, 6.9, 45.9, { lien: "https://refuges.info.exemple.test/x" })))!.huts[0].link).toBeNull();
  });

  it("écarte un point sans nom ou sans position", () => {
    expect(parseHuts(answer(feature(1, 6.9, 45.9, { nom: " " }), feature(2, Number.NaN, 45.9)))!.huts).toEqual([]);
  });

  it("signale une liste arrêtée au plafond", () => {
    const full = answer(...Array.from({ length: LIST_LIMIT }, (_, i) => feature(i + 1, 6.9, 45.9)));
    expect(parseHuts(full)!.truncated).toBe(true);
    expect(parseHuts(answer(feature(1, 6.9, 45.9)))!.truncated).toBe(false);
  });

  it("refuse une réponse d'une autre forme", () => {
    expect(parseHuts({ error: "non" })).toBeNull();
    expect(parseHuts(null)).toBeNull();
  });
});

describe("distances", () => {
  const huts = parseHuts(answer(feature(1, 6.9, 45.95), feature(2, 6.9, 45.91), feature(3, 6.9, 46.1)))!.huts;

  it("autour du centre : garde ce qui est à 8 km ou moins, au plus près d'abord", () => {
    const near = hutsNear(huts, areaAroundCenter({ lat: 45.9, lng: 6.9 }));
    expect(near.map((hut) => hut.id)).toEqual([2, 1]);
    expect(near[0].distanceM).toBeGreaterThan(1000);
    expect(near[0].distanceM).toBeLessThan(1250);
  });

  it("le long de la trace : mesure jusqu'au tracé, pas seulement à ses points", () => {
    const area = areaAlongTrack([[{ lat: 45.9, lon: 6.8 }, { lat: 45.9, lon: 7.0 }]])!;
    const near = hutsNear(huts, area);
    expect(near.map((hut) => hut.id)).toEqual([2]);
    expect(near[0].distanceM).toBeLessThan(1250);
  });

  it("ne relie pas deux segments de trace séparés", () => {
    const area = areaAlongTrack([[{ lat: 45.91, lon: 6.7 }], [{ lat: 45.91, lon: 7.1 }]])!;
    expect(hutsNear(huts, area)).toEqual([]);
  });
});

describe("lecture d'une fiche", () => {
  const full = answer(feature(1, 6.9, 45.9, {
    date: { creation: "2010-01-01 00:00:00+01", derniere_modif: "2025-06-11 10:39:16.067492+02" },
    proprio: { nom: "Propriétaires", valeur: "Commune fictive\r\nTel : inventé" },
    acces: { nom: "Accès", valeur: "Par le sentier fictif." },
    remarque: { nom: "Remarque", valeur: "  " },
    info_comp: { eau: { nom: "Eau à moins de 100m", valeur: "Non" }, places: { nom: "Capacité d'accueil", nb: 6, valeur: 6 }, vide: { nom: "Poêle", valeur: "" } },
  }));

  it("garde les textes écrits, les équipements remplis et le jour de modification", () => {
    expect(parseHut(full)).toMatchObject({
      id: 1, modified: "2025-06-11",
      texts: [{ title: "Propriétaires", text: "Commune fictive\nTel : inventé" }, { title: "Accès", text: "Par le sentier fictif." }],
      features: [{ label: "Eau à moins de 100m", value: "Non" }],
    });
  });

  it("une fiche absente n'est pas inventée", () => {
    expect(parseHut(answer())).toBeNull();
  });
});

describe("balises des fiches", () => {
  it("retire les balises BBCode des textes et des équipements, sans toucher au reste", () => {
    const hut = parseHut(answer(feature(1, 6.9, 45.9, {
      acces: { nom: "Accès", valeur: "[color=red]Passage interdit[/color] [voir l'arrêté]" },
      info_comp: { eau: { nom: "Eau", valeur: "[b]Source[/b]" } },
    })));
    expect(hut?.texts).toEqual([{ title: "Accès", text: "Passage interdit [voir l'arrêté]" }]);
    expect(hut?.features).toEqual([{ label: "Eau", value: "Source" }]);
  });
});

describe("lecture des commentaires", () => {
  const withComments = (commentaires: unknown[]) => answer(feature(1, 6.9, 45.9, { commentaires }));

  it("lit le texte et l'auteur, et retire le BBCode sans l'interpréter", () => {
    const parsed = parseHutComments(withComments([
      { id: 48086, id_point: 1, texte: "Bon accueil, [color=red]à refaire[/color] !", auteur: "Pseudo" },
    ]));
    expect(parsed?.comments).toEqual([{ id: 48086, text: "Bon accueil, à refaire !", author: "Pseudo" }]);
  });

  it("dit l'auteur non indiqué pour un auteur vide, et écarte un texte vide", () => {
    const parsed = parseHutComments(withComments([
      { id: 1, texte: "Présent", auteur: "" },
      { id: 2, texte: "   ", auteur: "Quelqu'un" },
    ]));
    expect(parsed?.comments).toEqual([{ id: 1, text: "Présent", author: null }]);
  });

  it("garde dix commentaires au plus, dans l'ordre reçu, et le dit", () => {
    const many = Array.from({ length: HUT_COMMENTS_MAX + 3 }, (_, i) => ({ id: i + 1, texte: `Message ${i + 1}`, auteur: "Quelqu'un" }));
    const parsed = parseHutComments(withComments(many));
    expect(parsed?.comments).toHaveLength(HUT_COMMENTS_MAX);
    expect(parsed?.comments[0].text).toBe("Message 1");
    expect(parsed?.truncated).toBe(true);
  });

  it("une fiche sans commentaire n'est pas une panne", () => {
    expect(parseHutComments(withComments([]))).toEqual({ comments: [], truncated: false });
  });

  it("une réponse sans la liste des commentaires est illisible, pas vide", () => {
    expect(parseHutComments(answer(feature(1, 6.9, 45.9)))).toBeNull();
    expect(parseHutComments(answer())).toBeNull();
  });
});
