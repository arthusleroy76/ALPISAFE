import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { describeGlacierChanges } from "@/features/climat-glaciers/glacier-changes";
import { unreadChanges } from "@/features/climat-glaciers/glacier-zones";
import { SHEET_GRADE_COLORS } from "@/features/preparation-sorties/logique/sortie/sheet";
import { parseGpx } from "@/shared/gpx/parse";
import { getDirection } from "@/ui/styles/directions";
import { ACTIVE_DIRECTION } from "@/ui/styles/tokens";

/** La page de repli met en cache tout ce qu'elle importe : la comparaison des contours n'y a rien à faire. */
const SHEET_CHAIN = ["logique/sortie/briefing.ts", "logique/sortie/sheet.ts", "logique/sortie/sheet-from-saved.ts", "composants/relecture/SynthesisSection.tsx"];

const track = (lat: number, lon: number) => parseGpx(`<gpx version="1.1"><trk><trkseg><trkpt lat="${lat}" lon="${lon}"/><trkpt lat="${lat + 0.001}" lon="${lon}"/></trkseg></trk></gpx>`);

describe("poids de la page hors ligne", () => {
  it.each(SHEET_CHAIN)("%s n'importe aucune valeur de la comparaison des glaciers", (file) => {
    const source = readFileSync(`src/features/preparation-sorties/${file}`, "utf8");
    expect(source).not.toMatch(/^import (?!type ).*climat-glaciers\/glacier-changes/m);
  });

  it("la fiche n'importe ni les textes de la synthèse ni la palette, absents ou inutiles hors ligne", () => {
    const source = readFileSync("src/features/preparation-sorties/logique/sortie/sheet.ts", "utf8");
    expect(source).not.toMatch(/^import (?!type ).*(i18n\/synthesis|styles\/tokens)/m);
  });

  it("les crans de la fiche gardent les couleurs de la palette en service", () => {
    expect(SHEET_GRADE_COLORS).toEqual(getDirection(ACTIVE_DIRECTION).light.grades);
  });

  it("sans contours, le module léger répond comme la comparaison", () => {
    for (const gpx of [track(45.1, 6.2), track(46.05, 7.65), track(46.8, 11.0)]) expect(unreadChanges(gpx)).toEqual(describeGlacierChanges(gpx, null));
  });
});
