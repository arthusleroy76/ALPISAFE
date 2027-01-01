import { fromRelief } from "./altitude-source";
import { isDrawn } from "./drawn";
import type { TrackStats } from "@/shared/trace/stats";
import { trackOrderNotice } from "@/features/itineraires/logique/warning";
import { fr } from "@/shared/i18n/fr";
import { notedPlaceTexts } from "@/shared/i18n/fr-lieux-notes";
import { providers } from "@/shared/providers";
import { frAtelier } from "@/shared/i18n/fr-atelier";
import { frEtapesJour } from "@/shared/i18n/fr-etapes-jour-relire";
import type { GlacierChanges } from "@/features/climat-glaciers/glacier-zones";
import type { ParsedGpx, RouteOrigin } from "@/shared/gpx/types";
import { isOld, sourceDay, isDatedLayer, modifiedLabel } from "@/features/itineraires/logique/routes";
import { routeWarning } from "@/features/itineraires/logique/warning";
import { formatDistance, formatElevation } from "@/shared/trace/format";
import { computeStats } from "@/shared/trace/stats";
import { buildBriefing, glacierSources } from "./briefing";
import { scheduleCautions } from "./cautions";
import { countDone, type Item } from "./checklist";
import { roadbook, type Checkpoint } from "./checkpoints";
import { compareRoutes, STATUS_LABELS, variantSide, type Cell, type VariantInput } from "./compare";
import { describeDate, parseDays, type Details } from "./details";
import { describeChecks } from "./party-check";
import { BASES, formatMass, lineWeight, packTotals, totalsText, type Line } from "./pack";
import { escapeMarkup as esc } from "./markup";
import { list, p, section } from "./sheet-markup";
import { ACTIVITIES, describeRating, type Rating } from "./rating";
import { shadeOf, type Gauge } from "./scales";
import type { KeptHut } from "./huts";
import { describeHut, hutSources } from "./huts-texte";
import { buildStages, stageClock } from "./stages";
import { durationRange, estimate, formatDuration, passageRange, passageTime, type Timing } from "./schedule";
import { oneWayLine, PAUSES_NOTE, RULE_SOURCES, RULES_READ_ON, ruleLines } from "./schedule-rules";
import { daylight, outingDays } from "./soleil";
import { buildProfile } from "@/shared/trace/profile";
import type { OutingStatus } from "./status";
import { checkTurnaround, type PlanB } from "./turnaround";

export type SheetInput = {
  title: string;
  demo: boolean;
  /** Jour de fabrication, « AAAA-MM-JJ ». */
  madeOn: string;
  gpx: ParsedGpx;
  checkpoints: Checkpoint[];
  timing: Timing;
  planB: PlanB;
  rating: Rating;
  details: Details;
  /** Absent : en préparation. */
  status?: OutingStatus;
  variant: VariantInput | null;
  /** Les prénoms ne sont repris que si la personne le demande : la fiche se transmet. */
  includeNames: boolean;
  checklist: Item[];
  pack: Line[];
  huts: KeptHut[];
  nights: string[];
  dayStarts: string[];
  /** Absent quand les contours n'ont pas été lus : la fiche le dit, sans en inventer un. */
  glacierChanges?: GlacierChanges;
  /** La synthèse telle qu'elle était à l'écran, déjà mise en page (`sheet-synthesis.ts`) ; absente, la fiche ne change pas d'un octet. */
  synthesisSection?: string;
};

/** Les crans clairs de la palette en service, recopiés : importer `tokens.ts` ferait entrer toutes les palettes dans la page hors ligne. Un test les compare. */
export const SHEET_GRADE_COLORS = ["#757575", "#656565", "#555555", "#464646", "#373737", "#282828", "#161616"];

