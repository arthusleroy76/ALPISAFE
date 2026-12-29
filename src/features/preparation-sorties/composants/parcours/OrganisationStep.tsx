"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRefuges } from "@/features/refuges/composants/useRefuges";
import { Segmented } from "@/ui/composants/Segmented";
import { LazyGroupBlock } from "@/features/preparation-sorties/composants/groupe/LazyGroupBlock";
import { addItem, countDone, ITEM_MAX, toggleItem } from "@/features/preparation-sorties/logique/sortie/checklist";
import { addParticipant, PARTICIPANT_NAME_MAX } from "@/features/preparation-sorties/logique/sortie/details";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { chooseHut, settleHut, withContent } from "@/features/preparation-sorties/logique/parcours/draft";
import { HUT_MAX, NOTE_MAX, placeKey, prepHref, stepContent, type Night } from "@/features/preparation-sorties/logique/parcours/prep";
import { momentText } from "@/features/preparation-sorties/logique/parcours/states";
import { searchArea } from "@/features/refuges/logique/catalogue/around";
import { searchFrom, type SearchFrom } from "@/features/parkings/logique/search-point";
import type { HutArea } from "@/features/refuges/logique/refuges";
import { longDate } from "@/features/meteo-avalanches/meteo/logique/briefing";
import { localDay } from "@/features/preparation-sorties/logique/parcours/weather-slots";
import { fr } from "@/shared/i18n/fr";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { providers } from "@/shared/providers";
import { Gate, NeedPlace } from "./Gate";
import { MiniMap } from "./MiniMap";
import { useParcours, useStepVisit } from "./PrepContext";
import { Reasons } from "./Reasons";
import type { MapMark } from "./usePrepMap";
import { useTrackRead } from "./useTrack";

/** À la demande : le catalogue ne pèse pas sur les autres étapes. */
const CorridorHuts = dynamic(() => import("@/features/refuges/composants/catalogue/CorridorHuts"));
/** Sans ce repli, un code introuvable (réseau coupé) ferait tomber toute l'étape. */
const MissingBlock = () => <p role="alert" className="notice notice-warn">{fr.prepare.organisation.parkingsMissing}</p>;
const NearbyTransport = dynamic(() => import("./NearbyTransport").catch(() => ({ default: MissingBlock })), {
  loading: () => <p role="status" className="hint">{fr.prepare.organisation.parkingsLoading}</p>,
});
const t = fr.prepare.organisation;
const SHOWN = 8;
const BOOKINGS = ["a-faire", "demandee", "confirmee", "complet"] as const;

