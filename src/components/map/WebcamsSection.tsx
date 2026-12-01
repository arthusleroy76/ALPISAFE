"use client";

import { useState } from "react";
import { isOld, type NearWebcam } from "@/domain/webcams/webcams";
import { formatDistance } from "@/domain/track/format";
import { fr } from "@/i18n/fr";
import type { Webcams } from "./useWebcams";

const moment = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

function Item({ webcam, receivedAt }: { webcam: NearWebcam; receivedAt: number }) {
  const [broken, setBroken] = useState(false);
  return (
    <li className="webcam">
      <a href={webcam.page} target="_blank" rel="noopener">
        {broken ? (
          <span className="notice">{fr.webcams.expired}</span>
        ) : (
          // Image servie par Windy à une adresse qui expire : ni optimisée ni recopiée, jamais agrandie.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={webcam.image} alt={fr.webcams.alt(webcam.title)} loading="lazy" referrerPolicy="origin" onError={() => setBroken(true)} />
        )}
        <strong>{webcam.title}</strong>
      </a>
      <span>{[webcam.place, fr.webcams.distance(formatDistance(webcam.distanceM))].filter(Boolean).join(" · ")}</span>
      <span>{webcam.updatedAt === null ? fr.webcams.noDate : fr.webcams.dated(moment.format(webcam.updatedAt))}</span>
      {isOld(webcam.updatedAt, receivedAt) && <strong className="webcam-old">{fr.webcams.old}</strong>}
    </li>
  );
}

export function WebcamsSection({ webcams, center }: { webcams: Webcams; center: { lat: number; lng: number } }) {
  const { search } = webcams;
  return (
    <section aria-labelledby="webcams-title" className="stack">
      <h2 id="webcams-title">{fr.webcams.title}</h2>
      <p className="hint">{fr.webcams.sent}</p>
      <div className="hut-actions">
        <button type="button" className="button" disabled={search.step === "asking"} onClick={() => void webcams.find(center)}>{fr.webcams.around}</button>
      </div>
      {(search.step === "failed" || search.step === "busy" || search.step === "outside") && <p role="alert" className="notice">{fr.webcams[search.step]}</p>}
      <p role="status" className="hint">
        {search.step === "asking" && fr.webcams.asking}
        {search.step === "found" && fr.webcams.found(search.webcams.length, search.total, search.point, moment.format(search.receivedAt))}
      </p>
      {search.step === "found" && (
        <>
          {search.webcams.length > 0 && (
            <ul className="webcams" aria-label={fr.webcams.list}>
              {search.webcams.map((webcam) => <Item key={`${webcam.id}-${webcam.image}`} webcam={webcam} receivedAt={search.receivedAt} />)}
            </ul>
          )}
          <p className="hint">{fr.webcams.limit}</p>
          {/* Mention imposée par les conditions de Windy, dans sa forme d'origine. */}
          <p className="hint" lang="en">
            Webcams provided by <a href="https://www.windy.com/" target="_blank" rel="noopener">windy.com</a> — <a href="https://www.windy.com/webcams/add" target="_blank" rel="noopener">add a webcam</a>
          </p>
        </>
      )}
    </section>
  );
}
