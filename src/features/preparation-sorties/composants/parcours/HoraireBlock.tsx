"use client";

/** L'horaire à l'étape Repli : les blocs de la carte, réunis avec le trajet et les points de décision. */
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { formatHour, isStale } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { CheckpointsSection } from "@/features/preparation-sorties/composants/atelier/CheckpointsSection";
import { DaylightSection } from "@/features/preparation-sorties/composants/atelier/DaylightSection";
import { ScheduleSection } from "@/features/preparation-sorties/composants/atelier/ScheduleSection";
import { StagesSection } from "@/features/preparation-sorties/composants/atelier/StagesSection";
import { TurnaroundSection } from "@/features/preparation-sorties/composants/atelier/TurnaroundSection";
import { decisionId, readDecisions, setTurnaround, spotOf, viewDecisions, withDecision, withoutDecision, type Decision, type Linked, type Spot } from "@/features/preparation-sorties/logique/parcours/decisions";
import { withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { highPassage } from "@/features/preparation-sorties/logique/parcours/high-passage";
import { clockChange, clockText, endsNearStart, fileCheckpoints, homeTimes, horaireFrom, passageAt, returnHome, TRAVEL_LIMITS, withFileCheckpoints, type Horaire } from "@/features/preparation-sorties/logique/parcours/horaire";
import { withDayStart, withDeparture, withNight, withoutPoint } from "@/features/preparation-sorties/logique/parcours/nuits";
import { isDay, NOTE_MAX, prepHref, trackStamp } from "@/features/preparation-sorties/logique/parcours/prep";
import { dayParts, readTop, topStale } from "@/features/preparation-sorties/logique/parcours/weather-top";
import { uncoveredDays } from "@/features/preparation-sorties/logique/parcours/weather-top-values";
import { addCheckpoint } from "@/features/preparation-sorties/logique/sortie/checkpoints";
import { departure, shiftDay, shownStarts } from "@/features/preparation-sorties/logique/sortie/departs";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { parseAmount } from "@/features/preparation-sorties/logique/sortie/schedule";
import { daylight, outingDays } from "@/features/preparation-sorties/logique/sortie/soleil";
import { checkTurnaround } from "@/features/preparation-sorties/logique/sortie/turnaround";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frNuits } from "@/shared/i18n/fr-etapes-jour";
import { frHoraireSaisie as t } from "@/shared/i18n/fr-horaire-saisie";
import { topTexts } from "@/shared/i18n/fr-point-haut";
import type { Waypoint } from "@/shared/gpx/types";
import { buildProfile, type ProfileSample } from "@/shared/trace/profile";
import { computeStats } from "@/shared/trace/stats";
import { useParcours } from "./PrepContext";
import { useTrackRead } from "./useTrack";
import "./horaire.css";

type Change = (change: (outing: SavedOuting) => SavedOuting) => void;

/** Le coucher du soleil est celui du jour du départ ; une arrivée un autre jour a le sien. */
function Sun({ outing, found }: { outing: SavedOuting; found: Horaire }) {
  // Une date abîmée compte pour aucune date.
  const date = isDay(outing.details.date) ? outing.details.date : "";
  const { rows, samples, schedule, start, arrival } = found;
  const days = outingDays({ samples, rows, days: parseDays(outing.details.days) ?? 1, nights: outing.nights, starts: shownStarts(outing), start, schedule });
  const later = date && arrival?.nextDays ? daylight(shiftDay(date, arrival.nextDays), days.map((day) => ({ ...day, start: "" }))) : null;
  return (
    <div className="stack">
      <DaylightSection date={date} days={days} />
      {later && !later.missing && (
        <p className="notice notice-warn">{t.otherDay} {later.lines.join(" ")}</p>
      )}
    </div>
  );
}