const STYLE = `body{margin:0 auto;max-width:44rem;padding:1.25rem;font:16px/1.5 system-ui,sans-serif;color:#14181a;background:#fff}
h1{font-size:1.6rem;line-height:1.2;margin:.2rem 0}h3{font-size:.95rem;margin:1rem 0 .3rem}h2{font-size:1.1rem;border-top:2px solid #14181a;padding-top:.6rem;margin-top:1.6rem}
table{width:100%;border-collapse:collapse;font-size:.9rem}th,td{text-align:left;vertical-align:top;padding:.35rem .4rem;border-bottom:1px solid #c9ced1}
.note{border-left:4px solid #14181a;padding:.4rem .7rem;background:#f1f3f4}.warn{border-left:4px solid #9a4d00;padding:.4rem .7rem;background:#fdf1e3}
.small{font-size:.85rem;color:#444c50}p,li,td{overflow-wrap:anywhere}.note,tr{break-inside:avoid}@page{size:A4;margin:14mm}h2,h3{break-after:avoid}thead{display:table-header-group}@media screen and (max-width:600px){.days{display:block;overflow-x:auto}.days td{min-width:4.5rem}}@media print{body{max-width:none;padding:0;font-size:12px}h2{margin-top:1.2rem}}
.line,.jauge{display:block}.jauge{margin:.2rem 0;font-size:.8rem}.crans{display:inline-flex;gap:2px;margin-right:.4rem;vertical-align:middle}
.liste{list-style:none;padding:0}.liste li{break-inside:avoid}.crans i{width:12px;height:12px;box-sizing:border-box;border:1px solid #444c50;border-radius:2px}
${SHEET_GRADE_COLORS.map((color, i) => `.crans .g${i + 1}{border:6px solid ${color}}`).join("")}`;

