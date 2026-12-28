import { describe, expect, it } from "vitest";
import { parseOpeningHours } from "@/features/refuges/logique/opening-hours";
import { de } from "@/shared/i18n/refuges/de";
import { en } from "@/shared/i18n/refuges/en";
import { es } from "@/shared/i18n/refuges/es";
import { fr } from "@/shared/i18n/refuges/fr";
import { it as italian } from "@/shared/i18n/refuges/it";
import { writeOpeningHours } from "@/shared/i18n/refuges/opening-hours";

const french = (raw: string) => writeOpeningHours(raw, fr, "fr");

describe("horaires en phrases", () => {
  it.each([
    ["24/7", "toute l’année, à toute heure"],
    ["00:00-24:00", "toute l’année, à toute heure"],
    ["Jun-Sep", "de juin à septembre"],
    ["Dec-Apr", "de décembre à avril"],
    ["Oct-Jun", "d’octobre à juin"],
    ["Jun 15-Sep 15", "du 15 juin au 15 septembre"],
    ["Jun 01-30", "du 1er au 30 juin"],
    ["Jun 15 - Sep 30", "du 15 juin au 30 septembre"],
    ["Mar 15-May 15, Jun 15-Sep 20", "du 15 mars au 15 mai ; du 15 juin au 20 septembre"],
    ["Feb-Apr; Jun-Sep", "de février à avril ; de juin à septembre"],
    ["Jun-Sep,Dec off", "de juin à septembre et décembre, fermé"],
    ["Aug 10; Dec 01", "10 août ; 1er décembre"],
    ["Jun-Sep 00:00-24:00", "de juin à septembre"],
    ["Jun-Sep: 00:00-24:00", "de juin à septembre"],
    ["Jun-Sep 24/7", "de juin à septembre, à toute heure"],
    ["closed", "fermé"],
    ["Dec-Mar off", "de décembre à mars, fermé"],
    ["Jun-Aug open", "de juin à août"],
    ["Mo-Su 08:00-19:00", "tous les jours, de 8 h à 19 h"],
    ["We-Mo", "du mercredi au lundi"],
    ["Sa,Su", "samedi et dimanche"],
    ["Tu off", "mardi, fermé"],
    ["Sa-Su; PH; SH", "samedi et dimanche ; jours fériés ; vacances scolaires"],
    ["May-Oct: Sa,Su,PH,PH -1 day", "de mai à octobre, samedi, dimanche, jours fériés et veilles de jours fériés"],
    ["Mo-Th off; Fr-Su, PH 07:00-18:00", "du lundi au jeudi, fermé ; du vendredi au dimanche et jours fériés, de 7 h à 18 h"],
    ["Mo-Su 11:00-15:30,18:00-20:00", "tous les jours, de 11 h à 15 h 30 et de 18 h à 20 h"],
    ["10:00-17:00, Fr off", "de 10 h à 17 h ; vendredi, fermé"],
    ["Jan-Feb closed,Oct-Dec closed", "de janvier à février, fermé ; d’octobre à décembre, fermé"],
    ["Tu-Sa 09:30+; Su 09:30-18:00", "du mardi au samedi, à partir de 9 h 30, heure de fin non précisée ; dimanche, de 9 h 30 à 18 h"],
    ["Jul-Aug sunrise-sunset", "de juillet à août, du lever au coucher du soleil"],
    ["Mo-Fr off; Sa, Su 0:00-24:00", "du lundi au vendredi, fermé ; samedi et dimanche"],
    ["Jun-Jul,Sep Sa-Su; Aug", "de juin à juillet et septembre, samedi et dimanche ; août"],
    ["Jun-Sep: Sa-Su 10:00-24:00", "de juin à septembre, samedi et dimanche, de 10 h à 24 h"],
    ["Jun-Oct;\"Die genaue Oeffnung; bitte prüfen\"", "de juin à octobre ; « Die genaue Oeffnung; bitte prüfen »"],
    ["24/7 open \"Only open in summer\"", "à toute heure « Only open in summer »"],
    ["closed \"Neuer Pächter gesucht\"", "fermé « Neuer Pächter gesucht »"],
    ["Jun: \"aperto da giugno\"; Jul-Aug: open", "juin « aperto da giugno » ; de juillet à août"],
  ])("« %s »", (raw, expected) => {
    expect(french(raw)).toBe(expected);
  });

  it.each([
    "", "\"sur réservation\"", "\"été\"; \"hiver\"", "open", "summer", "6.00 - 20.00 tutti i giorni", "self-service drinks 24/7",
    "Jun-Sep || \"sur demande\"", "2026 Jun-Sep", "2028", "week 23-40 07:00-22:00", "easter +49 days-Oct 15", "Jun Th[3]-Oct Su[2]",
    "Jun-Sep: Mo-Su,PH 00:00-18:00+", "May 01+ We-Su 10:00+", "May 15-Oct", "mid Jun-Sep", "Jun 31-Sep 15", "Jun 30-15", "Jan - Jan", "Mo-Mo",
    "Apr16-Oct 30", "Dec 20-Jan6", "We-Fr 10:00-22:00; Sa-Su,PH 08:22", "25:00-26:00", "10:00-24:30", "Tu-Su,SH Mo-Su",
    "Jun 20-Sep 15 00:00-24:00; Off", "Mo-Su 10:00-18:00, off", "Jun-Sep \"sans guillemet fermant",
  ])("laisse « %s » au texte d'origine", (raw) => {
    expect(french(raw)).toBeNull();
  });

  it("les quatre autres langues, avec leurs mots", () => {
    const raw = "Jun-Sep Fr-Su 09:00-17:30; Mo off; PH, PH -1 day 15:00+";
    expect([writeOpeningHours(raw, en, "en"), writeOpeningHours(raw, italian, "it"), writeOpeningHours(raw, es, "es"), writeOpeningHours(raw, de, "de")]).toEqual([
      "June – September, Friday – Sunday, 09:00–17:30; Monday, closed; public holidays and days before public holidays, from 15:00, end time not stated",
      "giugno – settembre, venerdì – domenica, 09:00–17:30; lunedì, chiuso; festivi e prefestivi, dalle 15:00, ora di fine non indicata",
      "junio – septiembre, viernes – domingo, 09:00–17:30; lunes, cerrado; festivos y vísperas de festivos, desde las 15:00, hora de fin no indicada",
      "Juni – September, Freitag – Sonntag, 09:00–17:30; Montag, geschlossen; an Feiertagen und an Tagen vor Feiertagen, ab 15:00 Uhr, Ende nicht angegeben",
    ]);
  });

  it("« 24/7 » et 00:00-24:00 disent la même chose", () => {
    expect(parseOpeningHours("00:00-24:00")).toBe("always");
    expect(parseOpeningHours("24/7")).toBe("always");
  });
});