/** Les heures d'orage gardées à l'étape Météo, à côté du passage au point haut. */
function Storm({ outing, found }: { outing: SavedOuting; found: Horaire }) {
  const { now } = useParcours();
  const stale = topStale(outing);
  const read = stale ? undefined : readTop(outing.prep?.top);
  // Un jour abîmé dans la copie ne se met pas en toutes lettres.
  const top = read && isDay(read.day) && dayParts(read.values).every((part) => isDay(part.day)) ? read : undefined;
  const passage = found.start ? highPassage(outing) : null;
  if (!top) {
    return (
      <section aria-labelledby="horaire-storm" className="stack">
        <h2 id="horaire-storm">{t.weatherTitle}</h2>
        {passage && <p>{t.passageHigh(passage.when)}</p>}
        <p className="notice notice-warn">{stale ? topTexts.stale : t.noTop}</p>
        <p><Link className="button button-quiet button-petit" href={prepHref("meteo", outing.id)}>{t.toWeather}</Link></p>
      </section>
    );
  }
  const { timezone } = top.values;
  const parts = dayParts(top.values);
  const off = uncoveredDays({ shown: parts.map((part) => part.day), outing: top.day, days: parseDays(outing.details.days) });
  return (
    <section aria-labelledby="horaire-storm" className="stack">
      <h2 id="horaire-storm">{t.weatherTitle}</h2>
      {isStale(top.askedAt, now) && <p className="notice notice-warn">{topTexts.old}</p>}
      {passage && <p>{t.passageHigh(passage.when)}</p>}
      {parts.map(({ day, levels, storm }) => {
        const gaps = levels.filter((level) => level.codeMissing > 0).map((level) => topTexts.stormHoles(topTexts.roles[level.role], level.codeMissing, level.expected));
        return (
          <p key={day}>
            {t.forecastDay(longDate(day))}{" "}
            {storm.hours.length ? topTexts.storm(storm.hours.map((hour) => topTexts.stormHour(formatHour(hour.time, timezone), hour.code)).join(", ")) : storm.known ? topTexts.noStorm : topTexts.stormUnknown}
            {gaps.length > 0 && ` ${gaps.join(" ")}`}
          </p>
        );
      })}
      {off && <p className="notice notice-warn">{topTexts.tripOff(off.map(longDate).join(", "))}</p>}
      <p className="hint">{topTexts.stormLimit}</p>
    </section>
  );
}

function Travel({ outing, found, change }: { outing: SavedOuting; found: Horaire; change: Change }) {
  const value = outing.prep?.travel ?? "";
  const wrong = value.trim() !== "" && parseAmount(value, TRAVEL_LIMITS) === null;
  const back = returnHome(found, outing);
  const start = departure(outing);
  const home = homeTimes(start, value, back.walk);
  return (
    <section aria-labelledby="horaire-travel" className="stack">
      <h2 id="horaire-travel">{t.travelTitle}</h2>
      <div className="field">
        <label>
          <span>{t.travel}</span>
          <input type="text" inputMode="numeric" autoComplete="off" maxLength={6} value={value} aria-invalid={wrong} aria-describedby="travel-help" onChange={(event) => change((current) => withContent(current, "repli", { prep: { travel: event.target.value } }))} />
        </label>
      </div>
      <p id="travel-help" className={wrong ? "field-error" : "hint"} role={wrong ? "alert" : undefined}>{wrong ? t.travelWrong(...TRAVEL_LIMITS) : t.travelNote}</p>
      {!wrong && value.trim() && !start && <p>{t.travelNoStart}</p>}
      {home && (
        <div data-testid="horaire-home">
          <p>{t.leave(home.leave.clock, home.leave.dayBefore)}</p>
          <p>{home.back ? t.back(home.back.text, home.back.nextDays > 0) : back.why}</p>
        </div>
      )}
    </section>
  );
}

/** « Ce que je regarde ici » et « ce que je fais sinon ». */
function Notes({ decision, save }: { decision: Decision | null; save: (patch: Partial<Decision>) => void }) {
  return (
    <>
      <div className="field"><label><span>{t.watch}</span><textarea rows={2} maxLength={NOTE_MAX} value={decision?.watch ?? ""} onChange={(event) => save({ watch: event.target.value })} /></label></div>
      <div className="field"><label><span>{t.otherwise}</span><textarea rows={2} maxLength={NOTE_MAX} value={decision?.otherwise ?? ""} onChange={(event) => save({ otherwise: event.target.value })} /></label></div>
    </>
  );
}

