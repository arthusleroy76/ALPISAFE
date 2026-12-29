import { describe, expect, it } from "vitest";
import { ACTIVITIES } from "@/features/preparation-sorties/logique/sortie/rating";
import {
  addReminder, parseTicked, reminderHint, reminderLines, seasonOfDate, showsAvalanche, tickedFor, toggleTicked, REMINDER_ACTIVITIES, REMINDER_SEASONS,
} from "@/features/preparation-sorties/logique/sortie/reminder";
import { frRappel } from "@/shared/i18n/fr-rappel";

const ids = (activity: Parameters<typeof reminderLines>[0], season: Parameters<typeof reminderLines>[1]) => reminderLines(activity, season).map((line) => line.id);

describe("rappel par activité et saison", () => {
  it("garde la base commune pour toute activité, y compris sans activité choisie", () => {
    const base = ["eau", "frontale", "premiers-secours", "couverture", "telephone", "carte-hors-ligne", "soleil", "couches"];
    for (const season of REMINDER_SEASONS) for (const line of base) expect(ids("", season.id)).toContain(line);
    for (const { id } of ACTIVITIES) for (const season of REMINDER_SEASONS) for (const line of base) expect(ids(id, season.id)).toContain(line);
  });

  it("ajoute les lignes propres à l'activité", () => {
    expect(ids("escalade", "ete-automne")).toContain("corde");
    expect(ids("randonnee", "ete-automne")).not.toContain("corde");
    expect(ids("via-ferrata", "ete-automne")).toContain("set-via-ferrata");
  });

  it("ajoute les lignes propres à la saison", () => {
    expect(ids("randonnee", "hiver")).toContain("gants-rechange");
    expect(ids("randonnee", "ete-automne")).not.toContain("gants-rechange");
  });

  it("n'a aucun doublon et chaque ligne a un texte", () => {
    for (const { id } of ACTIVITIES) for (const season of REMINDER_SEASONS) {
      const list = reminderLines(id, season.id);
      expect(new Set(list.map((line) => line.id)).size).toBe(list.length);
      for (const line of list) expect(line.label.length).toBeGreaterThan(2);
    }
  });

  it("montre DVA, pelle et sonde sur neige, avec « savoir s'en servir »", () => {
    expect(showsAvalanche("ski", "hiver")).toBe(true);
    expect(showsAvalanche("ski", "ete-automne")).toBe(true);
    expect(showsAvalanche("randonnee", "hiver")).toBe(true);
    expect(showsAvalanche("alpinisme", "printemps")).toBe(true);
    // Avis montagne du 28/12/2026 : le risque existe aussi l'été après le mauvais temps, et en randonnée au printemps.
    expect(showsAvalanche("alpinisme", "ete-automne")).toBe(true);
    expect(showsAvalanche("randonnee", "printemps")).toBe(true);
    expect(showsAvalanche("randonnee", "ete-automne")).toBe(false);
    expect(showsAvalanche("escalade", "hiver")).toBe(false);
    expect(showsAvalanche("", "hiver")).toBe(false);
    const line = reminderLines("ski", "hiver").find((l) => l.id === "dva");
    expect(line?.label).toMatch(/savoir s’en servir/);
    expect(ids("escalade", "hiver")).not.toContain("dva");
  });

  it("n'emploie jamais un mot de verdict", () => {
    const text = Object.values(frRappel.lines).join(" ") + frRappel.note;
    expect(text).not.toMatch(/\bsûr|obligatoire|feu vert|prêt\b/i);
    expect(Object.values(frRappel.lines).join(" ")).not.toMatch(/complète/i);
    expect(frRappel.note).toMatch(/jugement/);
    expect(frRappel.note).toMatch(/club|guide/);
  });
});

describe("raquettes et cascade de glace", () => {
  it("sont proposées dans le rappel, pas dans la cotation", () => {
    const ids = REMINDER_ACTIVITIES.map((activity) => activity.id);
    expect(ids).toContain("raquettes");
    expect(ids).toContain("cascade-glace");
  });

  it("ajoutent leurs propres lignes", () => {
    const snowshoe = reminderLines("raquettes", "hiver").map((line) => line.id);
    expect(snowshoe).toEqual(expect.arrayContaining(["raquettes", "batons-rondelles"]));
    const ice = reminderLines("cascade-glace", "hiver").map((line) => line.id);
    expect(ice).toEqual(expect.arrayContaining(["casque", "baudrier", "corde", "piolets-techniques", "crampons-glace", "broches"]));
  });

  it("montrent DVA, pelle et sonde sur neige", () => {
    expect(showsAvalanche("raquettes", "hiver")).toBe(true);
    expect(showsAvalanche("raquettes", "printemps")).toBe(true);
    expect(showsAvalanche("raquettes", "ete-automne")).toBe(true);
    expect(showsAvalanche("cascade-glace", "hiver")).toBe(true);
  });
});

