"use client";

import Link from "next/link";
import { useState } from "react";
import { ASPECT_WORDS } from "@/features/carte/relief/aspect";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { browserDeps, readTrackTerrain } from "@/features/preparation-sorties/donnees/track-terrain";
import { isDrawnText } from "@/features/preparation-sorties/logique/sortie/drawn";
import { FRENCH_BULLETIN_SOURCE } from "@/features/preparation-sorties/logique/parcours/bulletin-halo";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { readRelief, STEEP_SLOPE, trackKey, withRelief, type BulletinPart, type CrossedGlacier, type SteepPortion, type TrackSpan, type TrackTerrain } from "@/features/preparation-sorties/logique/parcours/terrain";
import { frTerrain as t } from "@/shared/i18n/fr-terrain";
import { frTerrainBloc as bloc } from "@/shared/i18n/fr-terrain-bloc";
import { frPortions } from "@/shared/i18n/fr-terrain-portions";
import { zoneTexts as z } from "@/shared/i18n/fr-point-haut";
import { Zones } from "@/features/preparation-sorties/composants/relecture/ReviewBulletins";
import { keptZones, withZones } from "@/features/preparation-sorties/logique/parcours/zones";
import { providers } from "@/shared/providers";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { More } from "@/ui/composants/More";
import { useParcours } from "./PrepContext";
import { useTrackRead } from "./useTrack";
import "./track-terrain.css";

/** Au-delà, seules les plus raides sont montrées d'emblée. */
const SHOWN = 10;

const km = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Le long de la trace, toujours en kilomètres : une distance ne se confond pas avec une altitude. */
const where = ({ fromM, toM }: TrackSpan) => (km.format(fromM / 1000) === km.format(toM / 1000) ? bloc.at(km.format(fromM / 1000)) : bloc.span(km.format(fromM / 1000), km.format(toM / 1000)));
const capital = (text: string) => text.charAt(0).toLocaleUpperCase("fr-FR") + text.slice(1);
/** Au-delà, les portions d'une liste sont comptées sans être écrites. */
const WRITTEN = 10;
function some(spans: TrackSpan[], total = spans.length) {
  const written = spans.slice(0, WRITTEN).map(where);
  return total > written.length ? [...written, bloc.others(total - written.length)] : written;
}
/** « 28 décembre à 22 h 44 », la même écriture que l'heure de lecture. */
const moment = (at: number) => momentText(at).replace(/^le /, "");

function Portions({ list }: { list: SteepPortion[] }) {
  return (
    <ul>
      {list.map((portion) => (
        <li key={portion.fromM}>
          {bloc.portion(capital(where(portion)), t.altitude(formatElevation(portion.lowM), formatElevation(portion.highM)), portion.maxSlope, portion.aspects.map((aspect) => ASPECT_WORDS[aspect]).join(", "))}
        </li>
      ))}
    </ul>
  );
}

function Slopes({ slopes }: { slopes: TrackTerrain["slopes"] }) {
  if (slopes.status !== "ok") return <p className="notice notice-warn">{slopes.status === "too-wide" ? t.slopesTooWide : t.slopesFailed}</p>;
  const steepest = [...slopes.portions].sort((a, b) => b.maxSlope - a.maxSlope);
  const inOrder = (list: SteepPortion[]) => [...list].sort((a, b) => a.fromM - b.fromM);
  const rest = steepest.slice(SHOWN);
  return (
    <>
      {/* Ce qui manque se lit avant les chiffres. */}
      {slopes.unreadM > 0 && <p className="notice notice-warn">{t.unread(formatDistance(slopes.unreadM))}</p>}
      {slopes.total > 0 ? (
        <>
          <p><strong>{t.steepTotal(slopes.total, formatDistance(slopes.steepM), STEEP_SLOPE)}</strong></p>
          <Portions list={inOrder(steepest.slice(0, SHOWN))} />
          {rest.length > 0 && (
            <details>
              <summary>{bloc.more(rest.length)}</summary>
              <Portions list={inOrder(rest)} />
            </details>
          )}
          {slopes.total > slopes.portions.length && <p className="hint">{bloc.dropped(slopes.total - slopes.portions.length)}</p>}
          <p className="notice notice-warn">{t.above}</p>
        </>
      ) : (
        <p className="notice">{slopes.unreadM > 0 ? t.noneSteepRead(STEEP_SLOPE) : t.noneSteep(STEEP_SLOPE)}</p>
      )}
      <p className="hint">{bloc.slopesSource(slopes.stepM, slopes.resolutionM)} <a href="https://mapterhorn.com/attribution" target="_blank" rel="noreferrer">{bloc.credit}</a></p>
    </>
  );
}

