"use client";

/** La nuit en refuge, dans Préparer : choisir une fiche du catalogue et lire ce qu'on en sait, source et date comprises. */
import { useState, type ReactNode } from "react";
import { FAVORITES_KEY, parseFavorites } from "@/features/refuges/logique/favoris";
import type { Claim } from "@/features/refuges/logique/catalogue/claims";
import type { Point } from "@/features/refuges/logique/catalogue/points";
import { factOf, sheet, type SheetRow } from "@/features/refuges/logique/catalogue/sheet";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { bookingLink } from "@/features/refuges/logique/booking";
import { httpsLink } from "@/features/refuges/logique/opening";
import { parisDay } from "@/features/refuges/logique/paris-day";
import { StructureSearch } from "@/features/refuges/composants/StructureSearch";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { organisationTexts } from "@/shared/i18n/fr-organisation";
import { nightTexts } from "@/shared/i18n/fr-nuit-refuge";
import { catalogueTexts, refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { useStoredValue } from "@/shared/stockage/browser-store";
import { BookingLink, bookingLimits } from "./BookingLink";
import { factValue, lastKnown } from "./claimLines";
import { usePoints, useStructure, type Loaded } from "./useCatalogue";

const t = nightTexts;

type OnPick = (name: string, id: string) => void;

const nameOf = (point: Pick<Point, "name" | "category">) => point.name ?? refugeLabels.unnamed(point.category);
const whereOf = (point: Point) =>
  [refugeLabels.categories[point.category], refugeLabels.altitude(point.altitude), point.massif ?? catalogueTexts.countries(point.countries)].join(" · ");

function Search({ onPick }: { onPick: OnPick }) {
  const { data, retry } = usePoints();
  const points = data.status === "ok" ? data.points : [];
  const find = (id: string) => points.find((point) => point.id === id)!;
  if (data.status === "failed") return <Unread retry={retry} />;
  return (
    <>
      {data.status === "loading" && <p role="status" className="hint">{t.loading}</p>}
      <StructureSearch
        catalogue={{ ready: data.status === "ok", points, name: (id) => nameOf(find(id)), where: (id) => whereOf(find(id)), full: (id) => `${nameOf(find(id))}, ${whereOf(find(id))}` }}
        label={t.search} action={(name) => organisationTexts.choose(name)} onPick={(id) => onPick(nameOf(find(id)), id)}
        texts={{ none: t.none, found: t.found, more: t.more, picked: organisationTexts.around.picked }} fieldClass="field night-search"
      />
    </>
  );
}

function Unread({ retry }: { retry: () => void }) {
  return (
    <>
      <p role="alert" className="notice notice-warn">{organisationTexts.around.failed}</p>
      <button type="button" className="button button-petit" data-tone="moyen" onClick={retry}>{organisationTexts.around.retry}</button>
    </>
  );
}

const sourced = (claim: Claim | null | undefined) => claim && <small>{catalogueTexts.when(claim)}</small>;

function Item({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function NightInfo({ structure, today }: { structure: Structure; today: string }) {
  const rows = sheet(structure, today);
  const stateRow = (id: "ouverture" | "acces" | "reservation") => rows.find((entry) => entry.row === id) as Extract<SheetRow, { state: unknown }>;
  const state = (id: "ouverture" | "acces" | "reservation") => {
    const row = stateRow(id);
    return (
      <Item label={refugeLabels.states[id]}>
        {catalogueTexts.state(id, row.state)}
        {row.state.reliability !== "inconnu" && <small>{refugeLabels.reliability[row.state.reliability]}</small>}
        {sourced(row.state.claim)}
        {row.lastKnown.length > 0 && <small>{lastKnown(catalogueTexts, row.lastKnown)}</small>}
      </Item>
    );
  };
  const site = factOf(structure, "site", today).claims[0];
  const url = site && httpsLink(site.value);
  const booking = bookingLink(structure, today);
  const position = structure.references[0];
  return (
    <>
      <p className="night-name">
        <strong>{nameOf(structure)}</strong>
        <span className="hint">{[refugeLabels.categories[structure.category], refugeLabels.altitude(structure.altitude)].join(" · ")}</span>
      </p>
      {structure.missingSince && <p className="notice notice-warn">{catalogueTexts.missingSince(structure.missingSince)}</p>}
      <dl className="night-facts">
        {state("ouverture")}
        {stateRow("ouverture").facts.filter((fact) => fact.status !== "inconnu").map((fact) => {
          const limit = fact.value !== null && catalogueTexts.limit(fact.field, fact.value);
          return (
            <Item key={fact.field} label={catalogueTexts.facts[fact.field as keyof typeof catalogueTexts.facts]}>
              {factValue(catalogueTexts, fact)}
              {limit && <small>{limit}</small>}
            </Item>
          );
        })}
        {state("acces")}
        <Item label={t.position}>
          {catalogueTexts.coordinates(structure.lat, structure.lng)}
          {position && <small>{catalogueTexts.sourceName(position.source)}, {catalogueTexts.reference(position.sourceDate, position.collectedOn)}</small>}
        </Item>
        <Item label={t.contact}>
          {url ? <a href={url} target="_blank" rel="noopener noreferrer">{new URL(url).hostname}</a> : site?.value ?? catalogueTexts.unknown}
          {sourced(site)}
        </Item>
        {state("reservation")}
      </dl>
      <div className="prep-links">
        {booking && <BookingLink booking={booking} words={refugeLabels.booking} limits={false} label={nameOf(structure)} />}
        <a href={refugeLabels.sheetHref(structure.id)} target="_blank" rel="noopener">{frRoutesRecherche.newTab(refugeLabels.sheet)}</a>
      </div>
      <p className="hint">{booking ? bookingLimits(refugeLabels.booking, [booking.tool]) : refugeLabels.booking.access}</p>
    </>
  );
}

const moved = (data: Loaded, id: string) => (data.status === "ok" ? data.moved[id] ?? id : id);

function Chosen({ id }: { id: string }) {
  const { data, retry } = usePoints();
  const shown = moved(data, id);
  const point = data.status === "ok" ? data.points.find((known) => known.id === shown) : undefined;
  const { sheet: read, retry: again } = useStructure(shown, point, data);
  const failed = data.status === "failed" || read.status === "failed";
  return (
    <section className="night-info" aria-label={t.info}>
      {failed ? <Unread retry={data.status === "failed" ? retry : again} />
        : read.status === "ok" ? <NightInfo structure={read.structure} today={parisDay()} />
        : <p role="status" className="hint">{read.status === "missing" ? catalogueTexts.unknownSheet : t.loading}</p>}
    </section>
  );
}

export default function NightHut({ hut, hutId, onPick }: { hut: string; hutId?: string; onPick: OnPick }) {
  const [favorites] = useStoredValue(FAVORITES_KEY, parseFavorites);
  // Sans refuge choisi, la recherche est ouverte ; ensuite, le catalogue n'est lu qu'à la demande.
  const [open, setOpen] = useState(!hutId);
  const [searching, setSearching] = useState(open);
  return (
    <>
      {favorites.length > 0 && (
        <div className="night-favorites" role="group" aria-label={t.favorites}>
          <span className="hint" aria-hidden="true">{t.favorites}</span>
          {favorites.map((favorite) => (
            <button key={favorite.id} type="button" className="button button-petit" aria-pressed={favorite.id === hutId} onClick={() => onPick(nameOf(favorite), favorite.id)}>{nameOf(favorite)}</button>
          ))}
        </div>
      )}
      <details
        className="night-catalogue" open={open}
        onToggle={(event) => {
          setOpen(event.currentTarget.open);
          if (event.currentTarget.open) setSearching(true);
        }}
      >
        <summary>{t.catalogue}</summary>
        {searching && <Search onPick={onPick} />}
      </details>
      {hutId ? <Chosen key={hutId} id={hutId} /> : hut.trim() && <p className="hint">{t.pickToRead}</p>}
    </>
  );
}
