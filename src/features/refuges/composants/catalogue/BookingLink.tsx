import type { Booking } from "@/features/refuges/logique/booking";
import type { RefugesWords } from "@/shared/i18n/refuges/fr";

type Words = RefugesWords["booking"];

/** Ce que le lien ne dit pas. « Absent de l'outil » ne concerne que les outils communs à plusieurs refuges. */
export function bookingLimits(words: Words, tools: Booking["tool"][]): string {
  const shared = tools.some((tool) => tool !== "refuge" && tool !== "site");
  return [words.unknownPlaces, shared && words.notListed, words.access].filter(Boolean).join(" ");
}

/** `limits` à `false` dans une liste, qui les dit une seule fois. */
export function BookingLink({ booking, words, limits, label }: { booking: Booking; words: Words; limits: boolean; label?: string }) {
  const text = `${words.action} (${words.places[booking.tool]})`;
  return (
    <>
      <a href={booking.url} target="_blank" rel="noopener noreferrer" aria-label={label && `${text} : ${label}`}>{text}</a>
      {limits && <span className="hint">{bookingLimits(words, [booking.tool])}</span>}
    </>
  );
}
