/** Adresse provisoire, donnée par la personne le 14/12/2026 en attendant une adresse dédiée. */
export const CONTACT = "arthusleroy76@gmail.com";

/** `URLSearchParams` écrirait les espaces en « + », que les messageries recopient tels quels. */
export function mailtoHref(subject: string, body: string): string {
  const encoded = (text: string) => encodeURIComponent(text.replace(/\n/g, "\r\n"));
  return `mailto:${CONTACT}?subject=${encoded(subject)}&body=${encoded(body)}`;
}
