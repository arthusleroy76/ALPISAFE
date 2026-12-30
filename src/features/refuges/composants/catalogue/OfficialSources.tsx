"use client";

import { Fragment, useEffect, useState } from "react";
import { createOfficial, type OfficialAnswer, type Place } from "@/features/refuges/donnees/officiel";
import { OFFICIAL_SOURCES, type OfficialRecord } from "@/features/refuges/logique/catalogue/officiel";
import { useTexts } from "./texts";

const official = createOfficial();

type Answer = OfficialAnswer | { status: "loading" };

function Entry({ record }: { record: OfficialRecord }) {
  const { officialTexts: t } = useTexts();
  const note = t.natureNote(record);
  return (
    <li>
      <span className="hint">{t.sourceName(record.source)}</span>
      <strong>{record.name}</strong>
      <span>{[t.nature(record), record.altitude === null ? null : t.altitude(record.altitude), t.distance(record.distanceM)].filter(Boolean).join(" · ")}</span>
      {note && <span className="hint">{note}</span>}
      {record.unusable && <span className="notice notice-warn">{t.unusable}</span>}
      <span className="hint">{t.date(record)}</span>
      {record.url && <a href={record.url} target="_blank" rel="noopener noreferrer">{t.sacSheet}</a>}
    </li>
  );
}

export function OfficialBlock({ answer, retry }: { answer: Answer; retry: () => void }) {
  const { officialTexts: t, catalogueTexts } = useTexts();
  return (
    <section className="sheet-block">
      <h3>{t.title}</h3>
      {answer.status === "found" && <ul className="sheet-official">{answer.records.map((record) => <Entry key={`${record.source}:${record.ref}`} record={record} />)}</ul>}
      {answer.status === "none" && <p>{t.none}</p>}
      {answer.status === "uncovered" && <p>{t.uncovered}</p>}
      {answer.status === "loading" && <p role="status">{t.loading}</p>}
      {answer.status === "failed" && (
        <div role="alert">
          <p>{t.failed}</p>
          <button type="button" className="button" data-tone="moyen" onClick={retry}>{catalogueTexts.retry}</button>
        </div>
      )}
    </section>
  );
}

/** À monter avec `key={structure.id}` : la réponse d'une fiche ne doit pas s'afficher sur une autre. */
export function OfficialSources({ structure }: { structure: Place }) {
  const [answer, setAnswer] = useState<Answer>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let dropped = false;
    void official.of(structure).then((result) => !dropped && setAnswer(result));
    return () => void (dropped = true);
  }, [structure, attempt]);
  const retry = () => {
    setAnswer({ status: "loading" });
    setAttempt((n) => n + 1);
  };
  return <OfficialBlock answer={answer} retry={retry} />;
}

export function OfficialCredits() {
  const { officialTexts: t, catalogueTexts } = useTexts();
  return (
    <p className="hint">
      {t.credits}{" "}
      {Object.values(OFFICIAL_SOURCES).map((source, i) => (
        <Fragment key={source.attribution}>
          {i > 0 && catalogueTexts.separator}
          {source.attribution} (<a href={source.licenceUrl} target="_blank" rel="noopener noreferrer">{source.licence}</a>)
        </Fragment>
      ))}.
    </p>
  );
}