function Point({ entry, start, save, children, remove }: { entry: Linked; start: string; save: (patch: Partial<Decision>) => void; children: ReactNode; remove?: ReactNode }) {
  const at = passageAt(start, entry.row);
  return (
    <fieldset id={pointId(entry.id)} tabIndex={-1}>
      <legend>{t.point(entry.row.name)}</legend>
      {at && <p>{t.passage(at)}</p>}
      {children}
      <Notes decision={entry.decision} save={save} />
      {remove}
    </fieldset>
  );
}

function Alerts({ limit, start, minutes }: { limit: string; start: string; minutes: number | null }) {
  const { status } = checkTurnaround(limit, start, minutes);
  return (
    <div role="status" className="stack">
      {status === "late" && <p className="notice notice-warn">{frAtelier.turnaround.late}</p>}
      {status === "late" && <p className="hint">{frAtelier.turnaround.longest}</p>}
      {status === "before-start" && <p className="notice notice-warn">{frAtelier.turnaround.beforeStart}</p>}
    </div>
  );
}

type Removed = { id: string; decision: Decision };

/** Des notes partent avec une décision retirée : le retrait s'annonce et s'annule, le focus reste à sa place. */
function useRemoval(change: Change) {
  const [removed, setRemoved] = useState<Removed | null>(null);
  const remove = (id: string, decision: Decision) => {
    flushSync(() => {
      change((current) => withContent(withoutDecision(current, id), "repli", {}));
      setRemoved({ id, decision });
    });
    document.getElementById("horaire-undo")?.focus();
  };
  const undo = ({ id, decision }: Removed) => {
    flushSync(() => {
      change((current) => withContent(withDecision(current, id, decision, decision), "repli", {}));
      setRemoved(null);
    });
    focusPoint(id);
  };
  const banner = (
    <div className="stack">
      <p role="status">{removed ? t.removed(removed.decision.name) : ""}</p>
      {removed && <button id="horaire-undo" type="button" className="button" data-tone="danger" onClick={() => undo(removed)}>{t.undo}</button>}
    </div>
  );
  return { remove, banner };
}

const pointId = (id: string) => `decision-${id}`;
const focusPoint = (id: string) => document.getElementById(pointId(id))?.focus();

function Decisions({ outing, found, change }: { outing: SavedOuting; found: Horaire; change: Change }) {
  const [picked, setPicked] = useState("");
  const { remove, banner } = useRemoval(change);
  const track = trackStamp(outing.main!.text);
  const { rows, start } = found;
  const { turnaround, points, orphans } = viewDecisions(readDecisions(outing.prep?.decisions), rows, track, outing.planB);
  const taken = new Set([turnaround, ...points].flatMap((entry) => entry?.id ?? []));
  // Deux points au même endroit ne font qu'une décision.
  const free = rows.slice(1).filter((row, i, all) => !taken.has(decisionId(track, row.index)) && all.findIndex((other) => other.index === row.index) === i);
  const repli = (edit: (current: SavedOuting) => SavedOuting) => change((current) => withContent(edit(current), "repli", {}));
  const save = (id: string, spot: Spot | null) => (patch: Partial<Decision>) => repli((current) => withDecision(current, id, spot, patch));
  const chosen = free.find((item) => item.key === picked);
  const add = () => {
    if (!chosen) return;
    const id = decisionId(track, chosen.index);
    flushSync(() => {
      save(id, spotOf(track, chosen))({});
      setPicked("");
    });
    focusPoint(id);
  };
  const uncompared = !found.severalDays && (!outing.timing.start || !found.schedule) && [turnaround, ...points].some((entry) => entry?.limit);
  return (
    <section aria-labelledby="horaire-decisions" className="stack">
      <h2 id="horaire-decisions">{t.decisionsTitle}</h2>
      <p>{t.decisionsIntro}</p>
      {found.severalDays && <p className="notice notice-warn">{t.noComparison}</p>}
      {uncompared && <p className="notice notice-warn">{outing.timing.start ? t.notComparedSchedule : t.notComparedStart}</p>}
      <TurnaroundSection pointOnly rows={rows} start={start} planB={outing.planB} onChange={(planB) => repli((current) => setTurnaround(current, planB.checkpoint, rows))} />
      {turnaround && (
        <Point key={turnaround.id} entry={turnaround} start="" save={save(turnaround.id, spotOf(track, turnaround.row))}>
          <p>{t.limitAbove(turnaround.limit && clockText(turnaround.limit))}</p>
          <button type="button" className="button button-quiet button-petit" data-tone="moyen" onClick={() => document.getElementById("prep-limit-time")?.focus()}>{t.editLimit}</button>
          {turnaround.decision?.limit && turnaround.decision.limit !== turnaround.limit && <p className="hint">{t.limitNoted(clockText(turnaround.decision.limit))}</p>}
        </Point>
      )}
      {points.map((entry) => (
        <Point
          key={entry.id} entry={entry} start={start} save={save(entry.id, null)}
          remove={<button type="button" className="button button-quiet button-petit" data-tone="danger" aria-label={t.removeNamed(entry.row.name)} onClick={() => remove(entry.id, entry.decision!)}>{t.remove}</button>}
        >
          <div className="field"><label><span>{t.limit}</span><input type="time" value={entry.limit} onChange={(event) => save(entry.id, null)({ limit: event.target.value })} /></label></div>
          <Alerts limit={entry.limit} start={start} minutes={entry.row.minutes} />
        </Point>
      ))}
      {banner}
      <div className="fields">
        <div className="field">
          <label>
            <span>{t.add}</span>
            <select value={chosen ? picked : ""} onChange={(event) => setPicked(event.target.value)}>
              <option value="">{t.choose}</option>
              {free.map((row) => <option key={row.key} value={row.key}>{row.name}</option>)}
            </select>
          </label>
        </div>
        <button type="button" className="button" data-tone="valide" disabled={!chosen} onClick={add}>{t.addButton}</button>
      </div>
      <Orphans orphans={orphans} remove={remove} />
    </section>
  );
}

