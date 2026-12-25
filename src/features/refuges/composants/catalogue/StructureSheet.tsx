import type { ReactNode, Ref } from "react";
import { sheet, type Fact, type SheetRow } from "@/features/refuges/logique/catalogue/sheet";
import type { Structure } from "@/features/refuges/logique/catalogue/structure";
import { catalogueTexts as t, refugeLabels } from "@/shared/i18n/fr-refuges-catalogue";
import { ShapeIcon } from "./ShapeIcon";

const LINKS = new Set(["site", "siteReservation"]);

const link = (url: string, text: string) => <a href={url} target="_blank" rel="noopener noreferrer">{text}</a>;

function factValue(fact: Fact): ReactNode {
  if (fact.status === "actuel") {
    const [claim] = fact.claims;
    return LINKS.has(fact.field) ? link(claim.value, new URL(claim.value).hostname) : t.valueOf(claim);
  }
  if (fact.status === "contradictoire") {
    return `${t.contradiction} : ${fact.claims.map((claim) => `${t.valueOf(claim)} (${t.when(claim)})`).join(" ; ")}`;
  }
  if (fact.status === "inconnu") return t.unknown;
  return <>{t.unknown}<small>{t.lastKnown(fact.claims[0])}</small></>;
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
      {state.lastKnown && <p className="hint">{t.lastKnown(state.lastKnown)}</p>}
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
        <Facts facts={services.facts} all />
      </section>
      <section className="sheet-block">
        <h3>{t.confirmation}</h3>
        <p>{confirmation.day ? t.confirmedOn(confirmation.day) : t.neverConfirmed}</p>
      </section>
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
