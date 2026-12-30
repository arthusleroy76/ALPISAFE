import { Fragment, type ReactNode, type Ref } from "react";
import { bookingLink } from "@/features/refuges/logique/booking";
import { distinctValues, EXTRA_FIELDS, type Claim } from "@/features/refuges/logique/catalogue/claims";
import { sheet, type Fact, type SheetRow } from "@/features/refuges/logique/catalogue/sheet";
import type { Change, Structure } from "@/features/refuges/logique/catalogue/structure";
import { httpsLink } from "@/features/refuges/logique/opening";
import { BookingLink } from "./BookingLink";
import { OfficialSources } from "./OfficialSources";
import { ShapeIcon } from "./ShapeIcon";
import { useTexts } from "./texts";

const LINKS = new Set(["site", "siteReservation"]);

const link = (url: string, text: string) => <a href={url} target="_blank" rel="noopener noreferrer">{text}</a>;

type Texts = ReturnType<typeof useTexts>["catalogueTexts"];

/** Une adresse de la source n'est cliquable qu'en https ; sinon elle reste du texte. */
function claimValue(t: Texts, claim: Claim): ReactNode {
  if (!LINKS.has(claim.field)) return t.valueOf(claim);
  const url = httpsLink(claim.value);
  return url ? link(url, new URL(url).hostname) : claim.value;
}

const dated = (t: Texts, claim: Claim) => <>{claimValue(t, claim)}, {t.when(claim)}</>;

/** Dernières valeurs qui ne sont plus à jour : toutes quand elles diffèrent, la plus récente d'abord. */
function lastKnown(t: Texts, claims: Claim[]): ReactNode {
  if (claims.length === 1) return <>{t.lastKnownLabel} {dated(t, claims[0])}.</>;
  return <>{t.lastKnownSeveral} {claims.map((claim, n) => <Fragment key={n}>{n > 0 && t.separator}{dated(t, claim)}</Fragment>)}.</>;
}

/** Les règles d'un horaire, une par ligne. */
const openingRules = (t: Texts, raw: string) => t.openingLines(raw).map((line, n) => <div key={n}>{line}</div>);

const sourced = (t: Texts, claim: Claim) => <>{claim.field === "periodeHabituelle" ? openingRules(t, claim.value) : claimValue(t, claim)}<small>{t.when(claim)}</small></>;

function factValue(t: Texts, fact: Fact): ReactNode {
  if (fact.status === "actuel") return sourced(t, fact.claims[0]);
  if (fact.status === "contradictoire") {
    if (!LINKS.has(fact.field)) return t.contradiction(fact.claims.map((claim) => `${t.valueOf(claim)} (${t.when(claim)})`).join(t.separator));
    return <>{t.severalSites}{distinctValues(fact.claims).map((claim) => <div key={claim.value}>{sourced(t, claim)}</div>)}</>;
  }
  return <>{t.unknown}<small>{lastKnown(t, distinctValues(fact.claims))}</small></>;
}

const QUIET: readonly string[] = EXTRA_FIELDS;

function Facts({ facts, all = false }: { facts: Fact[]; all?: boolean }) {
  const { catalogueTexts: t } = useTexts();
  const shown = facts.filter((fact) => fact.status !== "inconnu");
  const unknown = all ? facts.filter((fact) => fact.status === "inconnu" && !QUIET.includes(fact.field)) : [];
  if (!shown.length && !unknown.length) return null;
  const noWinterRoom = facts.some((fact) => fact.field === "espaceHiverExistant" && fact.claims.some((claim) => claim.value === "non"));
  return (
    <dl className="sheet-facts">
      {shown.map((fact) => {
        const limit = fact.value !== null && t.limit(fact.field, fact.value);
        return (
          <div key={fact.field}>
            <dt>{t.facts[fact.field as keyof typeof t.facts]}</dt>
            <dd>
              {factValue(t, fact)}
              {limit && <small>{limit}</small>}
              {noWinterRoom && fact.field === "capaciteHiver" && <small>{t.winterRoomDenied}</small>}
            </dd>
          </div>
        );
      })}
      {unknown.length > 0 && (
        <div className="sheet-unknown">
          <dt>{t.unknown}</dt>
          <dd>{t.unknownFacts(unknown.map((fact) => fact.field))}</dd>
        </div>
      )}
    </dl>
  );
}

