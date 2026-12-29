"use client";

import dynamic from "next/dynamic";
import { Fragment, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { Disclosure, headingId, Toc, useNearbyRubrics, type SynthesisNearby } from "./SynthesisRubrics";
import type { Passage } from "@/features/meteo-avalanches/meteo/composants/WeatherPanel";
import type { Avalanche, ItalyAran } from "@/features/meteo-avalanches/avalanches/composants/useAvalanche";
import type { FrenchAvalanche } from "@/features/meteo-avalanches/avalanches/composants/useFrenchAvalanche";
import { ObservationEntry } from "@/features/communaute/composants/ObservationEntry";
import { useNow } from "@/shared/hooks/useNow";
import type { Webcams } from "@/features/webcams/composants/useWebcams";
import { samePoint, type Weather } from "@/features/meteo-avalanches/meteo/composants/useWeather";
import type { LoadedTrack } from "@/features/preparation-sorties/composants/trace/GpxPanel";
import { MASSIFS } from "@/features/meteo-avalanches/avalanches/logique/bra";
import { bulletinAt } from "@/features/meteo-avalanches/avalanches/logique/common";
import { isStale, MODELS, roundPoint } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { passageForecast } from "@/features/meteo-avalanches/meteo/logique/passage";
import { buildBriefing } from "@/features/preparation-sorties/logique/sortie/briefing";
import { braEntry, buildSynthesis, eawsEntry, type AvalancheEntry, type Synthesis, type SynthesisInput, type WebcamsInput } from "@/features/preparation-sorties/logique/sortie/synthesis";
import { synthesisTexts } from "@/shared/i18n/synthesis";
import { askItalyAran, italyAranEntries } from "@/features/preparation-sorties/logique/sortie/synthesis-italy";
import { aspectsUnderTrack, type AspectsUnderTrack } from "@/features/preparation-sorties/donnees/track-aspects";
import { providers, waterAvailable } from "@/shared/providers";
import { askedPoint } from "@/features/webcams/logique/webcams";
import { today } from "@/features/climat-glaciers/useGlaciers";
import type { Outing } from "@/features/preparation-sorties/composants/atelier/useOuting";
import { Vigilances } from "@/features/vigilances/composants/Vigilances";
import type { VigilanceResult } from "@/features/vigilances/donnees/vigilance";
import { hasStrong, lookedDays } from "@/features/vigilances/logique/warnings";
import { parseDays } from "@/features/preparation-sorties/logique/sortie/details";
import { vigilanceHeading } from "@/shared/i18n/fr-vigilances-titre";

/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute la page. */
const OffSnowMissing = () => <p role="alert" className="notice">{synthesisTexts.offSnowNotLoaded}</p>;
// Téléchargé à l'ouverture du bloc : la plupart des sorties n'ont besoin ni d'un débit ni d'un repère de gel.
const OffSnowConditions = dynamic(() => import("@/features/debits-et-glace/composants/OffSnowConditions").then((module) => module.OffSnowConditions).catch(() => OffSnowMissing), {
  loading: () => <p role="status" className="hint">{synthesisTexts.offSnowLoading}</p>,
});

const SnowMissing = () => <p role="alert" className="notice">{synthesisTexts.nearby.notLoaded}</p>;
const OutingSnow = dynamic(() => import("./OutingSnow").then((module) => module.OutingSnow).catch(() => SnowMissing), {
  loading: () => <p role="status" className="hint">{synthesisTexts.offSnowLoading}</p>,
});

const sameCenter = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const [x, y] = [askedPoint(a.lat, a.lng), askedPoint(b.lat, b.lng)];
  return !!x && !!y && x.lat === y.lat && x.lng === y.lng;
};

// À la demande, comme le bloc hors neige : rien n'est chargé tant que la synthèse ne montre pas les récits.
const RecentComments = dynamic(() => import("@/features/refuges/composants/RecentComments").catch(() => OffSnowMissing), { loading: () => null });

