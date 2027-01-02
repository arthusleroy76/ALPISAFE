/**
 * Où réserver un refuge : des liens seulement, aucune place n'est lue.
 * Adresses et dates de lecture dans `docs/sources-et-licences.md`.
 */
import { factOf } from "./catalogue/sheet";
import type { Structure } from "./catalogue/structure";
import { httpsLink } from "./opening";

export type BookingTool = "refuge" | "site" | "home" | "bettencheck" | "refusonline" | "entrepyr";
/** `unsure` : rien ne dit que ce refuge est dans l'outil, le libellé ne promet donc rien. */
export type Booking = { tool: BookingTool; url: string; unsure?: true };

const TOOLS = {
  bettencheck: "https://caa.alpenverein.at/service/bettencheck.html",
  refusonline: "https://refusonline.com/",
  entrepyr: "https://entrepyr.eu/",
} as const;

/** Un sous-domaine par refuge ; les sites de clubs (`chalon-sur-saone.ffcam.fr`) n'ont pas ce préfixe. */
const FFCAM_HUT_SITE = /^(refuge|chalet)[a-z0-9-]*\.ffcam\.fr$/;
/**
 * Sites en `.ffcam.fr` dont la page `/reservation.html` a répondu (code 200) le 28/12/2026 ou le 02/01/2027. Pour
 * les autres, aucune page n'est devinée.
 */
const FFCAM_BOOKING_PAGE_SEEN = new Set([
  "chaletdegourette", "chaletdescontamines", "chaletduclot", "chaletdugrosmorond", "chaletlagrangedeholle",
  "chaletlamaline", "chaletlavuagere", "chaletlestuffes", "chaletleychauda", "chaletmaljasset", "chaletplandelalai",
  "refugealbert1er", "refugealpedevillardarene", "refugebayssellance", "refugebrechederoland",
  "refugecampanadecloutou", "refugechabourneou", "refugecoldelavanoise", "refugecroixdubonhomme", "refugedargentiere",
  "refugedarremoulit", "refugedaverole", "refugedelaglere", "refugedelaigle", "refugedelarribet", "refugedeletendard",
  "refugedelolan", "refugedenice", "refugedeplate", "refugedepombie", "refugedepresset", "refugederabuons",
  "refugedesaiguillesdarves", "refugedesbans", "refugedesbesines", "refugedesconscrits", "refugedescortalets",
  "refugedesdrayeres", "refugedesecrins", "refugedesevettes", "refugedesgrandsmulets", "refugedesmerveilles",
  "refugedespingo", "refugedessouffles", "refugedevalmasque", "refugedevenasque", "refugedevens", "refugedeveran",
  "refugeducarro", "refugeduchambeyron", "refugeducouvercle", "refugeduglacierblanc", "refugedugrandbec",
  "refugedumaupas", "refugedumontthabor", "refugeduparmelan", "refugedupave", "refugedupelvoux", "refugedupigeonnier",
  "refugeduportillon", "refugedupromontoire", "refugeduviso", "refugeetangfourcat", "refugeetangpinet",
  "refugefonddaussois", "refugelacougourde", "refugeladentparrachee", "refugelalavey", "refugelapointepercee",
  "refugelenversdesaiguilles", "refugeleschaux", "refugeoulettesdegaube", "refugepecletpolset",
  "refugeplandesgouilles", "refugepredelachaumette", "refugevallonpierre",
].map((name) => `${name}.ffcam.fr`));
/** Système commun des clubs alpins : DAV, ÖAV, CAS et AVS. */
const BETTENCHECK_COUNTRIES = ["AT", "DE", "CH"];
const SOUTH_TYROL_OPERATOR = "Alpenverein Südtirol (AVS)";
const BETTENCHECK_CLUBS = ["Club alpin allemand (DAV)", "Club alpin autrichien (ÖAV)", "Club alpin suisse (CAS)", SOUTH_TYROL_OPERATOR];
/** États écrits par refuges.info qui excluent toute réservation. */
const CLOSED_STATE = /^(détruit|fermé|inutilisable)/i;

export const closedForBooking = (state: string | null) => state !== null && CLOSED_STATE.test(state);
/** Rectangle autour de la chaîne, de la Côte basque au cap de Creus. */
const inPyrenees = ({ countries, lat, lng }: Structure) =>
  countries.some((code) => code === "FR" || code === "ES" || code === "AD") && lat >= 42.2 && lat <= 43.4 && lng >= -1.9 && lng <= 3.2;

function commonTool(structure: Structure, operator: string | undefined): { tool: keyof typeof TOOLS; unsure?: true } | null {
  if (operator === SOUTH_TYROL_OPERATOR || structure.countries.some((code) => BETTENCHECK_COUNTRIES.includes(code))) {
    if (operator === undefined) return { tool: "bettencheck", unsure: true };
    return BETTENCHECK_CLUBS.includes(operator) ? { tool: "bettencheck" } : null;
  }
  if (!inPyrenees(structure)) return null;
  // Les listes de ces deux outils n'ont pas été lues.
  return { tool: structure.countries.includes("ES") && structure.region === "Catalogne" ? "refusonline" : "entrepyr", unsure: true };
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
  const shared = commonTool(structure, latest("exploitant"));
  return shared && { ...shared, url: TOOLS[shared.tool] };
}