/** Une ligne par glacier ; les contours sans nom d'une même source et d'une même année tiennent sur une seule. */
function byGlacier(crossed: CrossedGlacier[]) {
  const groups = new Map<string, CrossedGlacier[]>();
  for (const item of crossed) {
    const key = `${item.source}/${item.year}/${item.name}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].map(([key, items]) => {
    const spans: TrackSpan[] = [];
    for (const { fromM, toM } of [...items].sort((a, b) => a.fromM - b.fromM)) {
      const last = spans.at(-1);
      if (last && fromM <= last.toM) last.toM = Math.max(last.toM, toM);
      else spans.push({ fromM, toM });
    }
    return { key, ...items[0], spans, contours: items.length, total: spans.reduce((sum, { fromM, toM }) => sum + toM - fromM, 0) };
  });
}

function Glaciers({ glaciers: { asked, failed, truncated, border, uncovered, uncoveredM, uncoveredTotal, crossed, crossedTotal } }: { glaciers: TrackTerrain["glaciers"] }) {
  const answered = asked.filter((id) => !failed.includes(id));
  return (
    <>
      {crossed.length > 0 && (
        <ul>
          {byGlacier(crossed).map((item) => {
            const [outline, spans, total] = [t.outline(item.source, item.year), some(item.spans).join(", "), formatDistance(item.total)];
            return <li key={item.key}>{!item.name && item.contours > 1 ? bloc.crossedUnnamed(item.contours, outline, spans, total) : bloc.crossed(bloc.contour(item.source), item.name, outline, spans, total)}</li>;
          })}
        </ul>
      )}
      {crossedTotal > crossed.length && <p className="notice notice-warn">{t.cut(crossedTotal - crossed.length, t.cutCrossed[0], t.cutCrossed[1])}</p>}
      {failed.length > 0 && <p className="notice notice-warn">{t.notRead(failed.map((id) => t.sourceName[id]))}</p>}
      {truncated && <p className="notice notice-warn">{t.truncated}</p>}
      {crossed.length === 0 && answered.length > 0 && !truncated && <p className="notice">{t.noneCrossed(answered.map((id) => t.sourceName[id]))}</p>}
      {uncoveredM >= 1 && <p className="notice notice-warn">{bloc.uncovered(some(uncovered, uncoveredTotal))}</p>}
      {border.length > 0 && <p className="notice notice-warn">{t.border(border)}</p>}
      <p className="hint">{bloc.glacierLimit}</p>
    </>
  );
}

function Bulletin({ part, day }: { part: BulletinPart | null; day: string }) {
  if (!part) return <p className={day ? "notice notice-warn" : "notice"}>{day ? t.dateAdded : bloc.noDay}</p>;
  if (part.day !== day) return <p className="notice notice-warn">{bloc.otherDay(longDate(part.day))}</p>;
  const empty = !part.used.length && !part.outside.length && !part.silent.length && part.status !== "unreadable";
  return (
    <>
      {part.used.map((used, i) => <p key={i}>{bloc.cited(used.source, used.regions.join(", "), moment(used.validFrom), moment(used.validTo))}</p>)}
      {part.used.some(({ source }) => source === FRENCH_BULLETIN_SOURCE) && <p className="notice notice-warn">{frPortions.frenchAltitude}</p>}
      {part.status === "ok" && part.portionsTotal === 0 && <p className="notice">{frPortions.noMatch}</p>}
      {part.portions.length > 0 && (
        <>
          <p>{bloc.matched}</p>
          <ul>
            {part.portions.map((portion, i) => <li key={i}>{bloc.matchedPortion(capital(where(portion)), portion.problems.join(", "))}</li>)}
          </ul>
        </>
      )}
      {part.portionsTotal > part.portions.length && <p className="notice notice-warn">{t.cut(part.portionsTotal - part.portions.length, bloc.cutSpans[0], bloc.cutSpans[1])}</p>}
      {part.status === "no-aspect" && <p className="notice">{bloc.noAspect}</p>}
      {part.used.length > 0 && <p className="notice notice-warn">{bloc.readAll}</p>}
      {part.uncomparedM >= 1 && <p className="notice notice-warn">{bloc.uncompared(some(part.uncompared, part.uncomparedTotal))}</p>}
      {part.treeline && <p className="notice notice-warn">{frPortions.treeline}</p>}
      {part.altitudeMissing && <p className="hint">{bloc.altitudeMissing}</p>}
      {part.outside.map((item, i) => <p key={i} className="notice notice-warn">{bloc.outside(item.source, moment(item.validFrom), moment(item.validTo), longDate(part.day))}</p>)}
      {part.silent.length > 0 && <p className="notice notice-warn">{t.silent(part.silent.join(", "))}</p>}
      {part.status === "unreadable" && <p className="notice notice-warn">{t.unreadable}</p>}
      {empty && <p className="notice notice-warn">{t.none}</p>}
    </>
  );
}

function Reading({ text, braAvailable }: { text: string; braAvailable: boolean }) {
  const { outing, update, flush } = useParcours();
  const { track, failed: trackFailed } = useTrackRead(text);
  const [state, setState] = useState<"idle" | "reading" | "failed" | "kept">("idle");
  const key = trackKey(text);
  const relief = readRelief(outing?.prep?.relief);
  const fresh = relief?.track === key ? relief : null;
  const day = outing?.details.date ?? "";
  const id = outing?.id;
  const { now } = useParcours();
  const zones = outing ? keptZones(outing) : [];
  const area = fresh?.bulletin?.day === day ? fresh.bulletin.area : undefined;

  const run = async () => {
    if (!track) return;
    setState("reading");
    try {
      const { zones, ...read } = await readTrackTerrain(track, { key, day, ign: providers.ignRoads }, browserDeps(braAvailable));
      // Une lecture où rien n'a répondu n'efface pas la précédente.
      const nothing = read.slopes.status !== "ok" && read.glaciers.asked.length === read.glaciers.failed.length;
      update((now) => {
        if (now.id !== id) return now;
        const next = nothing && fresh ? now : withRelief(now, read);
        return zones ? withZones(next, zones) : next;
      });
      // Un geste explicite : enregistré tout de suite, sans attendre le délai de saisie.
      await flush();
      setState(nothing && fresh ? "kept" : "idle");
    } catch (error) {
      console.warn("Terrain de la trace non lu", error);
      setState("failed");
    }
  };

  return (
    <>
      <p className="hint">{bloc.lead} <More>{bloc.sent}</More></p>
      {isDrawnText(text) && <p className="notice notice-warn">{bloc.drawnLines}</p>}
      {trackFailed && <p role="alert" className="notice notice-warn">{bloc.trackFailed}</p>}
      {relief && !fresh && <p className="notice notice-warn">{t.stale}</p>}
      <div className="row">
        <button type="button" className="button" disabled={!track || state === "reading"} onClick={() => void run()}>{fresh ? bloc.again : bloc.read}</button>
      </div>
      <p role="status" className="hint">{state === "reading" ? bloc.reading : ""}</p>
      {state === "failed" && <p role="alert" className="notice notice-warn">{bloc.failed}</p>}
      {state === "kept" && <p role="alert" className="notice notice-warn">{bloc.kept}</p>}
      {fresh && (
        <>
          <p className="hint">{t.readOn(momentText(fresh.readAt))}</p>
          <h3>{bloc.steep(STEEP_SLOPE)}</h3>
          <Slopes slopes={fresh.slopes} />
          <h3>{bloc.glaciers}</h3>
          <Glaciers glaciers={fresh.glaciers} />
          <h3>{bloc.bulletin}</h3>
          <Bulletin part={fresh.bulletin} day={day} />
        </>
      )}
      {(zones.length > 0 || area) && (
        <>
          <h3>{z.title}</h3>
          <Zones zones={zones} area={area} date={day} now={now} done={false} heading="h4" />
        </>
      )}
    </>
  );
}

export default function TrackTerrainBlock({ braAvailable }: { braAvailable: boolean }) {
  const { outing } = useParcours();
  if (!outing?.prep?.place) return null;
  return (
    <section className="prep-track-terrain" aria-labelledby="prep-track-terrain">
      <h2 id="prep-track-terrain">{bloc.title}</h2>
      {outing.main ? (
        <Reading key={outing.id} text={outing.main.text} braAvailable={braAvailable} />
      ) : (
        <>
          <p>{bloc.noTrack}</p>
          <p><Link className="link-action" href={prepHref("lieu", outing.id)}>{bloc.addTrack}</Link></p>
        </>
      )}
    </section>
  );
}
