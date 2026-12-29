/**
 * Le proche à prévenir et les moyens de communication d'une sortie, et la liste de ce qui peut quitter l'appareil.
 * Le prénom et le téléphone sont ceux d'un tiers. Toute copie qui sort (copie, compte, fichier donné) passe par
 * `withoutPrivate`, tout ce qui revient par `keepPrivate` (`logique/sortie/on-device.ts`). `prep.ts` importe ce fichier : ce qui vient de lui ou de
 * `draft.ts` ne sert qu'à l'intérieur des fonctions.
 */
import { openInPrep } from "@/features/preparation-sorties/logique/parcours/draft";
import { EMPTY_PREP, type Prep } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";

export const MEANS = ["telephone", "radio", "balise"] as const;
export type Means = (typeof MEANS)[number];
/** `area` : les zones reconnues sous la trace et le lieu, gardées pour les lire sans réseau. */
export type Rescue = { name: string; phone: string; means: Means[]; worryDay: string; worryAt: string; area?: { key: string; zones: string[] } };
export const EMPTY_RESCUE: Rescue = { name: "", phone: "", means: [], worryDay: "", worryAt: "" };
export const CONTACT_MAX = 60;
export const CONTACT_PHONE_MAX = 30;

const text = (value: unknown, max: number) => (typeof value === "string" ? value.slice(0, max) : "");
const matching = (value: unknown, pattern: RegExp) => (typeof value === "string" && pattern.test(value) ? value : "");

/** `null` : rien de noté. */
export function readRescue(value: unknown): Rescue | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  const area = data.area as { key?: unknown; zones?: unknown } | undefined;
  const rescue: Rescue = {
    name: text(data.name, CONTACT_MAX),
    phone: text(data.phone, CONTACT_PHONE_MAX),
    means: MEANS.filter((means) => Array.isArray(data.means) && data.means.includes(means)),
    worryDay: matching(data.worryDay, /^\d{4}-\d{2}-\d{2}$/),
    worryAt: matching(data.worryAt, /^([01]\d|2[0-3]):[0-5]\d$/),
  };
  if (area && typeof area.key === "string" && Array.isArray(area.zones)) {
    rescue.area = { key: area.key.slice(0, 80), zones: area.zones.filter((zone): zone is string => typeof zone === "string").slice(0, 60).map((zone) => zone.slice(0, 30)) };
  }
  const written = rescue.name.trim() || rescue.phone.trim() || rescue.means.length || rescue.worryDay || rescue.worryAt || rescue.area;
  return written ? rescue : null;
}

export function rescueField(value: unknown): { rescue?: Rescue } {
  const rescue = readRescue(value);
  return rescue ? { rescue } : {};
}

function setRescue(outing: SavedOuting, rescue: Rescue | null): SavedOuting {
  if (!outing.prep) return outing;
  const prep = { ...outing.prep };
  delete prep.rescue;
  return { ...outing, prep: { ...prep, ...rescueField(rescue) } };
}

export const withRescue = (outing: SavedOuting, patch: Partial<Rescue>) => setRescue(outing, { ...EMPTY_RESCUE, ...outing.prep?.rescue, ...patch });

/**
 * Chaque champ de `Prep` est classé ici, et nulle part ailleurs : « part » avec la sortie, « reste » sur l'appareil,
 * « sans-proche » part sans le prénom ni le téléphone. Un champ neuf sans classement ne compile pas.
 */
export const PREP_EXPORT: Record<keyof Prep, "part" | "reste" | "sans-proche"> = {
  place: "part", period: "part", step: "part", visited: "part", later: "part", weather: "part", terrain: "part", bulletins: "part",
  zones: "part", relief: "part", access: "part", night: "part", triggers: "part", top: "part", basis: "part", checked: "part", checkedFor: "part",
  decisions: "part", travel: "part", dangerNotes: "part", activityFromRoute: "part", decision: "part",
  rescue: "sans-proche", group: "reste",
};
const STAYING = (Object.keys(PREP_EXPORT) as (keyof Prep)[]).filter((key) => PREP_EXPORT[key] === "reste");

/** La sortie telle qu'elle peut quitter l'appareil. */
export function withoutContact(outing: SavedOuting): SavedOuting {
  if (!outing.prep) return outing;
  const prep: Record<string, unknown> = { ...outing.prep };
  for (const key of STAYING) {
    if (key in EMPTY_PREP) prep[key] = EMPTY_PREP[key];
    else delete prep[key];
  }
  const next = { ...outing, prep: prep as Prep };
  return next.prep.rescue ? withRescue(next, { name: "", phone: "" }) : next;
}

export const hasContact = (rescue: Rescue | undefined): boolean => !!(rescue?.name.trim() || rescue?.phone.trim());

/** Une version venue d'un fichier ou du compte ne porte pas ce qui reste ici : l'appareil le garde. */
export function keepContact(incoming: SavedOuting, kept: SavedOuting | null | undefined): SavedOuting {
  const here = kept?.prep;
  if (!here) return incoming;
  const stays = STAYING.filter((key) => here[key] !== undefined);
  const contact = hasContact(here.rescue) && !hasContact(incoming.prep?.rescue);
  if (!stays.length && !contact) return incoming;
  // Une version sans préparation est d'abord ouverte comme à l'écran, pour garder le départ de sa trace.
  const next = incoming.prep ? incoming : openInPrep(incoming);
  const restored = { ...next, prep: { ...next.prep!, ...Object.fromEntries(stays.map((key) => [key, here[key]])) } };
  if (!contact) return restored;
  return setRescue(restored, { ...(restored.prep.rescue ?? here.rescue!), name: here.rescue!.name, phone: here.rescue!.phone });
}
