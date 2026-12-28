import { daylight, type Day } from "@/features/preparation-sorties/logique/sortie/soleil";

/** Calculé sur l'appareil, donc aussi sans réseau. */
export function DaylightSection({ date, days }: { date: string; days: Day[] }) {
  const { lines, warnings, note, missing } = daylight(date, days);
  return (
    <section aria-labelledby="daylight-title" className="stack" data-testid="daylight">
      <h2 id="daylight-title">Jour et nuit</h2>
      {missing ? <p className="hint">{missing}</p> : (
        <>
          <ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul>
          {warnings.map((line) => <p key={line} className="notice notice-warn">{line}</p>)}
          <p className="hint">{note}</p>
        </>
      )}
    </section>
  );
}
