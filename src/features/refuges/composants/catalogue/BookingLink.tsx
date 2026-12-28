import type { Booking } from "@/features/refuges/logique/booking";
import type { RefugesWords } from "@/shared/i18n/refuges/fr";

type Words = RefugesWords["booking"];

/** Ce que le lien ne dit pas. « Absent de l'outil » ne concerne que les outils communs à plusieurs refuges. */
export function bookingLimits(words: Words, tools: Booking["tool"][]): string {
  const shared = tools.some((tool) => tool !== "refuge" && tool !== "site" && tool !== "home");
  return [words.unknownPlaces, shared && words.notListed, words.access].filter(Boolean).join(" ");
}

/** Sans page de réservation vue (`home`) ni refuge connu dans l'outil (`unsure`), ni places ni réservation ne sont promises. */
function linkText({ tool, unsure }: Booking, words: Words): string {
  if (tool === "home") return words.home;
  if (unsure) return words.search[tool as keyof Words["search"]];
  return `${words.action} (${words.places[tool as keyof Words["places"]]})`;
}

/** `limits` à `false` dans une liste, qui les dit une seule fois. */
export function BookingLink({ booking, words, limits, label }: { booking: Booking; words: Words; limits: boolean; label?: string }) {
  const text = linkText(booking, words);
  return (
    <>
      <a href={booking.url} target="_blank" rel="noopener noreferrer" aria-label={label && `${text} : ${label}`}>{text}</a>
      {limits && <span className="hint">{bookingLimits(words, [booking.tool])}</span>}
    </>
  );
}
