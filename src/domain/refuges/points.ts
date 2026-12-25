/**
 * Points d'eau (type 23) et passages délicats (type 3) de refuges.info, distincts des hébergements.
 * Contenu collaboratif sous CC BY-SA 2.0 : conditions dans `docs/sources-et-licences.md`.
 */
import { features, object, ownLink, prose, text, number, type Bbox } from "./refuges";

const TYPES = { 23: "water", 3: "passage" } as const;
export const POINTS_LIMIT = 200;

export type TerrainPoint = {
  id: number; type: "water" | "passage"; name: string; lng: number; lat: number;
  altitude: number | null;
  /** Jour de la dernière modification de la fiche. */
  modified: string | null;
  link: string | null;
  texts: Array<{ title: string; text: string }>;
};

/** La fiche complète dès la liste : elle porte la date et le texte, sans demande de plus par point. */
export function terrainPointsUrl(base: string, bbox: Bbox): string {
  return `${base}/api/bbox?${new URLSearchParams({ bbox: bbox.join(","), type_points: Object.keys(TYPES).reverse().join(","), nb_points: String(POINTS_LIMIT), detail: "complet", format_texte: "texte" })}`;
}

function readPoint(feature: unknown): TerrainPoint | null {
  const { geometry, properties } = object(feature);
  const p = object(properties);
  const coordinates = object(geometry).coordinates;
  const [lng, lat] = Array.isArray(coordinates) ? coordinates.map(number) : [];
  const id = number(p.id);
  const name = text(p.nom);
  const type = TYPES[number(object(p.type).id) as keyof typeof TYPES];
  if (id === null || !name || !type || lng == null || lat == null) return null;
  const day = text(object(p.date).derniere_modif).slice(0, 10);
  return {
    id, type, name, lng, lat, altitude: number(object(p.coord).alt),
    modified: /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null,
    link: ownLink(p.lien),
    texts: ["acces", "remarque"].flatMap((key) => {
      const block = object(p[key]);
      const body = prose(block.valeur);
      return body ? [{ title: text(block.nom), text: body }] : [];
    }),
  };
}

export function parseTerrainPoints(json: unknown): { points: TerrainPoint[]; truncated: boolean } | null {
  const list = features(json);
  if (!list) return null;
  return { points: list.map(readPoint).filter((point): point is TerrainPoint => point !== null), truncated: list.length >= POINTS_LIMIT };
}
