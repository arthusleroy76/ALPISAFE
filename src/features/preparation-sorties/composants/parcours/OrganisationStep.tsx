"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { Segmented } from "@/ui/composants/Segmented";
import { LazyGroupBlock } from "@/features/preparation-sorties/composants/groupe/LazyGroupBlock";
import { countDone } from "@/features/preparation-sorties/logique/sortie/checklist";
import { departure } from "@/features/preparation-sorties/logique/sortie/departs";
import { addParticipant, parseDays, PARTICIPANT_NAME_MAX } from "@/features/preparation-sorties/logique/sortie/details";
import { removePerson } from "@/features/preparation-sorties/logique/sortie/party-check";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { withDeparture } from "@/features/preparation-sorties/logique/parcours/nuits";
import { chooseHut, settleHut, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { HUT_MAX, NOTE_MAX, placeKey, prepHref, stepContent, type Night } from "@/features/preparation-sorties/logique/parcours/prep";
import { pistesBounds, type LngLat } from "@/features/domaines-skiables/logique/areas";
import { searchArea } from "@/features/refuges/logique/catalogue/around";
import { searchFrom } from "@/features/parkings/logique/search-point";
import type { HutArea } from "@/features/refuges/logique/refuges";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import type { Bounds } from "@/shared/trace/stats";
import type { ParsedGpx } from "@/shared/gpx/types";
import { fr } from "@/shared/i18n/fr";
import { frNuits } from "@/shared/i18n/fr-etapes-jour";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { variantTexts } from "@/shared/i18n/fr-variante";
import { nightTexts } from "@/shared/i18n/fr-nuit-refuge";
import { frSkiStep } from "@/shared/i18n/fr-ski-etape";
import { providers } from "@/shared/providers";
import { AccessFolds, type Access } from "./AccessFolds";
import { Gate, NeedPlace } from "./Gate";
import { HutSearch } from "./HutSearch";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";
import { Reasons } from "./Reasons";
import type { MapMark } from "./usePrepMap";
import { useTrackRead } from "./useTrack";

/** À la demande : le catalogue ne pèse pas sur les autres étapes. */
const CorridorHuts = dynamic(() => import("./CorridorKeep"));
/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute l'étape. */
const MissingBlock = () => <p role="alert" className="notice notice-warn">{organisationTexts.parkingsMissing}</p>;
/** À la demande : la fiche et la recherche du catalogue ne pèsent que si une nuit est prévue. */
const NightHut = dynamic(() => import("@/features/refuges/composants/catalogue/NightHut").catch(() => ({ default: MissingBlock })), {
  loading: () => <p role="status" className="hint">{organisationTexts.parkingsLoading}</p>,
});
const loadKit = () => import("./KitBody");
const KitBody = dynamic(() => loadKit().catch(() => ({ default: MissingBlock })), {
  loading: () => <p role="status" className="hint">{organisationTexts.parkingsLoading}</p>,
});
const loadHuts = () => import("./HutsBody");
const HutsBody = dynamic(() => loadHuts().catch(() => ({ default: MissingBlock })), {
  loading: () => <p role="status" className="hint">{organisationTexts.parkingsLoading}</p>,
});
const loadVariant = () => import("./VariantBody");
const VariantBody = dynamic(() => loadVariant().catch(() => ({ default: MissingBlock })), {
  loading: () => <p role="status" className="hint">{organisationTexts.parkingsLoading}</p>,
});
const t = organisationTexts;
const NO_PISTES: LngLat[][] = [];
const BOOKINGS = ["a-faire", "demandee", "confirmee", "complet"] as const;

function Eve({ outing, area }: { outing: SavedOuting; area: HutArea | null }) {
  const { update } = useParcours();
  const { night } = outing.prep!;
  const set = (patch: Partial<Night>) => update((now) => withContent(now, "organisation", { prep: { night: { ...now.prep!.night, ...patch } } }));
  const asked = night.bookedFor ? longDate(night.bookedFor) : "";
  const [renamed, setRenamed] = useState(false);
  const settle = () => {
    if (settleHut(outing).prep!.night.booking !== night.booking) setRenamed(true);
    update(settleHut);
  };
  const dropped = renamed && night.booking === "a-faire";
  /** Dit le dépli ou le repli demandé ici, jamais à l'ouverture de la page. */
  const [said, setSaid] = useState("");
  const plan = (planned: boolean) => {
    set({ planned });
    setSaid(planned ? nightTexts.opened : nightTexts.closed);
  };
  // Un nom réécrit à la main ne désigne plus la fiche choisie.
  const write = (hut: string) => update((now) => {
    const next: Night = { ...now.prep!.night, hut };
    delete next.hutId;
    return withContent(now, "organisation", { prep: { night: next } });
  });
  return (
    <li>
      <h2>{t.eve}</h2>
      <p className="prep-question" aria-hidden="true">{t.question}</p>
      <Segmented<"oui" | "non" | "">
        legend={t.question} value={night.planned === null ? "" : night.planned ? "oui" : "non"}
        options={[{ value: "oui", label: t.yes }, { value: "non", label: t.no }]} onChange={(value) => plan(value === "oui")}
      />
      <p role="status" className="sr-only">{said}</p>
      {night.planned && (
        <div className="prep-night">
          <div className="field"><label>{t.hut}<input type="text" maxLength={HUT_MAX} value={night.hut} onChange={(event) => write(event.target.value)} onBlur={settle} /></label></div>
          {providers.catalogue.enabled && <NightHut hut={night.hut} hutId={night.hutId} onPick={(name, id) => update((now) => chooseHut(now, name.slice(0, HUT_MAX), id))} />}
          <HutSearch key={outing.main?.text.length ?? 0} area={area} onPick={(name) => update((now) => chooseHut(now, name))} />
          <p className="prep-question" aria-hidden="true">{t.booking}</p>
          <Segmented<Night["booking"]> legend={t.booking} value={night.booking} options={BOOKINGS.map((value) => ({ value, label: t.bookings[value] }))} onChange={(booking) => set({ booking })} />
          <p role="status" className={dropped ? "hint" : "sr-only"}>{dropped ? t.renamed : ""}</p>
          {night.booking === "complet" ? (
            <div className="prep-full">
              <p className="notice notice-warn">{t.full(asked)}</p>
              <Link className="button" data-tone="moyen" href={`${prepHref("lieu", outing.id)}#changer`}>{fr.prepare.changePlace}</Link>
            </div>
          ) : night.booking !== "a-faire" && asked && <p className="hint">{t.bookedFor(asked)}</p>}
        </div>
      )}
    </li>
  );
}

/** Une ligne de texte et son bouton. */
function AddLine({ label, button, max, onAdd }: { label: string; button: string; max: number; onAdd: (value: string) => void }) {
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onAdd(value);
    setValue("");
  };
  return (
    <form className="prep-add" onSubmit={submit}>
      <div className="field"><label>{label}<input type="text" autoComplete="off" maxLength={max} value={value} onChange={(event) => setValue(event.target.value)} /></label></div>
      <button type="submit" className="button" data-tone="valide">{button}</button>
    </form>
  );
}

