import { mailtoHref } from "@/shared/contact";
import { frEssai, type Mission } from "@/shared/i18n/fr-essai";

/** Le retour d'une mission part de la messagerie du testeur : le site n'enregistre rien. Chaque ligne attend sa réponse. */
export function missionMail({ title, note }: Mission): string {
  const { mail, questions } = frEssai;
  const lines = [mail.device, mail.time, ...questions, `${mail.note} ${note}`];
  return mailtoHref(mail.subject(title), lines.map((line) => `${line}\n\n`).join(""));
}
