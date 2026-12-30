"use client";

import { More } from "@/ui/composants/More";
import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import type { TrackSegment } from "@/shared/gpx/types";
import { HUTS_MAX, type KeptHut } from "@/features/preparation-sorties/logique/sortie/huts";
import { areaAlongTrack, areaAroundCenter, type HutArea, type NearHut } from "@/features/refuges/logique/refuges";
import { closedForBooking } from "@/features/refuges/logique/booking";
import { providers } from "@/shared/providers";
import { commentAge, type HutComment } from "@/features/refuges/logique/comments";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { fr } from "@/shared/i18n/fr";
import { hutListTexts } from "@/shared/i18n/fr-refuges-liste";
import type { Spot } from "./RefugePoints";
import type { OpenComments, OpenHut, Refuges } from "./useRefuges";

/** Sans ce repli, un morceau de code introuvable ferait tomber toute la page. */
const OpeningMissing = () => <p role="alert" className="notice">{hutListTexts.openingNotLoaded}</p>;
/** Sans `loading`, `dynamic` ne pose pas de frontière : tout le panneau disparaîtrait le temps du chargement. */
const loading = () => null;
const TerrainPoints = dynamic(() => import("./RefugePoints").then((module) => module.TerrainPoints).catch(() => OpeningMissing), { loading });
const C2cPoints = dynamic(() => import("./RefugePoints").then((module) => module.C2cPoints).catch(() => OpeningMissing), { loading });
const RefugeBooking = dynamic(() => import("./RefugeBooking").catch(() => ({ default: () => null })), { loading });
const RefugeOpening = dynamic(() => import("./RefugeOpening").catch(() => ({ default: OpeningMissing })), { loading });
const HOME = "https://www.refuges.info/";
const LICENCE = "https://creativecommons.org/licenses/by-sa/2.0/deed.fr";
/** Au-delà, le commentaire se replie : la fiche reste courte à l'ouverture. */
const COMMENT_FOLD_AT = 280;

const facts = (hut: NearHut) => [hut.kind, hut.altitude === null ? fr.refuges.noAltitude : formatElevation(hut.altitude)].join(" · ");

/** L'état est recopié tel quel ; son absence ne vaut ni « ouvert » ni « fermé ». */
function State({ hut }: { hut: NearHut }) {
  return hut.state ? <strong className="hut-state">{fr.refuges.state(hut.state)}</strong> : <span>{fr.refuges.noState}</span>;
}

/** Décorative : la carte porte déjà le nom en texte, lu par les lecteurs d'écran. */
function initial(author: string | null): string {
  return author?.trim().charAt(0).toUpperCase() || "?";
}

function CommentCard({ comment, link }: { comment: HutComment; link: string | null }) {
  const long = comment.text.length > COMMENT_FOLD_AT;
  return (
    <li className="hut-comment">
      <span className="hut-comment-avatar" aria-hidden="true">{initial(comment.author)}</span>
      <div className="hut-comment-body">
        <p className="hut-comment-author">{hutListTexts.commentsBy(comment.author)}</p>
        <p className="hint">
          {hutListTexts.commentWritten(sourceDay(comment.day), comment.day ? commentAge(comment.day, localDay(new Date())) : 0)} · <a href={LICENCE} target="_blank" rel="noopener">CC BY-SA 2.0</a>
        </p>
        {long ? (
          <details className="more">
            <summary className="button button-quiet button-petit">{hutListTexts.commentsMore}</summary>
            <p className="hut-text">{comment.text}</p>
          </details>
        ) : (
          <p className="hut-text">{comment.text}</p>
        )}
        {link && <a className="button button-quiet hut-comment-link" href={link} target="_blank" rel="noopener">{hutListTexts.commentsLink}</a>}
      </div>
    </li>
  );
}

function Comments({ comments, link }: { comments: OpenComments; link: string | null }) {
  return (
    <section className="hut-comments-block stack">
      <h4>{hutListTexts.commentsTitle}</h4>
      <p className="hint">{hutListTexts.commentsCredit}</p>
      {comments.step === "asking" && <p role="status" className="hint">{hutListTexts.commentsAsking}</p>}
      {comments.step === "failed" && <p role="alert" className="notice">{hutListTexts.commentsFailed}</p>}
      {comments.step === "found" && (
        comments.answer.comments.length > 0 ? (
          <>
            <ul className="hut-comments" aria-label={hutListTexts.commentsTitle}>
              {comments.answer.comments.map((comment) => (
                <CommentCard key={comment.id} comment={comment} link={link ? `${link}#C${comment.id}` : null} />
              ))}
            </ul>
            {comments.answer.truncated && <p className="hint">{hutListTexts.commentsTruncated}</p>}
          </>
        ) : <p className="hint">{hutListTexts.commentsNone}</p>
      )}
    </section>
  );
}

