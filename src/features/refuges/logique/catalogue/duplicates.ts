/**
 * Fusion seulement quand référence, ou nom, nature et distance, concordent. Dans le doute, la paire part dans la
 * liste à relire. L'autre n'est écartée que si elle ne peut guère être un autre abri : même nature, pas de local
 * d'hiver d'un seul côté, et même nom ou, tout près, un nom qui manque.
 * Les décisions relues à la main passent avant ces règles.
 */
import { distinctive } from "@/features/refuges/logique/opening";
import { haversineM } from "@/shared/trace/stats";
import { EXTRA_FIELDS, SERVICE_FIELDS } from "./claims";
import type { Category, Reference, Structure } from "./structure";

const MERGE_M = 150;
/** Au-delà, deux noms proches désignent deux lieux. */
const NAMED_M = 300;
const TOO_CLOSE_M = 50;
/** Deux objets citant la même fiche refuges.info plus loin que cela : une erreur de balise est plus probable. */
const SAME_REF_M = 500;
/** Au-delà (environ 550 m), seule la référence peut rapprocher. */
const FAR_DEGREES = 0.005;

/** `published` : `other` est au catalogue lui aussi. */
export type Doubt = { kept: Structure; other: Structure; reason: string; distanceM: number; published: boolean };
export type Merge = { kept: string; merged: string; reason: string };
/** `garder` et `autre` : références OpenStreetMap. */
export type Decision = { decision: "meme" | "distincts" | "annexe"; garder: string; autre: string };
/** `moved` : objets maintenant trop éloignés ; `gone` : l'un des deux n'est plus lu. */
export type Followed = { applied: Decision[]; moved: Decision[]; gone: Decision[] };

export const refKey = (reference: Pick<Reference, "source" | "ref">) => `${reference.source}:${reference.ref}`;
export const refKeys = (structure: Structure) => structure.references.map(refKey);
export const distanceM = (a: Structure, b: Structure) => haversineM({ lat: a.lat, lon: a.lng }, { lat: b.lat, lon: b.lng });

const namesOf = (structure: Structure) =>
  [structure.name, ...structure.otherNames.map((other) => other.name)].flatMap((name) => (name ? distinctive(name) || [] : []));

export const sameName = (a: Structure, b: Structure) => {
  const names = new Set(namesOf(a));
  return namesOf(b).some((name) => names.has(name));
};

const included = (a: string, b: string) => {
  const words = new Set(b.split(" "));
  return a.split(" ").every((word) => words.has(word));
};
const closeName = (a: Structure, b: Structure) => namesOf(a).some((one) => namesOf(b).some((two) => included(one, two) || included(two, one)));

export const WINTER_NAME = /hiver|winter|invern|zimsk|hors gardiennage/i;
const isWinterRoom = (structure: Structure) => WINTER_NAME.test(structure.name ?? "");
/** Un local d'hiver ou une autre nature peut être un autre abri : le cacher serait pire qu'un doublon visible. */
const sameKind = (a: Structure, b: Structure) => a.category === b.category && isWinterRoom(a) === isWinterRoom(b);

const CATEGORY_RANK: Record<Category, number> = { refuge: 0, cabane: 1, bivouac: 2, abri: 3, autre: 4 };

const UNCOUNTED: readonly string[] = [...SERVICE_FIELDS, ...EXTRA_FIELDS];

/** Équipements et champs ajoutés ne comptent pas : les lire n'a pas à changer quelle fiche reste. */
const detail = (structure: Structure) => structure.claims.filter((claim) => !UNCOUNTED.includes(claim.field)).length;

/** La fiche la mieux renseignée d'abord : c'est elle qui reste. L'ordre ne dépend pas de celui de la lecture. */
const byPriority = (a: Structure, b: Structure) =>
  CATEGORY_RANK[a.category] - CATEGORY_RANK[b.category] ||
  b.references.length - a.references.length ||
  detail(b) - detail(a) ||
  refKey(a.references[0]).localeCompare(refKey(b.references[0]));