describe("saison déduite de la date", () => {
  it("rend la saison, ou rien quand la date n'est pas lisible", () => {
    expect(seasonOfDate("2027-01-15")).toBe("hiver");
    expect(seasonOfDate("2027-04-02")).toBe("printemps");
    expect(seasonOfDate("2027-07-20")).toBe("ete-automne");
    expect(seasonOfDate("2027-11-02")).toBe("ete-automne");
    expect(seasonOfDate("2027-12-24")).toBe("hiver");
    expect(seasonOfDate("")).toBeNull();
    expect(seasonOfDate("n'importe quoi")).toBeNull();
  });
});

describe("cases cochées gardées sur l'appareil", () => {
  const kept = JSON.stringify({ outing: "s1", ticked: ["eau"] });

  it("coche et décoche par identifiant", () => {
    expect(toggleTicked([], "eau")).toEqual(["eau"]);
    expect(toggleTicked(["eau", "frontale"], "eau")).toEqual(["frontale"]);
  });

  it("garde les cases avec leur sortie", () => {
    expect(tickedFor(parseTicked(kept), ["s1"])).toEqual(["eau"]);
  });

  it("part de cases vides pour une autre sortie", () => {
    expect(tickedFor(parseTicked(kept), ["s2"])).toEqual([]);
  });

  it("relit les cases notées avant l'enregistrement de la sortie", () => {
    expect(tickedFor(parseTicked(JSON.stringify({ outing: "trace:x", ticked: ["eau"] })), ["s1", "trace:x"])).toEqual(["eau"]);
  });

  it("lit l'ancien format sans planter et ne coche rien", () => {
    expect(tickedFor(parseTicked('["dva","frontale"]'), ["s1"])).toEqual([]);
  });

  it("relit un stockage abîmé sans planter", () => {
    for (const raw of [null, "{pas du json", "3", "null", '{"outing":4,"ticked":"eau"}']) expect(tickedFor(parseTicked(raw), ["s1"])).toEqual([]);
    expect(tickedFor(parseTicked('{"outing":"s1","ticked":["eau",3,"eau","frontale"]}'), ["s1"])).toEqual(["eau", "frontale"]);
  });
});

describe("reprise dans la checklist de la sortie", () => {
  it("ajoute les lignes manquantes, décochées, sans doublon ni retrait", () => {
    const lines = reminderLines("escalade", "ete-automne");
    const start = [{ label: lines[0].label.toLowerCase(), done: true }, { label: "Ma ligne", done: false }];
    const next = addReminder(start, lines);
    expect(next.filter((item) => item.label.toLocaleLowerCase("fr") === lines[0].label.toLocaleLowerCase("fr"))).toHaveLength(1);
    expect(next[0].done).toBe(true);
    expect(next).toContainEqual({ label: "Ma ligne", done: false });
    expect(next.length).toBe(lines.length + 1);
  });
});

describe("ce que le rappel dit de ses choix", () => {
  const unknown = "Activité non connue : choisis-la pour voir ses lignes.";

  it("sans activité, ne dit que la saison vient de la sortie, et demande l’activité", () => {
    expect(reminderHint("", "hiver", false)).toBe(`Saison d’après la date de ta sortie. ${unknown}`);
    expect(reminderHint("", null, false)).toBe(unknown);
    expect(reminderHint("", "hiver", true)).toBe(unknown);
  });

  it("avec une activité, garde les textes d’avant", () => {
    expect(reminderHint("ski", "hiver", false)).toBe(frRappel.fromSortie);
    expect(reminderHint("ski", null, false)).toBe(frRappel.noDate);
    expect(reminderHint("ski", null, true)).toBe("");
    expect(reminderHint("ski", "hiver", true)).toBe("");
    expect(reminderHint("ski", "hiver", true, true)).toBe(frRappel.fromSortie);
  });
});
