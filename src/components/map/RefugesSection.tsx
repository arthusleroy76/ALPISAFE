"use client";

import { More } from "@/components/ui/More";
import { useEffect, useRef } from "react";
import type { TrackSegment } from "@/domain/gpx/types";
import { HUTS_MAX, type KeptHut } from "@/domain/outing/huts";
import { areaAlongTrack, areaAroundCenter, type NearHut } from "@/domain/refuges/refuges";
import { sourceDay } from "@/domain/routes/routes";
import { formatDistance, formatElevation } from "@/domain/track/format";
import { fr } from "@/i18n/fr";
import type { OpenHut, Refuges } from "./useRefuges";

const HOME = "https://www.refuges.info/";

const facts = (hut: NearHut) => [hut.kind, hut.altitude === null ? fr.refuges.noAltitude : formatElevation(hut.altitude)].join(" · ");

/** L'état est recopié tel quel ; son absence ne vaut ni « ouvert » ni « fermé ». */
function State({ hut }: { hut: NearHut }) {
  return hut.state ? <strong className="hut-state">{fr.refuges.state(hut.state)}</strong> : <span>{fr.refuges.noState}</span>;
}

function Sheet({ open, onBack, onShow, kept, onKeep }: { open: OpenHut; onBack: () => void; onShow: (hut: NearHut) => void; kept: KeptHut[] | null; onKeep: (hut: NearHut) => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  // La fiche prend la place de la liste : le clavier et la lecture d'écran la suivent.
  useEffect(() => title.current?.focus(), [open.hut.id]);
  const hut = open.step === "found" ? { ...open.answer.hut, distanceM: open.hut.distanceM } : open.hut;
  const modified = open.step === "found" ? sourceDay(open.answer.hut.modified) : null;
  return (
    <article className="hut stack" aria-labelledby="hut-title">
      <button type="button" className="button button-quiet" onClick={onBack}>{fr.refuges.back}</button>
      <h3 id="hut-title" ref={title} tabIndex={-1}>{hut.name}</h3>
      <p>{facts(hut)}<br />{fr.refuges.places(hut.places)}<br /><State hut={hut} /></p>
      <button type="button" className="button" onClick={() => onShow(hut)}>{fr.refuges.show}</button>
      {kept && (kept.some((k) => k.id === hut.id)
        ? <p role="status" className="hint">{fr.refuges.kept}</p>
        : kept.length >= HUTS_MAX
          ? <p role="alert" className="notice">{fr.refuges.keepFull}</p>
          : <button type="button" className="button button-primary" onClick={() => onKeep(hut)}>{fr.refuges.keep}</button>)}
      {open.step === "asking" && <p role="status" className="hint">{fr.refuges.sheetAsking}</p>}
      {open.step === "failed" && <p role="alert" className="notice">{fr.refuges.sheetFailed}</p>}
      {open.step === "found" && (
        <>
          {open.answer.hut.texts.map((block) => (
            <section key={block.title}>
              <h4>{block.title}</h4>
              <p className="hut-text">{block.text}</p>
            </section>
          ))}
          {open.answer.hut.features.length > 0 && (
            <dl className="forecast-facts">
              {open.answer.hut.features.map((feature) => (
                <div key={feature.label}><dt>{feature.label}</dt><dd>{feature.value}</dd></div>
              ))}
            </dl>
          )}
          <p className="hint">{modified ? fr.refuges.modified(modified) : fr.refuges.noDate}</p>
          <p className="hint">{fr.refuges.missing}</p>
        </>
      )}
      {hut.link && <p><a href={hut.link} target="_blank" rel="noopener">{fr.refuges.link}</a></p>}
    </article>
  );
}

export function RefugesSection({ refuges, center, segments, onShow, kept = null, onKeep = () => {} }: {
  refuges: Refuges;
  center: { lat: number; lng: number };
  segments: ReadonlyArray<TrackSegment>;
  onShow: (hut: NearHut) => void;
  /** Les refuges déjà notés dans la sortie, ou `null` quand il n'y a pas de sortie à laquelle les noter. */
  kept?: KeptHut[] | null;
  onKeep?: (hut: NearHut) => void;
}) {
  const { search, open } = refuges;
  const along = () => {
    const area = areaAlongTrack(segments);
    if (area) void refuges.find(area);
  };
  return (
    <section aria-labelledby="refuges-title" className="stack">
      <h2 id="refuges-title">{fr.refuges.title}</h2>
      <p className="hint">{fr.refuges.lead}</p>
      <More>{fr.refuges.sent}</More>
      <div className="hut-actions">
        <button type="button" className="button" disabled={search.step === "asking"} onClick={() => void refuges.find(areaAroundCenter(center))}>{fr.refuges.around}</button>
        {segments.length > 0 && <button type="button" className="button" disabled={search.step === "asking"} onClick={along}>{fr.refuges.along}</button>}
      </div>
      {search.step === "failed" && <p role="alert" className="notice">{fr.refuges.failed} <a href={HOME} target="_blank" rel="noopener">{fr.refuges.site}</a>.</p>}
      <p role="status" className="hint">
        {search.step === "asking" && fr.refuges.asking}
        {search.step === "found" && !open && fr.refuges.found(search.answer.huts.length, search.area)}
      </p>
      {search.step === "found" && search.answer.huts.length > 0 && (
        <div className="checks">
          <label>
            <input type="checkbox" checked={refuges.mapped} onChange={(event) => refuges.setMapped(event.target.checked)} />
            {fr.refuges.onMap}
          </label>
        </div>
      )}
      {search.step === "found" && (
        <>
          {search.answer.truncated && <p className="notice">{fr.refuges.truncated}</p>}
          {open && <Sheet open={open} onBack={refuges.close} onShow={onShow} kept={kept} onKeep={onKeep} />}
          {!open && search.answer.huts.length > 0 && (
            <ul className="places" aria-label={fr.refuges.list}>
              {search.answer.huts.map((hut) => (
                <li key={hut.id}>
                  <button type="button" onClick={() => void refuges.show(hut)}>
                    <strong>{hut.name}</strong>
                    <span>{facts(hut)} · {fr.refuges.distance(formatDistance(hut.distanceM), search.area.kind)}</span>
                    <span>{fr.refuges.places(hut.places)}</span>
                    <State hut={hut} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="hint">{fr.refuges.access}</p>
          <p className="hint">
            {fr.refuges.credit} <a href="https://creativecommons.org/licenses/by-sa/2.0/deed.fr" target="_blank" rel="noopener">CC BY-SA 2.0</a>.
          </p>
        </>
      )}
    </section>
  );
}