const unique = <T>(items: T[], key: (item: T) => string) => [...new Map(items.map((item) => [key(item), item])).values()];

function merge(kept: Structure, other: Structure): Structure {
  const otherName = other.name && other.name !== kept.name ? [{ lang: null, name: other.name }] : [];
  return {
    ...kept,
    name: kept.name ?? other.name,
    otherNames: unique([...kept.otherNames, ...(kept.name ? otherName : []), ...other.otherNames], (n) => `${n.lang}:${n.name}`),
    altitude: kept.altitude ?? other.altitude,
    countries: unique([...kept.countries, ...other.countries], (code) => code).sort(),
    region: kept.region ?? other.region,
    references: unique([...kept.references, ...other.references], refKey),
    claims: unique([...kept.claims, ...other.claims], (claim) => JSON.stringify(claim)),
  };
}

const holds = (structure: Structure, osm: string) => structure.references.some((r) => r.source === "osm" && r.ref === osm);
const decidedPair = (a: Structure, b: Structure, { garder, autre }: Decision) =>
  (holds(a, garder) && holds(b, autre)) || (holds(a, autre) && holds(b, garder));

/** Réunit les objets « meme » sur la base de `garder` et retire les « annexe », avant les règles ordinaires. */
function applyDecisions(candidates: Structure[], decisions: Decision[]) {
  const followed: Followed = { applied: [], moved: [], gone: [] };
  const dropped: Decision[] = [];
  const joined: Decision[] = [];
  for (const decision of decisions) {
    const [one, two] = [decision.garder, decision.autre].map((ref) => candidates.find((c) => holds(c, ref)));
    if (!one || !two) followed.gone.push(decision);
    else if (decision.decision !== "distincts" && distanceM(one, two) > SAME_REF_M) followed.moved.push(decision);
    else {
      followed.applied.push(decision);
      if (decision.decision === "annexe") dropped.push(decision);
      if (decision.decision === "meme") joined.push(decision);
    }
  }
  const annexes = candidates.filter((c) => dropped.some(({ autre }) => holds(c, autre)));
  let pool = candidates.filter((c) => !annexes.includes(c));
  const bases = new Set<Structure>();
  const merges: Merge[] = [];
  const pending = [...joined];
  while (pending.length) {
    const group = [pending.shift()!];
    const refs = new Set([group[0].garder, group[0].autre]);
    for (let n = 0; n < pending.length; n++) {
      if (!refs.has(pending[n].garder) && !refs.has(pending[n].autre)) continue;
      const [next] = pending.splice(n, 1);
      group.push(next);
      refs.add(next.garder).add(next.autre);
      n = -1;
    }
    const members = pool.filter((c) => [...refs].some((ref) => holds(c, ref))).sort((a, b) => refKey(a.references[0]).localeCompare(refKey(b.references[0])));
    if (!members.length) continue;
    const root = group.find(({ garder }) => !group.some(({ autre }) => autre === garder)) ?? group[0];
    const base = members.find((c) => holds(c, root.garder)) ?? members[0];
    const whole = members.filter((c) => c !== base).reduce((target, other) => {
      if (refKey(target.references[0]) !== refKey(other.references[0])) {
        merges.push({ kept: refKey(target.references[0]), merged: refKey(other.references[0]), reason: "décision relue" });
      }
      return merge(target, other);
    }, base);
    pool = [...pool.filter((c) => !members.includes(c)), whole];
    bases.add(whole);
  }
  const distinct = decisions.filter((entry) => entry.decision === "distincts");
  const apart = (a: Structure, b: Structure) => distinct.some((decision) => decidedPair(a, b, decision));
  return { pool, bases, apart, annexes, merges, followed };
}