/** Les demandes déjà faites ailleurs dans l'application : la synthèse les lance ensemble, elle n'en invente aucune. */
export type SynthesisSources = {
  weather: Weather;
  avalanche: Avalanche;
  euregio: Avalanche;
  italyAran: ItalyAran;
  french: FrenchAvalanche | null;
  webcams: Webcams | null;
  passage: Passage | null;
};

const findItalyAran = async (at: { lat: number; lng: number }) => (await import("@/features/meteo-avalanches/avalanches/donnees/italy-aran-at")).findCoverage(at);

/** Les zones gardées sous la trace. Leur lecteur n'est chargé que s'il y en a : la carte est à son plafond de poids. */
type ZoneLines = SynthesisInput["avalanche"]["zones"];
function useZoneSentences(track: LoadedTrack | null, outing: Outing, now: number): ZoneLines {
  const [said, setSaid] = useState<{ prep: Outing["prep"]; track: LoadedTrack; lines: NonNullable<ZoneLines> } | null>(null);
  const { prep, details } = outing;
  useEffect(() => {
    if (!track || !prep?.zones) return;
    let live = true;
    void import("@/features/preparation-sorties/logique/parcours/zones").then(
      ({ keptZones, zoneSentence, zoneStanding }) => live && setSaid({ prep, track, lines: keptZones({ main: track, details, prep }).map((zone) => ({ text: zoneSentence(zone, details.date, now), standing: zoneStanding(zone, details.date, now) })) }),
      () => live && setSaid({ prep, track, lines: [{ text: synthesisTexts.zonesNotLoaded, standing: "missing" }] }),
    );
    return () => { live = false; };
  }, [track, prep, details, now]);
  return said && said.prep === prep && said.track === track ? said.lines : undefined;
}

