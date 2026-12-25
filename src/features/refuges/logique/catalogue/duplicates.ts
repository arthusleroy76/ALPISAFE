/**
 * Fusion seulement quand référence, ou nom, nature et distance, concordent. Dans le doute, la paire part dans la
 * liste à relire. L'autre n'est écartée que si elle ne peut guère être un autre abri : même nature, pas de local
 * d'hiver d'un seul côté, et même nom ou, tout près, un nom qui manque.
 */
import { distinctive } from "@/features/refuges/logique/opening";
import { haversineM } from "@/shared/trace/stats";
import { SERVICE_FIELDS } from "./claims";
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

/** Les équipements ne comptent pas : les lire n'a pas à changer quelle fiche reste. */
const detail = (structure: Structure) => structure.claims.filter((claim) => !(SERVICE_FIELDS as readonly string[]).includes(claim.field)).length;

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

export function mergeDuplicates(
  candidates: Structure[],
  /** Références du catalogue précédent : dans une paire, la fiche déjà publiée reste. */
  published: Set<string> = new Set(),
): { structures: Structure[]; toReview: Doubt[]; merges: Merge[] } {
  const kept: Structure[] = [];
  const toReview: Doubt[] = [];
  const merges: Merge[] = [];
  const byRef = new Map<string, number>();
  const index = (position: number) => refKeys(kept[position]).forEach((key) => byRef.set(key, position));

  const known = (structure: Structure) => Number(refKeys(structure).some((key) => published.has(key)));

  for (const candidate of [...candidates].sort((a, b) => known(b) - known(a) || byPriority(a, b))) {
    const shared = refKeys(candidate).map((key) => byRef.get(key)).find((position) => position !== undefined);
    const near = (other: Structure) => Math.abs(other.lat - candidate.lat) < FAR_DEGREES && Math.abs(other.lng - candidate.lng) < 2 * FAR_DEGREES;
    let position = -1;
    let reason = "";
    if (shared !== undefined && (distanceM(kept[shared], candidate) <= SAME_REF_M || kept[shared].references[0].ref === candidate.references[0].ref)) {
      [position, reason] = [shared, "même référence"];
    } else if (shared === undefined) {
      position = kept.findIndex((other) => near(other) && other.category === candidate.category && sameName(other, candidate) && distanceM(other, candidate) <= MERGE_M);
      reason = "même nom, même nature, 150 m au plus";
    }
    if (position >= 0) {
      const target = kept[position];
      if (refKey(target.references[0]) !== refKey(candidate.references[0])) {
        merges.push({ kept: refKey(target.references[0]), merged: refKey(candidate.references[0]), reason });
      }
      kept[position] = merge(target, candidate);
      index(position);
      continue;
    }
    const doubt = (near: Structure, reason: string, published = false): Doubt =>
      ({ kept: near, other: candidate, reason, distanceM: Math.round(distanceM(near, candidate)), published });
    const doubts = shared !== undefined
      ? [doubt(kept[shared], "même fiche refuges.info, à plus de 500 m")]
      : kept.filter(near).flatMap((other) => {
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
  return { structures: kept, toReview, merges };
}
