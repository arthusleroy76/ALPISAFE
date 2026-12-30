"use client";

import { useRef, useState } from "react";
import { Icon } from "@/ui/composants/Icon";
import { sourceDay } from "@/features/itineraires/logique/routes";
import {
  orientationLabel, SKITOUR_DATA_LICENCE_URL, SKITOUR_TOPOS_URL, skitourTopoUrl,
  type SkitourTopo, type SkitourTopoAnswer, type SkitourToposAnswer,
} from "@/features/itineraires/logique/skitour";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { haversineM } from "@/shared/trace/stats";
import { frSkitour as t } from "@/shared/i18n/fr-skitour";
import { fetchSkitourTopo, fetchSkitourTopos } from "@/features/itineraires/donnees/skitour";

const SHOWN = 20;
const metres = (value: number | null) => (value === null ? null : formatElevation(value));

type Near = SkitourTopo & { distanceM: number | null };
const nearest = (topos: SkitourTopo[], center: { lat: number; lng: number }): Near[] =>
  topos
    .map((topo) => ({ ...topo, distanceM: topo.at && haversineM({ lat: center.lat, lon: center.lng }, { lat: topo.at.lat, lon: topo.at.lng }) }))
    .sort((a, b) => (a.distanceM ?? Infinity) - (b.distanceM ?? Infinity));

function Detail({ id, answer, onRetry }: { id: number; answer: SkitourTopoAnswer | null; onRetry: () => void }) {
  if (!answer) return <p role="status" className="hint">{t.asking}</p>;
  if (answer.status !== "ok") {
    return (
      <div role="alert" className="notice">
        <p>{t[answer.status]}</p>
        <button type="button" className="button button-quiet" data-tone="moyen" onClick={onRetry}>{t.retry}</button>
      </div>
    );
  }
  const { topo, outings } = answer;
  return (
    <>
      {topo.summits.length > 0 && (
        <ul className="route-facts route-facts-list" aria-label={t.summits}>
          {topo.summits.map((summit) => <li key={summit.name}><Icon name="summit" size={18} /> {t.summit(summit.name, metres(summit.altitude))}</li>)}
        </ul>
      )}
      <p className="hint">{t.author(topo.author)}</p>
      <p><a href={skitourTopoUrl(id)} target="_blank" rel="noopener">{t.newTab(t.page)}</a></p>
      <h4>{t.outings}</h4>
      {outings.length === 0 && <p className="hint">{t.noOutings}</p>}
      <ul className="route-links">
        {outings.map((outing) => <li key={outing.id}><a href={outing.url} target="_blank" rel="noopener">{t.newTab(t.outing(sourceDay(outing.day)))}</a></li>)}
      </ul>
      <p className="hint">{t.outingsOnly} {t.notToday}</p>
    </>
  );
}

/** Rien ne part sans clic. N'existe que si le serveur détient une clé (voir `skitourOn`). */
export default function SkitourSection({ center }: { center: { lat: number; lng: number } }) {
  const [search, setSearch] = useState<SkitourToposAnswer | "idle" | "asking">("idle");
  const [open, setOpen] = useState<{ id: number; answer: SkitourTopoAnswer | null } | null>(null);
  /** Seul le dernier topo demandé a le droit de s'afficher. */
  const latest = useRef(0);

  const find = async () => {
    setSearch("asking");
    setOpen(null);
    setSearch(await fetchSkitourTopos(center));
  };
  const show = async (id: number) => {
    const request = (latest.current += 1);
    setOpen({ id, answer: null });
    const answer = await fetchSkitourTopo(id);
    if (request === latest.current) setOpen({ id, answer });
  };
  const toggle = (id: number) => {
    if (open?.id !== id) return void show(id);
    latest.current += 1;
    setOpen(null);
  };
  const found = typeof search === "object" && search.status === "ok" ? search.topos : null;
  const topos = found ? nearest(found, center).slice(0, SHOWN) : [];

  return (
    <section aria-labelledby="skitour-title" className="stack">
      <h3 id="skitour-title">{t.title}</h3>
      <p className="hint">{t.sent}</p>
      {!found && (
        <div className="hut-actions">
          <button type="button" className="button" disabled={search === "asking"} onClick={() => void find()}><Icon name="skiTouring" size={18} /> {t.search}</button>
        </div>
      )}
      {typeof search === "object" && search.status !== "ok" && <p role="alert" className="notice">{t[search.status]}</p>}
      {/* `aria-live` seul : la section des itinéraires garde un unique `status`. */}
      <p aria-live="polite" className="hint">
        {search === "asking" && t.asking}
        {found && t.found(topos.length, found.length)}
      </p>
      {topos.length > 0 && (
        <ul className="places" aria-label={t.list}>
          {topos.map((topo) => (
            <li key={topo.id}>
              <button type="button" className="route-row" aria-expanded={open?.id === topo.id} onClick={() => toggle(topo.id)}>
                <strong className="route-name"><Icon name="skiTouring" size={18} /> {topo.name}</strong>
                <span>{t.massif(topo.massif)}</span>
                <span>{t.start(topo.startName, metres(topo.startAltitude), topo.distanceM === null ? null : formatDistance(topo.distanceM))}</span>
                <span>{t.heightDiff(metres(topo.heightDiff))} · {t.orientation(topo.orientation && orientationLabel(topo.orientation))}</span>
                <span>{t.grades(topo.skiGrade, topo.difficulty, topo.exposure)}</span>
              </button>
              {open?.id === topo.id && <div className="stack"><Detail id={topo.id} answer={open.answer} onRetry={() => void show(topo.id)} /></div>}
            </li>
          ))}
        </ul>
      )}
      {found && (
        <p className="hint">
          <a href={SKITOUR_TOPOS_URL} target="_blank" rel="noopener">{t.attribution}</a>, <a href={SKITOUR_DATA_LICENCE_URL} target="_blank" rel="noopener">{t.licence}</a>
        </p>
      )}
    </section>
  );
}