/** `area` à `null` : la trace jointe n'est pas encore lue. */
function Huts({ area, onPick }: { area: HutArea | null; onPick: (name: string) => void }) {
  const { search, find } = useRefuges();
  if (!providers.refuges.enabled) return null;
  // Les distances se disent d'après la zone de la réponse, pas d'après celle de l'écran.
  const along = search.step === "found" && search.area.kind === "track";
  return (
    <div className="prep-huts">
      <button type="button" className="button" disabled={!area || search.step === "asking"} onClick={() => area && void find(area)}>{t.find}</button>
      <p role="status" className="hint">{search.step === "asking" ? t.finding : ""}</p>
      {search.step === "failed" && <p role="alert" className="notice notice-warn">{t.failed}</p>}
      {search.step === "found" && (
        <>
          {!search.answer.huts.length && <p className="hint">{t.none(along)}</p>}
          <ul className="prep-list">
            {search.answer.huts.slice(0, SHOWN).map((hut) => (
              <li key={hut.id}>
                <button type="button" aria-label={t.choose(hut.name)} aria-describedby={`refuge-${hut.id}`} onClick={() => onPick(hut.name.slice(0, HUT_MAX))}>
                  <strong>{hut.name}</strong>
                  <span id={`refuge-${hut.id}`}>{[hut.kind, hut.altitude !== null && formatElevation(hut.altitude), t.distance(hut.distanceM < 100 ? t.closer : formatDistance(hut.distanceM), along), hut.state && fr.refuges.state(hut.state)].filter(Boolean).join(" · ")}</span>
                  <em aria-hidden="true">{t.around.choose}</em>
                </button>
              </li>
            ))}
          </ul>
          <p className="hint">{[t.source(momentText(search.answer.askedAt)), (search.answer.truncated || search.answer.huts.length > SHOWN) && t.truncated].filter(Boolean).join(" ")}</p>
        </>
      )}
    </div>
  );
}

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
  return (
    <li>
      <h2>{t.eve}</h2>
      <p className="prep-question" aria-hidden="true">{t.question}</p>
      <Segmented<"oui" | "non" | "">
        legend={t.question} value={night.planned === null ? "" : night.planned ? "oui" : "non"}
        options={[{ value: "oui", label: t.yes }, { value: "non", label: t.no }]} onChange={(value) => set({ planned: value === "oui" })}
      />
      {night.planned && (
        <div className="prep-night">
          <div className="field"><label>{t.hut}<input type="text" maxLength={HUT_MAX} value={night.hut} onChange={(event) => set({ hut: event.target.value })} onBlur={settle} /></label></div>
          <Huts key={outing.main?.text.length ?? 0} area={area} onPick={(name) => update((now) => chooseHut(now, name))} />
          <p className="prep-question" aria-hidden="true">{t.booking}</p>
          <Segmented<Night["booking"]> legend={t.booking} value={night.booking} options={BOOKINGS.map((value) => ({ value, label: t.bookings[value] }))} onChange={(booking) => set({ booking })} />
          <p role="status" className={dropped ? "hint" : "sr-only"}>{dropped ? t.renamed : ""}</p>
          {night.booking === "complet" ? (
            <div className="prep-full">
              <p className="notice notice-warn">{t.full(asked)}</p>
              <Link className="button" href={`${prepHref("lieu", outing.id)}#changer`}>{fr.prepare.changePlace}</Link>
            </div>
          ) : night.booking !== "a-faire" && asked && <p className="hint">{t.bookedFor(asked)}</p>}
        </div>
      )}
    </li>
  );
}

type Nearby = { from: SearchFrom; placeHref: string; outingDate: string; onMark: (mark: MapMark) => void };

function NearbyFold({ from, ...rest }: Nearby) {
  // Le contenu reste monté une fois ouvert : replier ne perd pas les réponses.
  const [opened, setOpened] = useState(false);
  const point = from.kind === "waiting" ? "" : `${from.kind}-${from.point.lat},${from.point.lng}`;
  return (
    <details className="prep-nearby" onToggle={(event) => event.currentTarget.open && setOpened(true)}>
      <summary>{t.parkings}</summary>
      {opened && (from.kind === "waiting"
        ? <p role="status" className="hint">{t.parkingsReading}</p>
        : <NearbyTransport key={point} from={from} {...rest} />)}
    </details>
  );
}

/** Une ligne de texte et son bouton : pour un prénom comme pour une ligne du matériel. */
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
      <button type="submit" className="button">{button}</button>
    </form>
  );
}

function Line({ outing, area, nearby }: { outing: SavedOuting; area: HutArea | null; nearby: Nearby | null }) {
  const { update } = useParcours();
  const { participants } = outing.details;
  const people = (next: (list: string[]) => string[]) => update((now) => withContent(now, "organisation", { details: { participants: next(now.details.participants) } }));
  return (
    <ol className="prep-stations">
      <Eve outing={outing} area={area} />
      <li>
        <h2>{t.access}</h2>
        <div className="field">
          <label>{t.accessField}<textarea rows={2} maxLength={NOTE_MAX} value={outing.prep!.access} onChange={(event) => update((now) => withContent(now, "organisation", { prep: { access: event.target.value } }))} /></label>
        </div>
        {nearby && <NearbyFold {...nearby} />}
      </li>
      <li>
        <h2>{t.departure}</h2>
        <div className="field prep-short">
          <label>{t.start}<input type="time" value={outing.timing.start} onChange={(event) => update((now) => withContent(now, "organisation", { timing: { start: event.target.value } }))} /></label>
        </div>
      </li>
      <li>
        <h2>{t.group}</h2>
        {participants.length > 0 && (
          <ul className="prep-people">
            {participants.map((name) => (
              <li key={name}>{name}<button type="button" aria-label={t.removePerson(name)} onClick={() => people((list) => list.filter((item) => item !== name))}>×</button></li>
            ))}
          </ul>
        )}
        <AddLine label={t.person} button={t.addPerson} max={PARTICIPANT_NAME_MAX} onAdd={(name) => people((list) => addParticipant(list, name))} />
        <LazyGroupBlock outing={outing} />
      </li>
    </ol>
  );
}

