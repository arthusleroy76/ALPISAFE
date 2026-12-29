/** La synthèse dans la fiche. À part de `sheet.ts` : hors ligne la fiche n'en a jamais, ses textes n'ont pas à être mis en cache. */
import { synthesisTexts } from "@/shared/i18n/synthesis";
import { escapeMarkup as esc } from "./markup";
import { list, p, section } from "./sheet-markup";
import type { Synthesis } from "./synthesis";

/** Chaque rubrique avec son état et sa source ; ce qui n'était pas chargé le dit, rien n'est complété. */
export const synthesisHtml = ({ lines, unknown }: Synthesis) =>
  section(
    synthesisTexts.title,
    p(synthesisTexts.sheetNote, "small"),
    p(synthesisTexts.sheetNoAccess, "small"),
    ...lines.map((line) => `<h3>${esc(line.title)} · ${esc(synthesisTexts.state[line.state])}</h3>${list(line.state === "not-loaded" ? [synthesisTexts.sheetNotLoaded] : line.facts)}${p(`${synthesisTexts.sheetSource} : ${line.source}${line.link ? ` · ${line.link.href}` : ""}`, "small")}`),
    `<h3>${esc(synthesisTexts.unknownTitle)}</h3>`,
    list(unknown),
  );
