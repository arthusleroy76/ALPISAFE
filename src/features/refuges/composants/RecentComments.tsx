"use client";

import { useState } from "react";
import { createRefuges, type RecentComments as Answer } from "@/features/refuges/donnees/refuges";
import { commentAge, RECENT_QUIET_DAYS, RECENT_RADIUS_M, RECENT_SHOWN_MAX } from "@/features/refuges/logique/comments";
import { areaAlongTrack } from "@/features/refuges/logique/refuges";
import { sourceDay } from "@/features/itineraires/logique/routes";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { commentTexts as t } from "@/shared/i18n/fr-refuges-commentaires";
import type { TrackSegment } from "@/shared/gpx/types";

const refuges = createRefuges();

function Found({ answer }: { answer: Extract<Answer, { status: "ok" }> }) {
  const today = localDay(new Date());
  const latest = answer.comments[0];
  const date = (day: string) => sourceDay(day) ?? day;
  return (
    <>
      {!latest && <p>{t.none}</p>}
      {latest && commentAge(latest.day, today) > RECENT_QUIET_DAYS && <p>{t.quiet(date(latest.day))}</p>}
      {latest && (
        <ul className="stack">
          {answer.comments.slice(0, RECENT_SHOWN_MAX).map((comment) => (
            <li key={comment.id}>
              <p>{t.one(comment.point, fr.refuges.commentWritten(date(comment.day), commentAge(comment.day, today)), comment.author)}</p>
              <p className="hut-text">{comment.text}</p>
              {comment.link && <p><a href={comment.link} target="_blank" rel="noopener noreferrer">{t.link}</a></p>}
            </li>
          ))}
        </ul>
      )}
      {answer.pointsRead < answer.pointsNear && <p className="hint">{t.partial(answer.pointsRead, answer.pointsNear)}</p>}
      {answer.cut && <p className="hint">{t.cut}</p>}
      <p className="hint">{t.credit} {t.photos}</p>
      <p className="hint"><a href="https://creativecommons.org/licenses/by-sa/2.0/deed.fr" target="_blank" rel="noopener noreferrer">{t.licence}</a></p>
    </>
  );
}

/** Sous les « Récits » de la synthèse : rien ne part avant le clic. */
export default function RecentComments({ segments }: { segments: ReadonlyArray<TrackSegment> }) {
  const [state, setState] = useState<{ segments: typeof segments; answer: Answer | null } | null>(null);
  // Une réponse lue pour une autre trace ne s'affiche pas.
  const current = state?.segments === segments ? state : null;
  const asking = !!current && !current.answer;
  const read = async () => {
    const area = areaAlongTrack(segments, RECENT_RADIUS_M);
    if (!area) return;
    setState({ segments, answer: null });
    const answer = await refuges.recentComments(area);
    setState((now) => (now?.segments === segments ? { segments, answer } : now));
  };
  return (
    <div className="stack">
      <h4>{t.title}</h4>
      {current?.answer?.status !== "ok" && (
        <>
          <button type="button" className="button" disabled={asking} onClick={() => void read()}>{t.read}</button>
          <p className="hint">{t.sent}</p>
        </>
      )}
      <p role="status" className="hint">{asking ? t.asking : ""}</p>
      {current?.answer?.status === "failed" && <p role="alert" className="notice">{t.failed}</p>}
      {current?.answer?.status === "ok" && <Found answer={current.answer} />}
    </div>
  );
}
