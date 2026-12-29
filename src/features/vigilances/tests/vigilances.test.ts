import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { askVigilances } from "@/features/vigilances/donnees/vigilance";
import { createWarningsRelay } from "@/features/vigilances/donnees/vigilance-server";
import contours from "@/features/vigilances/donnees/departements.json";
import { departmentsAt, sampled, type Department } from "@/features/vigilances/logique/departments";
import { areaKey, parseCap, parseFeed, type Warning } from "@/features/vigilances/logique/vigilance";
import { hasStrong, lookedDays, SHOWN_FOR, warningsOn } from "@/features/vigilances/logique/warnings";

const fixture = (name: string) => readFileSync(`tests/fixtures/network/meteoalarm-france-${name}-2026-12-28.xml`, "utf8");
/** Réponses réelles de MeteoAlarm lues le 28/12/2026, le flux réduit à trois entrées. */
const ATOM = fixture("atom-enregistre");
const YELLOW = fixture("cap-jaune-enregistre");
const LIFTED = fixture("cap-leve-titre-jaune-enregistre");
const NOW = Date.parse("2026-12-28T16:30:00+01:00");
const departments = contours.departments as Department[];
const warningOf = (xml: string) => parseCap(xml, NOW)!.warnings[0] as Warning;

describe("le flux", () => {
  it("donne chaque entrée avec son adresse, en cours ou expirée", () => {
    const feed = parseFeed(ATOM, NOW)!;
    expect(feed.updatedAt).toBe(Date.parse("2026-12-28T15:06:33.227Z"));
    expect(feed.entries.map(({ area, live, readable }) => [area, live, readable])).toEqual([["Vaucluse", true, true], ["Bouches-du-Rhône", true, true], [expect.any(String), false, true]]);
    expect(feed.entries[0].url).toMatch(/^https:\/\/feeds\.meteoalarm\.org\/api\/v1\/warnings\/feeds-france\//);
  });

  it("refuse ce qui n'est pas le flux, et un flux sans aucune entrée", () => {
    const empty = ATOM.slice(0, ATOM.indexOf("<entry>")) + "</feed>";
    for (const bad of ["", "<html></html>", "<feed>", "{}", empty]) expect(parseFeed(bad, NOW)).toBeNull();
  });
});

describe("un avis", () => {
  it("se lit avec son niveau, ses départements, ses heures et les textes du service", () => {
    expect(warningOf(YELLOW)).toMatchObject({
      level: 2, type: 1, areas: ["Bouches-du-Rhône", "Vaucluse"], sender: "METEO-FRANCE",
      sent: Date.parse("2026-12-28T16:00:20+01:00"), expires: Date.parse("2026-12-30T00:00:00+01:00"),
      description: expect.stringContaining("Des phénomènes habituels"), instruction: expect.stringContaining("Soyez attentifs"),
    });
  });

  it("un avis levé titré « Vigilance jaune » n'est pas une vigilance, même avant son expiration", () => {
    expect(LIFTED).toContain("<headline>Vigilance jaune avalanches</headline>");
    expect(parseCap(LIFTED, NOW)?.warnings).toEqual([]);
    expect(parseCap(LIFTED, Date.parse("2026-12-22T17:00:00+01:00"))?.warnings).toEqual([]);
    expect(parseCap(LIFTED, NOW)?.replaces.length).toBeGreaterThan(0);
  });

  it("écarte un avis expiré, vert, levé ou annulé, chacun pour sa raison", () => {
    expect(parseCap(YELLOW, Date.parse("2026-12-30T01:00:00+01:00"))?.warnings).toEqual([]);
    for (const changed of [
      YELLOW.replaceAll("2; yellow; Moderate", "1; green; Minor"),
      YELLOW.replaceAll("<responseType>Monitor</responseType>", "<responseType>AllClear</responseType>"),
      YELLOW.replace("<msgType>Alert</msgType>", `<msgType>Cancel</msgType><references>vigilance@meteo.fr,ancien,2026-12-28T06:00:00+01:00</references>`),
    ]) expect(parseCap(changed, NOW)?.warnings).toEqual([]);
  });

  it("lit tous les blocs en français", () => {
    const block = YELLOW.slice(YELLOW.indexOf("<info>"), YELLOW.indexOf("</info>") + 7);
    const two = YELLOW.replace(block, block.replaceAll("2; yellow; Moderate", "1; green; Minor") + block.replaceAll("2; yellow", "3; orange"));
    expect(parseCap(two, NOW)?.warnings.map(({ level }) => level)).toEqual([3]);
  });

  it("illisible n'est pas « aucune vigilance »", () => {
    for (const bad of [
      "<alert></alert>", "panne", "<html>oups</html>",
      YELLOW.replaceAll("awareness_level", "autre"),
      YELLOW.replaceAll("2; yellow", "7; violet"),
      YELLOW.replaceAll(">fr-FR<", ">de-DE<"),
      YELLOW.replace("<status>Actual</status>", "<status>Autre</status>"),
      YELLOW.replace("<msgType>Alert</msgType>", "<msgType>Cancel</msgType>"),
      YELLOW.replaceAll("<areaDesc>", "<zone>").replaceAll("</areaDesc>", "</zone>"),
    ]) expect(parseCap(bad, NOW)).toBeUndefined();
  });
});

describe("les jours regardés", () => {
  const warning = warningOf(YELLOW);
  const [today, tomorrow, after] = ["2026-12-28", "2026-12-29", "2026-12-30"];
  const looked = (date: string, days: number | null = 1) => lookedDays({ date, days }, NOW);

  it("sans date, ou date passée : aujourd'hui et demain", () => {
    for (const outing of [null, { date: "", days: 1 }, { date: "2026-12-20", days: 1 }]) {
      expect(lookedDays(outing, NOW)).toEqual({ today, read: [today, tomorrow], beyond: null });
    }
  });

  it("couvre tous les jours de la sortie et dit le premier hors de portée", () => {
    expect(looked(today, 2)).toEqual({ today, read: [today, tomorrow], beyond: null });
    expect(looked("2026-12-27", 3)).toEqual({ today, read: [today, tomorrow], beyond: null });
    expect(looked(tomorrow, 3)).toEqual({ today, read: [tomorrow], beyond: after });
    expect(looked(after)).toEqual({ today, read: [], beyond: after });
    expect(looked(today, null)).toEqual({ today, read: [today, tomorrow], beyond: after });
  });

  it("une sortie de deux jours partant aujourd'hui voit la vigilance de demain", () => {
    expect(warningsOn([warning], NOW, looked(today, 2).read)).toHaveLength(1);
    expect(warningsOn([warning], NOW, [today])).toEqual([]);
    expect(warningsOn([warning, { ...warning, id: "autre", level: 3 }], NOW, [tomorrow]).map(({ level }) => level)).toEqual([3, 2]);
  });

  it("seuls l'orange et le rouge font monter le bloc", () => {
    expect(hasStrong([warning], NOW, [tomorrow])).toBe(false);
    expect(hasStrong([{ ...warning, level: 3 }], NOW, [today, tomorrow])).toBe(true);
    expect(hasStrong([{ ...warning, level: 4 }], NOW, [after])).toBe(false);
  });

  it("reste à l'écran sept minutes, pour tenir les dix imposées avec le cache", () => {
    expect(SHOWN_FOR).toBe(7 * 60_000);
  });
});

describe("le département d'un point", () => {
  const codes = (lat: number, lng: number) => departmentsAt([{ lat, lng }], departments).map(({ code }) => code);

  it("se lit sur l'appareil, avec les voisins à moins de 2 km d'une limite", () => {
    expect(codes(45.92, 6.87)).toEqual(["74"]);
    expect(codes(42.1, 9.0)).toEqual(["2A"]);
    expect(codes(46.2, 7.6)).toEqual([]);
    // Au col du Galibier, à la limite de la Savoie et des Hautes-Alpes.
    expect(codes(45.064, 6.408)).toEqual(["05", "73"]);
  });

  it("réduit une longue trace en gardant ses deux bouts", () => {
    const points = Array.from({ length: 1000 }, (_, index) => index);
    const kept = sampled(points);
    expect([kept.length, kept[0], kept.at(-1)]).toEqual([200, 0, 999]);
  });

  it("chaque département du flux enregistré a un contour sous le même nom", () => {
    const names = new Set(departments.map(({ name }) => areaKey(name)));
    for (const area of ["Hautes Alpes", "Alpes-de-Haute-Provence", "Corse-du-Sud", "Pyrénées-Orientales", "Vaucluse"]) expect(names.has(areaKey(area))).toBe(true);
    expect(departments).toHaveLength(96);
  });
});

describe("le relais", () => {
  const url = "https://feeds.meteoalarm.org";
  const service = (cap: string | number = YELLOW) => vi.fn(async (address: string) => {
    if (address.includes("legacy-atom")) return new Response(ATOM);
    return typeof cap === "number" ? new Response("", { status: cap }) : new Response(cap);
  });

  it("ne demande l'avis qu'une fois, ne rend que les départements voulus et garde le flux moins de cinq minutes", async () => {
    let time = NOW;
    const fetcher = service();
    const read = createWarningsRelay({ url, fetcher, now: () => time });
    const answer = await read(["84"]);
    expect(answer).toMatchObject({ status: "ok", readAt: NOW, warnings: [{ level: 2, areas: ["Vaucluse"] }] });
    expect(fetcher.mock.calls.map(([address]) => address.replace(url, "").split("/")[1])).toEqual(["feeds", "api"]);
    time = NOW + 60_000;
    await read(["13"]);
    expect(fetcher).toHaveBeenCalledTimes(2);
    time = NOW + 4 * 60_000;
    await read(["84"]);
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it("un département sans avis : liste vide, aucun avis demandé", async () => {
    const fetcher = service();
    expect(await createWarningsRelay({ url, fetcher, now: () => NOW })(["73"])).toMatchObject({ status: "ok", warnings: [] });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  const failed = async (atom: string, cap = YELLOW) => {
    const fetcher = vi.fn(async (address: string) => new Response(address.includes("legacy-atom") ? atom : cap));
    const answer = await createWarningsRelay({ url, fetcher, now: () => NOW })(["84"]);
    return { status: answer.status, asked: fetcher.mock.calls.map(([address]) => address) };
  };

  it("panne, avis illisible ou source coupée : jamais une liste vide", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await createWarningsRelay({ url, fetcher: service(503), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    expect(await createWarningsRelay({ url, fetcher: service("vide"), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    expect(await createWarningsRelay({ url, fetcher: async () => new Response("", { status: 500 }), now: () => NOW })(["84"])).toEqual({ status: "failed" });
    const off = service();
    expect(await createWarningsRelay({ url: "off", fetcher: off })(["84"])).toEqual({ status: "failed" });
    expect(off).not.toHaveBeenCalled();
  });

  it("une entrée inexploitable d'un département demandé fait tout échouer, sans appeler un autre hôte", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    for (const [index, atom] of [
      ATOM.replaceAll(url, "https://ailleurs.exemple"),
      ATOM.replaceAll("/api/v1/", "/api/v2/"),
      ATOM.replaceAll('type="application/cap+xml"', 'type="x"'),
      ATOM.replaceAll("cap:expires", "cap:fin"),
      ATOM.replaceAll("cap:areaDesc", "cap:zone"),
      ATOM.replaceAll(">Vaucluse</cap:areaDesc>", ">Comtat</cap:areaDesc>"),
      ATOM.replaceAll(">Actual</cap:status>", ">Autre</cap:status>"),
    ].entries()) {
      const { status, asked } = await failed(atom);
      expect([index, status]).toEqual([index, "failed"]);
      expect(asked).toHaveLength(1);
    }
  });

  it("ne garde un avis qu'après l'avoir lu", async () => {
    let time = NOW;
    let calls = 0;
    const fetcher = vi.fn(async (address: string) => new Response(address.includes("legacy-atom") ? ATOM : calls++ === 0 ? "<html>oups</html>" : YELLOW));
    const read = createWarningsRelay({ url, fetcher, now: () => time });
    expect(await read(["84"])).toEqual({ status: "failed" });
    time += 5 * 60_000;
    expect(await read(["84"])).toMatchObject({ status: "ok" });
  });

  it("un avis remplacé ou annulé ne s'affiche plus", async () => {
    const old = "2.49.0.0.250.0.FR.20261228160020.216021";
    for (const type of ["Update", "Cancel"]) {
      const second = ATOM.replace(/<entry>[\s\S]*?<\/entry>/, (entry) => entry + entry
        .replace(/feeds-france\/[0-9a-f-]+/g, "feeds-france/suivant")
        .replace(/<cap:message_type>Alert</, `<cap:message_type>${type}<`));
      const newer = YELLOW.replace(old, "suivant").replaceAll("2; yellow; Moderate", "1; green; Minor")
        .replace("<msgType>Alert</msgType>", `<msgType>${type}</msgType><references>vigilance@meteo.fr,${old},2026-12-28T16:00:20+01:00</references>`);
      const fetcher = vi.fn(async (address: string) => new Response(address.includes("legacy-atom") ? second : address.endsWith("suivant") ? newer : YELLOW));
      expect(await createWarningsRelay({ url, fetcher, now: () => NOW })(["84"])).toMatchObject({ status: "ok", warnings: [] });
      expect(fetcher).toHaveBeenCalledTimes(3);
    }
  });
});

describe("la demande du navigateur", () => {
  const load = async () => departments;
  const answer = { status: "ok", warnings: [], updatedAt: 1, readAt: 2 };

  it("n'envoie que les numéros de département", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify(answer)));
    expect(await askVigilances([{ lat: 45.92, lng: 6.87 }], fetcher, load)).toEqual({ ...answer, departments: ["Haute-Savoie"] });
    expect(fetcher).toHaveBeenCalledWith("/api/vigilance/fr?dep=74", expect.objectContaining({ cache: "no-store" }));
  });

  it("hors de France rien ne part ; un refus n'est pas une liste vide", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ status: "failed" }), { status: 502 }));
    expect(await askVigilances([{ lat: 46.2, lng: 7.6 }], fetcher, load)).toEqual({ status: "outside" });
    expect(fetcher).not.toHaveBeenCalled();
    expect(await askVigilances([{ lat: 45.92, lng: 6.87 }], fetcher, load)).toEqual({ status: "failed" });
  });

  it("plus de départements que le relais n'en lit : pas de réponse partielle", async () => {
    const fetcher = vi.fn();
    const france = [[45.9, 6.9], [45.2, 5.7], [44.6, 6.1], [43.9, 6.6], [44.1, 5.2], [45.5, 4.8], [46.2, 5.2], [47.0, 6.0], [48.0, 6.9], [48.8, 2.3]];
    expect(await askVigilances(france.map(([lat, lng]) => ({ lat, lng })), fetcher, load)).toEqual({ status: "failed" });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