function Line({ outing, area, access }: { outing: SavedOuting; area: HutArea | null; access: Access }) {
  const { update } = useParcours();
  const { participants } = outing.details;
  const people = (next: (details: SavedOuting["details"]) => SavedOuting["details"]) => update((now) => {
    const { participants: list, checks } = next(now.details);
    return withContent(now, "organisation", { details: { participants: list, checks } });
  });
  return (
    <ol className="prep-stations">
      <Eve outing={outing} area={area} />
      <li>
        <h2>{t.access}</h2>
        <div className="field">
          <label>{t.accessField}<textarea rows={2} maxLength={NOTE_MAX} value={outing.prep!.access} onChange={(event) => update((now) => withContent(now, "organisation", { prep: { access: event.target.value } }))} /></label>
        </div>
        <AccessFolds {...access} />
      </li>
      <li>
        <h2>{t.departure}</h2>
        <div className="field prep-short">
          <label>{t.start}<input type="time" value={departure(outing)} onChange={(event) => update((now) => withDeparture(now, event.target.value))} /></label>
        </div>
        {(parseDays(outing.details.days) ?? 1) > 1 && <p className="hint">{frNuits.firstDay}</p>}
      </li>
      <li>
        <h2>{t.group}</h2>
        {participants.length > 0 && (
          <ul className="prep-people">
            {participants.map((name) => (
              <li key={name}>{name}<button type="button" className="button button-quiet button-rond" data-tone="danger" aria-label={t.removePerson(name)} onClick={() => people((details) => removePerson(details, name))}>×</button></li>
            ))}
          </ul>
        )}
        <AddLine label={t.person} button={t.addPerson} max={PARTICIPANT_NAME_MAX} onAdd={(name) => people((details) => ({ ...details, participants: addParticipant(details.participants, name) }))} />
        <LazyGroupBlock outing={outing} />
      </li>
    </ol>
  );
}

