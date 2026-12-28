/**
 * Ordre et sens des morceaux d'un tracé dont la source ne donne ni l'un ni l'autre : ils se raccordent par leurs
 * extrémités, à 10 m près. S'ils ne se ramènent pas à une seule ligne, aucun ordre n'est forcé.
 */
import { haversineM } from "@/shared/trace/stats";
import type { Position } from "@/shared/validation/read";

const JOIN_M = 10;
export type Chain = { segments: Position[][]; gaps: boolean; unordered: boolean };

const ends = (line: Position[]) => [line[0], line[line.length - 1]];
const near = (a: Position, b: Position) => haversineM(a, b) <= JOIN_M;
const lengthOfLine = (line: Position[]) => line.reduce((sum, p, i) => (i ? sum + haversineM(line[i - 1], p) : 0), 0);
const touches = (a: Position[], b: Position[]) => ends(a).some((p) => b.some((q) => near(p, q))) || ends(b).some((p) => a.some((q) => near(p, q)));

/** Plus d'un groupe de morceaux qui se touchent : il manque quelque chose entre eux. */
function apart(lines: Position[][]): boolean {
  const reached = new Set([0]);
  for (const i of reached) lines.forEach((line, j) => { if (!reached.has(j) && touches(lines[i], line)) reached.add(j); });
  return reached.size < lines.length;
}

export function chainLines(lines: Position[][]): Chain {
  // Un bout plus court que la tolérance de raccord n'ajoute aucun chemin : il ne ferait qu'un faux embranchement.
  const long = lines.filter((line) => lengthOfLine(line) > JOIN_M);
  const pieces = long.length ? long : lines;
  if (pieces.length < 2) return { segments: pieces, gaps: false, unordered: false };
  const kept = { segments: pieces, gaps: apart(pieces), unordered: true };
  const nodes: Position[] = [];
  const nodeOf = (p: Position) => {
    const found = nodes.findIndex((node) => near(node, p));
    return found >= 0 ? found : nodes.push(p) - 1;
  };
  const edges = pieces.map((line) => ends(line).map(nodeOf));
  const degree = nodes.map((_, node) => edges.flat().filter((other) => other === node).length);
  if (degree.some((count) => count > 2)) return kept;

  const used = new Set<number>();
  const path: Array<{ line: Position[]; reversed: boolean }> = [];
  let at = Math.max(degree.indexOf(1), 0);
  for (;;) {
    const next = edges.findIndex((edge, i) => !used.has(i) && edge.includes(at));
    if (next < 0) break;
    used.add(next);
    const reversed = edges[next][0] !== at;
    path.push({ line: pieces[next], reversed });
    at = edges[next][reversed ? 0 : 1];
  }
  if (path.length < pieces.length) return kept;
  // Sens de parcours : celui qu'ont le plus de mètres dans le jeu.
  const forward = path.reduce((sum, { line, reversed }) => sum + lengthOfLine(line) * (reversed ? -1 : 1), 0) >= 0;
  const oriented = path.map(({ line, reversed }) => (reversed === forward ? [...line].reverse() : line));
  if (!forward) oriented.reverse();
  // Seul un point écrit deux fois est retiré au raccord : aucun autre n'est perdu ni déplacé.
  const joined = oriented.reduce((all, line) => {
    const end = all[all.length - 1];
    return all.concat(end.lat === line[0].lat && end.lon === line[0].lon ? line.slice(1) : line);
  });
  return { segments: [joined], gaps: false, unordered: false };
}
