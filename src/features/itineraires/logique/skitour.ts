/**
 * Lecture des réponses de Skitour (format tiré de https://skitour.fr/api/, jamais essayé avec une vraie clé).
 * Topo-guide sous CC BY-SA 4.0 : on en garde des faits courts, aucun texte. Sorties sous CC BY-NC-ND 4.0 :
 * leur date et leur lien, rien d'autre. Skitour et camptocamp restent deux sources distinctes.
 */
import { number, object, text, type Raw } from "@/shared/validation/read";

/** Vrai quand le serveur détenait `SKITOUR_API_KEY` au build (`next.config.ts`) ; la clé elle-même ne sort jamais. */
export const skitourOn = process.env.SKITOUR_ON === "true";

export type SkitourTopo = {
  id: number; name: string; massif: string | null; startName: string | null; startAltitude: number | null;
  at: { lat: number; lng: number } | null; heightDiff: number | null; orientation: string | null;
  /** `dif_ski`, `difficulte` et `expo`, tels que Skitour les écrit ; `null` : non renseigné. */
  skiGrade: string | null; difficulty: string | null; exposure: string | null;
};
export type SkitourTopoDetail = { author: string | null; summits: Array<{ name: string; altitude: number | null }> };
export type SkitourOuting = { id: number; day: string | null; url: string };

export type SkitourToposAnswer = { status: "ok"; topos: SkitourTopo[]; receivedAt: number } | { status: "busy" } | { status: "failed" };
export type SkitourTopoAnswer = { status: "ok"; topo: SkitourTopoDetail; outings: SkitourOuting[]; receivedAt: number } | { status: "busy" } | { status: "failed" };

export const SKITOUR_TOPOS_URL = "https://skitour.fr/topos";
export const SKITOUR_DATA_LICENCE_URL = "https://creativecommons.org/licenses/by-sa/4.0/deed.fr";
export const skitourTopoUrl = (id: number) => `${SKITOUR_TOPOS_URL}/${id}`;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', nbsp: " ", "#39": "'" };
/** L'exemple publié contient des entités HTML dans les noms ; React les afficherait telles quelles. */
const label = (value: unknown) => text(value)?.replace(/&(amp|lt|gt|quot|nbsp|#39);/g, (_, name: string) => ENTITIES[name]).trim() || null;
/** Skitour écrit ses nombres en texte ; un zéro y tient lieu d'absence, il n'est jamais affiché. */
const positive = (value: unknown) => {
  const read = number(typeof value === "string" && value.trim() ? Number(value) : value);
  return read !== null && read > 0 ? read : null;
};
const identifier = (value: unknown) => {
  const id = positive(value);
  return id !== null && Number.isInteger(id) ? id : null;
};
const grade = (value: unknown) => {
  const read = label(value);
  return read === "0" ? null : read;
};
const list = (json: unknown): Raw[] | null => (Array.isArray(json) ? json.map(object) : null);

function at(value: unknown): SkitourTopo["at"] {
  if (!Array.isArray(value)) return null;
  const [lat, lng] = value.map((part) => (typeof part === "string" && part.trim() ? number(Number(part)) : null));
  return lat != null && lng != null ? { lat, lng } : null;
}

export function parseSkitourTopos(json: unknown): SkitourTopo[] | null {
  return (
    list(json)?.flatMap((raw) => {
      const id = identifier(raw.id);
      const name = label(raw.nom);
      if (id === null || !name) return [];
      const start = object(raw.depart);
      return [{
        id, name, massif: label(object(raw.massif).nom), startName: label(start.nom), startAltitude: positive(start.altitude), at: at(start.latlon),
        heightDiff: positive(raw.denivele), orientation: grade(raw.orientation), skiGrade: grade(raw.dif_ski), difficulty: grade(raw.difficulte), exposure: grade(raw.expo),
      }];
    }) ?? null
  );
}

export function parseSkitourTopo(json: unknown, id: number): SkitourTopoDetail | null {
  const raw = object(json);
  if (identifier(raw.id) !== id) return null;
  return {
    author: label(object(raw.auteur).pseudo),
    summits: (list(raw.sommets) ?? []).flatMap((summit) => {
      const name = label(summit.nom);
      return name ? [{ name, altitude: positive(summit.altitude) }] : [];
    }),
  };
}

/** « 2022-11-30 » à l'heure de Paris, depuis des secondes Unix. */
const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" });
const dayOf = (value: unknown) => {
  const seconds = positive(value);
  return seconds !== null && seconds < 1e11 ? PARIS_DAY.format(seconds * 1000) : null;
};

export function parseSkitourOutings(json: unknown): SkitourOuting[] | null {
  return (
    list(json)
      ?.flatMap((raw) => {
        const id = identifier(raw.id);
        return id === null ? [] : [{ id, day: dayOf(raw.date), url: `https://skitour.fr/sorties/${id}` }];
      })
      .sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "")) ?? null
  );
}

/** « SW » → « SO » ; une valeur qui n'est pas une direction reste telle quelle. */
export const orientationLabel = (value: string) => (/^[NSEW]{1,3}$/.test(value) ? value.replaceAll("W", "O") : value);
