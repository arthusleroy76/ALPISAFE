/** « Aux heures de passage » : les mêmes lignes à l'étape Météo, sur Relire, hors ligne et sur papier. */
import Link from "next/link";
import { formatMoment } from "@/features/meteo-avalanches/meteo/logique/forecast";
import { dayTitle, isLate, lineName, lineText, passagesKey, passagesNeed, readPassages, type Need, type Passages } from "@/features/preparation-sorties/logique/parcours/passages-stored";
import { prepHref } from "@/features/preparation-sorties/logique/parcours/prep";
import type { SavedOuting } from "@/features/preparation-sorties/logique/sortie/saved";
import { frPassages as t } from "@/shared/i18n/fr-passages";
import "./passages.css";

/** Les lignes calculées sur la réponse encore en mémoire, ou ce qui les empêche. */
export type LivePassages = { status: "ok"; passages: Passages } | { status: Need };

const FIX: Record<Need, [step: "lieu" | "repli", anchor: string]> = {
  "no-date": ["lieu", "#date"],
  "no-days": ["lieu", "#date"],
  "no-start": ["repli", ""],
  "no-schedule": ["repli", ""],
  "no-nights": ["repli", "#stages-title"],
};

export function PassagesBlock({ outing, askedAt, live = null, links }: {
  outing: SavedOuting;
  askedAt: number;
  live?: LivePassages | null;
  /** Faux sur la page hors ligne : les étapes où corriger ne s'y ouvrent pas. */
  links: boolean;
}) {
  const kept = readPassages((outing.prep?.top as { passages?: unknown } | undefined)?.passages);
  const current = passagesKey(outing);
  const need = passagesNeed(outing) ?? (live && live.status !== "ok" ? live.status : null);
  const passages = need ? null : live?.status === "ok" ? live.passages : kept?.key === current ? kept : null;
  const late = passages?.lines.filter((line) => isLate(line, askedAt)).length ?? 0;
  const everyLate = late > 0 && late === passages!.lines.length;
  const fix = need && FIX[need];

  return (
    <section className="passages" aria-labelledby="passages-title">
      <h4 id="passages-title">{t.title}</h4>
      {need && (
        <>
          <p className="notice notice-warn">{t.need[need]}</p>
          {links && fix && <p className="passages-link"><Link className="link-action" href={`${prepHref(fix[0], outing.id)}${fix[1]}`}>{t.fix[need]}</Link></p>}
        </>
      )}
      {!need && !passages && <p className="notice notice-warn">{kept ? t.changed : t.unread}</p>}
      {passages && (
        <>
          <p>{t.intro} {t.read(formatMoment(askedAt / 1000, passages.timezone).replace(/(\d) h (\d)/, "$1\u00a0h\u00a0$2"))}</p>
          <p>{t.onlyThen}</p>
          {live && kept?.key !== current && <p className="notice">{t.keep}</p>}
          <p className="hint">{t.mesh} {t.stormLimit}</p>
          <details className="passages-detail">
            <summary>{t.detailTitle}</summary>
            <p className="hint">{t.detail}</p>
          </details>
          <p className="hint passages-paper">{t.detail}</p>
          {everyLate && <p className="notice notice-warn">{t.late}</p>}
          {Array.from({ length: passages.days }, (_, i) => i + 1).map((day) => {
            const lines = passages.lines.filter((line) => line.day === day);
            const unstarted = passages.unstarted.includes(day);
            // La borne des lignes peut vider un jour : son titre ne dirait rien.
            if (!unstarted && !lines.length) return null;
            return (
              <div key={day} className="passages-day">
                {passages.days > 1 && <h5>{dayTitle(passages, day)}</h5>}
                {unstarted && (
                  <>
                    <p className="notice notice-warn">{t.unstarted(day)}</p>
                    {links && <p className="passages-link"><Link className="link-action" href={prepHref("repli", outing.id)}>{t.fix["no-start"]}</Link></p>}
                  </>
                )}
                <ol>
                  {lines.map((line) => {
                    const { time, note, values, detail } = lineText(line, passages);
                    return (
                      <li key={`${line.base}-${line.ids.join("-")}`}>
                        <p className="passages-name">{lineName(line, outing.checkpoints)}</p>
                        <p className="passages-time">{time}</p>
                        {note && <p>{note}</p>}
                        {values.length > 0 && (
                          <dl>
                            {values.map((row) => (
                              <div key={row.label}><dt>{row.label}</dt><dd>{row.strong ? <strong>{row.value}</strong> : row.value}</dd></div>
                            ))}
                          </dl>
                        )}
                        {detail && <p className="hint">{detail}</p>}
                        {!everyLate && isLate(line, askedAt) && <p className="hint">{t.late}</p>}
                      </li>
                    );
                  })}
                </ol>
              </div>
            );
          })}
          {passages.more > 0 && <p className="hint">{t.more(passages.more)}</p>}
          {passages.days === 1 && passages.lines.length > 0 && passages.lines.every((line) => line.base) && (
            <>
              <p className="hint">{t.onlyEnds}</p>
              {links && <p className="passages-link"><Link className="link-action" href={prepHref("repli", outing.id)}>{t.addPoint}</Link></p>}
            </>
          )}
        </>
      )}
    </section>
  );
}
