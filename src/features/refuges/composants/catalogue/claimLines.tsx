/** Les valeurs datées d'une source, écrites pareil sur la fiche et dans « Nuit en refuge » de Préparer. */
import { Fragment, type ReactNode } from "react";
import { CONTACT_FIELDS, distinctValues, type Claim } from "@/features/refuges/logique/catalogue/claims";
import { formatPhone } from "@/features/refuges/logique/catalogue/contacts";
import type { Fact } from "@/features/refuges/logique/catalogue/sheet";
import { httpsLink } from "@/features/refuges/logique/opening";
import type { useTexts } from "./texts";

const LINKS = new Set(["site", "siteReservation"]);
const CONTACTS: readonly string[] = CONTACT_FIELDS;

export const link = (url: string, text: string) => <a href={url} target="_blank" rel="noopener noreferrer">{text}</a>;

type Texts = ReturnType<typeof useTexts>["catalogueTexts"];

/** Une adresse de la source n'est cliquable qu'en https ; sinon elle reste du texte. */
function claimValue(t: Texts, claim: Claim): ReactNode {
  if (claim.field === "telephone") return <a className="sheet-contact" href={`tel:${claim.value}`}>{formatPhone(claim.value)}</a>;
  if (claim.field === "courriel") return <a className="sheet-contact" href={`mailto:${claim.value}`}>{claim.value}</a>;
  if (!LINKS.has(claim.field)) return t.valueOf(claim);
  const url = httpsLink(claim.value);
  return url ? link(url, new URL(url).hostname) : claim.value;
}

const dated = (t: Texts, claim: Claim) => <>{claimValue(t, claim)}, {t.when(claim)}</>;

/** Dernières valeurs qui ne sont plus à jour : toutes quand elles diffèrent, la plus récente d'abord. */
export function lastKnown(t: Texts, claims: Claim[]): ReactNode {
  if (claims.length === 1) return <>{t.lastKnownLabel} {dated(t, claims[0])}.</>;
  return <>{t.lastKnownSeveral} {claims.map((claim, n) => <Fragment key={n}>{n > 0 && t.separator}{dated(t, claim)}</Fragment>)}.</>;
}

/** Les règles d'un horaire, une par ligne. */
const openingRules = (t: Texts, raw: string) => t.openingLines(raw).map((line, n) => <div key={n}>{line}</div>);

const sourced = (t: Texts, claim: Claim) => <>{claim.field === "periodeHabituelle" ? openingRules(t, claim.value) : claimValue(t, claim)}<small>{t.when(claim)}</small></>;

export function factValue(t: Texts, fact: Fact): ReactNode {
  if (fact.status === "actuel") return sourced(t, fact.claims[0]);
  if (fact.status === "contradictoire") {
    // Deux numéros ou deux adresses d'un refuge ne se contredisent pas.
    if (CONTACTS.includes(fact.field)) return distinctValues(fact.claims).map((claim) => (
      <div key={claim.value}>{fact.outdated?.includes(claim) ? <small>{lastKnown(t, [claim])}</small> : sourced(t, claim)}</div>
    ));
    if (!LINKS.has(fact.field)) return t.contradiction(fact.claims.map((claim) => `${t.valueOf(claim)} (${t.when(claim)})`).join(t.separator));
    return <>{t.severalSites}{distinctValues(fact.claims).map((claim) => <div key={claim.value}>{sourced(t, claim)}</div>)}</>;
  }
  const old = distinctValues(fact.claims);
  // Deux contacts périmés ne sont pas des saisies qui divergent : une mention chacun.
  return <>{t.unknown}<small>{CONTACTS.includes(fact.field) ? old.map((claim) => <div key={claim.value}>{lastKnown(t, [claim])}</div>) : lastKnown(t, old)}</small></>;
}