/** Lisibles même sans trace ; rien ne les efface sans un geste. */
function Orphans({ orphans, remove }: { orphans: (Decision & { id: string })[]; remove: (id: string, decision: Decision) => void }) {
  if (!orphans.length) return null;
  return (
    <div className="stack" data-testid="horaire-orphans">
      <h3>{t.orphanTitle}</h3>
      {orphans.map(({ id, ...decision }) => {
        const { name, km, limit, watch, otherwise } = decision;
        return (
        <fieldset key={id} id={pointId(id)} tabIndex={-1}>
          <legend>{t.point(name)}</legend>
          <p className="notice notice-warn">{t.orphan}</p>
          <p className="hint">{t.noted(km.toFixed(1).replace(".", ","))}</p>
          <p className="prep-orphan">{[limit && t.atLatest(clockText(limit)), watch.trim() && t.watched(watch), otherwise.trim() && t.otherwised(otherwise)].filter(Boolean).join("\n") || t.nothingNoted}</p>
          <button type="button" className="button button-quiet button-petit" data-tone="danger" aria-label={t.removeNamed(name)} onClick={() => remove(id, decision)}>{t.remove}</button>
        </fieldset>
        );
      })}
    </div>
  );
}

/** Les repères du fichier ne deviennent des points de passage qu'à la demande : rien de posé ne change. */
function FileMarks({ outing, found, waypoints, change }: { outing: SavedOuting; found: Horaire; waypoints: Waypoint[]; change: Change }) {
  const [taken, setTaken] = useState(0);
  const { added } = fileCheckpoints(outing.checkpoints, found.samples, waypoints);
  const take = () => {
    flushSync(() => {
      change((current) => withContent(withFileCheckpoints(current, found.samples, waypoints), "repli", {}));
      setTaken(added.length);
    });
    document.getElementById("horaire-marks")?.focus();
  };
  return (
    <div className="stack">
      {added.length > 0 && <button type="button" className="button" data-tone="valide" onClick={take}>{t.takeMarks(added.map((point) => point.name))}</button>}
      <p id="horaire-marks" role="status" tabIndex={-1}>{taken > 0 && added.length === 0 ? t.marksTaken(taken) : ""}</p>
    </div>
  );
}

/** Les nuits parmi les points de passage juste au-dessus. */
function Nights({ outing, found, change }: { outing: SavedOuting; found: Horaire; change: Change }) {
  const days = parseDays(outing.details.days) ?? 1;
  if (days < 2) return null;
  return (
    <StagesSection
      rows={found.rows} days={days} nights={outing.nights} starts={shownStarts(outing)} prepare={frNuits}
      onToggle={(id) => change((current) => withNight(current, id))}
      onStart={(dayIndex, value) => change((current) => withDayStart(current, dayIndex, value))}
    />
  );
}

