"use client";

/** Outil autonome : choisir un départ (lieu cherché ou premier point d'une trace GPX), puis voir les conditions hors neige. */
import { useEffect, useRef, useState } from "react";
import { OffSnowConditions } from "@/features/debits-et-glace/composants/OffSnowConditions";
import { checkQuery, type Place, type SearchSource } from "@/shared/recherche-lieux/places";
import type { Point } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { frConditions } from "@/shared/i18n/fr-conditions";
import { searchPlaces } from "@/shared/recherche-lieux/place-search";
import { providers } from "@/shared/providers";

const t = frConditions.tool;
const GPX_MAX_BYTES = 2 * 1024 * 1024;
const ELEVATION_MAX = 5000;

type Start = { name: string; point: Point; elevation: number | null };
type Found = { step: "idle" } | { step: "searching" } | { step: "found"; places: Place[]; partial: boolean } | { step: "problem"; text: string };

const SOURCE: SearchSource | null = (["ign", "osm"] as const).find((source) => providers.search[source].enabled) ?? null;

export function ConditionsTool() {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found>({ step: "idle" });
  const [start, setStart] = useState<Start | null>(null);
  const [gpxProblem, setGpxProblem] = useState<string | null>(null);
  const [elevationText, setElevationText] = useState("");
  const conditionsTitle = useRef<HTMLHeadingElement>(null);

  // Le départ choisi, ses conditions viennent à l'écran : le formulaire reste au-dessus.
  useEffect(() => {
    if (!start) return;
    conditionsTitle.current?.focus({ preventScroll: true });
    conditionsTitle.current?.scrollIntoView({ block: "start" });
  }, [start]);

  const elevationValue = elevationText.trim() === "" ? null : Number(elevationText.replace(",", "."));
  const elevationBad = elevationValue !== null && (!Number.isFinite(elevationValue) || elevationValue < 0 || elevationValue > ELEVATION_MAX);

  const search = async () => {
    if (!SOURCE) return setFound({ step: "problem", text: t.searchFailed });
    const checked = checkQuery(query);
    if (checked.query === undefined) return setFound({ step: "problem", text: t.searchTooShort });
    setFound({ step: "searching" });
    const answer = await searchPlaces(SOURCE, checked.query);
    if (answer.status !== "ok") return setFound({ step: "problem", text: t.searchFailed });
    setFound(answer.places.length ? { step: "found", places: answer.places, partial: answer.missing !== undefined } : { step: "problem", text: t.searchNone });
  };

  const readGpx = async (file: File | undefined) => {
    setGpxProblem(null);
    if (!file) return;
    if (file.size > GPX_MAX_BYTES) return setGpxProblem(t.gpxTooLarge);
    try {
      const { parseGpx } = await import("@/shared/gpx/parse");
      const gpx = parseGpx(await file.text(), { maxBytes: GPX_MAX_BYTES });
      const first = gpx.segments.flatMap((segment) => segment.points)[0];
      if (!first) return setGpxProblem(t.gpxEmpty);
      setStart({ name: gpx.name || file.name, point: { lat: first.lat, lng: first.lon }, elevation: first.ele });
      if (first.ele !== null) setElevationText(String(Math.round(first.ele)));
    } catch {
      setGpxProblem(t.gpxFailed);
    }
  };

  const choose = (place: Place) => {
    setStart({ name: place.name, point: { lat: place.lat, lng: place.lng }, elevation: null });
    setFound({ step: "idle" });
  };
  const elevation = elevationBad ? null : elevationValue;

  return (
    <>
      <section aria-labelledby="choisir">
        <h2 id="choisir">{t.chooseTitle}</h2>
        <div className="stack">
          <p>{t.chooseIntro}</p>
          <form className="stack" onSubmit={(event) => { event.preventDefault(); void search(); }}>
            <div className="field">
              <label>
                {t.searchLabel}
                <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" />
              </label>
            </div>
            <p className="hint">{t.searchSent}</p>
            <button type="submit" className="button" disabled={found.step === "searching"}>{t.searchButton}</button>
          </form>
          <p role="status" className="hint">{found.step === "searching" ? t.searching : ""}</p>
          {found.step === "problem" && <p role="alert" className="notice notice-warn">{found.text}</p>}
          {found.step === "found" && found.partial && <p role="alert" className="notice notice-warn">{t.searchPartial}</p>}
          {found.step === "found" && (
            <ul className="forecast-models" data-testid="place-results">
              {found.places.map((place) => (
                <li key={place.id}>
                  <strong>{place.name}</strong>
                  <span>{[place.kind, place.where].filter(Boolean).join(" · ")}</span>
                  <button type="button" className="button" data-tone="valide" aria-label={t.pick(place.name)} onClick={() => choose(place)}>{t.pickButton}</button>
                </li>
              ))}
            </ul>
          )}
          <div className="field">
            <label>
              {t.gpxLabel}
              <input type="file" accept=".gpx,application/gpx+xml,.xml" onChange={(event) => void readGpx(event.target.files?.[0])} />
            </label>
          </div>
          <p className="hint">{t.gpxHelp}</p>
          {gpxProblem && <p role="alert" className="notice notice-warn">{gpxProblem}</p>}
          <div className="field">
            <label>
              {t.elevationLabel}
              <input type="text" inputMode="decimal" value={elevationText} aria-invalid={elevationBad} onChange={(event) => setElevationText(event.target.value)} />
            </label>
          </div>
          <p className="hint">{t.elevationHelp}</p>
          {elevationBad && <p role="alert" className="notice notice-warn">{t.elevationBad}</p>}
        </div>
      </section>
      <section aria-labelledby="conditions">
        <h2 id="conditions" ref={conditionsTitle} tabIndex={-1}>{t.conditionsTitle}</h2>
        <div className="stack">
          {start ? (
            <>
              <p data-testid="chosen-start">{t.chosen(start.name, start.point.lat.toFixed(4), start.point.lng.toFixed(4))}</p>
              <OffSnowConditions key={`${start.point.lat},${start.point.lng}`} point={start.point} elevation={elevation}
                typedElevation={start.elevation === null || elevation !== Math.round(start.elevation)} />
            </>
          ) : (
            <p className="hint">{t.nothingChosen}</p>
          )}
        </div>
      </section>
    </>
  );
}
