import { Fragment, type ReactNode, type Ref } from "react";
import { distinctValues, type Claim } from "@/features/refuges/logique/catalogue/claims";
import { sheet, type Fact, type SheetRow } from "@/features/refuges/logique/catalogue/sheet";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { httpsLink } from "@/features/refuges/logique/opening";
import { catalogueTexts as t, refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { OfficialSources } from "./OfficialSources";
import { ShapeIcon } from "./ShapeIcon";

const LINKS = new Set(["site", "siteReservation"]);

const link = (url: string, text: string) => <a href={url} target="_blank" rel="noopener noreferrer">{text}</a>;

/** Une adresse de la source n'est cliquable qu'en https ; sinon elle reste du texte. */
function claimValue(claim: Claim): ReactNode {
  if (!LINKS.has(claim.field)) return t.valueOf(claim);
  const url = httpsLink(claim.value);
  return url ? link(url, new URL(url).hostname) : claim.value;
}

const dated = (claim: Claim) => <>{claimValue(claim)}, {t.when(claim)}</>;

/** Dernières valeurs qui ne sont plus à jour : toutes quand elles diffèrent, la plus récente d'abord. */
function lastKnown(claims: Claim[]): ReactNode {
  if (claims.length === 1) return <>{t.lastKnownLabel} {dated(claims[0])}.</>;
  return <>{t.lastKnownSeveral} {claims.map((claim, n) => <Fragment key={n}>{n > 0 && " ; "}{dated(claim)}</Fragment>)}.</>;
}

const sourced = (claim: Claim) => <>{claimValue(claim)}<small>{t.when(claim)}</small></>;

function factValue(fact: Fact): ReactNode {
  if (fact.status === "actuel") return sourced(fact.claims[0]);
  if (fact.status === "contradictoire") {
    if (!LINKS.has(fact.field)) return `${t.contradiction} : ${fact.claims.map((claim) => `${t.valueOf(claim)} (${t.when(claim)})`).join(" ; ")}`;
    return <>{t.severalSites}{distinctValues(fact.claims).map((claim) => <div key={claim.value}>{sourced(claim)}</div>)}</>;
  }
  if (fact.status === "inconnu") return t.unknown;
  return <>{t.unknown}<small>{lastKnown(distinctValues(fact.claims))}</small></>;
}

function Facts({ facts, all = false }: { facts: Fact[]; all?: boolean }) {
  const shown = all ? facts : facts.filter((fact) => fact.status !== "inconnu");
  if (!shown.length) return null;
  return (
    <dl className="sheet-facts">
      {shown.map((fact) => (
        <div key={fact.field}>
          <dt>{t.facts[fact.field as keyof typeof t.facts]}</dt>
          <dd>
            {factValue(fact)}
            {fact.field === "espaceHiverExistant" && fact.value === "oui" && <small>{t.winterExists}</small>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function State({ row }: { row: Extract<SheetRow, { state: unknown }> }) {
  const { state, facts } = row;
  return (
    <div className="sheet-state">
      <h4>{refugeLabels.states[row.row]}</h4>
      <p>
        <strong>{t.state(row.row, state)}</strong>
        <span className="hint">{refugeLabels.reliability[state.reliability]}</span>
      </p>
      {state.claim && <p className="hint">{t.when(state.claim)}</p>}
      {row.lastKnown.length > 0 && <p className="hint">{lastKnown(row.lastKnown)}</p>}
      <Facts facts={facts} />
    </div>
  );
}

export function StructureSheet({ structure, today, heading }: { structure: Structure; today: string; heading: Ref<HTMLHeadingElement> }) {
  const rows = sheet(structure, today);
  const get = <Id extends SheetRow["row"]>(id: Id) => rows.find((row) => row.row === id) as Extract<SheetRow, { row: Id }>;
  const [identity, place, services, confirmation, sources] =
    [get("identite"), get("lieu"), get("services"), get("confirmation"), get("sources")];
  const states = rows.filter((row): row is Extract<SheetRow, { state: unknown }> => "state" in row);

  return (
    <>
      <h2 ref={heading} tabIndex={-1}>{identity.name ?? refugeLabels.unnamed(identity.category)}</h2>
      <p className="sheet-type"><ShapeIcon category={identity.category} />{refugeLabels.categories[identity.category]}</p>
      {identity.otherNames.length > 0 && <p className="hint">{t.otherNames([...new Set(identity.otherNames.map((other) => other.name))])}</p>}
      {sources.missingSince && <p className="notice notice-warn">{t.missingSince(sources.missingSince)}</p>}
      <p>{[refugeLabels.altitude(place.altitude), place.massif, place.region, place.countries.map(t.countryName).join(" et ")].filter(Boolean).join(" · ")}</p>
      <p className="hint">{t.coordinates(place.lat, place.lng)}</p>

      <section className="sheet-block">
        <h3>{t.statesTitle}</h3>
        <div className="sheet-states">{states.map((row) => <State key={row.row} row={row} />)}</div>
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
    </>
  );
}