/** Les points de passage et les nuits qu'ils portent : une nuit retirée avec son point se dit. */
function Passages({ outing, found, samples, tooFar, change }: { outing: SavedOuting; found: Horaire; samples: ProfileSample[]; tooFar: number; change: Change }) {
  const [lost, setLost] = useState("");
  const remove = (id: string) => {
    const name = outing.nights.includes(id) ? outing.checkpoints.find((point) => point.id === id)!.name : "";
    flushSync(() => {
      change((current) => withoutPoint(current, id));
      setLost(name);
    });
    if (name) document.getElementById("night-removed")?.focus();
  };
  return (
    <>
      <CheckpointsSection
        samples={samples} rows={found.rows} tooFar={tooFar} start={found.start} cursor={null}
        onAdd={(index, name) => change((current) => withContent({ ...current, checkpoints: addCheckpoint(current.checkpoints, samples, index, name) }, "repli", {}))}
        onRemove={remove}
      />
      <p id="night-removed" role="status" tabIndex={-1} className={lost ? "notice notice-warn" : undefined}>{lost && frNuits.nightRemoved(lost)}</p>
      <Nights outing={outing} found={found} change={change} />
    </>
  );
}

function Missing({ text, outing, change }: { text: string; outing: SavedOuting; change: Change }) {
  const { orphans } = viewDecisions(readDecisions(outing.prep?.decisions), null, "", outing.planB);
  const { remove, banner } = useRemoval(change);
  return (
    <div className="prep-horaire">
      <div className="stack">
        <p className="notice notice-warn">{text}</p>
        <p><Link className="button" href={prepHref("lieu", outing.id)}>{t.toTrack}</Link></p>
      </div>
      <div className="stack">
        {banner}
        <Orphans orphans={orphans} remove={remove} />
      </div>
    </div>
  );
}

export default function HoraireBlock() {
  const { outing, update } = useParcours();
  const { track, failed } = useTrackRead(outing?.main?.text ?? null);
  // Lit toute la trace : pas à chaque frappe.
  const stats = useMemo(() => track && computeStats(track.segments), [track]);
  // Chaque repère cherche son point le plus proche sur toute la trace : une fois par fichier.
  const tooFar = useMemo(() => (track ? fileCheckpoints([], buildProfile(track.segments), track.waypoints).tooFar : 0), [track]);
  if (!outing) return null;
  if (!outing.main) return <Missing text={t.noTrack} outing={outing} change={update} />;
  if (failed) return <Missing text={t.unreadable} outing={outing} change={update} />;
  if (!track) return <p role="status" className="hint">{t.reading}</p>;
  const found = horaireFrom(outing, track);
  if (found.status !== "ok") return <Missing text={t.noElevation} outing={outing} change={update} />;
  const { timing, rating, details } = outing;
  const { samples, schedule, severalDays, start } = found;
  return (
    <div className="prep-horaire">
      <div className="stack">
        <ScheduleSection
          gpx={track} stats={stats!} timing={{ ...timing, start: departure(outing) }} estimate={found.estimate} activity={rating.activity} severalDays={severalDays}
          onChange={(next) => update((current) => (next.start === departure(current)
            ? withContent(current, "organisation", { timing: { ...next, start: current.timing.start } })
            : withDeparture(current, next.start)))}
        />
        {parseDays(details.days) === null && <p className="notice notice-warn">{t.unreadDays}</p>}
        {found.arrival && !endsNearStart(found) && <p className="notice notice-warn">{t.endAway}</p>}
        {outing.prep?.night.planned && !severalDays && <p className="notice notice-warn">{t.night}</p>}
        {isDay(details.date) && schedule && clockChange(details.date, start, schedule.totalMinutes) && <p className="notice notice-warn">{t.clockChange}</p>}
      </div>
      <Sun outing={outing} found={found} />
      <Storm outing={outing} found={found} />
      <Travel outing={outing} found={found} change={update} />
      <FileMarks outing={outing} found={found} waypoints={track.waypoints} change={update} />
      <Passages outing={outing} found={found} samples={samples} tooFar={tooFar} change={update} />
      <Decisions outing={outing} found={found} change={update} />
    </div>
  );
}
