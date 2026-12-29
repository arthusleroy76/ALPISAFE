/**
 * Les heures réelles d'une sortie face à l'horaire estimé, comptées depuis le départ réel. Un écart est dit tel quel,
 * sans jugement ni conseil de vitesse ; dès qu'il ne peut pas être exact, rien n'est calculé.
 */
import { decisionId } from "@/features/preparation-sorties/logique/parcours/decisions";
import { highSample } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { clockChange, endsNearStart, horaireOf, type Horaire } from "@/features/preparation-sorties/logique/parcours/horaire";
import { trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import type { ReportTime } from "@/features/preparation-sorties/logique/sortie/report";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { formatDuration, passageRange, roundToStep } from "@/features/preparation-sorties/logique/sortie/schedule";
import { formatElevation } from "@/shared/trace/format";
import { frCompteRendu as t } from "@/shared/i18n/fr-compte-rendu";
import { frHoraire } from "@/shared/i18n/fr-horaire";

export type TimeField = {
  key: string;
  label: string;
  /** Le nom du point de passage, gardé avec l'heure : la trace peut changer ensuite. */
  name?: string;
  clock: string;
  nextDay: boolean;
  /** L'heure notée est avant celle du départ : seule la personne peut dire que c'est le lendemain. */
  needsNextDay: boolean;
  estimated: string | null;
  gap: string | null;
  note: string | null;
};
/** `notes` : sur quoi valent les estimations ; vide quand rien n'est estimé. */
export type Comparison = { why: string | null; notes: string[]; fields: TimeField[] };

const ROPED = ["alpinisme", "escalade", "via-ferrata"];

const DAY = 1440;
const minutesOf = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

function whyNot(outing: SavedOuting): { why: string; found: null } | { why: null; found: Horaire } {
  const read = horaireOf(outing);
  const no = (why: string) => ({ why, found: null });
  if (read.status === "no-track") return no(t.why.noTrack);
  if (read.status === "unreadable") return no(t.why.unreadable);
  if (read.status !== "ok" || !read.schedule) return no(t.why.noSchedule);
  if (read.severalDays) return no(t.why.severalDays);
  if (outing.prep?.night.planned) return no(t.why.night);
  return { why: null, found: read };
}

/** `low` et `high` : minutes estimées depuis le départ, au pas de l'horaire. */
function gapOf(elapsed: number, low: number, high: number): string {
  const one = low === high;
  if (elapsed > high) return t.after(formatDuration(elapsed - high), one ? t.refs.only : t.refs.longest);
  if (elapsed < low) return t.before(formatDuration(low - elapsed), one ? t.refs.only : t.refs.shortest);
  return one ? t.onTime : t.between;
}

export function compareTimes(outing: SavedOuting): Comparison {
  const report = outing.done?.report;
  const times: Record<string, ReportTime> = report?.times ?? {};
  const start = report?.start ?? "";
  const stamp = outing.main ? trackStamp(outing.main.text) : "";
  const { why, found } = whyNot(outing);

  const pause = found?.schedule?.pauseMinutes;
  const notes = found
    ? [t.wholeTrack, pause ? t.pauses(formatDuration(pause)) : t.noPause, ...(ROPED.includes(outing.rating.activity) ? [t.roped] : [])]
    : [];
  /** Demi-tour ou sortie adaptée : le haut et le retour estimés ne sont plus ceux de la personne. */
  const cut = found && (report?.decided === "demi-tour" || report?.decided === "adapte") ? t.cut[report.decided] : null;

  /** `index` : le point de la trace à comparer, `null` quand il n'y en a pas. `said` : dit même sans heure notée. */
  const wanted = new Map<string, { label: string; name?: string; index: number | null; note?: string; said?: string | null }>();
  const high = found && highSample(found.samples);
  const top = found && high !== null ? found.samples[high] : null;
  const label = top ? t.highAt((top.d / 1000).toFixed(1).replace(".", ","), formatElevation(top.ele)) : t.high;
  wanted.set("haut", { label, index: cut ? null : (high ?? null), said: cut });
  for (const { index, name } of [...outing.checkpoints].sort((a, b) => a.index - b.index)) {
    wanted.set(decisionId(stamp, index), { label: t.passage(name), name, index });
  }
  const away = found && !endsNearStart(found);
  wanted.set("retour", { label: t.back, index: found && !away && !cut ? found.samples.length - 1 : null, said: cut, ...(away && { note: t.away }) });
  for (const [key, { name = "" }] of Object.entries(times)) {
    if (!wanted.has(key)) wanted.set(key, { label: t.passage(name), name, index: null });
  }

  const fields = [...wanted].map(([key, { label, name, index, note = null, said }]): TimeField => {
    const { clock = "", nextDay = false } = times[key] ?? {};
    const needsNextDay = !!clock && !!start && clock < start;
    const field: TimeField = { key, label, name, clock, nextDay, needsNextDay, estimated: null, gap: null, note: said ?? (clock ? note : null) };
    const schedule = found?.schedule;
    if (!schedule || !start || index === null) return field;
    const [low, high] = [roundToStep(schedule.lowMinutesAt(index)), roundToStep(schedule.minutesAt(index))];
    const range = passageRange(start, low, high);
    if (!range) return field;
    field.estimated = t.estimated(`${range.text}${range.nextDays ? frHoraire.laterDay : ""}`);
    if (!clock) return field;
    if (needsNextDay && !nextDay) return { ...field, note: t.beforeStart };
    const elapsed = minutesOf(clock) - minutesOf(start) + (needsNextDay ? DAY : 0);
    // Au-delà d'un jour, une heure seule ne dit plus de quel jour elle est.
    if (high >= DAY) return field;
    if (clockChange(outing.done!.on, start, Math.max(elapsed, high))) return { ...field, note: t.clockChange };
    return { ...field, gap: gapOf(elapsed, low, high) };
  });
  return { why: why ?? (start ? null : t.why.noStart), notes, fields };
}
