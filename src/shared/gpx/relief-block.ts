/**
 * Les altitudes du relief choisies par la personne : un commentaire ajouté à la fin du GPX de la sortie, dont le texte
 * d'origine ne change pas. Il porte le nombre de points, une empreinte de leurs positions, puis chaque altitude en
 * mètres entiers, en écart avec la précédente.
 */
import type { TrackSegment } from "./types";

const BLOCK = /\n<!--alpisafe-relief 1 (\d+) ([0-9a-f]+) (-?\d+(?:,-?\d+)*)-->$/;
const ANY_BLOCK = /\n<!--alpisafe-relief [^>]*-->$/;
const MIN_M = -500;
const MAX_M = 9000;

/** FNV-1a des positions : un bloc recopié dans un autre tracé, ou après une retouche des points, ne vaut plus. */
function fingerprint(segments: TrackSegment[]): string {
  let hash = 0x811c9dc5;
  for (const { points } of segments) {
    for (const { lat, lon } of points) {
      for (const char of `${lat},${lon};`) hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193);
    }
  }
  return (hash >>> 0).toString(16);
}

export const dropReliefBlock = (text: string) => text.replace(ANY_BLOCK, "");

/** `relief` suit les segments lus dans `text`, avec une altitude à chaque point. */
export function withReliefBlock(text: string, segments: TrackSegment[], relief: Array<Array<number | null>>): string {
  let previous = 0;
  const deltas = relief.flat().map((value) => {
    const metres = Math.round(value!);
    const delta = metres - previous;
    previous = metres;
    return delta;
  });
  return `${dropReliefBlock(text)}\n<!--alpisafe-relief 1 ${deltas.length} ${fingerprint(segments)} ${deltas.join(",")}-->`;
}

/** Les altitudes du bloc, à la suite, ou `null` s'il manque, ne correspond pas à ces points ou n'a pas de sens. */
export function readReliefBlock(text: string, segments: TrackSegment[]): number[] | null {
  const [, count, hash, list] = BLOCK.exec(text) ?? [];
  if (!list) return null;
  const points = segments.reduce((sum, segment) => sum + segment.points.length, 0);
  const deltas = list.split(",");
  if (Number(count) !== points || deltas.length !== points || hash !== fingerprint(segments)) return null;
  let metres = 0;
  const values = deltas.map((delta) => (metres += Number(delta)));
  return values.every((value) => value >= MIN_M && value <= MAX_M) ? values : null;
}
