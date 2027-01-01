import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePacaRoute } from "@/features/itineraires/logique/official";
import { routeToGpx } from "@/features/itineraires/logique/route-gpx";
import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { scheduleCautions } from "@/features/preparation-sorties/logique/sortie/cautions";
import { creditOf } from "@/features/programme/logique/programme";
import { frRoutesRecherche } from "@/shared/i18n/fr-routes-recherche";
import { parseGpx } from "@/shared/gpx/parse";
import { computeStats } from "@/shared/trace/stats";

const DIRECTION = "La source ne dit pas le sens de parcours : vérifie-le avant de lire la montée, la descente et les heures.";
const PIECES = "Tracé en plusieurs morceaux : la source ne donne ni leur ordre ni leur sens. Le profil, la montée, la descente, les heures de passage et le demi-tour calculés dessus peuvent être faux.";
const paca = JSON.parse(readFileSync(new URL("./fixtures/paca-wfs.json", import.meta.url), "utf8"));
const pieces = parsePacaRoute({ features: [paca.features[0]] })!;
const whole = { ...pieces, segments: [pieces.segments[0]], unordered: undefined, gaps: false };

describe("sens de parcours", () => {
  it("un sentier publié : le sens est dit inconnu, ou seulement l'avertissement des morceaux", () => {
    expect(trackOrderNotice("off")).toBe(DIRECTION);
    expect(trackOrderNotice("off", true)).toBe(PIECES);
    expect(trackOrderNotice("c2c")).toBeNull();
  });
  it("la mention suit la trace dans le GPX et à côté des heures, sans les deux à la fois", () => {
    for (const [route, said, unsaid] of [[whole, DIRECTION, PIECES], [pieces, PIECES, DIRECTION]] as const) {
      const text = routeToGpx(route, "2026-12-28");
      expect(text).toContain(said);
      expect(text).not.toContain(unsaid);
      const gpx = parseGpx(text);
      const cautions = scheduleCautions(gpx, computeStats(gpx.segments), false);
      expect(cautions).toContain(said);
      expect(cautions).not.toContain(unsaid);
    }
  });
  it("le programme partagé dit la même chose", () => {
    const place = { name: "n", where: "", lat: 44, lng: 6, source: "off" as const, id: pieces.id };
    expect(creditOf(place).text).toContain(DIRECTION);
    expect(creditOf({ ...place, unordered: true }).text).toContain(PIECES);
    expect(creditOf({ ...place, unordered: true }).text).not.toContain(DIRECTION);
  });
  it("les lignes ajoutées en retard sont dites hors du classement", () => {
    expect(frRoutesRecherche.lateAdded(1)).toBe("1 itinéraire ajouté à la fin de la liste, hors du classement par distance.");
    expect(frRoutesRecherche.lateAdded(3)).toBe("3 itinéraires ajoutés à la fin de la liste, hors du classement par distance.");
  });
});
