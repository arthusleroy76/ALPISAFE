/**
 * Pour la prochaine sortie : ce qui reste à voir, l'âge de ce qui a été lu et la décision déjà prise. Aucun appel
 * réseau. À part de `reste.ts` : ces lecteurs ne pèsent pas sur la liste.
 */
import { BULLETIN_SERVICES, bulletinStanding, type BulletinExtract } from "@/features/preparation-sorties/logique/parcours/bulletin";
import { changedSinceDecision } from "@/features/preparation-sorties/logique/parcours/decision-finale";
import { EMPTY_PREP, placeKey } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { topStale } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { keptZones, zoneLabel } from "@/features/preparation-sorties/logique/parcours/zones";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { fr } from "@/shared/i18n/fr";
import { keptBulletinTexts, zoneTexts } from "@/shared/i18n/fr-point-haut";
import { frReste as t } from "@/shared/i18n/fr-reste";
import { frSecours } from "@/shared/i18n/fr-secours";
import { stepsToSee, type ToSee } from "./reste";

export type Remaining = { steps: ToSee[]; reads: string[]; decision: { text: string; stale: string | null } | null };

function age(at: number, now: number): string {
  const hours = Math.floor((now - at) / 3_600_000);
  if (hours < 1) return t.age.now;
  return hours < 48 ? t.age.hours(hours) : t.age.days(Math.floor(hours / 24));
}

/** Une lecture de bulletin : quand, et ce qui ne vaut plus pour la sortie. Aucun degré n'est repris ici. */
function bulletinLine(label: string, bulletin: BulletinExtract, date: string, now: number): string {
  const { covers, state } = bulletinStanding(bulletin, date, now);
  return [
    t.bulletin(label, momentText(bulletin.readAt), age(bulletin.readAt, now)),
    state === "expire" && t.expired,
    covers === false && t.notCovered,
  ].filter(Boolean).join(" ");
}

function readsOf(outing: SavedOuting, now: number): string[] {
  const prep = outing.prep ?? EMPTY_PREP;
  const { date } = outing.details;
  const services = { ...fr.prepare.review.bulletin.services, ...keptBulletinTexts.services };
  const reads: string[] = [];
  const read = prep.weather.read?.askedAt;
  if (read) reads.push(t.forecast(momentText(read), age(read, now)));
  const top = (prep.top as { askedAt?: unknown } | undefined)?.askedAt;
  if (typeof top === "number") reads.push([t.top(momentText(top), age(top, now)), topStale(outing) && t.topStale].filter(Boolean).join(" "));
  for (const service of BULLETIN_SERVICES) {
    const bulletin = prep.bulletins[service];
    if (bulletin && bulletin.place === placeKey(prep.place)) reads.push(bulletinLine(services[service], bulletin, date, now));
  }
  for (const { entry, stale } of keptZones(outing)) {
    const line = entry.extract
      ? bulletinLine(zoneLabel(entry), entry.extract, date, now)
      : `${t.zone(zoneLabel(entry), momentText(entry.readAt), age(entry.readAt, now))} ${zoneTexts[entry.status === "lu" ? "aucun" : entry.status].replace(/^./, (first) => first.toLocaleUpperCase("fr-FR"))}`;
    reads.push(stale ? `${line} ${zoneTexts.stale}` : line);
  }
  return reads;
}

export function remaining(outing: SavedOuting, now: number): Remaining {
  const reads = readsOf(outing, now);
  const { decision } = outing.prep ?? EMPTY_PREP;
  return {
    steps: stepsToSee(outing),
    reads: reads.length ? reads : [t.none],
    decision: decision?.choice
      ? {
          text: `${frSecours.decision.choices[decision.choice]}. ${frSecours.decision.on(longDate(localDay(new Date(decision.at))))}`,
          stale: changedSinceDecision(outing) ? frSecours.review.stale : null,
        }
      : null,
  };
}