function Sheet({ open, onBack, onShow, kept, onKeep }: { open: OpenHut; onBack: () => void; onShow: (spot: Spot) => void; kept: KeptHut[] | null; onKeep: (hut: NearHut) => void }) {
  const title = useRef<HTMLHeadingElement>(null);
  // La fiche prend la place de la liste : le clavier et la lecture d'écran la suivent.
  useEffect(() => title.current?.focus(), [open.hut.id]);
  const hut = open.step === "found" ? { ...open.answer.hut, distanceM: open.hut.distanceM } : open.hut;
  const modified = open.step === "found" ? sourceDay(open.answer.hut.modified) : null;
  return (
    <article className="hut stack" aria-labelledby="hut-title">
      <button type="button" className="button button-quiet" onClick={onBack}>{hutListTexts.back}</button>
      <h3 id="hut-title" ref={title} tabIndex={-1}>{hut.name}</h3>
      <p>{facts(hut)}<br />{fr.refuges.places(hut.places)}<br /><State hut={hut} /></p>
      {kept && (kept.some((k) => k.id === hut.id)
        ? <p role="status" className="hint">{fr.refuges.kept}</p>
        : kept.length >= HUTS_MAX
          ? <p role="alert" className="notice">{fr.refuges.keepFull}</p>
          : <button type="button" className="button button-primary" data-tone="valide" onClick={() => onKeep(hut)}>{fr.refuges.keep}</button>)}
      <button type="button" className="button" onClick={() => onShow(hut)}>{hutListTexts.show}</button>
      {open.opening && <RefugeOpening opening={open.opening} state={hut.state} />}
      {providers.catalogue.enabled && !closedForBooking(hut.state) && <RefugeBooking key={hut.id} hut={hut} />}
      {open.step === "asking" && <p role="status" className="hint">{hutListTexts.sheetAsking}</p>}
      {open.step === "failed" && <p role="alert" className="notice">{hutListTexts.sheetFailed}</p>}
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
          <p className="hint">{modified ? hutListTexts.modified(modified) : hutListTexts.noDate}</p>
          <p className="hint">{open.opening ? hutListTexts.missingWithOsm : hutListTexts.missing}</p>
        </>
      )}
      <Comments comments={open.comments} link={hut.link} />
      {hut.link && <p><a href={hut.link} target="_blank" rel="noopener">{fr.refuges.link}</a></p>}
    </article>
  );
}

export function RefugesSection({ refuges, center, segments, onShow, kept = null, onKeep = () => {} }: {
  refuges: Refuges;
  center: { lat: number; lng: number };
  segments: ReadonlyArray<TrackSegment>;
  onShow: (spot: Spot) => void;
  /** Les refuges déjà notés dans la sortie, ou `null` quand il n'y a pas de sortie à laquelle les noter. */
  kept?: KeptHut[] | null;
  onKeep?: (hut: NearHut) => void;
}) {
  const { search, open } = refuges;
  /** Hébergements, puis points d'eau et passages : deux demandes, pour que l'une ne cache pas l'autre. */
  const find = (area: HutArea) => {
    void refuges.find(area);
    void refuges.findTerrain(area);
  };
  const along = () => {
    const area = areaAlongTrack(segments);
    if (area) find(area);
  };
  return (
    <>
      <p className="hint">{hutListTexts.lead} <More>{refuges.opens ? `${hutListTexts.sent} ${hutListTexts.sentOpening}` : hutListTexts.sent}</More></p>
      <div className="hut-actions">
        <button type="button" className="button" disabled={search.step === "asking"} onClick={() => find(areaAroundCenter(center))}>{hutListTexts.around}</button>
        {segments.length > 0 && <button type="button" className="button" disabled={search.step === "asking"} onClick={along}>{hutListTexts.along}</button>}
      </div>
      {search.step === "failed" && <p role="alert" className="notice">{hutListTexts.failed} <a href={HOME} target="_blank" rel="noopener">{hutListTexts.site}</a>.</p>}
      <p role="status" className="hint">
        {search.step === "asking" && hutListTexts.asking}
        {search.step === "found" && !open && hutListTexts.found(search.answer.huts.length, search.area)}
      </p>
      {search.step === "found" && search.answer.huts.length > 0 && (
        <div className="checks">
          <label>
            <input type="checkbox" checked={refuges.mapped} onChange={(event) => refuges.setMapped(event.target.checked)} />
            {hutListTexts.onMap}
          </label>
        </div>
      )}
      {search.step === "found" && (
        <>
          {search.answer.truncated && <p className="notice">{hutListTexts.truncated}</p>}
          {open && <Sheet open={open} onBack={refuges.close} onShow={onShow} kept={kept} onKeep={onKeep} />}
          {!open && search.answer.huts.length > 0 && (
            <ul className="places" aria-label={hutListTexts.list}>
              {search.answer.huts.map((hut) => (
                <li key={hut.id}>
                  <button type="button" onClick={() => void refuges.show(hut)}>
                    <strong>{hut.name}</strong>
                    <span>{facts(hut)} · {hutListTexts.distance(formatDistance(hut.distanceM), search.area.kind)}</span>
                    <span>{fr.refuges.places(hut.places)}</span>
                    <State hut={hut} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!open && <TerrainPoints refuges={refuges} onShow={onShow} />}
          <p className="hint">{hutListTexts.access}</p>
          <p className="hint">
            {fr.refuges.credit} <a href={LICENCE} target="_blank" rel="noopener">CC BY-SA 2.0</a>.
          </p>
        </>
      )}
      <C2cPoints refuges={refuges} center={center} segments={segments} onShow={onShow} />
    </>
  );
}
