/** La décision finale est celle de la personne : rien n'est calculé, conseillé ni fermé à sa place. */
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { readBulletins, type BulletinExtract } from "./bulletin";
import { CHANGE_MAX, type FinalDecision } from "./decision-lue";
import { resume, withOutcome } from "./draft";
import { EMPTY_PREP, fingerprint, placeKey, trackStamp, whenKey, type Prep } from "./prep";
import { readRelief } from "./terrain";
import { readZones } from "./zones";

export type Choice = NonNullable<FinalDecision["choice"]> | "reportee" | "annulee";

/** Un bulletin sans son heure de lecture : le relire à l'identique ne change pas la décision. */
const published = (extract: BulletinExtract | null) => extract && { ...extract, readAt: 0 };

/** Ce sur quoi la décision a été prise : date, départ, jours, trace, lieu, prévisions, bulletins et terrain lus, groupe. */
function seenOf(outing: SavedOuting): string {
  const prep = outing.prep ?? EMPTY_PREP;
  const top = prep.top as { askedAt?: unknown } | undefined;
  return fingerprint(JSON.stringify([
    whenKey(outing.details.date, prep.period),
    placeKey(prep.place),
    outing.main ? trackStamp(outing.main.text) : "",
    outing.timing.start,
    outing.details.days,
    outing.dayStarts[0] ?? "",
    prep.weather.read?.askedAt ?? 0,
    typeof top?.askedAt === "number" ? top.askedAt : 0,
    Object.keys(prep.bulletins).sort(),
    // Relus : l’ordre des champs ne doit pas dépendre de la façon dont l’extrait a été fabriqué.
    Object.values(readBulletins(prep.bulletins)).map(published),
    readZones(prep.zones).sort((a, b) => a.key.localeCompare(b.key)).map(({ key, status, extract }) => [key, status, published(extract)]),
    { ...readRelief(prep.relief), readAt: 0 },
    [...outing.details.participants].sort(),
  ]));
}

export const changedSinceDecision = (outing: SavedOuting): boolean => !!outing.prep?.decision?.choice && outing.prep.decision.seen !== seenOf(outing);

export function chosenOf(outing: SavedOuting): Choice | null {
  if (outing.status === "reportee" || outing.status === "annulee") return outing.status;
  return outing.prep?.decision?.choice ?? null;
}

function setDecision(outing: SavedOuting, decision: FinalDecision | null): SavedOuting {
  const prep: Prep = { ...(outing.prep ?? EMPTY_PREP) };
  delete prep.decision;
  return { ...outing, prep: decision ? { ...prep, decision } : prep };
}

/** « Ce que je change » et l'étape suivent d'un choix à l'autre : rien d'écrit ne s'efface tout seul. */
export function decide(outing: SavedOuting, choice: NonNullable<FinalDecision["choice"]>, at: number): SavedOuting {
  const next = outing.status === "reportee" ? resume(outing) : outing;
  const before = outing.prep?.decision;
  return setDecision(next, { choice, at, change: before?.change ?? "", step: before?.step ?? null, seen: seenOf(next) });
}

/** Ce que je change et l'étape à reprendre ; la date du choix ne bouge pas. */
export function decisionPatch(outing: SavedOuting, patch: Partial<Pick<FinalDecision, "change" | "step">>): SavedOuting {
  const decision = outing.prep?.decision;
  return decision ? setDecision(outing, { ...decision, ...patch, change: (patch.change ?? decision.change).slice(0, CHANGE_MAX) }) : outing;
}

export const postpone = (outing: SavedOuting, date: string): SavedOuting => withOutcome(outing, date ? "new-date" : "no-date", date);
export const cancelOuting = (outing: SavedOuting): SavedOuting => withOutcome(outing, "cancel");