function Kit({ outing }: { outing: SavedOuting }) {
  const items = outing.checklist;
  // Le contenu reste monté une fois ouvert : replier ne perd pas une saisie en cours.
  const [opened, setOpened] = useState(false);
  // Demandé dès l'étape, pour que le bloc s'ouvre encore si le réseau tombe ensuite.
  useEffect(() => void loadKit().catch(() => {}), []);
  return (
    <details className="prep-kit" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary><span>{t.kit}</span> <span className="hint">{t.kitCount(countDone(items), items.length)}</span></summary>
      {opened && <KitBody outing={outing} />}
    </details>
  );
}

function HutNotes({ outing, area }: { outing: SavedOuting; area: HutArea | null }) {
  const [opened, setOpened] = useState(false);
  /** Ce qui arrive pendant que le bloc est refermé : dedans, ce ne serait pas lu. */
  const [said, setSaid] = useState("");
  useEffect(() => void loadHuts().catch(() => {}), []);
  return (
    <>
      <details
        className="prep-hutsnotes"
        onToggle={(event) => {
          if (!event.currentTarget.open) return;
          setOpened(true);
          setSaid("");
        }}
      >
        <summary><span>{fr.refuges.keptTitle}</span> <span className="hint">{t.hutsCount(outing.huts.length)}</span></summary>
        {opened && <HutsBody outing={outing} area={area} announce={setSaid} />}
      </details>
      <p role="status" className="sr-only">{said}</p>
    </>
  );
}

function Variant({ outing, main, mainFailed, onPosed }: { outing: SavedOuting; main: ParsedGpx | null; mainFailed: boolean; onPosed: (both: Bounds) => void }) {
  const [opened, setOpened] = useState(false);
  useEffect(() => void loadVariant().catch(() => {}), []);
  const { track } = useTrackRead(outing.variant?.text ?? null);
  return (
    <details className="prep-kit prep-variant" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary><span>{variantTexts.title}</span> <span className="hint">{outing.variant ? track?.name || outing.variant.fileName : variantTexts.none}</span></summary>
      {opened && <VariantBody outing={outing} main={main} mainFailed={mainFailed} onPosed={onPosed} />}
    </details>
  );
}