function State({ row, children }: { row: Extract<SheetRow, { state: unknown }>; children?: ReactNode }) {
  const { catalogueTexts: t, refugeLabels } = useTexts();
  const { state, facts } = row;
  return (
    <div className="sheet-state">
      <h4>{refugeLabels.states[row.row]}</h4>
      <p>
        <strong>{t.state(row.row, state)}</strong>
        {state.reliability !== "inconnu" && <span className="hint">{refugeLabels.reliability[state.reliability]}</span>}
      </p>
      {state.claim && <p className="hint">{t.when(state.claim)}</p>}
      {row.lastKnown.length > 0 && <p className="hint">{lastKnown(t, row.lastKnown)}</p>}
      <Facts facts={facts} />
      {children}
    </div>
  );
}

/** Les valeurs remplacées par la source, avec les mots de la fiche. */
function Changes({ changes }: { changes: Change[] }) {
  const { catalogueTexts: t } = useTexts();
  return (
    <section className="sheet-block">
      <h3>{t.changesTitle}</h3>
      <p className="hint">{t.changesLimit}</p>
      <dl className="sheet-facts">
        {changes.map((change) => {
          // Deux valeurs : la source se contredit, aucune limite n'est à choisir.
          const limit = change.to.length === 1 && t.limit(change.field, change.to[0]);
          const [from, to] = t.changeValues(change);
          return (
            <div key={`${change.field}:${change.by}:${change.to.join()}`}>
              <dt>{t.fieldName(change.field)}</dt>
              <dd>{from}<br />{to}{limit && <small>{limit}</small>}<small>{t.changeDates(change)}</small></dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

type Props = {
  structure: Structure;
  today: string;
  heading: Ref<HTMLHeadingElement>;
  /** Ce que le refuge a déclaré : à part, il ne change aucune valeur des autres blocs. */
  declared?: ReactNode;
  /** Le bouton des favoris, sous le nom. */
  favorite?: ReactNode;
  /** Les retours de visite : après les blocs de sources, à part d'eux. */
  visits?: ReactNode;
};

export function StructureSheet({ structure, today, heading, declared, favorite, visits }: Props) {
  const { catalogueTexts: t, refugeLabels } = useTexts();
  const rows = sheet(structure, today);
  const get = <Id extends SheetRow["row"]>(id: Id) => rows.find((row) => row.row === id) as Extract<SheetRow, { row: Id }>;
  const [identity, place, services, confirmation, sources] =
    [get("identite"), get("lieu"), get("services"), get("confirmation"), get("sources")];
  const history = rows.find((row) => row.row === "changements");
  const states = rows.filter((row): row is Extract<SheetRow, { state: unknown }> => "state" in row);
  const booking = bookingLink(structure, today);

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>{identity.name ?? refugeLabels.unnamed(identity.category)}</h2>
      <p className="sheet-type"><ShapeIcon category={identity.category} />{refugeLabels.categories[identity.category]}</p>
      {identity.otherNames.length > 0 && <p className="hint">{t.otherNames([...new Set(identity.otherNames.map((other) => other.name))])}</p>}
      {favorite}
      {sources.missingSince && <p className="notice notice-warn">{t.missingSince(sources.missingSince)}</p>}
      <p>{[refugeLabels.altitude(place.altitude), place.massif, place.region && t.region(place.region), t.countries(place.countries)].filter(Boolean).join(" · ")}</p>
      <p className="hint">{t.coordinates(place.lat, place.lng)}</p>

      {declared}
      <section className="sheet-block">
        <h3>{t.statesTitle}</h3>
        <div className="sheet-states">
          {states.map((row) => (
            <State key={row.row} row={row}>
              {row.row === "reservation" && booking && <BookingLink booking={booking} words={refugeLabels.booking} limits />}
            </State>
          ))}
        </div>
      </section>
      <section className="sheet-block">
        <h3>{t.services}</h3>
        <p className="hint">{t.fromSource}</p>
        <Facts facts={services.facts} all />
      </section>
      <section className="sheet-block">
        <h3>{t.confirmation}</h3>
        {confirmation.checks.length === 0 && <p>{t.neverConfirmed}</p>}
        {confirmation.checks.map(({ day, fields }) => <p key={day}>{t.confirmedOn(fields, day)}</p>)}
      </section>
      {history && <Changes changes={history.changes} />}
      <OfficialSources key={structure.id} structure={structure} />
      <section className="sheet-block">
        <h3>{t.sources}</h3>
        <ul>
          {sources.references.map((reference) => (
            <li key={`${reference.source}:${reference.ref}`}>
              {reference.url ? link(reference.url, t.sourceName(reference.source)) : t.sourceName(reference.source)}
              <span className="hint">{t.reference(reference.sourceDate, reference.collectedOn)}</span>
            </li>
          ))}
        </ul>
        <Facts facts={sources.facts} />
      </section>
      {visits}
    </>
  );
}