/** Ce que la synthèse sait, calculé depuis les demandes déjà reçues : la fiche imprimable le reprend tel quel. */
export function useSynthesis(track: LoadedTrack | null, outing: Outing, sources: SynthesisSources | null, aspects: AspectsUnderTrack | null): Synthesis | null {
  const now = useNow();
  const { weather, avalanche, euregio, italyAran, french, webcams, passage } = sources ?? ({} as Partial<SynthesisSources>);
  const start = track?.gpx.segments[0]?.points[0];
  const here = useMemo(() => (start ? { lat: start.lat, lng: start.lon } : null), [start]);

  const zones = useZoneSentences(track, outing, now);

  return useMemo(() => {
    if (!track) return null;
    const shown = weather?.shown ?? null;
    const written = shown ? (({ lat, lng }) => `${lat}, ${lng}`)(roundPoint(shown.point)) : "";
    const passageAnswer = shown && passage ? passageForecast(shown.forecast, passage.input, passage.rows) : null;
    const weatherInput: SynthesisInput["weather"] = shown
      ? {
          askedAt: shown.askedAt, point: written, timezone: shown.forecast.timezone,
          runs: MODELS.map((model) => ({ name: model.name, initialised: shown.runs[model.id]?.initialised ?? null })),
          passage: passageAnswer?.status === "ok"
            ? { status: "ok", shown: passageAnswer.stops.filter((stop) => stop.hour).length, total: passageAnswer.stops.length }
            : { status: passageAnswer?.status ?? "no-date" },
          stale: isStale(shown.askedAt, now),
        }
      : null;

    const entries: AvalancheEntry[] = [];
    const withoutBulletin: string[] = [];
    const unreachable: string[] = [];
    for (const [name, source, zone] of [["SLF", avalanche, "Europe/Zurich"], ["Euregio", euregio, "Europe/Rome"]] as const) {
      if (source?.step === "failed") unreachable.push(name);
      if (!source?.shown || !here) continue;
      const found = bulletinAt(source.shown.bulletins, here);
      if (found) entries.push(eawsEntry(found, name, Math.max(now, source.shown.receivedAt), zone));
      else withoutBulletin.push(name);
    }
    if (italyAran && here) {
      const found = italyAranEntries(italyAran, here, now);
      entries.push(...found.entries);
      withoutBulletin.push(...found.withoutBulletin);
      unreachable.push(...found.unreachable);
    }
    if (french?.answer) {
      if (french.answer.status === "ok" && french.answer.bulletin) entries.push(braEntry(french.answer.bulletin, Math.max(now, french.answer.receivedAt)));
      else if (french.answer.status === "failed") unreachable.push("Météo-France");
      else withoutBulletin.push("Météo-France");
    }

    // Une recherche faite ailleurs (Explorer) pour un autre centre ne vaut pas pour le départ de cette trace.
    const asked = webcams?.search;
    const search = asked && asked.step !== "idle" && here && askedPoint(here.lat, here.lng) && sameCenter(asked.from, here) ? asked : null;
    const webcamsInput: WebcamsInput =
      search?.step === "found"
        ? { step: "found", count: search.webcams.length, total: search.total, receivedAt: search.receivedAt, latestImage: search.webcams.reduce<number | null>((latest, cam) => (cam.updatedAt !== null && (latest === null || cam.updatedAt > latest) ? cam.updatedAt : latest), null) }
        : search?.step === "failed" ? { step: "failed" } : search?.step === "busy" ? { step: "busy" } : search?.step === "outside" ? { step: "outside" } : { step: "not-loaded" };

    const { toVerify } = buildBriefing({ gpx: track.gpx, rating: outing.rating, details: outing.details, planB: outing.planB, madeOn: today() });
    return buildSynthesis({
      gpx: track.gpx, now,
      available: { weather: providers.weather.enabled && !!weather, webcams: !!webcams },
      weather: weatherInput,
      avalanche: {
        entries, withoutBulletin, unreachable, frenchMassifMissing: !!french && french.massif === null,
        zones,
      },
      aspects: aspects ?? { status: "unknown" },
      huts: outing.huts, webcams: webcamsInput, toVerify,
    });
  }, [weather, avalanche, euregio, italyAran, french, webcams, passage, track, outing.rating, outing.details, outing.planB, outing.huts, zones, aspects, now, here]);
}