/** Sans en-tête, la première colonne nomme chaque ligne. */
const table = (head: string[] | null, rows: string[][]) =>
  [
    "<table>",
    head ? `<thead><tr>${head.map((h) => (h ? `<th scope="col">${esc(h)}</th>` : "<td></td>")).join("")}</tr></thead>` : "",
    `<tbody>${rows.map((row) => `<tr>${row.map((cell, i) => (i === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${esc(cell)}</td>`)).join("")}</tr>`).join("")}</tbody>`,
    "</table>",
  ].join("");

/** Les crans d'un degré et sa place écrite : la couleur ne porte jamais seule l'information. */
const gauges = (list: Gauge[] = []) =>
  list
    .map(({ at, of, label }) => {
      const cells = Array.from({ length: of }, (_, i) => (at !== null && i < at ? `<i class="g${shadeOf(at, of)}"></i>` : "<i></i>")).join("");
      return `<span class="jauge"><span class="crans" aria-hidden="true">${cells}</span>${esc(label)}</span>`;
    })
    .join("");

/** La valeur, d'où elle vient, puis pourquoi il faut s'en méfier. « Non coté » se dit lui-même. */
const compareCell = ({ value, status, why, gauges: steps }: Cell) => {
  const line = (text: string) => `<span class="small line">${esc(text)}</span>`;
  return `<td>${esc(value)}${gauges(steps)}${status === "non-cote" ? "" : line(STATUS_LABELS[status])}${why ? line(why) : ""}</td>`;
};

/** D'où vient un tracé d'itinéraire en ligne : l'avertissement, la date, la licence, les adresses en toutes lettres. */
const provenance = (origin: RouteOrigin, thisYear: number) => {
  const t = fr.routes;
  // Comme dans l'application : « 6 novembre 2020 », sans jour de la semaine (ce n'est pas le jour de la sortie).
  const day = (date: string) => sourceDay(date) ?? date;
  const modified = origin.modified ? modifiedLabel(origin.source, origin.id, day(origin.modified)) : t.noDate;
  return [
    p(routeWarning(origin.source), "warn"),
    table(null, [
      ["Source", t.sources[origin.source]],
      ["Itinéraire", origin.name],
      ["Date de la source", `${modified}${isOld(origin.modified, thisYear) ? ` (${t.old})` : ""}${origin.modified && isDatedLayer(origin.source) ? `. ${t.notSurvey}` : ""}`],
      ["Copié dans AlpiSafe le", day(origin.copied)],
      ["Cotations de la source", origin.grades.length ? origin.grades.map((g) => t.grade(g.value, g.scale)).join(" ; ") : t.ungraded],
      ["Attribution", origin.source === "off" ? origin.licence.name : t.attribution[origin.source]],
      ...(origin.source === "c2c" ? [["Contributeurs", origin.authors?.join(", ") || t.noAuthors], ["Historique et auteurs", origin.licence.attributionUrl]] : []),
      ["Licence", origin.licence.url],
      ["Page d’origine", origin.pageUrl],
    ]),
    origin.source === "osm-way" && origin.grades.length ? p(t.contributedGrade) : "",
    origin.cut ? p(t.cut, "warn") : "",
    origin.gaps ? p(t.gaps, "warn") : "",
    trackOrderNotice(origin.source, origin.unordered) ? p(trackOrderNotice(origin.source, origin.unordered)!, "warn") : "",
  ].join("");
};

/** D'où viennent les altitudes, quand ce n'est pas du fichier. */
function altitudeSource(gpx: ParsedGpx, stats: TrackStats): string {
  if (gpx.altitudes === "relief") return p("Altitudes lues sur le modèle de relief, au choix de la personne, à la place de celles du fichier.", "small");
  if (!fromRelief(gpx, stats)) return "";
  return isDrawn("", gpx)
    ? p("Altitudes lues sur le modèle de relief Mapterhorn le long de lignes droites : ce ne sont pas des mesures GPS. Montée, descente, point haut et horaire peuvent être trop hauts comme trop bas.", "warn")
    : p("Altitudes des points lues sur le modèle de relief, pas mesurées.", "small");
}

/** La fiche de préparation en un fichier HTML autonome : lisible sur téléphone, imprimable, sans script ni lien. */
export function buildSheet(input: SheetInput): string {
  const { gpx, timing, details, rating, planB, variant } = input;
  const stats = computeStats(gpx.segments);
  const result = estimate(gpx.segments, timing, rating.activity);
  const severalDays = parseDays(details.days) !== 1;
  const start = severalDays ? "" : timing.start;
  const rows = roadbook(gpx.segments, input.checkpoints, result.status === "ok" ? result.schedule : null);
  const clock = (low: number, high: number) => {
    const at = passageRange(start, low, high);
    if (at) return `${at.text}${at.nextDays > 0 ? " (jour suivant)" : ""}`;
    if (high <= 0) return "départ";
    return formatDuration(low) === formatDuration(high) ? `après ${formatDuration(high)}` : `${durationRange(low, high)} après le départ`;
  };
  const climb = (value: number | null) => (value === null ? "inconnue" : formatElevation(value));

  const activity = ACTIVITIES.find((a) => a.id === rating.activity)?.label;
  const date = describeDate(details.date, input.madeOn);
  const count = details.participants.length;
  const party = !count
    ? null
    : input.includeNames
      ? details.participants.join(", ")
      : `${count} ${count > 1 ? "personnes (prénoms non repris)" : "personne (prénom non repris)"}`;
  const outing = section(
    "Ta sortie",
    table(null, [
      ["Activité", activity ?? "non précisée"],
      ...(details.area.trim() ? [["Secteur", details.area.trim()]] : []),
      ...(input.status && input.status !== "preparation" ? [["État", fr.saved.status[input.status]]] : []),
      ["Date de départ", date ? date.label : "non précisée"],
      ["Nombre de jours", String(parseDays(details.days) ?? "à vérifier")],
      ["Participants", party ?? "non précisés"],
    ]),
  );

  const route = section(
    "Parcours",
    isDrawn("", gpx)
      ? p("Tracé fait à la main, en lignes droites entre des points posés : ce n’est pas un chemin vérifié.", "warn")
      : p("Calculé depuis le fichier de la trace.", "small"),
    altitudeSource(gpx, stats),
    table(null, [
      ["Distance", formatDistance(stats.distanceM)],
      ["Montée", climb(stats.ascentM)],
      ["Descente", climb(stats.descentM)],
      ["Point haut", climb(stats.maxEleM)],
      ["Point bas", climb(stats.minEleM)],
    ]),
    list(gpx.warnings.map((warning) => frAtelier.gpxWarnings[warning.code])),
  );

  const thisYear = Number(input.madeOn.slice(0, 4));
  const shown = describeRating(rating, thisYear);

  const { changes, toVerify } = buildBriefing({ gpx, rating, details, planB, madeOn: input.madeOn, changes: input.glacierChanges });
  const changed = section(
    fr.sheet.glaciers.title,
    changes.kind === "comparisons"
      ? [list(changes.lines), ...glacierSources(changes.inventories).map((source) => p(source, "small")), p(fr.sheet.glaciers.coverage, "small"), p(fr.sheet.glaciers.caution, "note")].join("")
      : p(changes.kind === "outside" ? fr.sheet.glaciers.outside : changes.kind === "unread" ? fr.sheet.glaciers.unread : fr.sheet.glaciers.noneNearby),
  );

  const verify = section(fr.sheet.verify.title, list(toVerify), p(fr.sheet.verify.footer, "small"));

  let schedule: string;
  if (result.status === "ok") {
    const { rule, up, down, lowWalkMinutes, walkMinutes, pauseMinutes, lowTotalMinutes, totalMinutes } = result.schedule;
    const arrival = severalDays ? null : passageRange(timing.start, lowTotalMinutes, totalMinutes);
    const departure = start ? passageTime(start, 0) : null;
    schedule = [
      p(`Marche estimée : ${durationRange(lowWalkMinutes, walkMinutes)}, hors pauses et manipulations.`),
      p([
        up.high > 0 && `Montée : ${durationRange(up.low, up.high)}.`,
        down.high > 0 && `Descente : ${durationRange(down.low, down.high)}.`,
        `Pauses saisies : ${pauseMinutes > 0 ? formatDuration(pauseMinutes) : "aucune"}.`,
      ].filter(Boolean).join(" ")),
      departure ? p(`Départ prévu à ${departure.clock}.`) : "",
      arrival ? p(`Arrivée estimée ${arrival.text}${arrival.nextDays > 0 ? " (le lendemain ou plus tard)" : ""}.`) : "",
      oneWayLine(result.schedule) ? p(oneWayLine(result.schedule)!, "warn") : "",
      ...ruleLines(rule, rating.activity, timing.pace).map((line) => p(line)),
      p(PAUSES_NOTE),
      // La provenance, plus haut sur la fiche, dit déjà le sens ou l’ordre inconnu.
      list(scheduleCautions(gpx, stats, severalDays).filter((text) => text !== trackOrderNotice(gpx.origin?.source, gpx.origin?.unordered))),
      p(frAtelier.schedule.caution, "note"),
      p(`${frAtelier.schedule.method} Règles lues le ${RULES_READ_ON} : ${RULE_SOURCES.map((source) => `${source.label}, ${source.url}`).join(" ; ")}.`, "small"),
    ].join("");
  } else {
    schedule = p(result.status === "no-elevation" ? frAtelier.schedule.noElevation : fr.sheet.invalidTiming, "warn");
  }
  const sun = daylight(
    details.date,
    outingDays({ samples: buildProfile(gpx.segments), rows, days: parseDays(details.days) ?? 1, nights: input.nights, starts: input.dayStarts, start, schedule: result.status === "ok" ? result.schedule : null }),
  );
  schedule += sun.missing ? p(sun.missing) : [list(sun.lines), ...sun.warnings.map((line) => p(line, "warn")), p(sun.note, "small")].join("");

  const stops = section(
    "Points de passage",
    table(
      ["Point", "Kilomètre", "Altitude", "Passage estimé"],
      rows.map((row) => [row.name, (row.distanceM / 1000).toFixed(1).replace(".", ","), row.ele === null ? "absente" : formatElevation(row.ele), row.minutes === null ? "non estimé" : clock(row.minutesLow ?? row.minutes, row.minutes)]),
    ),
  );

  const turn = rows.slice(1).find((row) => row.key === planB.checkpoint) ?? null;
  const { status } = checkTurnaround(planB.limit, start, turn?.minutes ?? null);
  const fallback = section(
    "Plan B",
    turn ? p(`Point de demi-tour : ${turn.name}.`) : p("Aucun point de demi-tour choisi."),
    planB.limit ? p(`Heure limite à ce point : ${planB.limit.replace(":", " h ")}.`) : "",
    planB.limit && severalDays ? p(frEtapesJour.noComparison, "warn") : "",
    status === "late" ? p(frAtelier.turnaround.late, "warn") + p(frAtelier.turnaround.longest, "small") : status === "before-start" ? p(frAtelier.turnaround.beforeStart, "warn") : "",
    planB.note.trim() ? p(planB.note.trim(), "note") : "",
  );

  let compared = "";
  if (variant) {
    const main = { gpx, rating, checkpoints: input.checkpoints, turn: { checkpoint: planB.checkpoint, limit: planB.limit } };
    const { groups, unchecked } = compareRoutes(main, variantSide(variant, rating.activity), { timing, severalDays, thisYear });
    compared = section(
      "Variante",
      p(variant.gpx.name),
      variant.gpx.origin ? `<h3>${esc(fr.routes.originTitle)}</h3>${provenance(variant.gpx.origin, thisYear)}` : "",
      ...groups.map((group) =>
        [
          `<h3>${esc(group.title)}</h3>`,
          "<table><thead><tr><td></td><th scope=\"col\">Principale</th><th scope=\"col\">Variante</th></tr></thead><tbody>",
          group.rows.map((row) => `<tr><th scope="row">${esc(row.label)}</th>${compareCell(row.main)}${compareCell(row.variant)}</tr>`).join(""),
          "</tbody></table>",
          list(group.warnings),
        ].join(""),
      ),
      list(variant.gpx.warnings.map((warning) => frAtelier.gpxWarnings[warning.code])),
      `<h3>${esc(frAtelier.compare.uncheckedTitle)}</h3>`,
      list(unchecked.map((item) => `${item} : ${STATUS_LABELS.indisponible}`)),
      p(frAtelier.compare.noRanking, "note"),
      p(fr.sheet.variantNotIncluded, "small"),
    );
  }

  // La case est dessinée et son état écrit : lisible imprimée, et sans le dessin.
  const done = countDone(input.checklist);
  // Les porteurs suivent la règle des déclarations : prénoms sur demande, sinon « Personne 1 ».
  const carried = input.checklist.some((item) => item.holders);
  const carrier = (name: string) => (input.includeNames ? name : `Personne ${details.participants.indexOf(name) + 1}`);
  const carriedBy = ({ holders }: Item) => (!carried ? "" : ` · ${holders ? `porté par ${holders.map(carrier).join(", ")}` : "personne de noté"}`);
  const checklist = input.checklist.length
    ? section(
        "Checklist",
        `<ul class="liste">${input.checklist.map((item) => `<li><span aria-hidden="true">${item.done ? "☒" : "☐"}</span> ${esc(item.label)} · ${item.done ? "cochée" : "à cocher"}${esc(carriedBy(item))}</li>`).join("")}</ul>`,
        p(frAtelier.checklist.count(done, input.checklist.length)),
        p(frAtelier.checklist.unknown, "note"),
      )
    : "";
  const pack = input.pack.length
    ? section(
        "Sac et poids",
        `<table><thead><tr><th scope="col">Objet</th><th scope="col">Quantité</th><th scope="col">Poids de la ligne</th></tr></thead><tbody>${input.pack
          .map((line) => {
            const weight = lineWeight(line);
            const shown = weight ? `${formatMass(weight.grams)} ${BASES.find((basis) => basis.id === weight.basis)!.label}` : "poids non renseigné";
            return `<tr><td>${esc(line.name)}</td><td>${line.count}</td><td>${shown}</td></tr>`;
          })
          .join("")}</tbody></table>`,
        p(totalsText(packTotals(input.pack))),
        p(frAtelier.pack.unknown, "note"),
      )
    : "";
  const days = parseDays(details.days) ?? 1;
  const stages =
    days > 1 && rows.length > 1
      ? buildStages(rows, input.nights)
      : [];
  const stagesSection = !stages.length
    ? ""
    : stages.length !== days
    ? section(frAtelier.stages.title, p(frEtapesJour.sheetUnsplit(days, input.nights.length), "warn"))
    : section(
        frAtelier.stages.title,
        `<table class="days"><thead><tr><th scope="col">Jour</th><th scope="col">De</th><th scope="col">À</th><th scope="col">Distance</th><th scope="col">Montée</th><th scope="col">Descente</th><th scope="col">Durée estimée</th><th scope="col">Départ noté</th><th scope="col">Arrivée estimée</th></tr></thead><tbody>${stages
          .map((s) => {
            const clock = stageClock(s, input.dayStarts[s.day - 1] ?? "");
            const arrival = clock.arrival === null ? "non estimée" : `${clock.arrival}${clock.nextDay ? " (après minuit)" : ""}`;
            return `<tr><td>${s.day}</td><td>${esc(s.from)}</td><td>${esc(s.to)}</td><td>${formatDistance(s.distanceM)}</td><td>${climb(s.ascentM)}</td><td>${climb(s.descentM)}</td><td>${s.minutes === null ? "non estimée" : durationRange(s.minutesLow ?? s.minutes, s.minutes)}</td><td>${clock.start ?? "non noté"}</td><td>${arrival}</td></tr>`;
          })
          .join("")}</tbody></table>`,
        p(frAtelier.stages.note, "note"),
      );
  const hutCredits = hutSources(input.huts);
  const huts = input.huts.length
    ? section(
        fr.refuges.keptTitle,
        list(input.huts.map((hut) => `${hut.name} : ${describeHut(hut)} (${fr.refuges.keptDay(describeDate(hut.keptOn, hut.keptOn)?.label ?? hut.keptOn)})`)),
        p(fr.refuges.keptCheck, "note"),
        [
          hutCredits.refuges && p(notedPlaceTexts.refugesSheetCredit, "small"),
          hutCredits.catalogue && p([notedPlaceTexts.sheetCredit, providers.catalogue.enabled && notedPlaceTexts.sheetSearch].filter(Boolean).join(" "), "small"),
        ].filter(Boolean).join(""),
      )
    : "";
  // Sans prénoms repris, les déclarations restent, sous « Personne 1 », « Personne 2 ».
  const declared = count
    ? section(
        "Matériel d’avalanche déclaré",
        list(details.participants.map((name, index) => `${input.includeNames ? name : `Personne ${index + 1}`} : ${describeChecks(details.checks[name])}`)),
        p(frAtelier.party.sheetNote, "note"),
      )
    : "";
  return [
    "<!doctype html>",
    '<html lang="fr"><head><meta charset="utf-8">',
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'\">",
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${esc(input.title)} · fiche AlpiSafe</title><style>${STYLE}</style></head><body>`,
    `<p class="small">AlpiSafe · fiche de préparation faite le ${esc(describeDate(input.madeOn, input.madeOn)?.label ?? input.madeOn)}</p>`,
    `<h1>${esc(input.title)}</h1>`,
    input.demo ? p(frAtelier.demoNotice, "warn") : "",
    p(fr.sheet.unchecked, "warn"),
    outing,
    route,
    ...(input.synthesisSection ? [input.synthesisSection] : []),
    changed,
    verify,
    // Absente sans itinéraire en ligne : la fiche d'un GPX ordinaire ne change pas d'un octet.
    ...(gpx.origin ? [section(fr.routes.originTitle, provenance(gpx.origin, thisYear))] : []),
    section("Horaire estimé", schedule),
    stops,
    fallback,
    compared,
    section(
      "Cotation",
      p(shown.title),
      gauges(shown.gauges),
      shown.meaning ? p(shown.meaning) : "",
      shown.warning ? p(shown.warning, "warn") : "",
      shown.old ? p(shown.old, "warn") : "",
      p(shown.note, "small"),
      shown.scale
        ? [
            p(`Référentiel : ${shown.scale.name}, ${shown.scale.publisher}, ${shown.scale.dated}.`, "small"),
            p(`${shown.scale.summary} ${shown.scale.limits}`, "small"),
            p(`Explication résumée par AlpiSafe, le texte publié fait foi : ${shown.scale.url} (adresse consultée le ${shown.scale.checkedOn}).`, "small"),
          ].join("")
        : "",
    ),
    stagesSection,
    huts,
    declared,
    checklist,
    pack,
    p(fr.sheet.footer, "small"),
    "</body></html>",
  ].join("\n");
}
