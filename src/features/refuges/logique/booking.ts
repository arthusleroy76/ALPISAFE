/**
 * Où réserver un refuge : des liens seulement, aucune place n'est lue.
 * Adresses et dates de lecture dans `docs/sources-et-licences.md`.
 */
import { factOf } from "./catalogue/sheet";
import type { Structure } from "./catalogue/structure";
import { httpsLink } from "./opening";

export type BookingTool = "refuge" | "site" | "home" | "bettencheck" | "refusonline" | "entrepyr";
export type Booking = { tool: BookingTool; url: string };

const TOOLS = {
  bettencheck: "https://caa.alpenverein.at/service/bettencheck.html",
  refusonline: "https://refusonline.com/",
  entrepyr: "https://entrepyr.eu/",
} as const;

/** Un sous-domaine par refuge ; les sites de clubs (`chalon-sur-saone.ffcam.fr`) n'ont pas ce préfixe. */
const FFCAM_HUT_SITE = /^(refuge|chalet)[a-z0-9-]*\.ffcam\.fr$/;
/**
 * Sites dont la page `/reservation.html` a répondu (code 200) le 28/12/2026. Pour les autres, aucune page
 * n'est devinée : le serveur coupe désormais les lectures automatiques.
 */
const FFCAM_BOOKING_PAGE_SEEN = new Set([
  "chaletdescontamines.ffcam.fr",
  "chaletlestuffes.ffcam.fr",
  "refugedelarribet.ffcam.fr",
  "refugedenice.ffcam.fr",
  "refugedescortalets.ffcam.fr",
  "refugedesecrins.ffcam.fr",
  "refugeducouvercle.ffcam.fr",
]);
/** Système commun des clubs alpins : DAV, ÖAV, CAS et AVS. */
const BETTENCHECK_COUNTRIES = ["AT", "DE", "CH"];
const SOUTH_TYROL_OPERATOR = "Alpenverein Südtirol (AVS)";
/** Rectangle autour de la chaîne, de la Côte basque au cap de Creus. */
const inPyrenees = ({ countries, lat, lng }: Structure) =>
  countries.some((code) => code === "FR" || code === "ES" || code === "AD") && lat >= 42.2 && lat <= 43.4 && lng >= -1.9 && lng <= 3.2;

function commonTool(structure: Structure, operator: string | undefined): keyof typeof TOOLS | null {
  if (operator === SOUTH_TYROL_OPERATOR || structure.countries.some((code) => BETTENCHECK_COUNTRIES.includes(code))) return "bettencheck";
  if (!inPyrenees(structure)) return null;
  return structure.countries.includes("ES") && structure.region === "Catalogne" ? "refusonline" : "entrepyr";
}

/** `null` : aucun lien connu, ce qui ne dit pas que le refuge ne se réserve pas. */
export function bookingLink(structure: Structure, today: string): Booking | null {
  if (structure.missingSince) return null;
  const latest = (field: "siteReservation" | "site" | "exploitant" | "reservationPossible") => factOf(structure, field, today).claims[0]?.value;
  const own = httpsLink(latest("siteReservation"));
  if (own) return { tool: "refuge", url: own };
  if (structure.category !== "refuge" || latest("reservationPossible") === "non") return null;
  const site = httpsLink(latest("site"));
  if (site && FFCAM_HUT_SITE.test(new URL(site).hostname)) {
    return FFCAM_BOOKING_PAGE_SEEN.has(new URL(site).hostname)
      ? { tool: "site", url: new URL("/reservation.html", site).href }
      : { tool: "home", url: site };
  }
  const tool = commonTool(structure, latest("exploitant"));
  return tool ? { tool, url: TOOLS[tool] } : null;
}