/** Le bloc de tête de « Préparer » : ce qu'AlpiSafe sait de la sortie, source et date par ligne, et ce qu'il ne sait pas. */
export function SynthesisSection({ track, synthesis, sources, outing, nearby, onAspects }: {
  track: LoadedTrack;
  synthesis: Synthesis;
  sources: SynthesisSources | null;
  outing: Outing;
  nearby: SynthesisNearby;
  onAspects: (result: AspectsUnderTrack) => void;
}) {
  const [gathering, setGathering] = useState(false);
  const [askedAt, setAskedAt] = useState<number | null>(null);
  /** « never » tant que le bloc n'a pas été ouvert : son code et ses réponses n'existent qu'après. */
  const [offSnow, setOffSnow] = useState<"never" | "open" | "closed">("never");
  const rubrics = useNearbyRubrics(track, nearby);
  /** Gardées avec leur trace et nulle part ailleurs : ni dans la sortie enregistrée, ni sur la fiche imprimée. */
  const [vigilances, setVigilances] = useState<{ gpx: LoadedTrack["gpx"]; result: VigilanceResult } | null>(null);
  const now = useNow();
  const open = nearby.isOpen("synthesis");
  const start = track.gpx.segments[0]?.points[0];
  const t = synthesisTexts;

  const gather = async () => {
    if (!start) return;
    const at = { lat: start.lat, lng: start.lon };
    setGathering(true);
    try {
      const asks: Array<Promise<unknown>> = [];
      if (sources) {
        // Le point suit le départ de la trace seulement quand la prévision est demandée : le massif suit le même.
        const moved = providers.weather.enabled && (!sources.weather.point || !samePoint(sources.weather.point, at));
        if (providers.weather.enabled) {
          if (!sources.weather.point || !samePoint(sources.weather.point, at)) sources.weather.choose(at);
          asks.push(sources.weather.ask(at));
        }
        if (providers.avalanche.enabled) asks.push(sources.avalanche.ask());
        if (providers.euregio.enabled) asks.push(sources.euregio.ask());
        if (providers.aineva.enabled || providers.aran.enabled) asks.push(askItalyAran(at, sources.italyAran, findItalyAran, { aineva: providers.aineva.enabled, aran: providers.aran.enabled }));
        if (sources.french && sources.french.massif !== null) asks.push(sources.french.ask(moved ? at : undefined));
        if (sources.webcams) asks.push(sources.webcams.find(at));
      }
      if (providers.terrain.enabled) asks.push(aspectsUnderTrack(track.gpx, track.stats.distanceM, providers.terrain).then(onAspects).catch(() => onAspects({ status: "failed" })));
      if (providers.meteoalarm.enabled) asks.push(import("@/features/vigilances/donnees/vigilance").then(({ askVigilances }) => askVigilances(trackPoints())).then(keepVigilances));
      await Promise.allSettled(asks);
    } finally {
      setGathering(false);
      setAskedAt(Date.now());
    }
  };
  const trackPoints = () => track.gpx.segments.flatMap((segment) => segment.points.map((point) => ({ lat: point.lat, lng: point.lon })));
  const keepVigilances = (result: VigilanceResult) => setVigilances({ gpx: track.gpx, result });
  const vigilanceResult = vigilances?.gpx === track.gpx ? vigilances.result : null;
  const outingDays = { date: outing.details.date, days: parseDays(outing.details.days) };
  const strong = vigilanceResult?.status === "ok" && (({ today, read }) => read.length > 0 && hasStrong(vigilanceResult.warnings, now, [today, ...read]))(lookedDays(outingDays, vigilanceResult.readAt));
  const vigilanceBlock = providers.meteoalarm.enabled && !!start && (
    <div className="stack" data-testid="synthesis-vigilances">
      <h3>{vigilanceHeading}</h3>
      <Vigilances points={trackPoints()} outing={outingDays} result={vigilanceResult} onResult={keepVigilances} />
    </div>
  );
  const notLoaded = synthesis.lines.filter((line) => line.state === "not-loaded").length;
  const hasOffSnow = !!start && (waterAvailable || providers.weather.enabled);
  const french = sources?.french ?? null;
  const snowOpen = nearby.isOpen("synthesis-snow");
  const toggleOffSnow = () => setOffSnow((now) => (now === "open" ? "closed" : "open"));

  /** Ouvre la rubrique repliée, puis y amène l'écran et le clavier : seul le panneau défile. */
  const goTo = (key: string) => {
    flushSync(() => {
      if (rubrics.some((rubric) => rubric.key === key) && !nearby.isOpen(`synthesis-${key}`)) nearby.toggle(`synthesis-${key}`);
      if (key === "offSnow") setOffSnow("open");
      if (key === "snow" && !snowOpen) nearby.toggle("synthesis-snow");
    });
    const heading = document.getElementById(headingId(key));
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  };
  const entries = [
    ...synthesis.lines.map((line) => ({ key: line.id, label: t.toc[line.id], state: t.state[line.state] })),
    ...(french && start ? [{ key: "snow", label: t.toc.snow }] : []),
    ...rubrics.map((rubric) => ({ key: rubric.key, label: t.toc[rubric.key], state: t.nearby.state[rubric.state] })),
    ...(hasOffSnow ? [{ key: "offSnow", label: t.toc.offSnow, state: t.toc.offSnowState }] : []),
    { key: "unknown", label: t.toc.unknown },
    { key: "verify", label: t.toc.verify },
  ];

  return (
    <section aria-labelledby="synthesis-title" className="synthesis" data-testid="synthesis">
      <h2 id="synthesis-title" className="synthesis-heading">
        <button type="button" className="synthesis-toggle" aria-expanded={open} aria-controls="synthesis-body" onClick={() => nearby.toggle("synthesis")}>
          <span>{t.title}</span>
          <span className="synthesis-summary">{t.summary(notLoaded, askedAt)}</span>
        </button>
      </h2>
      <div id="synthesis-body" className="stack synthesis-body" hidden={!open}>
      {strong && vigilanceBlock}
      <Toc entries={entries} onGo={goTo} />
      <p>{t.intro}</p>
      {sources?.french && (
        <div className="field">
          <label>
            <span>{t.massif}</span>
            <select value={sources.french.massif ?? ""} onChange={(event) => sources.french?.choose(event.target.value ? Number(event.target.value) : null)}>
              <option value="">{t.massifNone}</option>
              {MASSIFS.map((massif) => <option key={massif.id} value={massif.id}>{massif.name}</option>)}
            </select>
          </label>
        </div>
      )}
      <button type="button" className="button button-primary" disabled={gathering} onClick={() => void gather()}>{t.gather}</button>
      {!start && <p role="status" className="hint">{t.noStart}</p>}
      <p className="hint">{t.gatherSent}</p>
      <p role="status" className="hint">{gathering ? t.gathering : ""}</p>
      <ul className="synthesis-lines">
        {synthesis.lines.map((line) => (
          <Fragment key={line.id}>
          <li data-testid={`synthesis-${line.id}`} className="stack">
            <h3 id={headingId(line.id)} tabIndex={-1}>{line.title} : <span className="pill">{t.state[line.state]}</span></h3>
            <ul>{line.facts.map((fact, index) => <li key={`${index}-${fact}`}>{fact}</li>)}</ul>
            {line.link && <p><a href={line.link.href} target="_blank" rel="noopener noreferrer">{line.link.label}</a></p>}
            <p className="hint">{t.sheetSource} : {line.source}</p>
            {line.id === "stories" && providers.refuges.enabled && <RecentComments segments={track.gpx.segments} />}
          </li>
          {line.id === "avalanche" && !strong && vigilanceBlock && <li>{vigilanceBlock}</li>}
          </Fragment>
        ))}
      </ul>
      {french && start && (
        <Disclosure id="snow" testId="synthesis-snow" title={t.toc.snow} open={snowOpen} onToggle={() => nearby.toggle("synthesis-snow")}>
          {snowOpen && <OutingSnow french={french} start={{ lat: start.lat, lng: start.lon }} startElevation={start.ele} samples={track.samples} />}
        </Disclosure>
      )}
      {rubrics.map(({ key, summary, content }) => (
        <Disclosure key={key} id={key} testId={`synthesis-${key}`} title={t.nearby[key]} summary={summary} open={nearby.isOpen(`synthesis-${key}`)} onToggle={() => nearby.toggle(`synthesis-${key}`)}>
          {nearby.isOpen(`synthesis-${key}`) && content()}
        </Disclosure>
      ))}
      {hasOffSnow && (
        <Disclosure id="offSnow" testId="synthesis-off-snow" title={t.offSnow} open={offSnow === "open"} onToggle={toggleOffSnow}>
          {offSnow !== "never" && <OffSnowConditions key={`${start.lat},${start.lon}`} point={{ lat: start.lat, lng: start.lon }} elevation={start.ele} outing={sources?.passage?.input} />}
        </Disclosure>
      )}
      <h3 id={headingId("unknown")} tabIndex={-1}>{t.unknownTitle}</h3>
      <ul className="limits">{synthesis.unknown.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul>
      <h3 id={headingId("verify")} tabIndex={-1}>{t.verifyTitle}</h3>
      {synthesis.toVerify.length > 0 ? <ul className="limits">{synthesis.toVerify.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}</ul> : <p>{t.verifyNone}</p>}
      <ObservationEntry recall={{ kind: "outing", lines: track.gpx.segments.map((segment) => segment.points) }} />
    </div>
    </section>
  );
}