function Body() {
  useStepVisit("organisation");
  const { outing, update } = useParcours();
  const place = outing?.prep?.place;
  const { track, failed } = useTrackRead(outing?.main?.text ?? null);
  /** `from` et `text` : le lieu, le point et la trace pour lesquels le repère ou les pistes ont été posés ; ils ne les suivent pas. */
  const [marked, setMarked] = useState<(MapMark & { ski?: boolean; from: string; text: string | null }) | null>(null);
  const [drawn, setDrawn] = useState<{ pistes: LngLat[][]; frame: [LngLat, LngLat] | null; from: string; text: string | null } | null>(null);
  /** Après une variante posée : la carte montre une fois les deux traces. */
  const [posedFrame, setPosedFrame] = useState<Bounds | null>(null);
  if (!outing || !place) return <NeedPlace />;
  // Une trace illisible ne bloque pas la recherche : elle repart du lieu, et le bloc le dit.
  const attached = !!outing.main && !failed;
  const segments = track?.segments ?? null;
  const from = searchFrom(place, !!outing.main, segments, failed);
  const searched = `${placeKey(place)}|${from.kind === "waiting" ? "" : `${from.point.lat},${from.point.lng}`}`;
  const text = outing.main?.text ?? null;
  const stale = (kept: { from: string; text: string | null }) => from.kind !== "waiting" && (kept.from !== searched || kept.text !== text);
  if (marked && stale(marked)) setMarked(null);
  if (drawn && stale(drawn)) setDrawn(null);
  const mark = marked?.from === searched && marked.text === text ? marked : null;
  const layer = drawn?.from === searched && drawn.text === text ? drawn : null;
  /** La carte finit sur le dernier geste : un repère demandé annule le cadrage des pistes. */
  const show = (next: MapMark & { ski?: boolean }) => {
    setMarked({ ...next, from: searched, text });
    setDrawn((kept) => kept && { ...kept, frame: null });
  };
  const access: Access = {
    from, place, text, track, unreadable: failed, placeHref: `${prepHref("lieu", outing.id)}#changer`, outingDate: outing.details.date,
    onMark: show, searchKey: `${searched}|${text ?? ""}`,
    ski: {
      onShow: (area) => show({ ...area.center, name: area.name ?? frSkiStep.unnamed, zoom: 13, ski: true }),
      onShowPistes: () => {
        setPosedFrame(null);
        setDrawn((kept) => kept && { ...kept, frame: pistesBounds(kept.pistes) });
      },
      onAnswer: (pistes) => {
        // Next relance ce rapport au retour sur l'étape : la même réponse garde son cadrage.
        setDrawn((kept) => (kept?.pistes === pistes ? kept : pistes && { pistes, frame: null, from: searched, text }));
        if (!pistes) setMarked((kept) => (kept?.ski ? null : kept));
      },
    },
  };
  return (
    <>
      <Reasons step="organisation" />
      {stepContent(outing, "organisation") === null && !outing.checklist.length && !outing.pack.length && !outing.huts.length && <p className="prep-nothing">{t.empty}</p>}
      <div className="prep-route">
        <Line key={`${outing.id}-${placeKey(place)}`} outing={outing} area={searchArea(place, attached, segments)} access={access} />
        <MiniMap step="organisation" mark={mark} onUnmark={() => setMarked(null)} pistes={layer?.pistes ?? NO_PISTES} frame={posedFrame ?? layer?.frame} />
      </div>
      {providers.catalogue.enabled && (
        <CorridorHuts
          key={`${outing.id}-${placeKey(place)}`} place={place} attached={attached} unreadable={failed} segments={segments}
          attachHref={`${prepHref("lieu", outing.id)}#changer`} today={localDay(new Date())} hut={outing.prep!.night.hut}
          onPick={outing.prep!.night.planned ? (name, id) => update((now) => chooseHut(now, name.slice(0, HUT_MAX), id)) : null}
        />
      )}
      {outing.main && <Variant key={`variante-${outing.id}`} outing={outing} main={track} mainFailed={failed} onPosed={setPosedFrame} />}
      <HutNotes key={`huts-${outing.id}`} outing={outing} area={searchArea(place, attached, segments)} />
      <Kit key={outing.id} outing={outing} />
    </>
  );
}

export default function OrganisationStep() {
  return <Gate><Body /></Gate>;
}
