"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { publishReview, reportReview, sharedReviews, withdrawReview, type SendOutcome } from "@/features/refuges/donnees/avis";
import type { Review, Shared, SharedReview } from "@/features/refuges/logique/avis";
import { useTexts } from "../catalogue/texts";
import { VisitFacts } from "./VisitReviews";

export default function SharedReviews({ ids, mine, today }: { ids: string[]; mine: Review[]; today: string }) {
  const { visitTexts } = useTexts();
  const t = visitTexts.shared;
  const [read, setRead] = useState<{ key: string; answer: Shared | null } | null>(null);
  const [said, setSaid] = useState<{ outcome: SendOutcome; message: string } | null>(null);
  const [sending, setSending] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);
  const key = ids.join();

  const load = useCallback(() => sharedReviews(key.split(",")).then((answer) => setRead({ key, answer })), [key]);
  useEffect(() => void load(), [load]);

  const send = async (action: Promise<SendOutcome>, done: string) => {
    setSending(true);
    setSaid(null);
    const outcome = await action;
    if (outcome === "ok") await load();
    setSending(false);
    setSaid({ outcome, message: outcome === "ok" ? done : t[outcome] });
    status.current?.focus();
  };
  const answer = read?.key === key ? read.answer : undefined;
  /** Publié, sans avis correspondant ici : supprimé de l'appareil, ou écrit sur un autre. */
  const orphan = (review: SharedReview) => review.mine && !mine.some((kept) => kept.id === review.key);

  return (
    <div className="visit-shared">
      <h4>{t.title}</h4>
      {answer === undefined && <p role="status">{t.loading}</p>}
      {answer === null && (
        <>
          <p role="alert" className="notice notice-warn">{t.failed}</p>
          <button type="button" className="button button-petit" data-tone="moyen" onClick={() => { setRead(null); void load(); }}>{t.retry}</button>
        </>
      )}
      {answer && <p>{answer.average === null ? t.none : t.summary(answer.average, answer.total)}</p>}
      <p role="status" className="sr-only">{answer?.reviews.some(orphan) && t.orphan}</p>
      {answer && answer.reviews.length > 0 && (
        <ul>
          {answer.reviews.map((review) => (
            <li key={review.id}>
              {orphan(review) ? <p className="notice notice-warn">{t.orphan}</p> : review.mine && <p className="hint">{t.mine}</p>}
              <VisitFacts visit={review} today={today} />
              <div className="visit-actions">
                {review.mine
                  ? <button type="button" className="button button-quiet button-petit" data-tone="danger" disabled={sending} onClick={() => void send(withdrawReview(review.id), t.withdrawn)}>{t.withdraw}</button>
                  : <button type="button" className="button button-quiet button-petit" disabled={sending} onClick={() => void send(reportReview(review.id), t.reported)}>{t.report}</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="visit-actions">
        {mine.map((review) => (
          <button key={review.id} type="button" className="button button-petit" disabled={sending} onClick={() => void send(publishReview(review), t.published)}>{t.publish(review.visitedOn)}</button>
        ))}
      </div>
      <p ref={status} role="status" tabIndex={-1} className={said ? "hint" : "sr-only"}>{said?.message}</p>
      {said?.outcome === "account" && <p><Link href="/fr/compte">{t.signIn}</Link></p>}
    </div>
  );
}
