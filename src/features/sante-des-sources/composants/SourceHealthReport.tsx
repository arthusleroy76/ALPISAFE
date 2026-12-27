import { BROWSER_SOURCES, RELAYED_SOURCES, type BrowserId, type HealthReport } from "@/features/sante-des-sources/logique/sources";
import { summarize } from "@/features/sante-des-sources/logique/summary";
import { sourceHealthTexts as t } from "@/shared/i18n/fr-sante-sources";

const clock = (at: number) => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(at).replace(":", "\u00a0h\u00a0");

export const summaryOf = (report: HealthReport) => summarize(report.sources.map((source) => source.state));

export default function SourceHealthReport({ report, browserEnabled }: { report: HealthReport; browserEnabled: Record<BrowserId, boolean> }) {
  return (
    <>
      <h3 id="etat-relayees">{t.relayed}</h3>
      <ul aria-labelledby="etat-relayees">
        {report.sources.map(({ id, state, receivedAt }) => (
          <li key={id} className={state === "failed" ? "notice-warn" : undefined}>
            <b>{RELAYED_SOURCES.find((source) => source.id === id)?.name}</b>
            {" : "}
            {state === "ok" ? (receivedAt === undefined ? t.state.okUndated : t.state.ok(clock(receivedAt))) : state === "failed" ? t.state.failed(clock(report.checkedAt)) : t.state[state]}
          </li>
        ))}
      </ul>
      <h3 id="etat-navigateur">{t.browser}</h3>
      <ul aria-labelledby="etat-navigateur">
        {BROWSER_SOURCES.map(({ id, name }) => (
          <li key={id}><b>{name}</b>{" : "}{browserEnabled[id] ? t.state.browser : t.state.off}</li>
        ))}
      </ul>
      <p className="hint">{t.limit(clock(report.checkedAt))}</p>
    </>
  );
}
