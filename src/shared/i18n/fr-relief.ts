/** Textes de la comparaison d'un tracé avec le relief, chargés au premier clic. Phrases de montagne : avis du 28/12/2026. */
import { formatElevation } from "@/shared/trace/format";
import type { Spot } from "@/shared/trace/compare-relief";

const whole = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const km = (value: number) => new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value);
const signed = (value: number, text: string) => (value > 0 ? `+\u00a0${text}` : value < 0 ? `−\u00a0${text}` : text);

export const frRelief = {
  region: "Comparaison avec le relief",
  loading: "Lecture du relief…",
  climb: (kind: "positif" | "négatif", file: number, relief: number) => {
    const gap = Math.round(relief) - Math.round(file);
    // Sans dénivelé dans le fichier, il n'y a pas de pourcentage à donner.
    const share = Math.round(file) === 0 ? "" : ` (${signed(gap, whole.format((Math.abs(gap) / Math.round(file)) * 100))}\u00a0%)`;
    return `Dénivelé ${kind} : ${formatElevation(file)} dans ton fichier, ${formatElevation(relief)} relu sur le relief. Écart : ${signed(gap, formatElevation(Math.abs(gap)))}${share}.`;
  },
  reliefOnly: (up: number, down: number) => `Relu sur le relief : dénivelé positif ${formatElevation(up)}, négatif ${formatElevation(down)}.`,
  maxGap: (spot: Spot) => `Plus grand écart d’altitude : ${formatElevation(spot.meters)}, au kilomètre ${km(spot.km)}.`,
  interval: (spot: Spot) => `Plus long intervalle sans point : ${formatElevation(spot.meters)}, vers le kilomètre ${km(spot.km)}.`,
  cuts: "Les coupures entre segments ne sont pas comptées.",
  noRule: "Aucune règle publiée ne dit à partir de quel écart un tracé est faux. Un écart ne dit pas lequel des deux a raison.",
  model: (threshold: number) => `Le relief est un modèle : sur une arête, au pied d’une barre ou en forêt, un petit décalage de la trace change beaucoup l’altitude lue. Le dénivelé dépend aussi du lissage (ici : ${threshold} m).`,
  notRoute: "Deux chiffres proches ne disent pas que la trace suit le bon itinéraire.",
  absent: "Ton fichier n’a pas d’altitude : rien à comparer.",
  zeros: "Ton fichier ne donne que des altitudes à zéro : aucun écart n’est calculé.",
  partial: (missing: number, points: number) => `Les deux dénivelés portent sur les ${whole.format(points - missing)} points sur ${whole.format(points)} qui ont une altitude dans ton fichier. Les dénivelés affichés pour ta trace peuvent différer.`,
  offline: "Tu es hors ligne ou le relief ne répond pas : rien n’est comparé, et les altitudes ne changent pas.",
  unread: (missing: number, points: number) => `Relief non lu pour ${whole.format(missing)} points sur ${whole.format(points)} : rien n’est comparé, et les altitudes ne changent pas.`,
  tooWide: "Tracé trop étendu pour lire le relief en une fois : rien n’est comparé.",
  retry: "Réessayer",
  source: (day: string) => `Relief : modèle de terrain Mapterhorn, lu le ${day} aux points du fichier, environ 13 m par pixel à 45° de latitude. La date du modèle lui-même n’est pas donnée. Seuls des numéros de tuiles de relief partent chez Mapterhorn, jamais ton tracé.`,
  attribution: "Sources du relief",
  choice: "Altitudes utilisées par la sortie",
  fromFile: "Celles du fichier",
  fromRelief: "Celles du relief",
  used: (relief: boolean) => `Le profil, la raideur du chemin, l’horaire, la météo et l’export GPX utilisent les altitudes ${relief ? "du relief" : "du fichier"}. Les repères venus du fichier gardent leur altitude d’origine dans le GPX exporté, et ton fichier reste intact dans la sortie. Le choix est enregistré avec la sortie. Après un changement, relis ce que tu avais lu avec les autres altitudes.`,
  accountTooBig: "Cette sortie approche ou dépasse la taille qu’accepte le compte (2 Mo) : elle se gardera sur cet appareil, mais le compte peut la refuser.",
  tooHeavy: "Avec les altitudes du relief, le tracé dépasse la taille permise (10 Mo) : les altitudes ne changent pas.",
};
