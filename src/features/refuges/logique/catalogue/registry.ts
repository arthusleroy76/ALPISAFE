/**
 * Le catalogue précédent sert de registre des identifiants : par la référence d'abord, puis par le nom et la
 * distance. Une structure que la source ne donne plus reste, marquée du jour où elle a disparu.
 */
import { distanceM, refKey, refKeys, sameName } from "./duplicates";
import { changesBetween, newestFirst } from "./history";
import type { Change, Structure } from "./structure";

/** Objet redessiné : distance tolérée avec le même nom, et sans nom. */
const MOVED_M = 150;
const MOVED_UNNAMED_M = 50;

/** FNV-1a sur deux graines : 48 bits, sans dépendance. */
function newId(seed: string): string {
  const hash = (start: number) => {
    let value = start;
    for (const char of seed) value = Math.imul(value ^ char.codePointAt(0)!, 0x01000193) >>> 0;
    return value.toString(16).padStart(8, "0");
  };
  return `r${hash(0x811c9dc5)}${hash(0x050c5d1f).slice(0, 4)}`;
}

const moved = (before: Structure, now: Structure) => {
  if (before.category !== now.category) return false;
  if (before.name === null && now.name === null) return distanceM(before, now) < MOVED_UNNAMED_M;
  return distanceM(before, now) <= MOVED_M && sameName(before, now);
};

/** La première borne ne compte pas : elle dépend de l'ancienneté des données relues. */
const sameChange = (a: Change, b: Change) =>
  a.field === b.field && a.by === b.by && a.to.join("\n") === b.to.join("\n");

/** Case non relue : ce que le candidat ne porte pas n'est pas perdu. */
const keeping = (now: Structure, before: Structure): Structure => ({
  ...now,
  references: [...now.references, ...before.references.filter((old) => !refKeys(now).includes(refKey(old)))],
  claims: [...now.claims, ...before.claims.filter((old) => !now.claims.some((c) => c.field === old.field && c.source === old.source))],
});

export function applyRegistry(
  current: Structure[], previous: Structure[], isRead: (structure: Structure) => boolean, today: string,
  /** Références que la source donne encore, mais écartées ou mises à relire. */
  stillListed: string[] = [],
) {
  const byRef = new Map(previous.flatMap((before) => refKeys(before).map((key) => [key, before] as const)));
  const matched = new Map<Structure, Structure>();
  const taken = new Set<Structure>();
  const match = (now: Structure, before: Structure | undefined) => {
    if (!before || taken.has(before) || matched.has(now)) return;
    matched.set(now, before);
    taken.add(before);
  };
  for (const source of ["osm", "refuges.info"]) {
    for (const now of current) {
      for (const reference of now.references) {
        const before = byRef.get(refKey(reference));
        // Une structure d'une case non lue ne se reprend que par le même objet OSM.
        if (reference.source === source && before && (source === "osm" || isRead(before))) match(now, before);
      }
    }
  }
  for (const now of current) {
    if (!matched.has(now)) match(now, previous.find((before) => !taken.has(before) && isRead(before) && moved(before, now)));
  }

  const ids = new Set(previous.map((before) => before.id));
  const added: string[] = [];
  const returned: string[] = [];
  /** Les changements notés par cet import, pour le rapport. */
  const recorded: (Change & Pick<Structure, "id" | "name">)[] = [];
  const structures = current.map((now) => {
    const before = matched.get(now);
    if (before?.missingSince) returned.push(before.id);
    if (before) {
      // Comparé au candidat tel que lu : complété par `keeping`, il mêlerait valeurs relues et non relues.
      // Une relecture de données plus anciennes, puis des récentes, redonne un changement déjà noté.
      const changes = changesBetween(before, now).filter((change) => !before.history?.some((noted) => sameChange(noted, change)));
      recorded.push(...changes.map((change) => ({ id: before.id, name: now.name, ...change })));
      const history = newestFirst([...changes, ...(before.history ?? [])]);
      return { ...(isRead(before) ? now : keeping(now, before)), id: before.id, missingSince: null, ...(history.length && { history }) };
    }
    let id = newId(refKey(now.references[0]));
    for (let n = 2; ids.has(id); n++) id = newId(`${refKey(now.references[0])}#${n}`);
    ids.add(id);
    added.push(id);
    return { ...now, id };
  });

  const listed = new Set([...current.flatMap(refKeys), ...stillListed]);
  const missing: string[] = [];
  const retired: string[] = [];
  for (const before of previous.filter((entry) => !taken.has(entry))) {
    if (!isRead(before)) structures.push(before);
    else if (refKeys(before).some((key) => key.startsWith("osm:") && listed.has(key))) retired.push(before.id);
    else {
      if (!before.missingSince) missing.push(before.id);
      structures.push({ ...before, missingSince: before.missingSince ?? today });
    }
  }
  recorded.sort((a, b) => a.id.localeCompare(b.id));
  return { structures, added, missing, returned, retired, recorded };
}

/**
 * Adresses des fiches retirées : l'ancien identifiant mène à la fiche qui porte maintenant une de ses références
 * OpenStreetMap. Les entrées précédentes restent tant que leur destination, au bout de la chaîne, est publiée.
 */
export function movedAddresses(previousMoved: Record<string, string>, previous: Structure[], structures: Structure[]) {
  const published = new Set(structures.map((s) => s.id));
  const holder = new Map(structures.flatMap((s) => refKeys(s).map((key) => [key, s.id] as const)));
  const next = new Map(Object.entries(previousMoved));
  for (const before of previous.filter((entry) => !published.has(entry.id))) {
    const to = refKeys(before).filter((key) => key.startsWith("osm:")).map((key) => holder.get(key)).find(Boolean);
    if (to) next.set(before.id, to);
  }
  const end = (id: string) => {
    const seen = new Set<string>();
    while (!published.has(id) && next.has(id) && !seen.has(id)) {
      seen.add(id);
      id = next.get(id)!;
    }
    return id;
  };
  return Object.fromEntries(
    [...next].map(([old, to]) => [old, end(to)] as const)
      .filter(([old, to]) => !published.has(old) && published.has(to))
      .sort(([a], [b]) => a.localeCompare(b)),
  );
}