function Kit({ outing }: { outing: SavedOuting }) {
  const { update } = useParcours();
  const items = outing.checklist;
  const set = (next: (list: SavedOuting["checklist"]) => SavedOuting["checklist"]) => update((now) => {
    const checklist = next(now.checklist);
    return checklist === now.checklist ? now : { ...now, checklist };
  });
  return (
    <details className="prep-kit">
      <summary><span>{t.kit}</span> <span className="hint">{t.kitCount(countDone(items), items.length)}</span></summary>
      {items.length > 0 && (
        <ul className="prep-checks">
          {items.map((item) => (
            <li key={item.label}>
              <label><input type="checkbox" checked={item.done} onChange={() => set((list) => toggleItem(list, item.label))} /><span>{item.label}</span></label>
              <button type="button" className="prep-link" aria-label={t.removeLine(item.label)} onClick={() => set((list) => list.filter((other) => other.label !== item.label))}>{fr.prepare.conditions.remove}</button>
            </li>
          ))}
        </ul>
      )}
      <AddLine label={t.line} button={t.addLine} max={ITEM_MAX} onAdd={(label) => set((list) => addItem(list, label))} />
    </details>
  );
}

function Body() {
  useStepVisit("organisation");
  const { outing, update } = useParcours();
  const place = outing?.prep?.place;
  const { track, failed } = useTrackRead(outing?.main?.text ?? null);
  /** `from` : le lieu et le point pour lesquels le repère a été posé ; il ne les suit pas. */
  const [marked, setMarked] = useState<(MapMark & { from: string }) | null>(null);
  if (!outing || !place) return <NeedPlace />;
  // Une trace illisible ne bloque pas la recherche : elle repart du lieu, et le bloc le dit.
  const attached = !!outing.main && !failed;
  const segments = track?.segments ?? null;
  const from = searchFrom(place, !!outing.main, segments, failed);
  const searched = `${placeKey(place)}|${from.kind === "waiting" ? "" : `${from.point.lat},${from.point.lng}`}`;
  if (marked && from.kind !== "waiting" && marked.from !== searched) setMarked(null);
  const mark = marked?.from === searched ? marked : null;
  const nearby: Nearby | null = providers.routes.osm.enabled
    ? { from, placeHref: `${prepHref("lieu", outing.id)}#changer`, outingDate: outing.details.date, onMark: (next) => setMarked({ ...next, from: searched }) }
    : null;
  return (
    <>
      <Reasons step="organisation" />
      {stepContent(outing, "organisation") === null && <p className="prep-nothing">{t.empty}</p>}
      <div className="prep-route">
        <Line key={`${outing.id}-${placeKey(place)}`} outing={outing} area={searchArea(place, attached, segments)} nearby={nearby} />
        <MiniMap step="organisation" mark={mark} onUnmark={() => setMarked(null)} />
      </div>
      {providers.catalogue.enabled && (
        <CorridorHuts
          key={`${outing.id}-${placeKey(place)}`} place={place} attached={attached} unreadable={failed} segments={segments}
          attachHref={`${prepHref("lieu", outing.id)}#changer`} today={localDay(new Date())} hut={outing.prep!.night.hut}
          onPick={outing.prep!.night.planned ? (name) => update((now) => chooseHut(now, name.slice(0, HUT_MAX))) : null}
        />
      )}
      <Kit outing={outing} />
    </>
  );
}

export default function OrganisationStep() {
  return <Gate><Body /></Gate>;
}