export function mergeDuplicates(
  candidates: Structure[],
  /** Références du catalogue précédent : dans une paire, la fiche déjà publiée reste. */
  published: Set<string> = new Set(),
  decisions: Decision[] = [],
): { structures: Structure[]; toReview: Doubt[]; merges: Merge[]; annexes: Structure[]; decisions: Followed } {
  const { pool, bases, apart, annexes, merges, followed } = applyDecisions(candidates, decisions);
  const kept: Structure[] = [];
  const toReview: Doubt[] = [];
  const byRef = new Map<string, number>();
  const index = (position: number) => refKeys(kept[position]).forEach((key) => byRef.set(key, position));

  const known = (structure: Structure) => Number(refKeys(structure).some((key) => published.has(key)));

  for (const candidate of [...pool].sort((a, b) => known(b) - known(a) || byPriority(a, b))) {
    const shared = refKeys(candidate).map((key) => byRef.get(key))
      .find((position) => position !== undefined && !apart(kept[position], candidate));
    const near = (other: Structure) => Math.abs(other.lat - candidate.lat) < FAR_DEGREES && Math.abs(other.lng - candidate.lng) < 2 * FAR_DEGREES;
    let position = -1;
    let reason = "";
    if (shared !== undefined && (distanceM(kept[shared], candidate) <= SAME_REF_M || kept[shared].references[0].ref === candidate.references[0].ref)) {
      [position, reason] = [shared, "même référence"];
    } else if (shared === undefined) {
      position = kept.findIndex((other) => near(other) && !apart(other, candidate) && other.category === candidate.category && sameName(other, candidate) && distanceM(other, candidate) <= MERGE_M);
      reason = "même nom, même nature, 150 m au plus";
    }
    if (position >= 0) {
      // Une fiche réunie par décision garde sa base, même lue après sa voisine.
      const [target, other] = bases.has(candidate) && !bases.has(kept[position]) ? [candidate, kept[position]] : [kept[position], candidate];
      if (refKey(target.references[0]) !== refKey(other.references[0])) {
        merges.push({ kept: refKey(target.references[0]), merged: refKey(other.references[0]), reason });
      }
      kept[position] = merge(target, other);
      if (bases.has(target)) bases.add(kept[position]);
      index(position);
      continue;
    }
    const doubt = (near: Structure, reason: string, published = false): Doubt =>
      ({ kept: near, other: candidate, reason, distanceM: Math.round(distanceM(near, candidate)), published });
    const doubts = shared !== undefined
      ? [doubt(kept[shared], "même fiche refuges.info, à plus de 500 m")]
      : kept.filter((other) => near(other) && !apart(other, candidate)).flatMap((other) => {
          const metres = distanceM(other, candidate);
          const alike = sameKind(other, candidate);
          if (alike && metres <= NAMED_M && sameName(other, candidate)) return [doubt(other, "même nom")];
          if (alike && metres < TOO_CLOSE_M && !(other.name && candidate.name)) return [doubt(other, "à moins de 50 m, nom manquant")];
          if (metres <= NAMED_M && closeName(other, candidate)) return [doubt(other, "nom proche", true)];
          return metres < TOO_CLOSE_M ? [doubt(other, "à moins de 50 m", true)] : [];
        });
    const holding = doubts.find((entry) => !entry.published);
    if (holding) {
      toReview.push(holding);
      continue;
    }
    // Deux fiches publiées : le sens de la paire ne doit pas changer d'un import à l'autre.
    toReview.push(...doubts.map((entry) => (byPriority(entry.kept, entry.other) <= 0 ? entry : { ...entry, kept: entry.other, other: entry.kept })));
    index(kept.push(candidate) - 1);
  }
  const pairKey = ({ kept: one, other }: Doubt) => `${refKey(one.references[0])} ${refKey(other.references[0])}`;
  toReview.sort((a, b) => pairKey(a).localeCompare(pairKey(b)));
  return { structures: kept, toReview, merges, annexes, decisions: followed };
}
