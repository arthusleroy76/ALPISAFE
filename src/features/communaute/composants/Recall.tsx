"use client";

/** Observations du carnet proches d'un point ou d'une sortie : un bloc à part, jamais mêlé à un bulletin ou à une prévision. */
import Link from "next/link";
import { useId, useState } from "react";
import { useObservations } from "./useObservations";
import { isOld, kindsOf, type Kind } from "@/features/communaute/logique/fraicheur";
import { nearOuting, nearPoint, type Near } from "@/features/communaute/logique/proximite";
import { agoText, altitudeText, aspectText, distanceText, findingLines, whenText } from "@/features/communaute/logique/resume";
import { observationHref } from "@/features/communaute/logique/entree";
import { observationTexts } from "@/shared/i18n/fr-observations";
import "@/features/communaute/communaute.css";

const t = observationTexts.recall;
/** Sur les pages Avalanche et Météo, le reste se lit dans le carnet. */
const PAGE_MAX = 3;
const WEATHER_KINDS: readonly Kind[] = ["newSnow", "visibility", "wind"];

export type RecallProps =
  | { kind: "point" | "weather"; point: { lat: number; lng: number } }
  | { kind: "outing"; lines: Array<Array<{ lat: number; lon: number }>> };

function Item({ near, kinds, now }: { near: Near; kinds: Kind[]; now: number }) {
  const { observation, distanceM } = near;
  const old = isOld(observation, now, kinds);
  return (
    <li>
      <p>{[t.at(distanceText(distanceM)), whenText(observation.observedAt, now), agoText(observation.observedAt, now), altitudeText(observation.altitudeM), aspectText(observation.aspect)].join(" · ")}</p>
      <ul>
        {findingLines(observation, now, kinds).map((line) => <li key={line.kind}>{line.text}{line.old && !old && ` ${observationTexts.card.oldLine}`}</li>)}
      </ul>
      {old && <p className="hint">{observationTexts.card.old(whenText(observation.observedAt, now))}</p>}
    </li>
  );
}

export default function Recall(props: RecallProps) {
  const title = useId();
  const [now] = useState(() => Date.now());
  const { status, list } = useObservations();
  if (status !== "ready" || list.length === 0) return null;

  const near = props.kind === "outing" ? nearOuting(list, props.lines, now) : nearPoint(list, props.point);
  const shown = near
    .map((item) => ({ item, kinds: kindsOf(item.observation).filter((kind) => props.kind !== "weather" || WEATHER_KINDS.includes(kind)) }))
    .filter(({ kinds }) => kinds.length > 0)
    .slice(0, props.kind === "outing" ? undefined : PAGE_MAX);
  const outing = props.kind === "outing";
  if (!outing && shown.length === 0) return null;
  const heading = props.kind === "outing" ? (props.lines.flat().length > 1 ? t.track : t.start) : t[props.kind];

  return (
    <section className="obs-recall" aria-labelledby={title}>
      <h3 id={title}>{heading}</h3>
      <p className="hint">{t.limit}</p>
      {shown.length === 0
        ? <p>{t.nothing}</p>
        : <ul className="obs-recalls">{shown.map(({ item, kinds }) => <Item key={item.observation.id} near={item} kinds={kinds} now={now} />)}</ul>}
      <p><Link href={observationHref()} prefetch={false}>{t.open}</Link></p>
    </section>
  );
}
