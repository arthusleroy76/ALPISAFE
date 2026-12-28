import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import RefugeOpening from "@/features/refuges/composants/RefugeOpening";
import type { OpenOpening } from "@/features/refuges/composants/useRefuges";
import type { OsmHut } from "@/features/refuges/logique/opening";
import { parseOpeningHours } from "@/features/refuges/logique/opening-hours";
import { de } from "@/shared/i18n/refuges/de";
import { en } from "@/shared/i18n/refuges/en";
import { es } from "@/shared/i18n/refuges/es";
import { fr } from "@/shared/i18n/refuges/fr";
import { it as italian } from "@/shared/i18n/refuges/it";
import { writeOpeningHours } from "@/shared/i18n/refuges/opening-hours";
import { refugesTexts } from "@/shared/i18n/refuges/texts";

/** Espaces insécables ramenées à des espaces : un seul test les regarde. */
const french = (raw: string) => writeOpeningHours(raw, fr, "fr")?.replaceAll("\u00a0", " ") ?? null;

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
    ["Sa-Su; PH; SH", "samedi et dimanche ; jours fériés sur place ; vacances scolaires sur place"],
    ["May-Oct: Sa,Su,PH,PH -1 day", "de mai à octobre, samedi, dimanche, jours fériés sur place et veilles de jours fériés sur place"],
    ["Mo-Th off; Fr-Su, PH 07:00-18:00", "du lundi au jeudi, fermé ; du vendredi au dimanche et jours fériés sur place, de 7 h à 18 h"],
    ["Mo-Su 11:00-15:30,18:00-20:00", "tous les jours, de 11 h à 15 h 30 et de 18 h à 20 h"],
    ["10:00-17:00, Fr off", "de 10 h à 17 h ; vendredi, fermé"],
    ["Jan-Feb closed,Oct-Dec closed", "de janvier à février, fermé ; d’octobre à décembre, fermé"],
    ["Tu-Sa 09:30+; Su 09:30-18:00", "du mardi au samedi, à partir de 9 h 30, heure de fin non précisée ; dimanche, de 9 h 30 à 18 h"],
    ["Jul-Aug sunrise-sunset", "de juillet à août, du lever au coucher du soleil"],
    ["Mo-Fr off; Sa, Su 0:00-24:00", "du lundi au vendredi, fermé ; samedi et dimanche, à toute heure"],
    ["Jun-Jul,Sep Sa-Su; Aug", "juin, juillet et septembre, samedi et dimanche ; août"],
    ["Jun-Sep: Sa-Su 10:00-24:00", "de juin à septembre, samedi et dimanche, de 10 h à 24 h"],
    ["Jun-Oct;\"Die genaue Oeffnung; bitte prüfen\"", "de juin à octobre ; précision de la source : « Die genaue Oeffnung; bitte prüfen »"],
    ["24/7 open \"Only open in summer\"", "à toute heure, précision de la source : « Only open in summer »"],
    ["closed \"Neuer Pächter gesucht\"", "fermé, précision de la source : « Neuer Pächter gesucht »"],
    ["Jun: \"aperto da giugno\"; Jul-Aug: open", "juin, précision de la source : « aperto da giugno » ; de juillet à août"],
    // Une journée entière après des jours se dit : seule entre d'autres règles, la phrase resterait en suspens.
    ["Fr 19:00-24:00; Sa 00:00-24:00", "vendredi, de 19 h à 24 h ; samedi, à toute heure"],
    ["Dec-Mar Mo 00:00-24:00", "de décembre à mars, lundi, à toute heure"],
    ["Mo-Su,PH 06:00-22:00", "tous les jours, jours fériés sur place compris, de 6 h à 22 h"],
    ["PH,Mo-Su 08:00-22:00", "tous les jours, jours fériés sur place compris, de 8 h à 22 h"],
    ["Th-Tu 10:00-02:00", "du jeudi au mardi, de 10 h à 2 h le lendemain"],
    ["Jan-Feb,Apr Sa-Su", "janvier, février et avril, samedi et dimanche"],
    ["Jul,Aug: open", "juillet et août"],
    ["We-Sa 07:00-20:00; PH open; Mo,Tu off", "du mercredi au samedi, de 7 h à 20 h ; jours fériés sur place, ouvert ; lundi et mardi, fermé"],
    ["Jun-Sep \"\"", "de juin à septembre"],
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

  it("en français, ni l'heure ni les guillemets ne se coupent en fin de ligne", () => {
    expect(writeOpeningHours("Sa 09:30-17:00 \"bar\"", fr, "fr"))
      .toBe("samedi, de 9\u00a0h\u00a030 à 17\u00a0h, précision de la source : «\u00a0bar\u00a0»");
  });

  it("les quatre autres langues, avec leurs mots", () => {
    const raw = "Jun-Sep Fr-Su 09:00-17:30; Mo off; PH, PH -1 day 15:00+";
    expect([writeOpeningHours(raw, en, "en"), writeOpeningHours(raw, italian, "it"), writeOpeningHours(raw, es, "es"), writeOpeningHours(raw, de, "de")]).toEqual([
      "June – September, Friday – Sunday, 09:00–17:30; Monday, closed; public holidays there and days before public holidays there, from 15:00, end time not stated",
      "giugno – settembre, venerdì – domenica, 09:00–17:30; lunedì, chiuso; festivi del luogo e prefestivi del luogo, dalle 15:00, ora di fine non indicata",
      "junio – septiembre, viernes – domingo, 09:00–17:30; lunes, cerrado; festivos del lugar y vísperas de festivos del lugar, desde las 15:00, hora de fin no indicada",
      "Juni – September, Freitag – Sonntag, 09:00–17:30; Montag, geschlossen; an Feiertagen am Ort und an Tagen vor Feiertagen am Ort, ab 15:00 Uhr, Ende nicht angegeben",
    ]);
  });

  it("les quatre autres langues : source, lendemain, jours fériés compris, mot « open »", () => {
    const raw = 'Mo-Su,PH 14:00-02:00 "x"; SH open; Tu off';
    expect([writeOpeningHours(raw, en, "en"), writeOpeningHours(raw, italian, "it"), writeOpeningHours(raw, es, "es"), writeOpeningHours(raw, de, "de")]).toEqual([
      "every day, including public holidays there, 14:00–02:00 the next day, source note: “x”; school holidays there, open; Tuesday, closed",
      "tutti i giorni, festivi del luogo compresi, 14:00–02:00 del giorno dopo, nota della fonte: «x»; vacanze scolastiche del luogo, aperto; martedì, chiuso",
      "todos los días, festivos del lugar incluidos, 14:00–02:00 del día siguiente, nota de la fuente: «x»; vacaciones escolares del lugar, abierto; martes, cerrado",
      "täglich, auch an Feiertagen am Ort, 14:00–02:00 am Folgetag, Hinweis der Quelle: „x“; in den Schulferien am Ort, geöffnet; Dienstag, geschlossen",
    ]);
  });

  it.each([
    ["fr", fr, "La source ne dit pas si cela concerne les nuits, le gardien ou seulement le service en journée."],
    ["en", en, "The source does not say whether this refers to overnight stays, the warden or only daytime service."],
    ["it", italian, "La fonte non dice se riguarda i pernottamenti, il gestore o solo il servizio diurno."],
    ["es", es, "La fuente no dice si se refiere a las noches, al guarda o solo al servicio de día."],
    ["de", de, "Die Quelle sagt nicht, ob dies die Übernachtung, die Bewartung oder nur den Tagesbetrieb betrifft."],
  ] as const)("%s : la limite d'une période habituelle", (locale, words, sentence) => {
    expect(refugesTexts(words, locale).catalogueTexts.limit("periodeHabituelle", "Mo-Su 10:00-18:00")).toBe(sentence);
  });

  it("Préparer : la même limite sous la période déclarée, et le texte d'origine", () => {
    const osm: OsmHut = {
      id: 1, type: "node", tourism: "alpine_hut", name: null, lat: 45, lng: 6, modified: null,
      openingHours: "Mo-Su 10:00-18:00", reservation: null, website: null, reservationUrl: null,
    };
    const html = renderToStaticMarkup(createElement(RefugeOpening, { opening: { step: "found", answer: { match: osm } } as OpenOpening, state: null }));
    expect(html).toContain("tous les jours, de 10\u00a0h à 18\u00a0h");
    expect(html).toContain("La source ne dit pas si cela concerne les nuits, le gardien ou seulement le service en journée.");
    expect(html).toContain("Mo-Su 10:00-18:00");
  });

  it("« 24/7 » et 00:00-24:00 disent la même chose", () => {
    expect(parseOpeningHours("00:00-24:00")).toBe("always");
    expect(parseOpeningHours("24/7")).toBe("always");
  });
});
